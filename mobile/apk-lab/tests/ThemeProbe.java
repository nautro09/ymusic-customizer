package com.ymusic.lab;

import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.media.MediaMetadata;
import android.os.Handler;
import android.os.Looper;
import java.lang.reflect.Proxy;

/** Standalone Android runtime smoke test. No network or player required. */
public class ThemeProbe {
    static Handler handler;
    static SharedPreferences settings;
    static final int[] photos={0xffff1010,0xff1030ff,0xff888888,0};
    static void send(int step) {
        MediaMetadata.Builder metadata=new MediaMetadata.Builder();
        if (photos[step]!=0) {
            Bitmap art=Bitmap.createBitmap(100,100,Bitmap.Config.ARGB_8888);
            art.eraseColor(photos[step]);
            metadata.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART,art);
        }
        SmartTheme.metadata(metadata.build());
        handler.postDelayed(() -> {
            int c=SmartTheme.color(settings);
            System.out.printf("step %d accent %08x%n",step,c);
            int red=(c>>16)&255, blue=c&255;
            if (step==0 ? red<=blue : step==1 ? blue<=red : c!=SmartTheme.COLORS[1])
                throw new AssertionError(step);
            if (step==3) System.exit(0);
            send(step+1);
        },900);
    }

    public static void main(String[] args) {
        Looper.prepareMainLooper();
        handler=new Handler(Looper.getMainLooper());
        settings=(SharedPreferences) Proxy.newProxyInstance(ThemeProbe.class.getClassLoader(),
            new Class[]{SharedPreferences.class}, (p,m,a) -> {
                if ("smart".equals(a[0])) return true;
                if ("color".equals(a[0])) return 1;
                return a[1];
            });
        send(0);
        Looper.loop();
    }
}
