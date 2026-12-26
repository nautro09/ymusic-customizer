package com.ymusic.lab;

import android.animation.ValueAnimator;
import android.app.Activity;
import android.content.SharedPreferences;
import android.graphics.*;
import android.media.MediaDescription;
import android.media.MediaMetadata;
import android.os.*;
import android.util.Log;
import android.view.View;
import java.lang.ref.WeakReference;
import java.util.concurrent.atomic.AtomicInteger;

/** MediaSession can publish metadata off the UI thread. Only publish the latest result. */
public final class SmartTheme {
    static final int[] COLORS = {0xffffff00,0xff85f5cc,0xff75caff,0xffba9bff,0xffff8cbb,0xffffad58};
    static Bitmap cover;
    static String title = "", artist = "";
    private static int extracted;
    private static final Handler main = new Handler(Looper.getMainLooper());
    private static final HandlerThread worker = new HandlerThread("CoverPalette");
    private static final AtomicInteger generation = new AtomicInteger();
    private static WeakReference<View> target = new WeakReference<>(null);
    static WeakReference<Customizer> menu = new WeakReference<>(null);
    private static boolean night;
    public static volatile java.util.function.Consumer<String> modeSwitch;
    private static final String[] MODES={"SYSTEM_DEFAULT","LIGHT","DARK"};

    static int mode(android.content.Context c) {
        String key=c.getSharedPreferences("Yandex_Music",0).getString("theme",MODES[0]);
        return MODES[1].equals(key) ? 1 : MODES[2].equals(key) ? 2 : 0;
    }

    static boolean dark(android.content.Context c) {
        int selected=mode(c);
        return selected==2 || (selected==0 &&
            (c.getResources().getConfiguration().uiMode & 48)==32);
    }

    static void changeMode(android.content.Context c,int index) {
        c.getSharedPreferences("Yandex_Music",0).edit().putString("theme",MODES[index]).apply();
        java.util.function.Consumer<String> update=modeSwitch;
        if (update!=null) update.accept(MODES[index]);
        else Log.w("YmcTheme","Theme state unavailable");
        night=dark(c);
        publish();
    }
    private static SharedPreferences prefs;
    private static ValueAnimator motion;
    private static int current = COLORS[0], destination = COLORS[0];
    private static java.util.function.IntConsumer palette;

    public static void attach(Activity activity) {
        View root = activity.getWindow().getDecorView();
        if (root == null) return;
        prefs = activity.getSharedPreferences("ymc.customizer.v1",0);
        View frame=activity.findViewById(0x7f0a01f0); // content_frame, below fragment content
        if (frame==null) frame=activity.findViewById(0x7f0a0327); // playlist and detail screens
        target = new WeakReference<>(frame!=null ? frame : root);
        night=dark(activity);
        if (motion != null) motion.cancel();
        current = destination = color(prefs);
        publish();
    }

    public static void metadata(MediaMetadata data) {
        int id = generation.incrementAndGet();
        synchronized (worker) {
            if (!worker.isAlive()) worker.start();
        }
        Handler queue = new Handler(worker.getLooper());
        queue.post(() -> {
            if (generation.get() != id) return;
            Bitmap image = null;
            String name = "", by = "";
            try {
                if (data != null) {
                    MediaDescription desc = data.getDescription();
                    if (desc.getTitle()!=null) name = desc.getTitle().toString();
                    if (desc.getSubtitle()!=null) by = desc.getSubtitle().toString();
                    Bitmap art = desc.getIconBitmap();
                    if (art != null && !art.isRecycled()) {
                        float scale = Math.min(1f, 480f / Math.max(art.getWidth(),art.getHeight()));
                        Bitmap small = Bitmap.createScaledBitmap(art,Math.max(1,Math.round(scale*art.getWidth())),
                            Math.max(1,Math.round(scale*art.getHeight())),true);
                        image = small.copy(Bitmap.Config.ARGB_8888,false);
                    }
                }
            } catch (RuntimeException e) { Log.w("YmcTheme","Cover unavailable"); }
            final Bitmap photo = image;
            final String song = name, author = by;
            final int tone = photo == null ? 0 : extract(photo);
            main.postDelayed(() -> {
                if (generation.get()!=id) return;
                Log.i("YmcTheme","Cover=" + (photo!=null) + " palette=" + Integer.toHexString(tone));
                if (tone==extracted && song.equals(title) && author.equals(artist)
                        && (photo==null)==(cover==null) && (photo==null || photo.sameAs(cover))) return;
                cover = photo;
                title = song;
                artist = author;
                extracted = tone;
                refresh();
                Customizer ui = menu.get();
                if (ui!=null) ui.trackChanged();
            }, photo==null ? 420 : 0);
        });
    }

    // Desktop hue scoring with a 6x6 coverage mask to discount small logos.
    private static int extract(Bitmap photo) {
        Bitmap grid = Bitmap.createScaledBitmap(photo,60,60,true);
        int[] pixels = new int[3600];
        grid.getPixels(pixels,0,60,0,0,60,60);
        float[] scores = new float[36], r = new float[36], g = new float[36], b = new float[36];
        long[] cells = new long[36];
        float[] hsv = new float[3];
        for (int i=0;i<pixels.length;i++) {
            int c = pixels[i];
            if (Color.alpha(c)<140) continue;
            Color.colorToHSV(c,hsv);
            float chroma = hsv[1]*hsv[2], offset = 2*hsv[2]-chroma-1;
            if (chroma < .06f+.08f*offset*offset) continue;
            int x = i%60, y = i/60, h = Math.round(hsv[0]/10)%36;
            float w = chroma*(.5f+hsv[1])*(.5f+chroma);
            if (x<10 || x>=50 || y<10 || y>=50) w *= 1.65f;
            cells[h] |= 1L << (x/10+y/10*6);
            scores[h]+=w;
            r[h]+=w*Color.red(c);
            g[h]+=w*Color.green(c);
            b[h]+=w*Color.blue(c);
        }
        int best = 0;
        float max = 0;
        for (int i=0;i<36;i++) {
            float score = scores[i]*(.25f+Long.bitCount(cells[i])/36f);
            if (score>max) { best=i; max=score; }
        }
        if (max==0) return 0;
        float w=scores[best];
        return Color.rgb((int)(r[best]/w),(int)(g[best]/w),(int)(b[best]/w));
    }

    static int color(SharedPreferences p) {
        int manual = COLORS[p.getInt("color",0)];
        if (!p.getBoolean("smart",false) || extracted==0) return manual;
        float[] hsv = new float[3];
        Color.colorToHSV(extracted,hsv);
        int style = p.getInt("style",0);
        hsv[1] = Math.min(style==1 ? .32f : style==2 ? .82f : .58f, Math.max(.22f,hsv[1]));
        hsv[2] = 1;
        int accent = Color.HSVToColor(hsv);
        while (Color.luminance(accent)<.43 && hsv[1]>.05f) {
            hsv[1]-=.04f;
            accent=Color.HSVToColor(hsv);
        }
        return (int)new android.animation.ArgbEvaluator().evaluate(p.getInt("strength",92)/100f,0xffffffff,accent);
    }

    public static void connect(java.util.function.IntConsumer state) {
        palette=state;
    }

    private static void publish() {
        View frame=target.get();
        if (frame!=null && (frame.getId()==0x7f0a01f0 || frame.getId()==0x7f0a0327)) {
            if (current==COLORS[0]) frame.setBackground(null);
            else frame.setBackgroundColor((int)(resolve(night ? 0x7f060157 : 0x7f060156,0)>>>32));
        }
        if (palette!=null) palette.accept(current);
    }

    static void refresh() {
        View root = target.get();
        if (root==null || prefs==null) return;
        int next = color(prefs);
        if (next==destination) return;
        destination=next;
        if (motion!=null) motion.cancel();
        motion=ValueAnimator.ofArgb(current,next);
        motion.setDuration(prefs.getBoolean("smart",false) ? prefs.getInt("duration",22)*100L : 350);
        motion.addUpdateListener(a -> {
            current=(int)a.getAnimatedValue();
            publish();
        });
        motion.start();
    }

    private static int mix(int base,int accent,int percent) {
        int keep=100-percent;
        return Color.rgb((Color.red(base)*keep+Color.red(accent)*percent)/100,
            (Color.green(base)*keep+Color.green(accent)*percent)/100,
            (Color.blue(base)*keep+Color.blue(accent)*percent)/100);
    }

    // Some app bars use a translucent neutral rectangle rather than a theme token.
    // Scope overrides to full-width bars and page backgrounds in music windows.
    public static long surface(long original,long size) {
        int argb=(int)(original>>>32);
        if ((int)original!=0 || (argb & 0xffffff)!=(night ? 0 : 0xffffff)) return original;
        View frame=target.get();
        if (frame==null || (frame.getId()!=0x7f0a01f0 && frame.getId()!=0x7f0a0327)) return original;
        float width=Float.intBitsToFloat((int)(size>>>32));
        float height=Float.intBitsToFloat((int)size);
        if (width<1 || Math.abs(frame.getWidth()-width)>1) return original;
        float dp=height/frame.getResources().getDisplayMetrics().density;
        int alpha=argb>>>24;
        if (!(dp>=20 && dp<=168 && alpha>=224 || height>=frame.getHeight()*.72f && alpha==255))
            return original;
        long base=resolve(night ? 0x7f060157 : 0x7f060156,original);
        return (base & 0x00ffffff00000000L) | (original & 0xff00000000000000L);
    }

    // Only the app's semantic UI resources enter this method. No bitmap or canvas hooks.
    public static long resolve(int resource,long original) {
        int accent=current;
        if (accent==COLORS[0]) return original;
        int color;
        switch (resource) {
            case 0x7f060156: color=mix(Color.WHITE,accent,24); break; // bg_primary_day
            case 0x7f060157: color=mix(Color.BLACK,accent,12); break;
            case 0x7f060158: color=mix(0xfff6f5f3,accent,40); break;
            case 0x7f060159: color=mix(0xff141414,accent,21); break;
            case 0x7f060194: case 0x7f060197: // primary button
            case 0x7f0603a9: case 0x7f0603b0: case 0x7f060a2f:
                color=accent; break;
            case 0x7f060198: case 0x7f060199:
                color=mix(accent,Color.WHITE,36); break;
            case 0x7f0603a8: case 0x7f0603ae: case 0x7f060a2e: // day icons and links
                color=mix(Color.BLACK,accent,45); break;
            case 0x7f0603b4: color=mix(Color.BLACK,accent,24); break;
            case 0x7f0603b6: color=mix(Color.WHITE,accent,40); break;
            default: return original;
        }
        return ((long)color)<<32;
    }
}
