package local.ymusic.customizer.preview;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.view.*;
import android.widget.*;
import org.json.JSONArray;
import static local.ymusic.customizer.preview.MusicUi.*;

/** Portrait presentation. The WebView owns authentication, catalogue and playback. */
final class NativePlayer extends FrameLayout {
    private final Activity host;
    private final Transport.Commands commands;
    private final Artwork artwork=new Artwork();
    private final WaveGlow glow;
    private final LinearLayout column;
    private final GestureDetector gestures;
    private PlaybackState state;
    private ImageView cover,avatar;
    private ImageButton repeat,cast;
    private TextView heading,subtitle,radioTitle;
    private LinearLayout radio,header,footer;
    private StationWheel wheel;
    private Transport transport;
    private LibraryScreen library;
    private MiniPlayer mini;
    private BottomNavigation navigation;
    private LyricsPanel lyrics;
    private LinearLayout.LayoutParams compact;
    private boolean dragging;
    private int coverTint;

    NativePlayer(Activity host, Transport.Commands commands) {
        super(host);
        this.host=host;
        this.commands=commands;
        setVisibility(GONE);
        setClickable(true);
        glow=new WaveGlow(host);
        addView(glow,MATCH,MATCH);
        column=stack(host,LinearLayout.VERTICAL);
        column.setGravity(Gravity.TOP|Gravity.CENTER_HORIZONTAL);
        addView(column,MATCH,MATCH);
        gestures=new GestureDetector(host,new GestureDetector.SimpleOnGestureListener(){
            @Override public boolean onDown(MotionEvent e){return true;}
            @Override public boolean onScroll(MotionEvent a,MotionEvent b,float dx,float dy){
                if (a==null||state==null||lyrics!=null) return false;
                float y=b.getY()-a.getY();
                if (state.full&&y>dp(host,10)&&y>Math.abs(b.getX()-a.getX())*1.3f){
                    dragging=true;
                    column.setTranslationY(y*.8f);
                    return true;
                }
                return false;
            }
            @Override public boolean onFling(MotionEvent a,MotionEvent b,float vx,float vy){
                if(a==null||state==null||lyrics!=null)return false;
                float dx=b.getX()-a.getX(),dy=b.getY()-a.getY();
                if(Math.abs(dx)>dp(host,48)&&Math.abs(dx)>Math.abs(dy)*1.3f)
                    send(dx<0?"next":"previous");
                else if(!state.full&&dy<-dp(host,55))send("open");
                return true;
            }
        });
    }

    private boolean trackGesture;
    @Override public boolean dispatchTouchEvent(MotionEvent e) {
        int action=e.getActionMasked();
        if(action==MotionEvent.ACTION_DOWN){
            float y=e.getY()-column.getTop();
            trackGesture=state!=null&&transport!=null&&lyrics==null&&y>dp(host,54)&&
                (y<transport.getTop()||(!state.full&&y<transport.getTop()+dp(host,64)));
        }
        if(trackGesture)gestures.onTouchEvent(e);
        if(dragging&&(action==MotionEvent.ACTION_UP||action==MotionEvent.ACTION_CANCEL)){
            dragging=false;
            if(action==MotionEvent.ACTION_UP&&column.getTranslationY()>dp(host,65)){
                send("close");
            }else restore();
            e.setAction(MotionEvent.ACTION_CANCEL);
        }
        return super.dispatchTouchEvent(e);
    }
    private void send(String key) { commands.send(key,null); }
    private void gap(float weight) { add(column,new Space(host),MATCH,0,weight); }
    private ImageButton button(String key,int res,String name) {
        return icon(host,res,name,Screen.WHITE,0,()->send(key));
    }
    private void build(boolean full) {
        column.removeAllViews();
        column.setLayoutParams(new LayoutParams(MATCH,MATCH));
        column.setBackgroundColor(Color.TRANSPARENT);
        setClickable(true);
        library=null;mini=null;navigation=null;
        lyrics=null;
        int pad=dp(host,full?22:18);
        column.setPadding(pad,dp(host,5),pad,dp(host,8));
        glow.setVisibility(full?GONE:VISIBLE);
        header=stack(host,LinearLayout.HORIZONTAL);
        add(column,header,MATCH,54,0);
        if(full) {
            add(header,button("close",R.drawable.ic_down,"Свернуть"),48,48,0);
            LinearLayout label=stack(host,LinearLayout.VERTICAL);
            subtitle=add(label,label(host,"",14,Screen.GREY,true),MATCH,WRAP,0);
            heading=add(label,label(host,"",16,Screen.WHITE,true),MATCH,WRAP,0);
            add(header,label,0,WRAP,1);
            cast=add(header,button("cast",R.drawable.ic_cast,"Устройство"),46,46,0);
            add(header,button("queue",R.drawable.ic_queue,"Очередь"),46,46,0);
            gap(.15f);
            FrameLayout square=new FrameLayout(host){
                @Override protected void onMeasure(int width,int height){
                    if(compact!=null){super.onMeasure(width,height);return;}
                    int side=Math.min(MeasureSpec.getSize(width)-dp(host,26),MeasureSpec.getSize(height));
                    super.onMeasure(MeasureSpec.makeMeasureSpec(side,MeasureSpec.EXACTLY),
                        MeasureSpec.makeMeasureSpec(side,MeasureSpec.EXACTLY));
                }
            };
            cover=image(host,16);
            square.addView(cover,MATCH,MATCH);
            cover.setContentDescription("Обложка трека");
            add(column,square,MATCH,0,4);
            gap(.35f);
        } else {
            avatar=add(header,image(host,24),38,38,0);
            avatar.setContentDescription("Профиль");
            avatar.setOnClickListener(v->send("profile"));
            add(header,button("settings",R.drawable.ic_tune,"Customizer"),48,48,0);
            add(header,new Space(host),0,1,1);
            add(header,button("search",R.drawable.ic_search,"Поиск"),48,48,0);
            gap(1);
            heading=add(column,label(host,"Моя волна",48,Color.WHITE,true),MATCH,WRAP,0);
            heading.setLetterSpacing(-.045f);
            heading.setAutoSizeTextTypeUniformWithConfiguration(26,48,2,android.util.TypedValue.COMPLEX_UNIT_SP);
            add(column,new Space(host),MATCH,6,0);
            subtitle=add(column,label(host,"",16,0xdfffffff,true),MATCH,26,0);
            gap(1);
        }
        transport=add(column,new Transport(host,full,commands),MATCH,WRAP,0);
        gap(.45f);
        footer=stack(host,LinearLayout.HORIZONTAL);
        if(full){
            repeat=add(footer,button("repeat",R.drawable.ic_repeat,"Повтор"),78,50,0);
            add(footer,new Space(host),0,1,1);
            add(footer,button("lyrics",R.drawable.ic_lyrics,"Текст песни"),78,50,0);
            add(footer,new Space(host),0,1,1);
            add(footer,button("sound",R.drawable.ic_sound,"Настройки звука"),78,50,0);
            for(int i=0;i<5;i+=2)surface(footer.getChildAt(i),0x18ffffff,28);
            add(column,footer,MATCH,60,0);
            gap(.35f);
            radio=stack(host,LinearLayout.VERTICAL);
            android.graphics.drawable.GradientDrawable band=new android.graphics.drawable.GradientDrawable(
                android.graphics.drawable.GradientDrawable.Orientation.BL_TR,
                new int[]{0xff757578,0xff3d3d40,0xff272729});
            band.setCornerRadius(dp(host,16));
            radio.setBackground(new android.graphics.drawable.RippleDrawable(
                android.content.res.ColorStateList.valueOf(0x33ffffff),band,null));
            add(radio,label(host,"Моя волна по треку",14,Screen.WHITE,true),MATCH,WRAP,0);
            radioTitle=add(radio,label(host,"",20,Screen.WHITE,true),MATCH,WRAP,0);
            radio.setOnClickListener(v->send("radio"));
            add(column,radio,MATCH,68,0);
        } else {
            wheel=add(column,new StationWheel(host),MATCH,144,0);
            navigation=add(column,new BottomNavigation(host,commands),MATCH,58,0);
        }
    }

    private void buildLibrary(PlaybackState s){
        column.removeAllViews();
        transport=null;
        lyrics=null;
        glow.setVisibility(GONE);
        boolean chrome=s.screen.equals("chrome");
        column.setLayoutParams(new LayoutParams(MATCH,chrome?WRAP:MATCH,Gravity.BOTTOM));
        column.setPadding(dp(host,9),0,dp(host,9),0);
        column.setBackgroundColor(s.background);
        column.setClickable(true);
        setClickable(!chrome);
        library=chrome?null:add(column,new LibraryScreen(host,s.screen.equals("search"),artwork,commands),MATCH,0,1);
        mini=add(column,new MiniPlayer(host,commands),MATCH,68,0);
        navigation=add(column,new BottomNavigation(host,commands),MATCH,58,0);
    }

    void progress(PlaybackState s) {
        state=s;
        if(transport!=null)transport.updateProgress(s);
        if(mini!=null)mini.progress(s);
        updateLyrics();
    }
    void bind(PlaybackState s) {
        boolean rebuild=state==null||!state.screen.equals(s.screen)||state.themed!=s.themed;
        boolean restyle=s.themed&&(rebuild||!s.style.matches(state.style));
        boolean changed=state!=null&&(!s.title.equals(state.title)||!s.artist.equals(state.artist));
        if(changed||rebuild)closeLyrics();
        if(rebuild){
            column.animate().cancel();
            column.setTranslationY(0);
            if(s.full||s.screen.equals("home"))build(s.full);
            else buildLibrary(s);
        }
        state=s;
        if(getVisibility()!=VISIBLE||rebuild){
            setVisibility(VISIBLE);
            if(s.motion&&!s.screen.equals("chrome")){
                column.setTranslationY(dp(host,s.full?52:10));
                column.animate().translationY(0).setDuration(210);
            }
        }
        if(rebuild)coverTint=0;
        if(restyle){
            PlayerTheme theme=s.style;
            if(navigation!=null)theme.foreground(navigation,s.text);
            if(mini!=null)mini.applyTheme(theme);
            if(library!=null)library.applyTheme(theme);
            if(transport!=null){
                theme.foreground(header,s.text);
                theme.foreground(heading,s.text);
                theme.foreground(subtitle,s.text);
                subtitle.setAlpha(.73f);
                transport.applyTheme(theme,s.full);
                if(s.full){
                    theme.artwork(cover,false);
                    theme.card(radio);
                    for(int i=0;i<5;i+=2)theme.card(footer.getChildAt(i));
                }else {
                    glow.palette(s.accent,s.style.liked);
                }
            }
        }else if(rebuild&&!s.themed)glow.palette(0xff653bfa,0xffed327a);
        if(navigation!=null)navigation.bind(s);
        if(transport==null){
            setBackgroundColor(s.screen.equals("chrome")?Color.TRANSPARENT:s.background);
            column.setBackgroundColor(s.background);
            glow.animateWave(false);
            if(library!=null)library.bind(s);
            mini.bind(s,artwork);
            return;
        }
        setBackgroundColor(s.full&&!s.themed&&coverTint!=0?coverTint:s.background);
        transport.bind(s,artwork);
        glow.animateWave(!s.full&&s.motion);
        if(s.full){
            subtitle.setText(s.byTrack?"Моя волна по треку":"Сейчас играет");
            heading.setText(s.context.isEmpty()?s.title:s.context);
            radio.setVisibility(compact==null&&s.actions.contains("more")&&getHeight()>=dp(host,720)?VISIBLE:GONE);
            radioTitle.setText("▶ "+s.title);
            ImageView target=cover;
            artwork.bind(cover,s.cover,R.drawable.ic_music,color->{
                if(target!=cover||!isFull())return;
                coverTint=color;
                if(!state.themed)setBackgroundColor(color);
            });
            cast.setEnabled(s.actions.contains("cast"));
            cast.setAlpha(cast.isEnabled()?1f:.3f);
            repeat.setColorFilter(s.repeat?s.accent:s.themed?s.style.panelText:s.text);
            updateLyrics();
        } else {
            subtitle.setText(s.context);
            artwork.bind(avatar,s.avatar,R.drawable.ic_profile);
            wheel.bind(s.stations,artwork,id->commands.send("station",id),s.style,restyle);
            wheel.setVisibility(s.stations.isEmpty()?GONE:VISIBLE);
        }
    }
    void hide(){
        column.animate().cancel();
        column.setTranslationY(0);
        closeLyrics();
        glow.animateWave(false);
        setVisibility(GONE);
        state=null;
    }
    boolean editingSearch(){return state!=null&&state.screen.equals("search");}
    boolean dismissSearch(){return library!=null&&library.back();}
    boolean isFull(){return state!=null&&state.full;}
    void dismiss(){
        if(isFull()&&state.motion)column.animate().translationY(getHeight()).setDuration(240);
    }
    void restore(){
        if(!dragging&&column.getTranslationY()!=0)column.animate().translationY(0).setDuration(160);
    }
    void share(){
        if(state==null)return;
        Intent intent=new Intent(Intent.ACTION_SEND).setType("text/plain");
        intent.putExtra(Intent.EXTRA_TEXT,state.artist+" — "+state.title+"\nhttps://music.yandex.ru/search?text="+
            android.net.Uri.encode(state.artist+" "+state.title));
        host.startActivity(Intent.createChooser(intent,"Поделиться треком"));
    }
    String trackKey(){return state==null?"":state.artist+"\n"+state.title;}
    private void expandLyrics(){
        if(lyrics==null)return;
        View square=(View)cover.getParent();
        boolean expand=compact==null;
        if(expand){
            compact=(LinearLayout.LayoutParams)square.getLayoutParams();
            square.setLayoutParams(new LinearLayout.LayoutParams(MATCH,0,9));
        }else{
            square.setLayoutParams(compact);
            compact=null;
        }
        for(int i=1;i<column.getChildCount();i++){
            View child=column.getChildAt(i);
            if(child==square||child==transport)continue;
            boolean hidden=expand||child==radio&&(!state.actions.contains("more")||getHeight()<dp(host,720));
            child.setVisibility(hidden?GONE:VISIBLE);
        }
        square.requestLayout();
    }
    boolean closeLyrics(){
        if(lyrics==null)return false;
        if(compact!=null)expandLyrics();
        ((ViewGroup)lyrics.getParent()).removeView(lyrics);
        lyrics=null;
        return true;
    }
    void showLyrics(JSONArray data) {
        closeLyrics();
        if(!isFull())return;
        if(data.length()==0){MusicUi.notice(host,"Текст пока недоступен");return;}
        for(int i=0;i<data.length();i++)if(data.optJSONArray(i)==null)return;
        lyrics=new LyricsPanel(host,data,commands,this::expandLyrics);
        ((FrameLayout)cover.getParent()).addView(lyrics,MATCH,MATCH);
        lyrics.post(this::updateLyrics);
    }
    private void updateLyrics(){
        if(lyrics!=null&&state!=null)lyrics.follow(state.elapsed);
    }
    void close(){hide();artwork.close();}
}
