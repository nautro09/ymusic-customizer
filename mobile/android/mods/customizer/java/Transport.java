package com.ymusic.lab;

/** Vertical position of the transport row in the player viewport, in pixels. */
final class Transport {
    private boolean lyrics,initialized;
    boolean moving;
    private int bottom,from;
    private long started;

    static int lyricBottom(int height,int system,float density,int base,int nativeEnd,boolean clean){
        int padding=Math.max(Math.round(52*density),system+Math.round(24*density));
        int limit=height-padding;
        // The native wave row may disappear and reappear during a lyrics toggle.
        // When hidden, its transient size must not affect the final position.
        return Math.max(base,clean?limit:Math.min(limit,nativeEnd));
    }

    int frame(boolean show,int target,long now){
        if(initialized && lyrics!=show){
            from=bottom;
            started=now;
            moving=from!=target;
        }
        initialized=true;
        lyrics=show;
        if(moving && now-started>=330)moving=false;
        if(!moving)return bottom=target;
        float remaining=1f-(now-started)/330f;
        return bottom=target+Math.round((from-target)*remaining*remaining*remaining);
    }
}
