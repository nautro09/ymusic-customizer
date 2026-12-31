package com.ymusic.lab;

import java.lang.reflect.*;
import java.util.*;
import org.json.*;

/** Native mixed-search results. Music owns rendering, routing and availability checks. */
public final class CatalogSearch {
    static final class Hit {
        final String type,id;
        final Catalog.Entry entry;
        final int rank;
        Hit(String type,String id,Catalog.Entry entry,int rank){
            this.type=type;this.id=id;this.entry=entry;this.rank=rank;
        }
    }
    static List<Hit> matches(Collection<Catalog.Entry> entries,String query){
        String key=Catalog.key(query);
        if(key.length()<2)return Collections.emptyList();
        String[] parts=query.trim().split("\\s+");
        for(int i=0;i<parts.length;i++)parts[i]=Catalog.key(parts[i]);
        Map<String,Hit> hits=new LinkedHashMap<>();
        for(Catalog.Entry e:entries){
            if(e.artist.isEmpty()&&e.title.isEmpty()&&e.album.isEmpty())continue;
            String name=e.artist.split(", ",2)[0];
            String a=Catalog.key(name),b=Catalog.key(e.album),t=e.titleKey();
            if(!e.artistId.isEmpty()&&a.contains(key))
                hits.putIfAbsent("artist"+e.artistId,new Hit("artist",e.artistId,e,a.equals(key)?0:2));
            if(!e.albumId.isEmpty()&&!b.isEmpty()&&(b.contains(key)||a.equals(key)))
                hits.putIfAbsent("album"+e.albumId,new Hit("album",e.albumId,e,b.equals(key)?0:3));
            if(t.isEmpty())continue;
            boolean found=true;
            for(String part:parts)if(!t.contains(part)&&!a.contains(part)&&!b.contains(part)){found=false;break;}
            if(found)hits.put("track"+e.id,new Hit("track",e.id,e,t.equals(key)?0:t.contains(key)?1:4));
        }
        List<Hit> sorted=new ArrayList<>(hits.values());
        sorted.sort(Comparator.comparingInt(h->h.rank));
        return sorted;
    }
    private static Object field(Object o,String name)throws ReflectiveOperationException{
        Field f=o.getClass().getDeclaredField(name);
        f.setAccessible(true);
        return f.get(o);
    }
    private static void collect(Set<String> seen,List<?> rows)throws ReflectiveOperationException{
        if(rows==null)return;
        for(Object row:rows){
            if(row==null)continue;
            for(String key:new String[]{"b","c","d"}){
                Object item=field(row,key);
                if(item!=null)seen.add(item.getClass().getName()+field(item,"a"));
            }
        }
    }
    private static JSONObject dto(Hit hit)throws JSONException{
        Catalog.Entry e=hit.entry;
        JSONObject artist=new JSONObject().put("id",e.artistId).put("name",e.artist.split(", ",2)[0]);
        JSONArray artists=new JSONArray();
        if(!e.artistId.isEmpty())artists.put(artist);
        JSONObject album=new JSONObject().put("id",e.albumId).put("title",e.album).put("artists",artists);
        if(!e.cover.isEmpty())album.put("coverUri",e.cover);
        JSONObject item;
        if(hit.type.equals("artist"))item=artist;
        else if(hit.type.equals("album"))item=album;
        else{
            JSONArray albums=new JSONArray();
            if(!e.albumId.isEmpty())albums.put(album);
            item=new JSONObject().put("id",e.id).put("title",e.title).put("artists",artists)
                    .put("albums",albums).put("durationMs",e.ms)
                    .put("available",FckCensor.sourceAvailable(e));
            if(!e.cover.isEmpty())item.put("coverUri",e.cover);
        }
        return new JSONObject().put("type",hit.type).put(hit.type,item);
    }
    public static Object localAlbum(String id){
        if(id==null||id.length()!=10||!id.startsWith("200000"))return null;
        Catalog db=FckCensor.catalog();
        if(db==null)return null;
        List<Catalog.Entry> records=new ArrayList<>();
        for(Catalog.Entry e:db.entries.values())
            if(id.equals(e.albumId)&&!e.title.isEmpty())records.add(e);
        if(records.isEmpty())return null;
        records.sort(Comparator.comparingInt(e->e.position));
        try{
            JSONObject album=dto(new Hit("album",id,records.get(0),0)).getJSONObject("album");
            JSONArray volumes=new JSONArray(),disc=null;
            int volume=-1;
            for(Catalog.Entry e:records){
                if(volume!=e.position/100000){
                    volume=e.position/100000;
                    disc=new JSONArray();volumes.put(disc);
                }
                disc.put(dto(new Hit("track",e.id,e,0)).getJSONObject("track"));
            }
            album.put("volumes",volumes).put("trackCount",records.size());
            Class<?> gson=Class.forName("com.google.gson.Gson");
            return gson.getMethod("e",String.class,Type.class).invoke(gson.getConstructor().newInstance(),
                    album.toString(),Class.forName("g20"));
        }catch(Exception ex){
            android.util.Log.w("CatalogSearch","Album metadata unavailable",ex);
            return null;
        }
    }
    public static List<?> merge(List<?> rows,Object request,Object response){
        Catalog db=FckCensor.catalog();
        if(db==null||request==null)return rows;
        try{
            if((Integer)field(request,"e")!=0||!"Empty".equals(String.valueOf(field(request,"b")))
                    ||field(request,"c")!=null||field(request,"d")!=null)return rows;
            List<Hit> hits=matches(db.entries.values(),(String)field(request,"a"));
            if(hits.isEmpty())return rows;
            Set<String> seen=new HashSet<>();
            collect(seen,rows);collect(seen,(List<?>)field(response,"i"));
            Class<?> gson=Class.forName("com.google.gson.Gson"),row=Class.forName("pbz");
            Object parser=gson.getConstructor().newInstance();
            Method read=gson.getMethod("e",String.class,Type.class);
            List<Object> out=new ArrayList<>();
            int albums=0,tracks=0,artists=0;
            for(Hit h:hits){
                String cls=h.type.equals("artist")?"dt1":h.type.equals("album")?"g20":"com.yandex.music.shared.dto.track.TrackDto";
                if(!seen.add(cls+h.id))continue;
                if(h.type.equals("artist")?artists++>=2:h.type.equals("album")?albums++>=3:tracks++>=4)continue;
                Object parsed=read.invoke(parser,dto(h).toString(),row);
                if(parsed!=null)out.add(parsed);
            }
            if(rows!=null)out.addAll(rows);
            return out;
        }catch(Exception ex){
            android.util.Log.w("CatalogSearch","Native search merge skipped",ex);
            return rows;
        }
    }
}
