package com.ymusic.lab;

// Mobile adaptation of Mornye Python 2.3.3, MIT, see assets/licenses/Mornye.txt.
import java.util.concurrent.*;
import java.util.regex.*;
import android.net.Uri;
import org.json.*;

public final class Mornye {
    private static String norm(String text){return text.toLowerCase(java.util.Locale.ROOT).replace('ё','е').trim();}
    public static String search(String title,String artist,int duration,java.util.function.BiFunction<String,Integer,String> http)throws Exception{
        Result result=find(title,artist,duration,http);
        return result==null||result.rank<2?null:result.text;
    }
    static final class Result {
        final String text,format,source;
        final int rank;
        Result(String raw,String name){
            text=raw;source=name;
            boolean xml=raw.contains("<tt")&&raw.contains("begin=");
            boolean lrc=Pattern.compile("(?m)^\\s*\\[\\d+:\\d+").matcher(raw).find();
            format=xml?"ttml":lrc?"lrc":"plain";
            rank=raw.trim().isEmpty()?0:xml&&Pattern.compile("<(?:\\w+:)?span[^>]*begin=").matcher(raw).find()||
                lrc&&Pattern.compile("<\\d+:\\d+[^>]*>[^\\n]*<\\d+:\\d+").matcher(raw).find()?3:xml||lrc?2:1;
        }
    }
    static String primaryArtist(String artist){
        return norm(artist).split(", | & | feat[.]? | ft[.]? ",2)[0].trim();
    }
    static boolean match(int length,double found){return length>0&&found>0&&Math.abs(found-length)<=4;}
    static Result find(String track,String artist,int duration,java.util.function.BiFunction<String,Integer,String> http)throws Exception{
        String name=Uri.encode(track), who=Uri.encode(artist);
        ExecutorService pool=Executors.newFixedThreadPool(3);
        CompletionService<Result> jobs=new ExecutorCompletionService<>(pool);
        jobs.submit(()->{
            String lead=primaryArtist(artist);
            String path="https://lrclib.net/api/search?track_name="+name+"&artist_name="+Uri.encode(lead);
            JSONArray matches=new JSONArray(http.apply(path,2500000));
            Result best=null;
            int bestScore=0;
            for(int i=0;i<matches.length();i++){
                JSONObject m=matches.getJSONObject(i);
                String performer=m.optString("artistName");
                boolean exact=norm(performer).equals(norm(artist));
                if(!norm(m.optString("trackName")).equals(norm(track)))continue;
                if(!exact&&(duration<=0||!primaryArtist(performer).equals(lead)))continue;
                if(duration>0&&!match(duration,m.optDouble("duration",0)))continue;
                String body=m.isNull("syncedLyrics")?"":m.optString("syncedLyrics");
                if(body.isEmpty()&&!m.isNull("plainLyrics"))body=m.optString("plainLyrics");
                Result r=new Result(body,"LRCLIB");
                int score=r.rank*2+(exact?1:0);
                if(r.rank>0&&score>bestScore){best=r;bestScore=score;}
            }
            return best;
        });
        if(duration>0){
            jobs.submit(()->{
                String url="https://unison.boidu.dev/lyrics?song="+name+"&artist="+who+"&duration="+duration;
                JSONObject m=new JSONObject(http.apply(url,2000000)).getJSONObject("data");
                if(!match(duration,m.optDouble("duration",0))||m.isNull("lyrics"))return null;
                return new Result(m.getString("lyrics"),"Unison");
            });
            jobs.submit(()->{
                String url="https://lrc.red/api/v1?track="+name+"&artist="+who+"&duration="+duration;
                JSONArray results=new JSONObject(http.apply(url,1500000)).getJSONArray("results");
                String found=null;double score=100;
                for(int i=0;i<results.length();i++){
                    JSONObject r=results.getJSONObject(i);
                    double d=r.optDouble("duration",0);
                    String u=r.optString("lyricsUrl");String host=Uri.parse(u).getHost();
                    if(!match(duration,d)||host==null||!(host.equals("lrc.red")||host.equals("binimum.org")||host.endsWith(".binimum.org")))continue;
                    double diff=Math.abs(duration-d)+("word".equals(r.optString("timing_type"))?0:10);
                    if(diff<score){score=diff;found=u;}
                }
                return found==null?null:new Result(http.apply(found,1900000),"BiniLyrics");
            });
        }
        Result best=null;
        try{
            long deadline=System.nanoTime()+TimeUnit.SECONDS.toNanos(14);
            for(int i=0;i<(duration>0?3:1);i++){
                Future<Result> f=jobs.poll(Math.max(0,deadline-System.nanoTime()),TimeUnit.NANOSECONDS);
                if(f==null)break;
                try{
                    Result r=f.get();
                    if(r!=null&&r.rank>0&&(best==null||r.rank>best.rank))best=r;
                    if(best!=null&&best.rank==3)break;
                }catch(ExecutionException ignored){}
            }
        }finally{pool.shutdownNow();}
        return best;
    }
}

