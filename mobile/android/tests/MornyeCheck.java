package com.ymusic.lab;

import org.json.JSONObject;

/** Android-only fixture: no network or user media. */
public final class MornyeCheck {
    public static void main(String[] args)throws Exception {
        LyricCheck.main(args);
        if(!"430125".equals(LyricSources.order("43012")))throw new AssertionError("Migration");
        org.json.JSONArray catalog=new org.json.JSONArray();
        for(long id:new long[]{1,2,1773401684L,1786046764L,1773401684L}){
            catalog.put(new JSONObject().put("trackId",id).put("trackName","P*RNSTAR")
                    .put("artistName",id==1?"Other":"Nessa Barrett")
                    .put("trackTimeMillis",id==2?190000:149440));
        }
        long[] editions=LyricSources.editions(catalog,"P*RNSTAR","Nessa Barrett",149);
        if(!java.util.Arrays.equals(editions,new long[]{1773401684L,1786046764L}))
            throw new AssertionError("Edition matching");
        LyricSheet pax=LyricSources.paxsenix("{'content':[{'timestamp':1000,'text':["+
            "{'text':'Ка','timestamp':1000},{'text':'пель','part':true,'timestamp':1250},"+
            "{'text':'здесь','timestamp':1800,'duration':550}]},{'timestamp':4000,'text':'Next'}]}",120);
        if(pax.rank!=3||!pax.lines.get(0).words.get(0).text.equals("Капель")
                ||pax.lines.get(0).words.size()!=2||Math.abs(pax.lines.get(0).lastCue()-2.35)>.001)
            throw new AssertionError("Paxsenix syllables");
        LyricSheet repeated=LyricSources.paxsenix("[{'timestamp':0,'text':'one'},{'timestamp':0,'text':'two'},{'timestamp':0,'text':'three'}]",120);
        if(repeated.rank!=1 || repeated.lines.size()!=3)throw new AssertionError("Repeated timestamps");
        LyricSheet nested=LyricSources.paxsenix("[{'timestamp':0,'text':[{'timestamp':1000,'text':'one'}]},"
                +"{'timestamp':0,'text':[{'timestamp':3500,'text':'two'}]},{'text':[{'timestamp':5000,'text':'three'}]}]",120);
        if(nested.rank!=2 || nested.lines.size()!=3 || nested.lines.get(1).start!=3.5)throw new AssertionError("Nested timestamps");
        if(LyricSources.paxsenix("[{'text':'only','timestamp':1000}]",120).rank!=0)throw new AssertionError("Fragment");
        String ttml="<tt xmlns='http://www.w3.org/ns/ttml'><body><p begin='1s' end='4s'>"
                +"<span begin='1s' end='2s'>Мягкий </span><span begin='2s' end='4s'>свет</span></p></body></tt>";
        String raw=Mornye.search("Sample","Tester",120,(url,limit)->{
            if(url.startsWith("https://lrclib.net/"))return "[{\"trackName\":\"Sample\",\"artistName\":\"Tester\",\"duration\":120,\"syncedLyrics\":\"[00:02.00]Строка\"}]";
            if(url.startsWith("https://unison.boidu.dev/"))return "{\"data\":{\"duration\":120,\"lyrics\":"+JSONObject.quote(ttml)+"}}";
            return "{\"results\":[]}";
        });
        if(!ttml.equals(raw)||LyricSheet.parse("Mornye",raw).rank!=3)throw new AssertionError();
        String rejected=Mornye.search("Sample","Tester",120,(url,limit)->{
            if(url.startsWith("https://lrclib.net/"))return "[]";
            if(url.startsWith("https://unison.boidu.dev/"))return "{\"data\":{\"duration\":135,\"lyrics\":"+JSONObject.quote(ttml)+"}}";
            if(url.startsWith("https://lrc.red/api/"))return "{\"results\":[{\"duration\":120,\"lyricsUrl\":\"https://invalid.invalid/text\"}]}";
            throw new AssertionError();
        });
        if(rejected!=null)throw new AssertionError();
        System.out.println("MornyeCheck OK");
    }
}
