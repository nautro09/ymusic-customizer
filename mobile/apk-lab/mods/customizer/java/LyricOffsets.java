package com.ymusic.lab;

import android.content.SharedPreferences;

/** Adjust lyric time only. The inverse adjustment maps a lyric tap to media time. */
final class LyricOffsets {
    static final int LIMIT=10000;
    private final SharedPreferences storage;
    LyricOffsets(SharedPreferences storage){this.storage=storage;}
    static int limit(int ms){return Math.max(-LIMIT,Math.min(LIMIT,ms));}
    int read(String key){return key.isEmpty()?0:limit(storage.getInt(key,0));}
    void save(String key,int ms){
        if(key.isEmpty())return;
        SharedPreferences.Editor edit=storage.edit();
        if(ms==0)edit.remove(key);else edit.putInt(key,limit(ms));
        edit.apply();
    }
    static long seek(double start,int offset){
        return Math.max(0,Math.round(start*1000)-offset+35);
    }
}
