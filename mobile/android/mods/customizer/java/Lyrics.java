package com.ymusic.lab;

import android.content.*;
import android.graphics.*;
import android.media.MediaMetadata;
import android.media.session.*;
import android.os.*;
import android.view.*;
import android.util.Log;
import java.lang.ref.WeakReference;
import java.util.*;
import java.util.concurrent.*;
import static com.ymusic.lab.LyricTiming.*;

public final class Lyrics {
    private static final Handler ui=new Handler(Looper.getMainLooper());
    private static final ExecutorService pool=Executors.newFixedThreadPool(4);
    private static final ExecutorService local=Executors.newSingleThreadExecutor();
    private static final List<Future<?>> jobs=new ArrayList<>();
    private static WeakReference<View> owner=new WeakReference<>(null);
    private static MediaController controller;
    private static PlaybackState playback;
    private static SharedPreferences prefs,plugin;
    private static String key="",title="",artist="";
    private static int duration,revision;
    private static LyricOffsets offsets;
    private static String timingKey="";
    private static int offsetMs;
    private static boolean requested,open,prepared;
    private static final Clock clock=new Clock();
    private static int retries;
    private static long firstResultAt;
    private static boolean retryQueued,external,press;
    private static int pending;
    private static final Runnable retry=()->{
        retryQueued=false;
        if(!open&&!external||!online()||pending!=0||!needsRetry())return;
        retries++;
        requested=false;
        search();
        refresh();
    };
    private static WaveUi.Node anchor;
    private static final Rect fallback=new Rect();
    private static final Paint glyph=new Paint(Paint.ANTI_ALIAS_FLAG);
    private static long openedAt;
    private static final Paint message=new Paint(Paint.ANTI_ALIAS_FLAG);
    private static Object nativeData;
    private static WeakReference<Object> previousData=new WeakReference<>(null);
    private static boolean preview;
    static boolean previewing(){return preview;}
    private static void preview(boolean show){
        preview=show;
        idleSince=0;
        if(show)panel.follow();
        View v=playerView.get();
        if(v!=null)v.postInvalidateOnAnimation();
        refresh();
    }
    private static final LyricSheet[] results=new LyricSheet[LyricSources.NAMES.length];
    private static int selected=-1;
    private static android.widget.BaseAdapter choices;
    private static final int[] busy=new int[LyricSources.NAMES.length];
    private static void begin(int id){busy[id]++;pending++;}
    private static void done(int id){
        busy[id]--;pending--;
        if(choices!=null)choices.notifyDataSetChanged();
        if(pending==0)scheduleRetry();
        refresh();
    }
    private static boolean needsRetry(){
        if(selected==3)return false;
        return sheet==null||selected<0&&sheet.rank<2;
    }
    private static void scheduleRetry(){
        if(retryQueued||retries>=2||pending!=0||!online()||!needsRetry())return;
        retryQueued=true;
        ui.postDelayed(retry,retries==0?1800:5500);
    }
    private static WeakReference<View> playerView=new WeakReference<>(null);
    private static WeakReference<WaveUi.Node> playerRoot=new WeakReference<>(null);
    private static LyricSheet sheet;
    private static Set<Word> keywords=Collections.emptySet();
    private static String accentTitle;
    private static final LyricCanvas panel=new LyricCanvas();
    private static final MediaController.Callback callback=new MediaController.Callback(){
        public void onPlaybackStateChanged(PlaybackState state){playback=state;SpectrumView.playback(state);refresh();}
        public void onMetadataChanged(MediaMetadata ignored){syncSession();}
        public void onSessionDestroyed(){playback=null;controller=null;SpectrumView.playback(null);clearTrack();}
    };
    static void attach(Context c){
        offsets=new LyricOffsets(c.getSharedPreferences("ymc.lyric.offsets.v1",0));
        offsetMs=offsets.read(timingKey);
        prefs=c.getSharedPreferences("ymc.customizer.v1",0);
        plugin=c.getSharedPreferences("ymc.mornye",0);
        syncSession();
    }
    static boolean enabled(){return prefs!=null&&prefs.getBoolean("wordSync",true);}
    static boolean online(){return enabled()&&prefs.getBoolean("lyricsNetwork",false);}
    static boolean externalOpen(){return external;}
    static void externalButton(View v,int x,int y,int size){
        if(owner.get()!=v)owner=new WeakReference<>(v);
        fallback.set(x-size*9/16,y-size/2,x+size*9/16,y+size/2);
    }
    private static void drawToggle(Canvas c){
        float x=fallback.exactCenterX(), y=fallback.exactCenterY(), u=fallback.height()/48f;
        int ink=SmartTheme.lyricInk();
        glyph.setColor(ink);
        glyph.setStyle(Paint.Style.FILL);
        glyph.setAlpha(press?58:external?36:20);
        c.drawRoundRect(x-27*u,y-18*u,x+27*u,y+18*u,18*u,18*u,glyph);
        glyph.setAlpha(255);
        glyph.setStyle(Paint.Style.STROKE);
        glyph.setStrokeWidth(1.7f*u);
        if(external)c.drawRoundRect(x-26*u,y-17*u,x+26*u,y+17*u,17*u,17*u,glyph);
        glyph.setStrokeCap(Paint.Cap.ROUND);
        c.drawLine(x-8*u,y-7*u,x+3*u,y-7*u,glyph);
        c.drawLine(x-3*u,y-7*u,x-3*u,y+2*u,glyph);
        c.drawLine(x+u,y-2*u,x+8*u,y-2*u,glyph);
        c.drawLine(x+u,y+2*u,x+6*u,y+2*u,glyph);
        c.drawLine(x-3*u,y+7*u,x+8*u,y+7*u,glyph);
    }
    public static void session(MediaSession session,MediaMetadata data){
        ui.post(()->{
            try{
                MediaController next=session.getController();
                if(controller==null||!controller.getSessionToken().equals(next.getSessionToken())){
                    if(controller!=null)controller.unregisterCallback(callback);
                    controller=next;controller.registerCallback(callback,ui);
                }
                MediaMetadata latest=controller.getMetadata();
                syncMetadata(latest!=null?latest:data);
            }catch(RuntimeException e){Log.w("YmcLyrics","Session unavailable");}
        });
    }
    private static void syncSession(){
        if(controller==null)return;
        try{syncMetadata(controller.getMetadata());}
        catch(RuntimeException e){Log.w("YmcLyrics","Session refresh unavailable");}
    }
    private static void forgetCaptions(){
        if(nativeData!=null)previousData=new WeakReference<>(nativeData);
        nativeData=null;results[3]=null;
    }
    private static void clearTrack(){
        forgetCaptions();
        key=title=artist=timingKey="";
        duration=offsetMs=0;
        reset();
    }
    private static void syncMetadata(MediaMetadata data){
        playback=controller.getPlaybackState();
        SpectrumView.playback(playback);
        if(data==null){clearTrack();return;}
        String name=data.getString(MediaMetadata.METADATA_KEY_TITLE);
        String by=data.getString(MediaMetadata.METADATA_KEY_ARTIST);
        if(name==null&&data.getDescription().getTitle()!=null)name=data.getDescription().getTitle().toString();
        if(by==null&&data.getDescription().getSubtitle()!=null)by=data.getDescription().getSubtitle().toString();
        if(name==null){clearTrack();return;}
        int length=(int)(data.getLong(MediaMetadata.METADATA_KEY_DURATION)/1000);
        String mediaId=data.getString(MediaMetadata.METADATA_KEY_MEDIA_ID);
        String album=data.getString(MediaMetadata.METADATA_KEY_ALBUM);
        String id=LyricTiming.trackKey(mediaId,name,by,album,length);
        if(!id.equals(timingKey)){
            timingKey=id;
            offsetMs=offsets==null?0:offsets.read(id);
        }
        if(!name.equals(title)||!Objects.equals(by==null?"":by,artist)||!id.equals(key)&&(duration>0&&length>0||id.startsWith("id:")&&key.startsWith("id:"))){
            if(!key.isEmpty())forgetCaptions();
            key=id;title=name;artist=by==null?"":by;duration=length;
            reset();
            retryPlain();
        }else if(duration<=0&&length>0){duration=length;key=id;retryPlain();}
        refresh();
    }
    static void retryPlain(){
        if(nativeData!=null&&nativeData.getClass().getName().equals("sam")){
            Object current=nativeData;nativeData=null;captions(current);
        }
    }
    static void refresh(){View v=owner.get();if(v!=null)v.postInvalidateOnAnimation();}
    static void reset(){
        ui.removeCallbacks(retry);retryQueued=false;retries=0;firstResultAt=0;
        clock.reset();panel.stop();
        revision++;requested=false;pending=0;external=false;fallback.setEmpty();selected=-1;
        Arrays.fill(busy,0);
        for(Future<?> job:jobs)job.cancel(true);
        jobs.clear();
        for(int i=0;i<results.length;i++)if(i!=3)results[i]=null;
        choose();refresh();
    }
    static void mode(boolean value){
        if(value&&!open)opened();
        external=false;open=value;
        if(!open){prepared=false;panel.stop();}
        refresh();
    }
    // The native player uses separate models for timed captions and plain text.
    public static void captions(Object state){
        if(state==null||state==nativeData||state==previousData.get())return;
        String type=state.getClass().getName();
        if(!type.equals("sam")&&!type.equals("tam"))return;
        nativeData=state;
        final int request=revision;
        if(state.getClass().getName().equals("sam")){
            try{
                Object data=state.getClass().getField("a").get(state);
                String text=data.getClass().getField("a").get(data).toString();
                int length=duration;
                local.execute(()->{
                    LyricSheet plain=LyricSheet.plain(LyricSources.NAMES[3],text,length);
                    ui.post(()->{if(nativeData==state)accept(request,3,plain);});
                });
            }catch(Exception e){Log.w("YmcLyrics","Plain text unavailable");}
            return;
        }
        if(!state.getClass().getName().equals("tam"))return;
        try{
            Object data=state.getClass().getField("a").get(state);
            List<?> lines=new ArrayList<>((List<?>)data.getClass().getField("a").get(data));
            local.execute(()->{
                try{
                    LyricSheet nativeSheet=new LyricSheet(LyricSources.NAMES[3]);
                    for(Object item:lines){
                        double t=item.getClass().getField("a").getLong(item)/1000.0;
                        String value=(String)item.getClass().getField("b").get(item);
                        if(t<0||value==null||value.trim().isEmpty())continue;
                        Line line=new Line(t,-1);line.split(value);
                        if(line.units>0)nativeSheet.lines.add(line);
                    }
                    nativeSheet.finish();
                    ui.post(()->{if(nativeData==state)accept(request,3,nativeSheet);});
                }catch(Exception e){Log.w("YmcLyrics","Native timing unavailable");}
            });
        }catch(Exception e){Log.w("YmcLyrics","Native model unavailable");}
    }
    static void choose(){
        if(prefs==null)return;
        String order=LyricSources.order(prefs.getString("lyricsOrder",LyricSources.ORDER));
        LyricSheet best=LyricSheet.best(results,selected<0?order:String.valueOf(selected));
        if(selected<0&&sheet!=null&&best!=null&&sheet.rank==best.rank&&sheet!=best
                &&SystemClock.uptimeMillis()-firstResultAt>1600&&Arrays.asList(results).contains(sheet))return;
        if(sheet!=best||!title.equals(accentTitle)){
            if(best!=null&&(sheet==null||sheet.rank!=best.rank))firstResultAt=SystemClock.uptimeMillis();
            sheet=best;accentTitle=title;keywords=Collections.emptySet();
            updateAccents();
            refresh();
            if(sheet!=null)Log.i("YmcLyrics","Timing rank="+sheet.rank+" lines="+sheet.lines.size()+" source="+sheet.source);
        }
    }
    private static void updateAccents(){
        LyricSheet current=sheet;
        if(current==null)return;
        String song=title;
        LyricSheet[] alternatives=results.clone();
        local.execute(()->{
            Set<Word> words=accents(current.lines,song,alternatives);
            ui.post(()->{if(sheet==current&&song.equals(accentTitle)){keywords=words;refresh();}});
        });
    }
    private static boolean available(int id){
        return id==3||online()&&prefs.getBoolean("lyricsSource"+id,true)
                &&(id!=4||LyricSources.PLUGIN!=null&&!plugin.getBoolean("removed",false)&&plugin.getBoolean("enabled",false));
    }
    private static void accept(int request,int id,LyricSheet s){
        if(request!=revision||s==null||s.rank==0)return;
        if(results[id]==null||s.rank>results[id].rank){
            LyricSheet prior=sheet;
            results[id]=s;choose();
            if(sheet==prior&&s.rank>=2)updateAccents();
        }
    }
    private static void search(){
        if(requested||title.isEmpty()||artist.isEmpty()||!enabled()||!prefs.getBoolean("lyricsNetwork",false))return;
        requested=true;
        final int request=revision,seconds=duration;
        String song=title,by=artist;
        String order=LyricSources.order(prefs.getString("lyricsOrder",LyricSources.ORDER));
        for(int i=0;i<order.length();i++){
            int id=order.charAt(i)-'0';
            if(id==3||id==5||!available(id)||results[id]!=null&&results[id].rank>=2)continue;
            begin(id);
            jobs.add(pool.submit(()->{
                try{
                    LyricSheet s=LyricSources.lookup(id,song,by,seconds);
                    ui.post(()->accept(request,id,s));
                }catch(Exception ignored){}
                finally{ui.post(()->{if(request==revision)done(id);});}
            }));
        }
        boolean mornye=available(4)&&(results[4]==null||results[4].rank<3),pax=available(5)&&(results[5]==null||results[5].rank<3);
        if(!mornye&&!pax)return;
        // Resolve once per song and share the catalogue lookup across providers.
        if(mornye)begin(4);
        if(pax)begin(5);
        jobs.add(pool.submit(()->{
            try{
                long[] tracks=LyricSources.catalog(song,by,seconds);
                if(tracks.length==0){Log.i("YmcLyrics","Catalogue: no matching edition");return;}
                ui.post(()->{
                    if(request!=revision)return;
                    for(int id=4;id<=5;id++){
                        if(id==4?!mornye:!pax)continue;
                        int source=id;
                        begin(source);
                        jobs.add(pool.submit(()->{
                            try{
                                for(long track:tracks){
                                    if(Thread.currentThread().isInterrupted())break;
                                    try{
                                        LyricSheet s=source==4?LyricSheet.parse(LyricSources.NAMES[4],
                                            LyricSources.catalogGet("https://api.zarz.moe/apple-music/lyrics?id="+track+"&format=elrc",1500000)):
                                            LyricSources.paxsenix(LyricSources.catalogGet("https://lyrics.paxsenix.org/apple-music/lyrics?id="+track,1500000),seconds);
                                        Log.i("YmcLyrics","Catalogue "+source+" rank="+s.rank+" lines="+s.lines.size());
                                        ui.post(()->accept(request,source,s));
                                        if(s.rank==3)break;
                                    }catch(Exception e){
                                        Log.i("YmcLyrics","Catalogue "+source+": "+e.getClass().getSimpleName());
                                        if(e instanceof java.io.IOException&&!"HTTP 404".equals(e.getMessage()))break;
                                    }
                                }
                            }
                            finally{ui.post(()->{if(request==revision)done(source);});}
                        }));
                    }
                });
            }catch(Exception e){Log.i("YmcLyrics","Catalogue search: "+e.getClass().getSimpleName());}
            finally{ui.post(()->{if(request==revision){if(mornye)done(4);if(pax)done(5);}});}
        }));
    }
    static void anchor(WaveUi.Node node){anchor=node;}
    static void player(View v,WaveUi.Node root){
        if(playerView.get()!=v)playerView=new WeakReference<>(v);
        if(playerRoot.get()!=root)playerRoot=new WeakReference<>(root);
    }
    // The track sheet also appears in lists. Only offer the playback source
    // when the expanded player owns the visible track.
    public static int sourceTitle(){
        return enabled()?menuTitle("ymc_lyrics_source"):0;
    }
    public static int menuTitle(String name){
        View v=playerView.get();
        WaveUi.Node root=playerRoot.get();
        if(v==null||!v.isShown()||root==null||Math.abs(root.ymcRootY())>1f)return 0;
        return v.getResources().getIdentifier(name,"string",v.getContext().getPackageName());
    }
    public static void openSources(View menu){
        View v=playerView.get();
        if(v==null||sourceTitle()==0)return;
        search();
        sources(v,menu);
    }
    private static void opened(){
        if(requested&&pending==0&&needsRetry()){
            ui.removeCallbacks(retry);retryQueued=false;retries=0;requested=false;
        }
        idleSince=0;
    }

    private static final WaveUi.Node[] parts=new WaveUi.Node[3];
    private static final Set<WaveUi.Node> faded=Collections.newSetFromMap(new WeakHashMap<>());
    private static long idleSince,lastFrame;
    private static float hidden;
    private static boolean waking,holding;
    static void controls(WaveUi.Node controls,WaveUi.Node buttons,WaveUi.Node wave){
        parts[0]=controls;parts[1]=buttons;parts[2]=wave;
    }
    private static void fade(WaveUi.Node node,int amount){
        if(node!=null){node.ymcFade(amount);faded.add(node);}
    }
    private static void header(WaveUi.Node node,int width,int amount){
        if(node==anchor||node.ymcWidth()<width*.65f)return;
        if(node.ymcHeight()<=width*.28f){
            float y=node.ymcRootY();
            if(node.ymcHeight()>=width*.075f&&y>=0&&y<width*.15f)fade(node,amount);
            return;
        }
        for(WaveUi.Node child:node.o())header(child,width,amount);
    }
    static void chrome(View v,WaveUi.Node root){
        boolean active=!preview&&owner.get()==v&&prepared&&ready()&&anchor!=null&&Math.abs(anchor.ymcRootY())<=1
                &&prefs.getBoolean("lyricAutoHide",true);
        long now=SystemClock.uptimeMillis();
        if(!active){idleSince=0;hidden=0;holding=false;}
        else{
            if(idleSince==0){idleSince=now;lastFrame=now;v.postInvalidateDelayed(4001);}
            boolean hide=!holding&&now-idleSince>=4000;
            float dt=Math.min(40,now-lastFrame);
            hidden=hide?Math.min(1,hidden+dt/380):Math.max(0,hidden-dt/220);
            if(hide?hidden<1:hidden>0)v.postInvalidateOnAnimation();
        }
        lastFrame=now;
        panel.chrome=1-hidden*hidden*(3-2*hidden);
        int amount=Math.round(255*(1-panel.chrome));
        if(amount>0){
            for(WaveUi.Node n:parts)fade(n,amount);
            header(root,v.getWidth(),amount);
        }else if(!faded.isEmpty()){
            for(WaveUi.Node n:faded)n.ymcFade(0);
            faded.clear();
        }
        Arrays.fill(parts,null);
    }
    static void startFrame(View v){
        if(owner.get()==v){prepared=false;fallback.setEmpty();}
    }
    static boolean prepare(View v,int top,int bottom){
        if((!open&&!external&&!preview)||!enabled()||bottom<=top||v.getWidth()<=0)return false;
        if(owner.get()!=v)owner=new WeakReference<>(v);
        search();
        if(!external&&sheet!=null&&sheet.rank==1&&!prefs.getBoolean("estimatePlain",true))return false;
        if(!external&&selected<0&&!ready()&&sheet==null&&pending==0&&!retryQueued&&!online())return false;
        panel.top=top;panel.bottom=bottom;prepared=true;
        return true;
    }
    private static boolean ready(){
        return sheet!=null&&(sheet.rank!=1||prefs.getBoolean("estimatePlain",true))
                &&playback!=null&&playback.getPosition()>=0;
    }
    public static void draw(View v,Canvas canvas){
        if(v!=owner.get())return;
        WaveUi.Node root=anchor;
        anchor=null;
        if((prepared||!fallback.isEmpty())&&(root==null||Math.abs(root.ymcRootY())>1f)){
            fallback.setEmpty();
            prepared=false;panel.stop();return;
        }
        if(!fallback.isEmpty()&&panel.chrome>0){
            if(panel.chrome<1)canvas.saveLayerAlpha(null,Math.round(panel.chrome*255));
            drawToggle(canvas);
            if(panel.chrome<1)canvas.restore();
        }
        if(external&&fallback.isEmpty()){external=false;refresh();return;}
        if(!prepared||(!open&&!external&&!preview))return;
        if(!ready()){
            if(external||selected>=0||online()||sheet!=null){
                message.setTextAlign(Paint.Align.CENTER);
                message.setColor(SmartTheme.lyricInk());
                message.setTextSize(v.getWidth()*.042f);
                String prefix=selected<0?"":LyricSources.NAMES[selected]+" · ";
                boolean loading=retryQueued||(selected<0?pending>0:busy[selected]>0);
                canvas.drawText(prefix+(loading?"Ищем текст…":"Текст не найден"),v.getWidth()/2f,(panel.top+panel.bottom)/2f,message);
            }
            return;
        }
        panel.blurInactive=prefs.getBoolean("lyricBlur",true);
        panel.top+=Math.round((v.getWidth()*.08f-panel.top)*(1-panel.chrome));
        panel.bottom+=Math.round((v.getHeight()-v.getWidth()*.1f-panel.bottom)*(1-panel.chrome));
        boolean playing=playback.getState()==PlaybackState.STATE_PLAYING;
        double pos=playback.getPosition();
        if(playing&&playback.getLastPositionUpdateTime()>0)
            pos+=Math.max(0,SystemClock.elapsedRealtime()-playback.getLastPositionUpdateTime())*playback.getPlaybackSpeed();
        int layer=-1;
        if(external){
            float t=Math.min(1f,(SystemClock.uptimeMillis()-openedAt)/280f);
            if(t<1f){
                float ease=1-(1-t)*(1-t)*(1-t);
                layer=canvas.saveLayerAlpha(0,panel.top,v.getWidth(),panel.bottom,Math.round(255*ease));
                canvas.translate(0,(1-ease)*v.getWidth()*.06f);
                v.postInvalidateOnAnimation();
            }
        }
        panel.render(v,canvas,sheet,(clock.position(pos,playing)+offsetMs)/1000,playing,SmartTheme.lyricInk(),
                prefs.getBoolean("lyricGlow",true),
                prefs.getBoolean("lyricKeywords",true)?keywords:Collections.emptySet(),
                prefs.getInt("lyricFont",3),prefs.getInt("lyricSize",100),prefs.getInt("lyricWeight",2),
                prefs.getBoolean("lyricPauseDots",true));
        if(layer>=0)canvas.restoreToCount(layer);
    }
    private static void sources(View v,View menu){
        ArrayList<Integer> ids=new ArrayList<>();
        ids.add(-1);
        String order=LyricSources.order(prefs.getString("lyricsOrder",LyricSources.ORDER));
        for(int i=0;i<order.length();i++){
            int id=order.charAt(i)-'0';
            if(!available(id))continue;
            ids.add(id);
        }
        int request=revision;
        float density=v.getResources().getDisplayMetrics().density;
        int tint=SmartTheme.lyricInk();
        boolean dark=SmartTheme.lyricDark();
        choices=new android.widget.BaseAdapter(){
            public int getCount(){return ids.size();}
            public Integer getItem(int i){return ids.get(i);}
            public long getItemId(int i){return i;}
            public View getView(int i,View unused,ViewGroup parent){
                int id=ids.get(i);
                boolean on=id==selected;
                LyricSheet s=id<0?LyricSheet.best(results,order):results[id];
                String name=id<0?"По приоритету":LyricSources.NAMES[id];
                String status=s!=null&&s.rank>0?(id<0?s.source:s.rank==3?"Метки слов":s.rank==2?"Расчёт слов":"Примерное время"):
                    (id<0?pending:busy[id])>0?"Поиск…":"Нет текста";
                android.widget.LinearLayout row=new android.widget.LinearLayout(parent.getContext());
                row.setGravity(Gravity.CENTER_VERTICAL);
                int pad=Math.round(22*density);
                row.setPadding(pad,pad/3,pad,pad/3);
                row.setMinimumHeight(Math.round(52*density));
                if(on)row.setBackgroundColor((tint&0xffffff)|0x23000000);
                android.widget.TextView title=new android.widget.TextView(parent.getContext());
                title.setText(name);title.setTextSize(16);title.setTypeface(Typeface.DEFAULT_BOLD);
                title.setTextColor(on?tint:dark?0xffefeff1:0xff232325);
                row.addView(title,new android.widget.LinearLayout.LayoutParams(0,-2,1));
                android.widget.TextView detail=new android.widget.TextView(parent.getContext());
                detail.setText(status+(on?"   ✓":""));detail.setTextSize(13);
                detail.setTextColor(on?tint:dark?0xffbababe:0xff606064);
                row.addView(detail);
                return row;
            }
        };
        TimingControls timing=new TimingControls(v.getContext(),tint,dark,timingKey,offsetMs,ms->{
            if(request!=revision||timingKey.isEmpty()||offsets==null)return;
            offsetMs=ms;
            offsets.save(timingKey,ms);
            panel.follow();
            refresh();
        });
        android.app.AlertDialog dialog=new android.app.AlertDialog.Builder(v.getContext(),
                SmartTheme.lyricDark()?android.R.style.Theme_Material_Dialog_Alert:android.R.style.Theme_Material_Light_Dialog_Alert)
            .setCustomTitle(timing)
            .setAdapter(choices,(d,index)->{
                if(revision==request){
                    selected=ids.get(index);
                    firstResultAt=SystemClock.uptimeMillis();
                    panel.stop();
                    choose();
                    if(needsRetry()&&pending==0){retries=0;scheduleRetry();}
                    refresh();
                }
                d.dismiss();
            })
            .setNeutralButton("Повторить поиск",(d,i)->{
                if(request!=revision||!online())return;
                if(pending!=0){
                    revision++;
                    for(Future<?> job:jobs)job.cancel(true);
                    jobs.clear();pending=0;Arrays.fill(busy,0);
                }
                ui.removeCallbacks(retry);retryQueued=false;retries=0;requested=false;
                search();refresh();
            }).setNegativeButton("Закрыть",null).show();
        dialog.getButton(-3).setVisibility(online()?View.VISIBLE:View.GONE);
        dialog.getButton(-3).setTextColor(tint);
        dialog.getButton(-2).setTextColor(SmartTheme.lyricInk());
        android.graphics.drawable.GradientDrawable bg=new android.graphics.drawable.GradientDrawable();
        bg.setColor(dark?0xff1d1d20:0xfff6f6f8);bg.setCornerRadius(26*density);
        dialog.getWindow().setBackgroundDrawable(bg);
        dialog.getWindow().setLayout(Math.min(Math.round(410*density),v.getWidth()-Math.round(36*density)),-2);
        dialog.getListView().setDivider(null);
        timing.bind(dialog,menu,()->request==revision&&ready()&&prefs.getBoolean("sliderPreview",true),Lyrics::preview);
        dialog.setOnDismissListener(d->{timing.finish();choices=null;});
    }
    public static boolean touch(View v,MotionEvent event){
        if(v!=owner.get())return false;
        int action=event.getActionMasked();
        if(action==MotionEvent.ACTION_DOWN){
            waking=prepared&&hidden>.1f;
            holding=prepared;
            idleSince=0;
            if(prepared)refresh();
        }
        if(action==MotionEvent.ACTION_UP||action==MotionEvent.ACTION_CANCEL){
            holding=false;idleSince=0;
            if(prepared)refresh();
        }
        if(waking){
            if(prepared&&ready())panel.touch(v,event,null,offsetMs);
            if(action==MotionEvent.ACTION_UP||action==MotionEvent.ACTION_CANCEL)waking=false;
            return true;
        }
        boolean inside=fallback.contains((int)event.getX(),(int)event.getY());
        if(action==MotionEvent.ACTION_DOWN){press=inside;if(inside)refresh();}
        if(press){
            if(action==MotionEvent.ACTION_UP&&inside){
                external=!external;openedAt=SystemClock.uptimeMillis();panel.stop();
                if(external)opened();
            }
            if(action==MotionEvent.ACTION_UP||action==MotionEvent.ACTION_CANCEL){press=false;refresh();}
            return true;
        }
        return prepared&&(open||external)&&ready()&&panel.touch(v,event,controller,offsetMs);
    }
}
