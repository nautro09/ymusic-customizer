package local.ymusic.customizer.preview;

// Android port of the v2 catalog logic by S4YN3X, MIT (assets/licenses/F_ckCensor.txt).
import java.util.*;
import org.json.*;

final class Catalog {
    static final String DB="https://raw.githubusercontent.com/fcensor-data/FkCensorData/refs/heads/main/list_v2.json";
    final String source;
    final Map<String,Song> songs=new LinkedHashMap<>();
    static final class Song {
        final String id;
        String title="",artist="",album="",audio="",lyrics="",cover="";
        int seconds;
        Song(String id){this.id=id;}
        String display(){return (title.isEmpty()?"ID "+id:title)+(artist.isEmpty()?"":" · "+artist);}
        String resolve(boolean enabled,boolean prefer,boolean downloaded,boolean replaceOffline,boolean excluded,boolean online){
            return enabled&&prefer&&online&&!excluded&&(!downloaded||replaceOffline)?audio:"";
        }
    }
    static String safe(String raw,String directory){
        if(!raw.contains("://"))raw="https://"+raw;
        if(!raw.matches("https://raw[.]githubusercontent[.]com/fcensor-data/FkCensorData(_[0-9]+)?/(refs/heads/)?main/"+directory+"/[A-Za-z0-9_.-]+([?]v=[A-Za-z0-9_.-]+)?")||raw.contains(".."))return "";
        return raw;
    }
    private static String text(JSONObject obj,String key){return obj.isNull(key)?"":obj.optString(key);}
    private static String names(JSONObject obj){
        JSONArray artists=obj.optJSONArray("artists");
        JSONObject extra=obj.optJSONObject("__fckCensor");
        if((artists==null||artists.length()==0)&&extra!=null)artists=extra.optJSONArray("trackArtists");
        if(artists==null)return "";
        StringJoiner names=new StringJoiner(", ");
        for(int i=0;i<artists.length();i++){
            JSONObject artist=artists.optJSONObject(i);
            if(artist!=null&&!text(artist,"name").isEmpty())names.add(text(artist,"name"));
        }
        return names.toString();
    }
    Catalog(String raw)throws JSONException{
        source=raw;
        JSONArray sources=new JSONObject(raw).getJSONArray("sources");
        List<JSONObject> stores=new ArrayList<>();
        for(int i=0;i<sources.length();i++){
            JSONObject src=sources.getJSONObject(i);
            if(src.has("supportedVersions")&&!src.optString("supportedVersions").matches("(>=|=)?2[.]0[.]0"))continue;
            JSONArray list=src.optJSONArray("tracksStorages");
            if(list!=null)for(int j=list.length()-1;j>=0;j--)stores.add(0,list.getJSONObject(j));
            JSONObject tracks=src.optJSONObject("tracks");if(tracks==null)continue;
            for(Iterator<String> it=tracks.keys();it.hasNext();){
                String id=it.next();if(!id.matches("[0-9]{1,20}")||songs.containsKey(id))continue;
                JSONObject t=tracks.getJSONObject(id); Song s=new Song(id);songs.put(id,s);
                s.seconds=t.optInt("durationMs")/1000;s.title=text(t,"title");s.artist=names(t);s.cover=safe(text(t,"coverUri"),"covers");
                JSONObject fc=t.optJSONObject("__fckCensor");
                if(fc!=null)s.lyrics=safe(text(fc,"lyrics"),"lyrics");
            }
        }
        for(JSONObject store:stores){
            String template=text(store,"urlTemplate");
            JSONObject tracks=store.optJSONObject("tracks");
            if(tracks!=null)for(Iterator<String> it=tracks.keys();it.hasNext();){
                String id=it.next();Object val=tracks.get(id);
                put(id,template,val instanceof JSONObject?((JSONObject)val).optString("url"):val.toString(),tracks.optJSONObject(id));
            }
            JSONArray ids=store.optJSONArray("trackIds");
            if(ids!=null)for(int i=0;i<ids.length();i++){
                JSONObject o=ids.optJSONObject(i);
                String id=o==null?ids.optString(i):o.optString("id");put(id,template,id,o);
            }
        }
        for(int i=0;i<sources.length();i++){
            JSONObject albums=sources.getJSONObject(i).optJSONObject("albums");if(albums==null)continue;
            for(Iterator<String> it=albums.keys();it.hasNext();){
                JSONObject a=albums.getJSONObject(it.next());JSONArray volumes=a.optJSONArray("volumes");if(volumes==null)continue;
                for(int v=0;v<volumes.length();v++){
                    JSONArray items=volumes.getJSONArray(v);
                    for(int j=0;j<items.length();j++){
                        JSONObject x=items.optJSONObject(j);Song s=songs.get(x==null?items.optString(j):x.optString("id"));
                        if(s!=null){s.album=text(a,"title");if(s.cover.isEmpty())s.cover=safe(text(a,"coverUri"),"covers");if(s.artist.isEmpty())s.artist=names(a);}
                    }
                }
            }
        }
        // Some storage entries only have an ID. Only supplement existing files.
        Song drip=songs.get("43528294");
        if(drip!=null&&drip.title.isEmpty()){
            drip.title="ДРИПСЭТ";drip.artist="GONE.Fludd";
        }
        songs.values().removeIf(s->s.audio.isEmpty());
        if(songs.isEmpty())throw new JSONException("Empty database");
    }
    private void put(String id,String template,String value,JSONObject obj){
        if(!id.matches("[0-9]{1,20}"))return;
        Song s=songs.computeIfAbsent(id,Song::new);
        if(!s.audio.isEmpty())return;
        String raw=value.contains("://")?value:template.replace("%%",value);
        if(obj!=null){
            if(obj.has("durationMs"))s.seconds=obj.optInt("durationMs")/1000;
            if(!text(obj,"v").isEmpty())raw+="?v="+text(obj,"v");
        }
        s.audio=safe(raw,"tracks");
    }
    static String norm(String text){return text.toLowerCase(Locale.ROOT).replace('ё','е').trim();}
    List<Song> search(String query){
        String q=norm(query);List<Song> results=new ArrayList<>();
        if(songs.containsKey(q)){results.add(songs.get(q));return results;}
        if(q.length()<2)return results;
        for(Song s:songs.values()){
            String value=norm(s.display()+" "+s.album);
            if(value.contains(q))results.add(s);
            if(results.size()>=30)break;
        }
        return results;
    }
}
