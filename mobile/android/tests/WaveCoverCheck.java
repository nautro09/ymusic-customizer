package com.ymusic.lab;

import java.lang.reflect.Proxy;
import java.util.Collections;

/** Reuse the same Compose node across a title-only track and a portrait. */
public final class WaveCoverCheck {
    static int scale,shift;
    static String slot;
    static void pref(String key,int value)throws Exception{
        java.lang.reflect.Field field=WaveUi.class.getDeclaredField(key);
        field.setAccessible(true);
        field.setInt(null,value);
    }
    public static void main(String[] args)throws Exception{
        WaveUi.Node node=(WaveUi.Node)Proxy.newProxyInstance(WaveUi.class.getClassLoader(),
            new Class[]{WaveUi.Node.class},(n,m,a)->{
                switch(m.getName()){
                    case "hashCode":return System.identityHashCode(n);
                    case "equals":return n==a[0];
                    case "o":return Collections.emptyList();
                    case "ymcSlot":return slot;
                    case "ymcWidth":case "ymcHeight":return 252;
                    case "ymcShift":shift=(int)a[0];return null;
                    case "ymcArt":scale=(int)a[0];return null;
                    default:throw new AssertionError(m);
                }
            });
        java.lang.reflect.Method scan=WaveUi.class.getDeclaredMethod("covers",WaveUi.Node.class,int.class);
        scan.setAccessible(true);
        pref("coverScale",145);
        pref("coverLift",42);
        slot="ymcSoloCover";
        scan.invoke(null,node,1080);
        if(scale!=145||shift!=-99)throw new AssertionError("bottom anchor");
        slot=null;
        scan.invoke(null,node,1080);
        if(scale!=0||shift!=0)throw new AssertionError("portrait");
        slot="ymcSoloCover";
        scan.invoke(null,node,360);
        if(scale!=121)throw new AssertionError("width limit");
        pref("coverScale",0);
        scan.invoke(null,node,360);
        if(scale!=0||shift!=0)throw new AssertionError("disabled");
        System.out.println("WaveCoverCheck OK");
    }
}
