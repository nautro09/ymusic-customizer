package com.ymusic.lab;

import android.content.SharedPreferences;
import java.lang.reflect.Proxy;
import java.util.HashMap;
import java.util.Map;

/** Recreate the offset reader against the same settings, without accessing a user's library. */
public final class OffsetCheck {
    static void check(boolean value){if(!value)throw new AssertionError();}
    static SharedPreferences prefs(Map<String,Integer> data){
        return (SharedPreferences)Proxy.newProxyInstance(OffsetCheck.class.getClassLoader(),
            new Class<?>[]{SharedPreferences.class,SharedPreferences.Editor.class},(p,m,a)->{
                switch(m.getName()){
                    case "getInt": return data.getOrDefault(a[0],(Integer)a[1]);
                    case "edit": return p;
                    case "putInt": data.put((String)a[0],(Integer)a[1]);return p;
                    case "remove": data.remove(a[0]);return p;
                    case "apply": return null;
                    default: throw new AssertionError(m.getName());
                }
            });
    }
    public static void main(String[] args){
        Map<String,Integer> storage=new HashMap<>();
        LyricOffsets first=new LyricOffsets(prefs(storage));
        String a=LyricTiming.trackKey("11","One","Artist","Album",120);
        String b=LyricTiming.trackKey("12","One","Artist","Album",120);
        first.save(a,100);
        check(first.read(b)==0);
        first.save(b,-350);
        LyricOffsets next=new LyricOffsets(prefs(storage));
        check(next.read(a)==100&&next.read(b)==-350);
        check(LyricOffsets.seek(5,next.read(a))==4935&&LyricOffsets.seek(5,next.read(b))==5385);
        check(LyricOffsets.seek(0,100)==0);
        next.save(a,0);
        check(!storage.containsKey(a)&&next.read(a)==0&&next.read(b)==-350);
        next.save(b,20000);check(next.read(b)==10000);
        next.save(b,-20000);check(next.read(b)==-10000);
        System.out.println("OffsetCheck OK");
    }
}
