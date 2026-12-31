package com.ymusic.lab;

import android.content.*;
import android.graphics.*;
import android.media.AudioTrack;
import android.os.SystemClock;
import android.view.View;
import java.nio.ByteBuffer;

/** A non-interactive layer bounded to the bottom of My Vibe. */
public final class SpectrumView extends View implements SharedPreferences.OnSharedPreferenceChangeListener {
    static final String[] STYLES={"Мягкая лента","Студийные столбцы","Неоновый контур","Пиксели","Россыпь точек"};
    // bands, gradient, layout, overlay, amount, glow, response
    private static final int[][] PRESETS={{72,2,0,2,32,34,72},{48,1,0,1,24,0,78},
        {80,3,1,2,40,82,82},{44,1,1,0,0,12,94},{56,2,0,0,0,44,58}};
    static void preset(SharedPreferences prefs,int style){
        int[] p=PRESETS[style];
        prefs.edit().putInt("spectrumStyle",style).putInt("spectrumBands",p[0])
            .putInt("spectrumGradient",p[1]).putInt("spectrumLayout",p[2])
            .putInt("spectrumOverlay",p[3]).putInt("spectrumOverlayAmount",p[4])
            .putInt("spectrumGlow",p[5]).putInt("spectrumResponse",p[6])
            .putBoolean("spectrumPeaks",true).apply();
    }
    private static volatile SpectrumView active;
    private static volatile long pauseUntil;
    static void playback(android.media.session.PlaybackState state){
        int s=state==null?-1:state.getState();
        boolean paused=s==android.media.session.PlaybackState.STATE_PAUSED
                ||s==android.media.session.PlaybackState.STATE_STOPPED
                ||s==android.media.session.PlaybackState.STATE_ERROR;
        // Ignore the tail of buffered writes on pause. A later real playing
        // track can resume even if the old session delivered PAUSED last.
        pauseUntil=paused?SystemClock.uptimeMillis()+350:0;
        SpectrumView v=active;
        if(paused&&v!=null){v.audioAt=0;v.postInvalidateOnAnimation();}
    }
    static void recolor(){SpectrumView v=active;if(v!=null)v.invalidate();}
    public static void audio(AudioTrack track,ByteBuffer buffer,int bytes){
        SpectrumView v=active;
        if(v==null||bytes<=0||track==null||buffer==null)return;
        long now=SystemClock.uptimeMillis();
        if(now<pauseUntil)return;
        try{
            if(track.getPlayState()!=AudioTrack.PLAYSTATE_PLAYING)return;
            if(v.fft.append(buffer,bytes,track.getAudioFormat(),track.getChannelCount(),track.getSampleRate())){
                v.audioAt=now;
                if(now>=v.nextWake){v.nextWake=now+120;v.postInvalidateOnAnimation();}
            }
        }catch(RuntimeException ignored){ /* Never interrupt playback on an incompatible output. */ }
    }
    private final SharedPreferences prefs;
    private SpectrumLevels fft;
    private volatile long audioAt;
    private volatile long nextWake;
    private float intensity;
    private boolean visible,enabled,preview,adjusting;
    private int navigationTop,controlsBottom;
    static void bounds(View owner,int end,int tabsTop){
        SpectrumView v=active;
        if(v==null || v.getRootView()!=owner.getRootView())return;
        if(v.controlsBottom!=end || v.navigationTop!=tabsTop){
            v.controlsBottom=end;
            v.navigationTop=tabsTop;
            v.invalidate();
        }
    }
    static void adjusting(boolean value){
        SpectrumView v=active;
        if(v!=null){v.adjusting=value&&v.audioAt==0;v.invalidate();}
    }
    @Override protected void onLayout(boolean changed,int left,int top,int right,int bottom){
        super.onLayout(changed,left,top,right,bottom);
        if(preview)return;
        navigationTop=WaveUi.waveBottom(this);
    }
    private final Paint brush=new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path crest=new Path(),shape=new Path(),tips=new Path();
    private final float[] xs=new float[120],ys=new float[120],tapers=new float[120];
    private final float[] scratch=new float[SpectrumLevels.MAX];
    private final int[] colors=new int[3];
    private int style,bands,gradient,layout,overlay,opacity,gain,response,dynamics,idle,glow,amount;
    private int previousColor,previousW,previousH;
    private boolean peaks,custom,edge;
    private int previousAlt;
    private final Paint shade=new Paint();
    private int shadeHeight;
    private float height,width,line,round,density;
    private long last;
    SpectrumView(Context c,SharedPreferences p,boolean sample){
        super(c);prefs=p;preview=sample;density=getResources().getDisplayMetrics().density;
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
        brush.setStrokeJoin(Paint.Join.ROUND);brush.setStrokeCap(Paint.Cap.ROUND);
        configure();
    }
    private int read(String key,int def){return prefs.getInt("spectrum"+key,def);}
    private void configure(){
        enabled=prefs.getBoolean("spectrumEnabled",false);
        edge=!preview&&prefs.getBoolean("spectrumEdge",false);
        if(enabled&&!preview&&fft==null)fft=new SpectrumLevels();
        style=read("Style",0);bands=read("Bands",72);gradient=read("Gradient",2);
        layout=read("Layout",0);overlay=read("Overlay",2);opacity=read("Opacity",81);
        gain=read("Gain",125);response=read("Response",72);dynamics=read("Dynamics",0);
        idle=read("Idle",0);glow=read("Glow",34);amount=read("OverlayAmount",32);
        height=read("Height",23)*.01f;width=read("Width",78)*.01f;
        line=read("LineWidth",2)*density;round=read("Round",5)*density;
        peaks=prefs.getBoolean("spectrumPeaks",true);custom=read("Colors",0)==1;
        float taper=read("Taper",52)*.01f;
        for(int i=0;i<bands;i++)tapers[i]=1-taper*(1-(float)Math.pow(Math.sin(Math.PI*(i+.5)/bands),.65));
        previousW=0;
        sync();
    }
    private void sync(){
        if(!preview&&visible&&enabled)active=this;
        else if(active==this)active=null;
        nextWake=0;invalidate();
    }
    @Override public void onVisibilityAggregated(boolean show){
        super.onVisibilityAggregated(show);visible=show;sync();
    }
    @Override protected void onAttachedToWindow(){
        super.onAttachedToWindow();prefs.registerOnSharedPreferenceChangeListener(this);configure();
    }
    @Override protected void onDetachedFromWindow(){
        visible=false;sync();prefs.unregisterOnSharedPreferenceChangeListener(this);super.onDetachedFromWindow();
    }
    public void onSharedPreferenceChanged(SharedPreferences p,String key){
        if(key==null||key.startsWith("spectrum")||key.equals("smart")||key.equals("color"))configure();
    }
    private void palette(int w,int h){
        int color=SmartTheme.spectrumColor(),alt=SmartTheme.secondAccent();
        if(w==previousW&&h==previousH&&color==previousColor&&alt==previousAlt)return;
        previousAlt=alt;
        previousW=w;previousH=h;previousColor=color;
        if(custom){
            colors[0]=read("Start",0xff8b5cf6);colors[1]=read("Mid",0xffc688ff);colors[2]=read("End",0xff22d3ee);
        }else if(alt!=0 && gradient!=0){
            colors[0]=color;colors[1]=CoverPalette.mix(color,alt,.5);colors[2]=alt;
        }else{
            colors[0]=CoverPalette.mix(color,Color.BLACK,.25);colors[1]=color;
            colors[2]=CoverPalette.mix(color,Color.WHITE,.17);
        }
        brush.setShader(gradient==0?null:new LinearGradient(0,gradient==2?0:h,gradient==1?0:w,0,colors,null,Shader.TileMode.CLAMP));
        brush.setColor(colors[custom?0:1]);
    }
    private void curve(float base,float scale){
        crest.rewind();crest.moveTo(0,base-ys[0]*scale);
        for(int i=1;i<bands;i++){
            float mid=(xs[i-1]+xs[i])*.5f;
            crest.quadTo(xs[i-1],base-ys[i-1]*scale,mid,base-(ys[i-1]+ys[i])*.5f*scale);
        }
        crest.quadTo(xs[bands-1],base-ys[bands-1]*scale,getWidth(),base-ys[bands-1]*scale);
    }
    private void trace(Canvas c,Path p,float thickness,float alpha){
        brush.setStyle(Paint.Style.STROKE);brush.setStrokeWidth(thickness);
        brush.setAlpha(Math.round(intensity*2.55f*alpha));c.drawPath(p,brush);
    }
    @Override protected void onDraw(Canvas c){
        nextWake=0;
        if(!enabled||opacity==0||getWidth()==0||getHeight()==0)return;
        long now=SystemClock.uptimeMillis();
        int w=getWidth(),h=Math.max(1,Math.round(getHeight()*(preview?1:height)));
        int bottom=preview||edge?getHeight():navigationTop;
        int extension=edge&&navigationTop>0?Math.max(0,bottom-navigationTop):0;
        h+=extension;
        if(bottom<1)return;
        if(!preview){
            int top=controlsBottom>0?controlsBottom+Math.round(8*density):getHeight()*3/4;
            h=Math.min(h,bottom-top);
            if(h<Math.round(4*density))return;
            c.clipRect(0,top,w,bottom);
        }
        float base=edge?bottom:bottom-Math.max(2,line*.5f),step=(float)w/bands;
        palette(w,h);
        boolean fresh=now>=pauseUntil&&audioAt>0&&now-audioAt<160;
        if(fresh)adjusting=false;
        boolean sample=preview||adjusting;
        long dt=last==0||now-last>100?16:Math.max(0,Math.min(40,now-last));
        boolean signal=sample||fft.update(bands,response,gain,dynamics,dt,fresh);
        last=now;
        if(!sample&&(fresh||signal)){nextWake=now+120;postInvalidateOnAnimation();}
        c.translate(0,bottom-h);
        base-=bottom-h;
        float fade=sample?1f:fft.visibility;
        fade=fade*fade*(3-2*fade);
        intensity=opacity*fade;
        if(idle==0 && fade<1){
            brush.setStyle(Paint.Style.FILL);brush.setAlpha(Math.round(opacity*.84f*(1-fade)));
            c.drawRect(0,base-line*.55f,w,base,brush);
        }
        if(!signal)return;
        float bar=Math.max(1,step*width),r=Math.min(round,bar*.5f);
        shape.rewind();tips.rewind();
        for(int i=0;i<bands;i++){
            int b=layout==1?Math.abs(2*i+1-bands):i;
            float x=xs[i]=step*(i+.5f),extent=h*.91f*tapers[i];
            float level=sample?Math.min(1,(float)(.45+.23*Math.sin(b*.33)+.14*Math.sin(b*.79))*gain/125):fft.levels[b];
            // Lift quiet signals out of the navigation area without a permanent pedestal.
            float length=ys[i]=length(extent,level,extension,h);
            if(style==0||style==2||length<1)continue;
            float l=x-bar*.5f,y=base-length;
            if(style==4)shape.addCircle(x,y,Math.min(bar*.45f,1.8f+length*.055f),Path.Direction.CW);
            else if(style==3){
                float seg=Math.max(2,h/18f);
                for(float off=0;off<length;off+=seg+2*density){
                    float size=Math.min(seg,length-off);
                    if(size>1)shape.addRoundRect(l,base-off-size,l+bar,base-off,r,r,Path.Direction.CW);
                }
            }else shape.addRoundRect(l,y,l+bar,base,r,r,Path.Direction.CW);
            if(peaks&&style!=4){
                float peak=base-length(extent,sample?Math.min(1,level+.09f):fft.peaks[b],extension,h);
                tips.addRoundRect(l,peak-3,l+bar,peak-1,1,1,Path.Direction.CW);
            }
        }
        boolean ribbon=style==0||style==2;
        if(ribbon||overlay==2)SpectrumLevels.smooth(ys,scratch,bands);
        if(overlay==1){
            brush.setAlpha(Math.round(intensity*amount*.013f));brush.setStrokeWidth(1);
            for(int i=1;i<=4;i++)c.drawLine(0,base*i/5,w,base*i/5,brush);
        }else if(overlay==2){curve(base,.58f);trace(c,crest,line*.7f,amount*.0056f);}
        if(ribbon)curve(base,1);
        // Two translucent contours approximate glow without an offscreen blur.
        if(glow>0){
            Path edge=ribbon?crest:shape;
            trace(c,edge,line+glow*.16f*density,glow*.0007f);
            trace(c,edge,line+glow*.07f*density,glow*.0014f);
        }
        if(style==0){shape.set(crest);shape.lineTo(w,base);shape.lineTo(0,base);shape.close();}
        brush.setStyle(Paint.Style.FILL);brush.setAlpha(Math.round(intensity*(style==0?1.07f:2.42f)));
        if(style!=2)c.drawPath(shape,brush);
        if(ribbon)trace(c,crest,line,.97f);else if(peaks)c.drawPath(tips,brush);
        shade.setAlpha(Math.round(255*fade));
        shadeTabs(c,h,bottom);
    }
    static float length(float extent,float level,int extension,int height){
        if(extension<=0)return extent*level;
        float reserved=Math.min(extension,height*.72f);
        float t=Math.min(1f,level/.18f);
        return (extent*(1-reserved/height)*level)+reserved*t*t*(3-2*t);
    }
    // Draw beneath the native tab icons. Keep the spectrum visible through the scrim.
    private void shadeTabs(Canvas c,int h,int bottom){
        if(!edge||navigationTop<=0||navigationTop>=bottom)return;
        int depth=bottom-navigationTop+Math.round(14*density);
        if(shadeHeight!=depth){
            shadeHeight=depth;
            shade.setShader(new LinearGradient(0,0,0,depth,new int[]{0,0xb0000000,0xc5000000},
                new float[]{0,.47f,1},Shader.TileMode.CLAMP));
        }
        c.translate(0,h-depth);
        c.drawRect(0,0,getWidth(),depth,shade);
    }
}
