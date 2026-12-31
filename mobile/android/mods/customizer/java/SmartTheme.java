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
    private static CoverPalette[] extracted;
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
        applyStrength();
    }
    private static SharedPreferences prefs;
    private static ValueAnimator motion;
    private static int current = COLORS[0], destination = COLORS[0];
    private static java.util.function.IntConsumer palette;

    public static void attach(Activity activity) {
        View root = activity.getWindow().getDecorView();
        if (root == null) return;
        Lyrics.attach(activity);
        prefs = activity.getSharedPreferences("ymc.customizer.v1",0);
        WaveUi.refresh(root,prefs);
        View frame=activity.findViewById(0x7f0a01f0); // content_frame, below fragment content
        if (frame==null) frame=activity.findViewById(0x7f0a0327); // playlist and detail screens
        target = new WeakReference<>(frame!=null ? frame : root);
        night=dark(activity);
        if (motion != null) motion.cancel();
        tones=targetTones();
        current = destination = color(prefs);
        Customizer.installSettingsEntry(activity);
        publish();
    }

    static int lyricInk(){return night ? mix(current,Color.WHITE,22) : mix(current,Color.BLACK,54);}
    static boolean lyricDark(){return night;}

    public static float lyricsHeight(float width,float available,float spacing) {
        // Reserve the header, track information, seek bar, transport and insets.
        return Math.max(Math.min(width,240f),available-416f-spacing);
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
                    Bitmap art = data.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART);
                    if(art==null)art=data.getBitmap(MediaMetadata.METADATA_KEY_ART);
                    if(art==null)art=desc.getIconBitmap();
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
            final CoverPalette[] tone = photo == null ? null : extract(photo);
            main.postDelayed(() -> {
                if (generation.get()!=id) return;
                if (song.equals(title) && author.equals(artist)
                        && (photo==null)==(cover==null) && (photo==null || photo.sameAs(cover))) return;
                cover = photo;
                title = song;
                artist = author;
                extracted = tone;
                if(tone!=null) Log.i("YmcTheme","Neutral="+tone[3].neutral+" dark="+Integer.toHexString(tone[3].accent)+" background="+Integer.toHexString(tone[3].background));
                refresh();
                Customizer ui = menu.get();
                if (ui!=null) ui.trackChanged();
            }, photo==null ? 420 : 0);
        });
    }

    // Integrate each 48x48 cell. Sparse bright details must not get extra votes
    // just because they landed on a bilinear sample in a large pale cover.
    private static CoverPalette[] extract(Bitmap image) {
        int w=image.getWidth(),h=image.getHeight();
        int[] original=new int[w*h];
        image.getPixels(original,0,w,0,0,w,h);
        int[] pixels=CoverPalette.grid(original,w,h);
        CoverPalette.Sample sample=CoverPalette.extract(pixels);
        if(sample==null) return null;
        CoverPalette[] styles=new CoverPalette[6];
        for(int i=0;i<styles.length;i++) styles[i]=new CoverPalette(sample,i);
        return styles;
    }

    private static CoverPalette selected(SharedPreferences p) {
        if(!p.getBoolean("smart",false) || extracted==null) return null;
        int style=p.getInt("style",3);
        if(style==3) style=night ? 3 : 4;
        return extracted[style];
    }

    static boolean hasPalette() { return extracted!=null; }
    static int secondAccent(){
        return tones!=null&&tones[ALT]!=tones[WAVE]?tones[ALT]:0;
    }
    static int spectrumColor(){return tones!=null?tones[WAVE]:current;}
    static int searchColor(){return tones!=null?tones[TEXT]:current;}

    private static double strength(SharedPreferences p) {
        double t=p.getInt("strength",92)/100.;
        return t+t*t*(1-t);
    }

    static int color(SharedPreferences p) {
        CoverPalette c=selected(p);
        if(c==null) return COLORS[p.getInt("color",0)];
        return CoverPalette.mix(0xffa855f7,c.accent,strength(p));
    }

    public static void connect(java.util.function.IntConsumer state) {
        palette=state;
    }

    private static volatile float[] waveColors;
    private static final ThreadLocal<float[]> upload=new ThreadLocal<>();
    private static int playerBackground,revision;
    private static int[] tones;
    private static final int BG=0,END=1,PANEL=2,PLAYER=3,TEXT=4,SECONDARY=5,WAVE=6,ACCENT=7,ALT=8,DAY=9;

    private static int[] targetTones() {
        CoverPalette c=selected(prefs);
        if(c==null) return null;
        // The player and My Vibe request the night tokens even in day mode.
        int[] values=new int[2*DAY];
        fill(values,0,c.light ? extracted[3] : c);
        fill(values,DAY,c.light ? c : extracted[4]);
        return values;
    }

    private static void fill(int[] values,int offset,CoverPalette c) {
        double full=strength(prefs);
        double surface=c.faithfulSurface ? full : prefs.getInt("strength",92)/100.;
        values[offset+BG]=CoverPalette.mix(c.light ? 0xfff8f7fb : 0xff100c1b,c.background,surface);
        values[offset+END]=CoverPalette.mix(c.light ? 0xffeeecf5 : 0xff392057,c.end,full);
        values[offset+PANEL]=CoverPalette.mix(c.light ? Color.WHITE : 0xff1d1730,c.panel,surface);
        values[offset+PLAYER]=CoverPalette.mix(c.light ? Color.WHITE : 0xff1d1730,c.player,surface);
        values[offset+TEXT]=CoverPalette.mix(c.light ? 0xff17151a : 0xfff7f4ff,c.text,full);
        values[offset+SECONDARY]=CoverPalette.mix(c.light ? 0xff535059 : 0xffcdc2e0,c.secondary,full);
        values[offset+WAVE]=c.wave;
        values[offset+ALT]=prefs.getBoolean("dualAccent",false)?c.alternate:c.wave;
        values[offset+ACCENT]=CoverPalette.mix(0xffa855f7,c.accent,full);
    }

    private static void channels(float[] values,int index,int color) {
        values[index]=Color.red(color)/255f;
        values[index+1]=Color.green(color)/255f;
        values[index+2]=Color.blue(color)/255f;
    }

    static void updateArtworkColors() {
        if(tones==null) {
            waveColors=null;
            playerBackground=0;
            return;
        }
        playerBackground=tones[PLAYER];
        boolean background=prefs.getBoolean("waveBackground",true);
        boolean bright=background && CoverPalette.luminance(tones[BG])>=.56;
        float[] data=new float[12];
        channels(data,0,background ? tones[BG] : Color.BLACK);
        float visibility=prefs.getInt("waveVisibility",100)/100f;
        data[4]=Math.min(1f,(bright ? .28f : .38f)*visibility);
        data[5]=bright ? .233f : .108f;
        channels(data,6,background ? tones[END] : Color.BLACK);
        channels(data,9,tones[WAVE]);
        // Scale HSV saturation at fixed value without changing the hue.
        float saturation=prefs.getInt("waveSaturation",100)/100f;
        float peak=Math.max(data[9],Math.max(data[10],data[11]));
        float range=peak-Math.min(data[9],Math.min(data[10],data[11]));
        if (range>0 && saturation!=1f) {
            float scale=Math.min(saturation,peak/range);
            for (int i=9;i<12;i++) data[i]=peak-(peak-data[i])*scale;
        }
        waveColors=data;
    }

    public static void wave(int location,float[] original) {
        if(location<0 || original==null || original.length<18) return;
        float[] rgb=upload.get();
        if(rgb==null) {
            rgb=new float[30];
            upload.set(rgb);
        }
        float[] data=waveColors;
        if(data!=null) {
            // Native saturated colors flatten the desktop light mask. Feed the
            // procedural highlights a neutral floor just above its cutoff.
            java.util.Arrays.fill(rgb,0,18,data[5]+.045f);
            System.arraycopy(data,0,rgb,18,12);
        } else {
            System.arraycopy(original,0,rgb,0,18);
            rgb[22]=rgb[23]=0;
        }
        rgb[21]=WaveUi.waveOffset;
        android.opengl.GLES20.glUniform3fv(location,10,rgb,0);
    }

    private static void publish() {
        Customizer ui=menu.get();
        if(ui!=null)ui.tintLauncher();
        SpectrumView.recolor();
        updateArtworkColors();
        View frame=target.get();
        if (frame!=null && (frame.getId()==0x7f0a01f0 || frame.getId()==0x7f0a0327)) {
            if (tones==null && current==COLORS[0]) frame.setBackground(null);
            else frame.setBackgroundColor((int)(resolve(night ? 0x7f060157 : 0x7f060156,0)>>>32));
        }
        if (palette!=null) palette.accept(++revision);
    }

    static void applyStrength() {
        if (prefs==null) return;
        if (motion!=null) motion.cancel();
        tones=targetTones();
        current=destination=color(prefs);
        publish();
    }

    static void previewDuration() {
        if (prefs==null || extracted==null) return;
        int next=color(prefs);
        animate(current,next,true);
    }

    static void refresh() {
        View root = target.get();
        if (root==null || prefs==null) return;
        int next = color(prefs);
        if (next==destination && java.util.Arrays.equals(tones,targetTones())) { publish(); return; }
        animate(current,next);
    }

    private static void animate(int start,int next) {
        animate(start,next,false);
    }

    private static void animate(int start,int next,boolean preview) {
        destination=next;
        if (motion!=null) motion.cancel();
        int[] from=tones,to=targetTones();
        if(from==null || to==null) tones=to;
        else tones=from.clone();
        motion=preview?ValueAnimator.ofArgb(start,mix(next,Color.WHITE,28),next):ValueAnimator.ofArgb(start,next);
        motion.setDuration(prefs.getBoolean("smart",false) ? prefs.getInt("duration",22)*100L : 350);
        motion.addUpdateListener(a -> {
            current=(int)a.getAnimatedValue();
            if(from!=null && to!=null)
                for(int i=0;i<tones.length;i++){
                    float t=a.getAnimatedFraction();
                    int base=CoverPalette.mix(from[i],to[i],t);
                    tones[i]=preview && (i%DAY==ACCENT || i%DAY==WAVE)
                        ?mix(base,Color.WHITE,Math.round(28*4*t*(1-t))):base;
                }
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
    private static boolean drawingPlayer;

    public static void drawing(View owner) {
        drawingPlayer=false;
        for (View view=owner; view!=null; ) {
            if (view.getId()==0x7f0a0724) {
                drawingPlayer=true;
                return;
            }
            android.view.ViewParent parent=view.getParent();
            view=parent instanceof View ? (View)parent : null;
        }
    }
    public static long surface(long original,long size) {
        int argb=(int)(original>>>32);
        if ((int)original!=0) return original;
        View frame=target.get();
        if (frame==null || (frame.getId()!=0x7f0a01f0 && frame.getId()!=0x7f0a0327)) return original;
        float width=Float.intBitsToFloat((int)(size>>>32));
        float height=Float.intBitsToFloat((int)size);
        if (width<1 || Math.abs(frame.getWidth()-width)>1) return original;
        float dp=height/frame.getResources().getDisplayMetrics().density;
        int alpha=argb>>>24;
        // The player cap is a translucent 48dp toolbar including the status inset.
        if(drawingPlayer && playerBackground!=0 && dp>=48 && dp<=112 && alpha==224)
            return ((long)playerBackground)<<32;
        if (drawingPlayer && playerBackground!=0 && height==frame.getRootView().getHeight()
                && alpha==255 && argb!=(int)(resolve(night ? 0x7f060157 : 0x7f060156,0)>>>32))
            return ((long)playerBackground)<<32;
        if ((argb & 0xffffff)!=(night ? 0 : 0xffffff)) return original;
        if (!(dp>=20 && dp<=168 && alpha>=224 || height>=frame.getHeight()*.72f && alpha==255))
            return original;
        long base=resolve(night ? 0x7f060157 : 0x7f060156,original);
        return (base & 0x00ffffff00000000L) | (original & 0xff00000000000000L);
    }

    // My Vibe uses the night palette even in day mode. Keep native fades.
    public static long waveInk(long original) {
        if(tones==null || (int)original!=0) return original;
        return (original & 0xff00000000000000L) | ((long)(tones[TEXT]&0xffffff)<<32);
    }

    // Only the app's semantic UI resources enter this method. No bitmap or canvas hooks.
    public static long resolve(int resource,long original) {
        int accent=current;
        if(tones!=null) {
            switch(resource) {
                case 0x7f060156: return ((long)tones[DAY+BG])<<32;
                case 0x7f060157: return ((long)tones[BG])<<32;
                case 0x7f060158: return ((long)tones[DAY+PANEL])<<32;
                case 0x7f060159: return ((long)tones[PANEL])<<32;
                case 0x7f0603b4: case 0x7f060a38: return ((long)tones[DAY+TEXT])<<32;
                case 0x7f0603b6: case 0x7f060a39: return ((long)tones[TEXT])<<32;
                case 0x7f0603b1: case 0x7f0603b2:
                    int offset=resource==0x7f0603b1 ? DAY : 0;
                    return ((long)CoverPalette.ink(tones[offset+BG],4.5,tones[offset+ACCENT]))<<32;
                case 0x7f0603aa: case 0x7f0603ab:
                    int muted=tones[(resource==0x7f0603aa ? DAY : 0)+SECONDARY];
                    return ((long)(0x33000000 | (muted&0xffffff)))<<32;
                case 0x7f0603b8: case 0x7f0603be:
                    return ((long)(0xcc000000 | (tones[DAY+SECONDARY]&0xffffff)))<<32;
                case 0x7f0603bb: case 0x7f0603bf:
                    return ((long)(0xcc000000 | (tones[SECONDARY]&0xffffff)))<<32;
                case 0x7f0603ac: return ((long)tones[DAY+ACCENT])<<32;
                case 0x7f0603ad: return ((long)tones[ACCENT])<<32;
                case 0x7f060a3b: return ((long)tones[DAY+SECONDARY])<<32;
                case 0x7f060a3c: return ((long)tones[SECONDARY])<<32;
                case 0x7f060194: case 0x7f0603a8: case 0x7f0603ae: case 0x7f060a2e:
                    return ((long)tones[DAY+ACCENT])<<32;
                case 0x7f060197: case 0x7f0603a9: case 0x7f0603b0: case 0x7f060a2f:
                    return ((long)tones[ACCENT])<<32;
            }
        } else if (accent==COLORS[0]) return original;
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
