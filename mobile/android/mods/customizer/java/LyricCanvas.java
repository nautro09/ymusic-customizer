package com.ymusic.lab;

import android.graphics.*;
import android.media.session.MediaController;
import android.os.SystemClock;
import android.view.*;
import java.util.*;
import static com.ymusic.lab.LyricTiming.*;

/** Draw only visible lines. Geometry is measured once per sheet and text size. */
final class LyricCanvas {
    int top,bottom;
    float chrome=1;
    boolean blurInactive=true;
    private VelocityTracker tracker;
    private float fling;
    private final List<EdgeLayer> layers=new ArrayList<>();
    // Record glyphs only. The video/background never enters the blur input.
    @android.annotation.TargetApi(31)
    private static final class EdgeLayer {
        final RenderNode node=new RenderNode("Lyric edge");
        int radius;
        Canvas begin(int w,float y,float h,int blur){
            int pad=blur*3;
            int start=(int)y-pad,end=(int)Math.ceil(y+h)+pad;
            node.setPosition(0,start,w,end);
            if(radius!=blur){
                node.setRenderEffect(RenderEffect.createBlurEffect(blur,blur,Shader.TileMode.DECAL));
                radius=blur;
            }
            Canvas layer=node.beginRecording();
            layer.translate(0,-start);
            return layer;
        }
        void end(Canvas out){node.endRecording();out.drawRenderNode(node);}
    }
    private static final class Glyph {
        Word word;float x,y,width;
    }
    private static final class Row {
        List<Glyph> glyphs=new ArrayList<>();
        float y,height;
    }
    private LinearGradient emphasis,regular,duo;
    private Shader duoWipe;
    private int second,gradientWidth;
    private int family=-1,weight=-1;
    private float velocity;
    static Typeface face(android.content.Context ctx,int family,int weight){
        if(family==3&&android.os.Build.VERSION.SDK_INT>=26){
            int id=ctx.getResources().getIdentifier(weight==0?"ys_text_medium":"ys_text_bold","font",ctx.getPackageName());
            if(id!=0){
                Typeface font=ctx.getResources().getFont(id);
                return weight==2&&android.os.Build.VERSION.SDK_INT>=28?Typeface.create(font,780,false):font;
            }
        }
        String name=family==1?"sans-serif-condensed":family==2?"serif":"sans-serif";
        if(android.os.Build.VERSION.SDK_INT>=28)
            return Typeface.create(Typeface.create(name,Typeface.NORMAL),weight==0?500:weight==1?700:900,false);
        return Typeface.create(name,weight==0?Typeface.NORMAL:Typeface.BOLD);
    }
    private final Matrix transform=new Matrix();
    private int gradientInk,accent,base;
    private final float[] hsv=new float[3];
    private int previous=-1;
    private boolean wasGap;
    private long changed;
    private static float smooth(double x){
        float t=clamp(x);return t*t*(3-2*t);
    }
    private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.SUBPIXEL_TEXT_FLAG);
    private final List<Row> rows=new ArrayList<>();
    private LyricSheet sheet;
    private int width,active=-1;
    private float size,scroll,down,origin;
    private boolean pressed,moved;
    private long manual,last;
    void follow(){manual=0;fling=0;pressed=false;}
    void stop(){
        pressed=false;manual=0;last=0;previous=-1;wasGap=false;velocity=fling=0;
        if(tracker!=null){tracker.recycle();tracker=null;}
    }
    private void layout(View view,LyricSheet data,int w,float font){
        sheet=data;width=w;size=font;rows.clear();active=-1;stop();
        paint.setTypeface(face(view.getContext(),family,weight));
        paint.setTextSize(size);paint.setTextScaleX(1);
        float gap=paint.measureText(" "),y=0,left=w*.085f,right=w-left;
        for(Line line:data.lines){
            Row row=new Row();row.y=y;
            float x=left;
            for(Word word:line.words){
                Glyph g=new Glyph();g.word=word;g.width=paint.measureText(word.text);
                if(x>left&&x+g.width>right){x=left;y+=size*1.14f;}
                g.x=x;g.y=y+size;row.glyphs.add(g);
                x+=g.width+gap;
            }
            y+=size*1.14f;row.height=y-row.y;rows.add(row);y+=size*.84f;
        }
    }
    private static float clamp(double x){return (float)Math.max(0,Math.min(1,x));}
    private static float middle(Row r){return r.y+r.height*.5f;}
    private final Paint pausePaint=new Paint(Paint.ANTI_ALIAS_FLAG);
    private void pause(Canvas c,double elapsed,double left,boolean intro,float y,int ink){
        float fade=Math.min(smooth(elapsed/.32),smooth(left/.24));
        pausePaint.setColor(ink);
        if(intro&&left<=3){
            pausePaint.setAlpha(Math.round(255*fade));
            pausePaint.setTextSize(size*1.35f);
            pausePaint.setTypeface(Typeface.DEFAULT_BOLD);
            pausePaint.setTextAlign(Paint.Align.CENTER);
            c.drawText(Integer.toString((int)Math.ceil(left)),width*.5f,y+size*.46f,pausePaint);
            return;
        }
        for(int i=0;i<3;i++){
            double phase=(elapsed+1.4-i*.16)%1.4;
            float beat=intro?(float)Math.pow(Math.sin(Math.PI*Math.min(1,phase/.73)),2):smooth(3*elapsed/(elapsed+left)-i);
            pausePaint.setAlpha(Math.round(255*fade*(.36f+.64f*beat)));
            c.drawCircle(width*.085f+size*(.19f+.62f*i),y-(intro?.32f*size*beat:0),size*.18f,pausePaint);
        }
    }
    void render(View v,Canvas c,LyricSheet data,double time,boolean playing,int ink,boolean glow,Set<Word> keywords,int fontId,int percent,int bold,boolean dots){
        float font=Math.min(v.getWidth()*.076f,29*v.getResources().getDisplayMetrics().scaledDensity)*percent/100f;
        if(sheet!=data||width!=v.getWidth()||font!=size||family!=fontId||weight!=bold){
            family=fontId;weight=bold;
            layout(v,data,v.getWidth(),font);
        }
        if(rows.isEmpty())return;
        long now=SystemClock.uptimeMillis();
        int lo=0,hi=rows.size();
        while(lo<hi){int m=(lo+hi)/2;if(data.lines.get(m).start<=time)lo=m+1;else hi=m;}
        int index=Math.max(0,lo-1);
        float height=bottom-top,target=middle(rows.get(index));
        boolean intro=lo==0;
        double from=intro?0:data.lines.get(index).lastCue();
        double to=lo<rows.size()?data.lines.get(lo).start:0;
        boolean gap=(intro||dots)&&LyricTiming.pauseAt(time,from,to,intro);
        float indicator=intro?-size*1.15f:rows.get(index).y+rows.get(index).height+size*.42f;
        if(gap)target=indicator;
        if(!pressed&&fling!=0){
            float dt=Math.min(48,now-last)*.001f;
            float decay=(float)Math.exp(-5.4f*dt);
            float limit=middle(rows.get(rows.size()-1));
            scroll=Math.max(0,Math.min(limit,scroll+fling*(1-decay)/5.4f));
            fling*=decay;
            if(scroll<=0||scroll>=limit||Math.abs(fling)<size*.12f)fling=0;
            manual=now+3000;
            if(fling==0)v.postInvalidateDelayed(3020);
        }
        if(!pressed&&now>=manual){
            // Exact critically damped integration preserves velocity across fast lines.
            if(last==0||Math.abs(index-active)>2){scroll=target;velocity=0;}
            double dt=Math.min(64,now-last)*.001,omega=13.0;
            double error=scroll-target,k=velocity+omega*error,decay=Math.exp(-omega*dt);
            scroll=(float)(target+(error+k*dt)*decay);
            velocity=(float)((velocity-omega*k*dt)*decay);
            if(Math.abs(target-scroll)<.35f&&Math.abs(velocity)<5){scroll=target;velocity=0;}
        }
        if(index!=active || wasGap&&!gap){
            // After a rest the outgoing row is already dim. Never bring it back into focus.
            previous=wasGap?-1:active;changed=now;
        }
        active=index;last=now;wasGap=gap;
        float transition=previous<0?1:smooth((now-changed)/300.0);
        int saved=c.save();
        c.clipRect(0,top,width,bottom);
        c.translate(0,top+height*.44f-scroll);
        if(gap)pause(c,time-from,to-time,intro,indicator,ink);
        int alt=SmartTheme.secondAccent();
        if(regular==null||gradientInk!=ink||alt!=second||gradientWidth!=width){
            second=alt;gradientWidth=width;
            gradientInk=ink;
            Color.colorToHSV(ink,hsv);
            boolean dark=SmartTheme.lyricDark();
            base=dark?0xffedeaf0:0xff312e35;
            if(hsv[1]>.04f)hsv[1]=Math.min(.9f,hsv[1]*1.4f+.14f);
            hsv[2]=dark?1f:Math.min(.64f,hsv[2]);
            accent=Color.HSVToColor(hsv);
            regular=new LinearGradient(0,0,1,0,base,base&0xffffff,Shader.TileMode.CLAMP);
            emphasis=new LinearGradient(0,0,1,0,accent,accent&0xffffff,Shader.TileMode.CLAMP);
            duo=alt==0?null:new LinearGradient(width*.085f,0,width*.82f,0,ink,alt,Shader.TileMode.CLAMP);
            duoWipe=duo==null||android.os.Build.VERSION.SDK_INT<28?null:
                    new ComposeShader(duo,regular,PorterDuff.Mode.DST_IN);
        }
        paint.setColor(ink);
        int edgeCount=0;
        for(int i=0;i<rows.size();i++){
            Row row=rows.get(i);
            float above=row.y-scroll+height*.44f;
            if(above>height)break;
            if(above+row.height<0)continue;
            float offset=middle(row)-scroll;
            float focus=i==index?transition:i==previous?1-transition:0;
            if(gap)focus*=intro?0:(float)release(time,from);
            float lag=pressed||now<manual?0:Math.max(-size*.45f,Math.min(size*.45f,velocity*.022f))*clamp(Math.abs(offset)/height*1.7);
            Canvas original=c;
            EdgeLayer blurred=null;
            // Match the desktop depth effect. The focus transition also brings
            // the next row into focus without tying it to the scroll position.
            int radius=blurInactive?Math.round(size*.061f*(1-focus)):0;
            if(radius>0&&android.os.Build.VERSION.SDK_INT>=31&&c.isHardwareAccelerated()){
                if(edgeCount==layers.size())layers.add(new EdgeLayer());
                blurred=layers.get(edgeCount++);
                c=blurred.begin(width,row.y-size*.5f,row.height+size,radius);
            }
            int layer=c.save();
            c.translate(0,lag);
            float scale=.93f+.07f*focus;
            c.scale(scale,scale,width*.085f,middle(row));
            for(Glyph g:row.glyphs){
                Word word=g.word;
                boolean keyword=keywords.contains(word);
                int sung=keyword?accent:base;
                LinearGradient wipe=keyword?emphasis:regular;
                float progress=clamp(word.progress(time));
                float held=glow&&focus>0?LyricTiming.hold(time,word):0;
                float pulse=focus*LyricTiming.lift(time,word);
                float edge=clamp(Math.min(g.y-scroll+height*.44f,height-(g.y-scroll+height*.44f)+size)/(size*1.65));
                int mark=c.save();
                float lift=pulse*size*.037f;
                float zoom=1+held*.035f;
                c.scale(zoom,zoom,g.x+g.width*.5f,g.y-size*.4f);
                paint.setTextScaleX(Math.min(1,width*.83f/Math.max(1,g.width)));
                float tint=keyword?accentAmount(time,word):0;
                // Let the coloured wipe lead. The dim remainder catches up
                // gradually instead of switching the entire word on frame one.
                float backgroundTint=tint*ease(progress);
                paint.setColor(backgroundTint==0?base:backgroundTint==1?accent:
                        CoverPalette.mix(base,accent,backgroundTint));
                paint.setAlpha((int)(255*edge*(.36f+.16f*backgroundTint+.13f*focus)));
                if(radius>0&&blurred==null)paint.setShadowLayer(radius,0,0,paint.getColor());
                c.drawText(word.text,g.x,g.y-lift,paint);
                if(radius>0&&blurred==null)paint.clearShadowLayer();
                if(focus>0&&progress>0){
                    float advance=g.width*paint.getTextScaleX()*progress;
                    paint.setColor(sung);
                    if(held>0)paint.setShadowLayer(size*.145f*held,0,0,(sung&0xffffff)|((int)(206*held)<<24));
                    if(progress<1){
                        float feather=keyword?Math.min(size*.76f,g.width*.62f):Math.min(size*.48f,g.width*.48f);
                        transform.setScale(feather,1);
                        transform.postTranslate(g.x+advance-feather*(1-progress),0);
                        wipe.setLocalMatrix(transform);
                        paint.setShader(!keyword&&duoWipe!=null?duoWipe:wipe);
                    }else if(!keyword&&duo!=null)paint.setShader(duo);
                    float enter=1-(1-progress)*(1-progress)*(1-progress);
                    float strength=keyword?tint:.72f;
                    paint.setAlpha((int)(255*edge*focus*(.72f+.28f*enter)*Math.min(1,strength+.28f*held)));
                    c.drawText(word.text,g.x,g.y-lift,paint);
                    paint.setShader(null);
                    if(held>0){
                        paint.clearShadowLayer();
                        paint.setColor(SmartTheme.lyricDark()?Color.WHITE:Color.BLACK);
                        paint.setAlpha((int)(edge*held*focus*(keyword?52:116)));
                        c.drawText(word.text,g.x,g.y-lift,paint);
                    }
                }
                c.restoreToCount(mark);
            }
            c.restoreToCount(layer);
            if(blurred!=null){blurred.end(original);c=original;}
        }
        c.restoreToCount(saved);
        paint.setColor(ink);paint.setTextScaleX(1);paint.setTextSize(size*.36f);paint.setAlpha(Math.round(170*chrome));
        String label=data.label;
        c.drawText(label,(width-paint.measureText(label))/2,bottom+size*.45f,paint);
        paint.setTextSize(size);
        if(playing||fling!=0||transition<1||(!pressed&&now>=manual&&scroll!=target))v.postInvalidateOnAnimation();
    }
    boolean touch(View v,MotionEvent e,MediaController controller,int offsetMs){
        float y=e.getY();
        if(e.getActionMasked()==MotionEvent.ACTION_DOWN){
            if(y<top||y>bottom||rows.isEmpty())return false;
            pressed=true;moved=fling!=0;down=y;origin=scroll;velocity=fling=0;
            if(tracker!=null)tracker.recycle();
            tracker=VelocityTracker.obtain();
        }
        if(!pressed)return false;
        tracker.addMovement(e);
        if(e.getActionMasked()==MotionEvent.ACTION_MOVE){
            if(Math.abs(y-down)>ViewConfiguration.get(v.getContext()).getScaledTouchSlop())moved=true;
            if(moved)scroll=Math.max(0,Math.min(middle(rows.get(rows.size()-1)),origin+down-y));
        }else if(e.getActionMasked()==MotionEvent.ACTION_UP||e.getActionMasked()==MotionEvent.ACTION_CANCEL){
            pressed=false;
            if(moved&&e.getActionMasked()==MotionEvent.ACTION_UP){
                tracker.computeCurrentVelocity(1000,Math.max(size*65f,1));
                fling=-tracker.getYVelocity();
                if(Math.abs(fling)<ViewConfiguration.get(v.getContext()).getScaledMinimumFlingVelocity())fling=0;
                last=SystemClock.uptimeMillis();
            }
            tracker.recycle();tracker=null;
            if(!moved&&controller!=null&&e.getActionMasked()==MotionEvent.ACTION_UP){
                float at=y-top-(bottom-top)*.44f+scroll;
                for(int i=0;i<rows.size();i++){
                    Row r=rows.get(i);
                    if(at>=r.y&&at<=r.y+r.height){
                        controller.getTransportControls().seekTo(LyricOffsets.seek(sheet.lines.get(i).start,offsetMs));break;
                    }
                }
            }
            manual=moved?SystemClock.uptimeMillis()+3000:0;
            if(moved)v.postInvalidateDelayed(3020);
        }
        v.invalidate();return true;
    }
}
