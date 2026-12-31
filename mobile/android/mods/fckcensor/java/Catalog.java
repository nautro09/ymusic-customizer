package com.ymusic.lab;

import org.json.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.regex.*;
import java.io.*;

// Catalog subset of plugins/fckcensor/catalog.js, MIT (assets/licenses/F_ckCensor.txt).
final class Catalog {
    static final String DB="https://raw.githubusercontent.com/fcensor-data/FkCensorData/refs/heads/main/list_v2.json";
    boolean legacy;
    final Map<String,Entry> entries=new LinkedHashMap<>();
    static final class Entry {
        final String id;
        String title="",artist="",album="",url="";
        String artistId="",albumId="",cover="";
        int ms,position;
        private String titleKey;
        String titleKey(){if(titleKey==null)titleKey=key(title);return titleKey;}
        Entry(String id){this.id=id;}
        String display(){return (title.isEmpty()?"ID "+id:title)+(artist.isEmpty()?"":" · "+artist);}
    }
    private static final Pattern separators=Pattern.compile("[^\\p{L}\\p{N}]");
    static String key(String text){
        return text==null?"":separators.matcher(text.toLowerCase(Locale.ROOT).replace('ё','е')).replaceAll("");
    }
    static final Pattern constraint=Pattern.compile("(>=|<=|!=|[><=^~])?\\s*(\\d+(?:\\.\\d+)*)");
    static boolean supports(String raw){
        for(String rule:raw.split("&")){
            Matcher match=constraint.matcher(rule.trim());
            if(!match.matches())continue;
            String op=match.group(1);
            String[] parts=match.group(2).split("\\.");
            int major=Integer.parseInt(parts[0]),cmp=Integer.compare(2,major);
            for(int i=1;i<parts.length&&cmp==0;i++)cmp=Integer.compare(0,Integer.parseInt(parts[i]));
            switch(op==null?">=":op){
                case "^":case "~":if(major!=2||cmp<0)return false;break;
                case ">":if(cmp<=0)return false;break;
                case "<":if(cmp>=0)return false;break;
                case "<=":if(cmp>0)return false;break;
                case "!=":if(cmp==0)return false;break;
                case "=":if(cmp!=0)return false;break;
                default:if(cmp<0)return false;
            }
        }
        return true;
    }
    static String text(JSONObject obj,String k){return obj==null||obj.isNull(k)?"":obj.optString(k).trim();}
    private static String replaceFirst(String text,String token,String value){
        int at=text.indexOf(token);
        return at<0?text:text.substring(0,at)+value+text.substring(at+token.length());
    }
    private static String encodeComponent(String value){
        byte[] bytes=value.getBytes(StandardCharsets.UTF_8);
        StringBuilder out=new StringBuilder(bytes.length);
        final String hex="0123456789ABCDEF";
        for(byte raw:bytes){
            int c=raw&0xff;
            if((c>='A'&&c<='Z')||(c>='a'&&c<='z')||(c>='0'&&c<='9')||"-_.!~*'()".indexOf(c)>=0)
                out.append((char)c);
            else out.append('%').append(hex.charAt(c>>4)).append(hex.charAt(c&15));
        }
        return out.toString();
    }
    private static String withV(String url,Object v){
        if(v==null||v==JSONObject.NULL)return url;
        String value=String.valueOf(v);
        if(value.isEmpty())return url;
        return url+(url.contains("?")?"&":"?")+"v="+encodeComponent(value);
    }
    private static String fromTemplate(String template,Object raw){
        if(raw==null||raw==JSONObject.NULL)return null;
        if(raw instanceof String){
            String value=(String)raw;
            if(value.contains("://"))return value;
            return template==null?null:replaceFirst(template,"%%",value);
        }
        if(raw instanceof Number){
            return template==null?null:replaceFirst(template,"%%",String.valueOf(raw));
        }
        return null;
    }
    private static String httpsify(String url){return url.contains("://")?url:"https://"+url;}
    private static String trackUrl(String template,Object value){
        boolean object=value instanceof JSONObject;
        Object raw=object?((JSONObject)value).opt("url"):value;
        String url=fromTemplate(template,raw);
        if(url==null)return null;
        if(object&&!url.isEmpty())url=withV(url,((JSONObject)value).opt("v"));
        return url.isEmpty()?null:httpsify(url);
    }
    private void resolve(String id,String template,Object value){
        Entry e=entries.get(id);
        if(e==null||!e.url.isEmpty())return;
        String url=trackUrl(template,value);
        if(url!=null)e.url=url;
    }
    private void resolveTemplate(String id,String template,JSONObject item){
        Entry e=entries.get(id);
        if(e==null||!e.url.isEmpty()||template==null)return;
        String url=withV(replaceFirst(template,"%%",id),item==null?null:item.opt("v"));
        e.url=httpsify(url);
    }
    static String artistId(JSONObject obj){
        JSONArray artists=obj.optJSONArray("artists");
        return artists==null?"":text(artists.optJSONObject(0),"id");
    }
    static String artist(JSONObject obj){
        JSONArray a=obj.optJSONArray("artists");
        if(a==null)return "";
        StringJoiner names=new StringJoiner(", ");
        for(int i=0;i<a.length();i++){
            String name=text(a.optJSONObject(i),"name");
            if(!name.isEmpty())names.add(name);
        }
        return names.toString();
    }
    private void index(String id,JSONObject info){
        if(!id.matches("[1-9][0-9]{0,19}")||entries.containsKey(id))return;
        Entry e=new Entry(id);
        if(info!=null)e.ms=info.optInt("durationMs");
        entries.put(id,e);
    }
    static Catalog parse(String raw)throws Exception{
        Catalog out=new Catalog();
        JSONArray sources=new JSONObject(raw).getJSONArray("sources");
        List<JSONObject> sourcesUsed=new ArrayList<>();
        for(int i=0;i<sources.length();i++){
            JSONObject src=sources.getJSONObject(i);
            JSONArray rules=src.optJSONArray("supportedVersions");
            if(supports(rules==null?text(src,"supportedVersions"):rules.join("&").replace("\"","")))sourcesUsed.add(src);
        }
        for(int i=sourcesUsed.size()-1;i>=0;i--){
            JSONArray stores=sourcesUsed.get(i).optJSONArray("tracksStorages");
            if(stores==null)continue;
            for(int j=0;j<stores.length();j++){
                JSONObject store=stores.getJSONObject(j);
                Object rawTemplate=store.opt("urlTemplate");
                String template=rawTemplate instanceof String&&!((String)rawTemplate).isEmpty()?(String)rawTemplate:null;
                JSONObject tracks=store.optJSONObject("tracks");
                if(tracks!=null)for(Iterator<String> it=tracks.keys();it.hasNext();){
                    String id=it.next();
                    if(tracks.isNull(id))continue;
                    Object value=tracks.opt(id);
                    out.index(id,value instanceof JSONObject?(JSONObject)value:null);
                    out.resolve(id,template,value);
                }
                JSONArray ids=store.optJSONArray("trackIds");
                if(ids!=null)for(int k=0;k<ids.length();k++){
                    JSONObject t=ids.optJSONObject(k);
                    String id=t==null?ids.optString(k):text(t,"id");
                    out.index(id,t);
                    out.resolveTemplate(id,template,t);
                }
            }
        }
        if(out.entries.isEmpty()||out.entries.size()>100000)throw new IOException("Empty or oversized index");
        for(JSONObject src:sourcesUsed){
            JSONObject tracks=src.optJSONObject("tracks");
            if(tracks!=null)for(Entry e:out.entries.values()){
                JSONObject t=tracks.optJSONObject(e.id);
                if(t==null)continue;
                if(e.title.isEmpty())e.title=text(t,"title");
                if(e.artist.isEmpty())e.artist=artist(t);
                e.artistId=artistId(t);
                e.cover=text(t,"coverUri");
                if(e.ms==0)e.ms=t.optInt("durationMs");
            }
            JSONObject albums=src.optJSONObject("albums");
            if(albums!=null)for(Iterator<String> it=albums.keys();it.hasNext();){
                String albumId=it.next();
                JSONObject a=albums.optJSONObject(albumId);
                if(a==null)continue;
                JSONArray volumes=a.optJSONArray("volumes");
                if(volumes==null)continue;
                String by=artist(a);
                for(int v=0;v<volumes.length();v++){
                    JSONArray rows=volumes.optJSONArray(v);
                    if(rows==null)continue;
                    for(int j=0;j<rows.length();j++){
                        Entry e=out.entries.get(text(rows.optJSONObject(j),"id"));
                        if(e==null)continue;
                        if(e.album.isEmpty()){
                            e.album=text(a,"title");e.albumId=albumId;e.position=v*100000+j;
                            if(e.cover.isEmpty())e.cover=text(a,"coverUri");
                        }
                        if(e.artistId.isEmpty()&&(e.artist.isEmpty()||e.artist.equals(by)))e.artistId=artistId(a);
                        if(e.artist.isEmpty())e.artist=by;
                    }
                }
            }
        }
        return out;
    }
    void write(DataOutputStream out)throws IOException{
        out.writeInt(-4);out.writeInt(entries.size());
        for(Entry e:entries.values()){
            out.writeUTF(e.id);out.writeUTF(e.title);out.writeUTF(e.artist);out.writeUTF(e.album);
            out.writeInt(e.ms);out.writeUTF(e.url);
            out.writeUTF(e.artistId);out.writeUTF(e.albumId);out.writeUTF(e.cover);out.writeInt(e.position);
        }
    }
    static Catalog read(DataInputStream in)throws IOException{
        int count=in.readInt();
        boolean ordered=count==-4,ids=ordered||count==-3;
        if(ids)count=in.readInt();
        if(count<1||count>100000)throw new IOException();
        Catalog out=new Catalog();
        out.legacy=!ordered;
        while(count-->0){
            Entry e=new Entry(in.readUTF());
            e.title=in.readUTF();e.artist=in.readUTF();e.album=in.readUTF();e.ms=in.readInt();e.url=in.readUTF();
            if(ids){e.artistId=in.readUTF();e.albumId=in.readUTF();e.cover=in.readUTF();}
            if(ordered)e.position=in.readInt();
            out.entries.put(e.id,e);
        }
        return out;
    }
}
