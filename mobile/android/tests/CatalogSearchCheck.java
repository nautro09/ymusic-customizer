package com.ymusic.lab;

import java.util.*;

public final class CatalogSearchCheck {
    private static Catalog.Entry record(String id,String title,String artist,String album){
        Catalog.Entry e=new Catalog.Entry(id);
        e.title=title;e.artist=artist;e.album=album;e.artistId="1"+artist.length();e.albumId="2"+album.length();return e;
    }
    public static void main(String[] args)throws Exception{
        List<Catalog.Entry> db=Arrays.asList(record("10","Заря","Орбита","Утро"),
            record("11","Свет","Орбита","Утро"),record("12","Свет","Квартет","Вечер"));
        List<CatalogSearch.Hit> hits=CatalogSearch.matches(db,"ОРБИТА");
        if(hits.size()!=4||!hits.get(0).type.equals("artist")||!hits.get(1).type.equals("album"))throw new AssertionError("grouping");
        if(CatalogSearch.matches(db,"Свет Орбита").size()!=1)throw new AssertionError("artist disambiguation");
        if(CatalogSearch.matches(db,"!").size()!=0)throw new AssertionError("empty");
        if(!WaveUi.titleMatch("орбита — свет","свет","орбита")
            ||WaveUi.titleMatch("квартет — свет","свет","орбита"))throw new AssertionError("wave");
        if(!CatalogSearch.matches(db,"Утро").get(0).id.equals("24"))throw new AssertionError("album id");
        java.io.ByteArrayOutputStream bytes=new java.io.ByteArrayOutputStream();
        Catalog catalog=new Catalog();
        db.get(0).position=100002;
        catalog.entries.put("10",db.get(0));
        catalog.write(new java.io.DataOutputStream(bytes));
        Catalog.Entry cached=Catalog.read(new java.io.DataInputStream(new java.io.ByteArrayInputStream(bytes.toByteArray()))).entries.get("10");
        if(cached.position!=100002||!cached.artistId.equals("16")||!cached.albumId.equals("24"))throw new AssertionError("cache");
        WaveUiTest title=new WaveUiTest(null,"Свет");
        WaveUiTest artist=new WaveUiTest(null,"Квартет");
        WaveUiTest row=new WaveUiTest(null,null,title,artist);
        java.lang.reflect.Method scan=WaveUi.class.getDeclaredMethod("artistIn",WaveUi.Node.class,String.class,int.class);
        scan.setAccessible(true);
        if((Boolean)scan.invoke(null,row,"орбита",3)||!(Boolean)scan.invoke(null,row,"квартет",3))
            throw new AssertionError("different artists");
        WaveUiTest album=new WaveUiTest(null,null,title,new WaveUiTest(null,"Квартет · 2026 · сингл"));
        if((Boolean)scan.invoke(null,album,"квартет",3))throw new AssertionError("album marked as track");
        System.out.println("CatalogSearchCheck OK");
    }
}
