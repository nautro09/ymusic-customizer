package com.ymusic.lab;

import android.net.Uri;
import java.io.*;
import java.util.*;
import java.net.*;
import java.util.function.BiFunction;
import org.json.*;

final class LyricSources {
    static final String[] NAMES={"lrc.red","Lyrics+","LRCLIB","Яндекс Музыка","Mornye","Paxsenix"};
    static final String ORDER="012345";
    static final Class<?> PLUGIN=plugin();
    static Class<?> plugin(){
        try{return Class.forName("com.ymusic.lab.Mornye");}
        catch(ClassNotFoundException e){return null;}
    }
    static String order(String saved){
        if(saved.length()==5&&!saved.contains("5"))saved+="5";
        for(int i=0;i<ORDER.length();i++)if(saved.indexOf(ORDER.charAt(i))<0)return ORDER;
        return saved.length()==ORDER.length()?saved:ORDER;
    }
    static String key(String s){return s.toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]","");}
    static String get(String url,int limit)throws IOException{
        if(!url.startsWith("https://")||Thread.currentThread().isInterrupted())throw new IOException();
        HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
        c.setConnectTimeout(5000);c.setReadTimeout(7000);c.setUseCaches(false);
        c.setInstanceFollowRedirects(false);
        c.setRequestProperty("User-Agent","YMusic-Customizer/1.0");
        try{
            int code=c.getResponseCode();
            if(code!=200||c.getContentLength()>limit){
                if(code>=500)throw new java.net.SocketException();
                throw new IOException("HTTP "+code);
            }
            try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] b=new byte[8192];
                for(int n;(n=in.read(b))!=-1;){
                    if(out.size()+n>limit||Thread.currentThread().isInterrupted())throw new IOException();
                    out.write(b,0,n);
                }
                return out.toString("UTF-8");
            }
        }finally{c.disconnect();}
    }
    static String catalogGet(String url,int limit)throws IOException{
        try{return get(url,limit);}
        catch(SocketTimeoutException|SocketException e){
            if(Thread.currentThread().isInterrupted())throw e;
            return get(url,limit);
        }
    }
    private static String lead(String artist){
        return artist.split("(?i), | & | feat[.]? | ft[.]? ",2)[0].trim();
    }
    static long[] catalog(String name,String artist,int duration)throws Exception{
        String query=Uri.encode(name+" "+artist);
        JSONArray hits=new JSONObject(catalogGet("https://itunes.apple.com/search?term="+query+
                "&media=music&entity=song&limit=10&country=US",900000)).getJSONArray("results");
        long[] ids=editions(hits,name,artist,duration);
        if(ids.length!=0)return ids;
        // Song search can omit an entire release, especially for masked titles.
        String who=lead(artist);
        if(key(who).isEmpty())return ids;
        JSONArray artists=new JSONObject(catalogGet("https://itunes.apple.com/search?term="+Uri.encode(who)+
                "&entity=musicArtist&limit=5&country=US",200000)).getJSONArray("results");
        for(int i=0;i<artists.length();i++){
            JSONObject item=artists.getJSONObject(i);
            long id=item.optLong("artistId");
            if(id<=0||!key(who).equals(key(item.optString("artistName"))))continue;
            JSONArray songs=new JSONObject(catalogGet("https://itunes.apple.com/lookup?id="+id+
                    "&entity=song&limit=200&country=US",1200000)).getJSONArray("results");
            return editions(songs,name,artist,duration);
        }
        return ids;
    }
    static long[] editions(JSONArray hits,String name,String artist,int duration)throws JSONException{
        long best=0,second=0;
        double score=Double.MAX_VALUE,next=Double.MAX_VALUE;
        String title=key(name),performer=key(artist),primary=key(lead(artist));
        for(int i=0;i<hits.length();i++){
            JSONObject item=hits.getJSONObject(i);
            long id=item.optLong("trackId");
            if(id<=0||id==best||id==second||!title.equals(key(item.optString("trackName"))))continue;
            String by=item.optString("artistName");
            boolean exact=performer.equals(key(by));
            if(!exact&&!primary.equals(key(lead(by))))continue;
            double delta=duration>0?Math.abs(duration-item.optLong("trackTimeMillis")/1000.):0;
            if(delta>5)continue;
            if(!exact)delta+=6;
            if(delta<score){second=best;next=score;score=delta;best=id;}
            else if(delta<next){second=id;next=delta;}
        }
        return best==0?new long[0]:second==0?new long[]{best}:new long[]{best,second};
    }
    private static double paxTime(JSONObject item,String field){
        if(item==null || item.isNull(field))return -1;
        String raw=item.optString(field).trim();
        if(raw.contains(":") || raw.endsWith("s"))return LyricSheet.seconds(raw);
        double ms=item.optDouble(field,-1);
        return ms>=0 && ms<86400000 ? ms/1000. : -1;
    }

    static LyricSheet paxsenix(String body,int duration)throws Exception{
        Object json=new JSONTokener(body).nextValue();
        JSONArray rows=json instanceof JSONArray?(JSONArray)json:((JSONObject)json).getJSONArray("content");
        LyricSheet out=new LyricSheet(NAMES[5]);
        StringBuilder plain=new StringBuilder();
        double previous=-1;
        int count=0;
        for(int i=0;i<rows.length()&&i<3000;i++){
            JSONObject r=rows.optJSONObject(i);
            if(r==null||r.isNull("text"))continue;
            double start=paxTime(r,"timestamp");
            JSONArray parts=r.optJSONArray("text");
            if(parts!=null && start<=previous){
                double first=paxTime(parts.optJSONObject(0),"timestamp");
                if(first>previous)start=first;
            }
            LyricTiming.Line line=new LyricTiming.Line(start,-1);
            if(parts==null){
                String text=r.optString("text","").trim();
                if(text.isEmpty())continue;
                plain.append(text).append('\n');
                if(text.contains("\n")){count+=2;continue;}
                line.split(text);
            }else{
                LyricSheet.Tokens tokens=new LyricSheet.Tokens();
                for(int j=0;j<parts.length();j++){
                    JSONObject part=parts.optJSONObject(j);
                    if(part==null||part.isNull("text"))continue;
                    String text=part.optString("text","").trim();
                    if(text.isEmpty())continue;
                    double at=paxTime(part,"timestamp"),len=paxTime(part,"duration");
                    tokens.feed(line,(part.optBoolean("part")?"":" ")+text,at,len>0?at+len:-1);
                }
                for(LyricTiming.Word w:line.words)plain.append(w.text).append(' ');
                plain.append('\n');
            }
            if(line.units<=0)continue;
            count++;
            if(start<0)continue;
            previous=start;
            out.lines.add(line);
        }
        // finish merges simultaneous cues. Never promote one surviving cue to a synced song.
        out.finish();
        if(out.lines.size()<2 || out.lines.size()*2<count)
            return LyricSheet.plain(NAMES[5],plain.toString(),duration);
        return out;
    }
    static LyricSheet lookup(int id,String name,String artist,int duration)throws Exception{
        String title=Uri.encode(name),who=Uri.encode(artist),raw=null;
        String length=duration>0?"&duration="+duration:"";
        if(id==0){
            String url="https://lrc.red/search.json?q="+title+"%20"+who;
            JSONArray hits=new JSONObject(get(url,900000)).getJSONArray("hits");
            LyricSheet best=null;int tries=0;
            for(int i=0;i<hits.length()&&tries<3;i++){
                JSONObject hit=hits.getJSONObject(i);
                String isrc=hit.optString("isrc");
                if(!isrc.matches("[A-Za-z0-9]{12}")||!key(hit.optString("title")).equals(key(name))
                        ||!key(hit.optString("artist")).equals(key(artist))
                        ||(duration>0&&hit.optDouble("duration",0)>0&&Math.abs(hit.optDouble("duration")-duration)>=6))continue;
                tries++;
                try{
                    LyricSheet s=LyricSheet.parse(NAMES[id],get("https://lrc.red/s/"+isrc+".ttml",1500000));
                    if(s.rank==3)return s;
                    if(s.rank==2)best=s;
                }catch(Exception ignored){}
            }
            return best;
        }else if(id==1){
            raw=get("https://lyricsplus.prjktla.my.id/v1/ttml/get?title="+title+"&artist="+who+length,1500000);
        }else if(id==2){
            JSONObject answer=new JSONObject(get("https://lrclib.net/api/get?track_name="+title+"&artist_name="+who+length,1500000));
            if(!answer.isNull("syncedLyrics"))raw=answer.optString("syncedLyrics");
            if((raw==null||raw.isEmpty())&&!answer.isNull("plainLyrics"))
                return LyricSheet.plain(NAMES[id],answer.optString("plainLyrics"),duration);
        }else if(id==4&&PLUGIN!=null){
            BiFunction<String,Integer,String> http=(url,limit)->{
                try{return get(url,limit);}catch(IOException e){return "";}
            };
            raw=(String)PLUGIN.getMethod("search",String.class,String.class,int.class,BiFunction.class)
                    .invoke(null,name,artist,duration,http);
        }
        return raw==null?null:LyricSheet.parse(NAMES[id],raw);
    }
}
