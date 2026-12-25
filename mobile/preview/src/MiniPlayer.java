package local.ymusic.customizer.preview;

import android.content.Context;
import android.graphics.Color;
import android.view.*;
import android.widget.*;
import static local.ymusic.customizer.preview.MusicUi.*;

final class MiniPlayer extends LinearLayout {
    private final ImageView cover;
    private final TextView title,artist;
    private final ImageButton play,like;
    private final ProgressBar progress;
    private boolean pressed;
    private float startX,startY;
    private final Transport.Commands commands;
    private final int threshold;

    MiniPlayer(Context c, Transport.Commands commands) {
        super(c);
        this.commands=commands;
        threshold=dp(c,48);
        setOrientation(VERTICAL);
        setPadding(dp(c,10),dp(c,7),dp(c,8),dp(c,4));
        surface(this,0xff25272d,18);
        LinearLayout row=stack(c,HORIZONTAL);
        cover=add(row,image(c,10),45,45,0);
        LinearLayout names=stack(c,VERTICAL);
        names.setPadding(dp(c,10),0,0,0);
        title=add(names,label(c,"",16,Color.WHITE,true),MATCH,WRAP,0);
        artist=add(names,label(c,"",13,Screen.GREY,false),MATCH,WRAP,0);
        title.setGravity(Gravity.START);
        artist.setGravity(Gravity.START);
        add(row,names,0,WRAP,1);
        like=add(row,icon(c,R.drawable.ic_heart,"Мне нравится",Color.WHITE,0,()->commands.send("like",null)),46,48,0);
        play=add(row,icon(c,R.drawable.ic_play,"Воспроизвести",Color.WHITE,0,()->commands.send("play",null)),46,48,0);
        add(this,row,MATCH,WRAP,0);
        progress=new ProgressBar(c,null,android.R.attr.progressBarStyleHorizontal);
        progress.setProgressTintList(android.content.res.ColorStateList.valueOf(Screen.GOLD));
        progress.setProgressBackgroundTintList(android.content.res.ColorStateList.valueOf(0x33ffffff));
        add(this,progress,MATCH,3,0);
        setContentDescription("Развернуть плеер");
        setOnClickListener(v->commands.send("open",null));
    }

    @Override public boolean dispatchTouchEvent(MotionEvent event) {
        int action=event.getActionMasked();
        if(action==MotionEvent.ACTION_DOWN){
            startX=event.getX();startY=event.getY();
            pressed=true;
        }
        if(action==MotionEvent.ACTION_CANCEL)pressed=false;
        if(action==MotionEvent.ACTION_UP&&pressed){
            pressed=false;
            float dx=event.getX()-startX,dy=event.getY()-startY;
            String direction=null;
            if(Math.abs(dx)>threshold&&Math.abs(dx)>Math.abs(dy)*1.3f)direction=dx<0?"next":"previous";
            else if(dy<-threshold&&Math.abs(dy)>Math.abs(dx))direction="open";
            if(direction!=null){
                MotionEvent cancel=MotionEvent.obtain(event);
                cancel.setAction(MotionEvent.ACTION_CANCEL);
                super.dispatchTouchEvent(cancel);
                cancel.recycle();
                commands.send(direction,null);
                return true;
            }
        }
        return super.dispatchTouchEvent(event);
    }

    void applyTheme(PlayerTheme theme) {
        theme.card(this);
        theme.artwork(cover,true);
        artist.setAlpha(.7f);
    }

    void bind(PlaybackState s, Artwork art) {
        setVisibility(s.hasMini?VISIBLE:GONE);
        art.bind(cover,s.cover,R.drawable.ic_music);
        title.setText(s.title);
        artist.setText(s.artist);
        play.setImageResource(s.playing?R.drawable.ic_pause:R.drawable.ic_play);
        play.setContentDescription(s.playing?"Пауза":"Воспроизвести");
        like.setImageResource(s.liked?R.drawable.ic_liked:R.drawable.ic_heart);
        if(s.themed)like.setColorFilter(s.liked?s.style.liked:s.style.panelText);
        like.setContentDescription(s.liked?"Убрать из коллекции":"Мне нравится");
        like.setEnabled(s.actions.contains("like"));
        like.setAlpha(like.isEnabled()?1f:.35f);
        progress.setProgressTintList(android.content.res.ColorStateList.valueOf(s.accent));
        progress(s);
    }
    void progress(PlaybackState s){progress.setMax(s.duration);progress.setProgress((int)s.elapsed);}
}
