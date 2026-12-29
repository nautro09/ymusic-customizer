package com.ymusic.check;

import android.app.Instrumentation;
import android.content.Intent;
import android.media.MediaMetadata;
import android.os.Bundle;
import java.lang.reflect.*;
import java.util.Map;

/** Android catalog integration test. No playback and no changes to user preferences. */
public final class EditionSourceCheck extends Instrumentation {
    public void onCreate(Bundle args){start();}
    static Object field(Object o,Class<?> c,String key)throws Exception{
        Field f=c.getDeclaredField(key);f.setAccessible(true);return f.get(o);
    }
    public void onStart(){
        Bundle result=new Bundle();
        try{
            Intent intent=getTargetContext().getPackageManager().getLaunchIntentForPackage("ru.yandex.music");
            startActivitySync(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            waitForIdleSync();
            ClassLoader loader=getTargetContext().getClassLoader();
            Class<?> fc=loader.loadClass("com.ymusic.lab.FckCensor"), catalog=loader.loadClass("com.ymusic.lab.Catalog");
            Method parse=catalog.getDeclaredMethod("parse",String.class);parse.setAccessible(true);
            Object fixture=parse.invoke(null,"{'sources':[{'tracksStorages':[{'tracks':{'43':{}},'trackIds':[42,{'id':43}]}]},{'supportedVersions':['>=3.0'],'tracksStorages':[{'trackIds':[55]}]}]}");
            if(((Map<?,?>)field(fixture,catalog,"entries")).size()!=2)throw new AssertionError("versions");
            Map<?,?> entries=null;
            for(int i=0;i<180;i++){
                entries=(Map<?,?>)field(field(null,fc,"db"),catalog,"entries");
                if(!entries.isEmpty())break;
                Thread.sleep(100);
            }
            if(entries.isEmpty())throw new AssertionError("Catalog missing");
            String id=(String)entries.keySet().iterator().next();
            Method remember=fc.getMethod("remember",String.class,String.class,String.class,String.class);
            Method prepared=fc.getMethod("prepared",String.class);
            Method metadata=fc.getMethod("metadata",MediaMetadata.class);
            Method name=fc.getMethod("menuName");
            remember.invoke(null,id,"Sample","Tester",null);
            prepared.invoke(null,id+":50");
            prepared.invoke(null,"9999999999999");
            metadata.invoke(null,new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE,"Sample")
                    .putString(MediaMetadata.METADATA_KEY_ARTIST,"Tester").putString(MediaMetadata.METADATA_KEY_MEDIA_ID,"129").build());
            waitForIdleSync();
            if(!"ymc_fc_match".equals(name.invoke(null)))throw new AssertionError("Incorrect match");
            remember.invoke(null,"9999999999999","Sample","Tester",null);
            if(!"ymc_fc".equals(name.invoke(null)))throw new AssertionError("Ambiguous match");
            result.putString("result","PASS catalog="+entries.size()+"; versions, ID, preload, ambiguity");
            finish(-1,result);
        }catch(Throwable failure){
            result.putString("result",android.util.Log.getStackTraceString(failure));
            finish(0,result);
        }
    }
}
