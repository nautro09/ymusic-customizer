package local.ymusic.customizer.preview;

import android.app.*;
import android.content.*;
import android.os.*;
import android.widget.*;
import android.view.*;
import local.ymusic.customizer.CustomizerView;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.*;

public final class Preview extends Screen implements CustomizerView.Host {
    private CustomizerView view;
    private boolean ready,playing;
    private String id,title;
    private TextView status;
    private Button transport;
    private SeekBar bar;
    private long position,stamp;
    private final Handler timer=new Handler(Looper.getMainLooper());
    @Override public void onCreate(Bundle b){
        super.onCreate(b);
        Intent i=getIntent();id=i.getStringExtra("id");title=i.getStringExtra("title");
        label(title,19,WHITE);
        status=note("Предпросмотр без аудио");
        view=new CustomizerView(this,CustomizerView.Mode.LYRICS,this);
        page.addView(view,new LinearLayout.LayoutParams(-1,Math.max(dp(240),getResources().getDisplayMetrics().heightPixels-dp(330))));
        bar=new SeekBar(this);add(bar,10);
        bar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
            public void onProgressChanged(SeekBar s,int progress,boolean user){if(user)seek(id,progress/1000.0);}
            public void onStartTrackingTouch(SeekBar s){}
            public void onStopTrackingTouch(SeekBar s){}
        });
        transport=button("Запустить",()->play(!playing));transport.setEnabled(false);
        button("‹   Назад",this::finish);
        {
            int duration=i.getIntExtra("seconds",0);
            bar.setMax((duration>0?duration:300)*1000);
            try {
                File file=getFileStreamPath("lyrics.tmp");
                String text=new String(java.nio.file.Files.readAllBytes(file.toPath()),StandardCharsets.UTF_8);
                file.delete();
                fill(i.getStringExtra("source"),i.getStringExtra("format"),text);
                ready=true;transport.setEnabled(true);
            }catch(IOException e){status.setText("Ошибка чтения текста");}
        }
    }
    void fill(String source,String format,String text){
        try{
            view.setTrack(new JSONObject().put("id",id).put("title",title).put("source",source).put("format",format).put("lyrics",text));
        }catch(JSONException ignored){}
    }
    void play(boolean on){
        if(!ready||on==playing)return;
        if(!on)update();
        playing=on;stamp=SystemClock.elapsedRealtime();
        transport.setText(on?"Пауза":"Запустить");
        timer.removeCallbacks(pulse);pulse.run();
    }
    private final Runnable pulse=new Runnable(){
        public void run(){update();if(playing)timer.postDelayed(this,200);}
    };
    void update(){
        if(!ready)return;
        long now=SystemClock.elapsedRealtime();
        if(playing)position+=now-stamp;
        stamp=now;
        if(position>=bar.getMax()){playing=false;position=0;transport.setText("Запустить");}
        bar.setProgress((int)position);
        view.position(id,position/1000.0,playing,0,new JSONArray());
    }
    public void seek(String trackId,double seconds){
        if(!ready||!id.equals(trackId))return;
        position=Math.min(bar.getMax(),Math.max(0,Math.round(seconds*1000)));
        stamp=SystemClock.elapsedRealtime();
        view.position(id,position/1000.0,playing,0,new JSONArray());
        bar.setProgress((int)position);
    }
    public void apply(JSONObject data){}
    @Override protected void onResume(){super.onResume();if(ready)play(true);}
    @Override protected void onPause(){play(false);super.onPause();}
    @Override protected void onDestroy(){
        timer.removeCallbacks(pulse);
        view.close();super.onDestroy();
    }
}
