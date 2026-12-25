package local.ymusic.customizer.preview;

import android.content.Context;
import android.graphics.Color;
import android.view.*;
import android.widget.*;
import java.util.Locale;
import static local.ymusic.customizer.preview.MusicUi.*;

/** Shared track strip, seek bar and transport for both native screens. */
final class Transport extends LinearLayout {
    interface Commands { void send(String name, Object value); }
    private final ImageView art;
    private final TextView title, artist, current, total;
    private final ImageButton play, next, previous, like, dislike, more, share;
    private final SeekBar timeline;
    private boolean seeking, playing, liked;
    private int duration;

    Transport(Context c, boolean full, Commands commands) {
        super(c);
        setOrientation(VERTICAL);
        setGravity(Gravity.CENTER);
        LinearLayout row=stack(c,HORIZONTAL);
        art=add(row,image(c,full?30:13),54,54,0);
        LinearLayout names=stack(c,VERTICAL);
        int p=dp(c,12);
        names.setPadding(p,0,0,0);
        title=add(names,label(c,"",21,Color.WHITE,true),MATCH,WRAP,0);
        artist=add(names,label(c,"",16,Screen.GREY,false),MATCH,WRAP,0);
        title.setGravity(Gravity.START);
        artist.setGravity(Gravity.START);
        add(row,names,0,WRAP,1);
        share=action("share","Поделиться",R.drawable.ic_share,commands);
        more=action("more","Меню трека",R.drawable.ic_more,commands);
        if (full) {
            add(row,share,46,48,0);
            add(row,more,44,48,0);
            art.setOnClickListener(v->commands.send("artist",null));
            names.setOnClickListener(v->commands.send("artist",null));
        } else {
            row.setOnClickListener(v->commands.send("open",null));
            row.setContentDescription("Развернуть плеер");
            add(row,action("open","Развернуть",R.drawable.ic_expand,commands),48,48,0);
        }
        add(this,row,MATCH,64,0);
        timeline=new SeekBar(c);
        timeline.setContentDescription("Перемотка");
        timeline.setPadding(dp(c,6),0,dp(c,6),0);
        timeline.setSplitTrack(false);
        timeline.setProgressTintList(android.content.res.ColorStateList.valueOf(Color.WHITE));
        timeline.setThumbTintList(android.content.res.ColorStateList.valueOf(Color.WHITE));
        timeline.setProgressBackgroundTintList(android.content.res.ColorStateList.valueOf(0x55ffffff));
        timeline.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
            public void onStartTrackingTouch(SeekBar bar){seeking=true;}
            public void onStopTrackingTouch(SeekBar bar){
                seeking=false;
                commands.send("seek",bar.getProgress());
            }
            public void onProgressChanged(SeekBar bar,int progress,boolean user){updateTime(progress);}
        });
        add(this,timeline,MATCH,32,0);
        LinearLayout clocks=stack(c,HORIZONTAL);
        current=add(clocks,label(c,"0:00",14,Screen.GREY,true),0,WRAP,1);
        total=add(clocks,label(c,"0:00",14,Screen.GREY,true),0,WRAP,1);
        current.setGravity(Gravity.START);
        total.setGravity(Gravity.END);
        add(this,clocks,MATCH,18,0);
        LinearLayout buttons=stack(c,HORIZONTAL);
        dislike=add(buttons,action("dislike","Не нравится",R.drawable.ic_dislike,commands),0,52,1);
        previous=add(buttons,action("previous","Предыдущий трек",R.drawable.ic_previous,commands),0,54,1);
        play=icon(c,R.drawable.ic_play,"Воспроизвести",Color.BLACK,Screen.GOLD,()->commands.send("play",null));
        int padding=dp(c,18);
        play.setPadding(padding,padding,padding,padding);
        add(buttons,play,68,68,0);
        next=add(buttons,action("next","Следующий трек",R.drawable.ic_next,commands),0,54,1);
        like=add(buttons,action("like","Мне нравится",R.drawable.ic_heart,commands),0,52,1);
        add(this,buttons,MATCH,84,0);
    }
    private ImageButton action(String key,String name,int drawable,Commands commands){
        return icon(getContext(),drawable,name,Color.WHITE,0,()->commands.send(key,null));
    }
    private static String time(int seconds){
        return String.format(Locale.ROOT,"%d:%02d",seconds/60,seconds%60);
    }
    private void updateTime(int seconds){if(current!=null)current.setText(time(seconds));}
    private static void available(ImageButton v,boolean enabled,int tint){
        v.setEnabled(enabled);
        v.setAlpha(enabled?1f:.3f);
        v.setColorFilter(tint);
    }
    void updateProgress(PlaybackState s) {
        if (seeking) return;
        if (duration!=s.duration) {
            duration=s.duration;
            timeline.setMax(duration);
            total.setText(time(duration));
        }
        timeline.setEnabled(s.canSeek&&s.duration>0);
        timeline.setProgress((int)s.elapsed);
    }
    void applyTheme(PlayerTheme theme, boolean full) {
        theme.foreground(this,theme.text);
        if(!full)theme.artwork(art,true);
        play.setColorFilter(theme.onAccent);
        android.content.res.ColorStateList tint=android.content.res.ColorStateList.valueOf(theme.accent);
        timeline.setProgressTintList(tint);
        timeline.setThumbTintList(tint);
        timeline.setProgressBackgroundTintList(android.content.res.ColorStateList.valueOf(
            (theme.text & 0x00ffffff) | 0x44000000));
    }
    void bind(PlaybackState s, Artwork loader) {
        loader.bind(art,s.cover,R.drawable.ic_music);
        title.setText(s.title.isEmpty()?"Моя волна":s.title);
        artist.setText(s.artist);
        title.setTextColor(s.text);
        artist.setTextColor(s.text);
        artist.setAlpha(.64f);
        if (s.playing!=playing) {
            playing=s.playing;
            play.setImageResource(playing?R.drawable.ic_pause:R.drawable.ic_play);
            play.setContentDescription(playing?"Пауза":"Воспроизвести");
        }
        if (s.liked!=liked) {
            liked=s.liked;
            like.setImageResource(liked?R.drawable.ic_liked:R.drawable.ic_heart);
            like.setContentDescription(liked?"Убрать из коллекции":"Мне нравится");
        }
        play.setBackgroundTintList(android.content.res.ColorStateList.valueOf(s.accent));
        available(previous,s.actions.contains("previous"),s.text);
        available(next,s.actions.contains("next"),s.text);
        available(dislike,s.actions.contains("dislike"),s.text);
        available(like,s.actions.contains("like"),s.themed&&s.liked?s.style.liked:s.text);
        available(more,s.actions.contains("more"),s.text);
        available(share,!s.title.isEmpty(),s.text);
        updateProgress(s);
    }
}
