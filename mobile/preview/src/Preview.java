package local.ymusic.customizer.preview;

import android.app.*;
import android.content.*;
import android.media.*;
import android.os.*;
import android.widget.*;
import android.view.*;
import local.ymusic.customizer.CustomizerView;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.*;

public final class Preview extends Screen implements CustomizerView.Host {
    private CustomizerView view;
    private MediaPlayer player;
    private boolean ready,playing,audio,visible;
    private String id,title;
    private TextView status;
    private Button transport;
    private SeekBar bar;
    private long position,stamp;
    private final Handler timer=new Handler(Looper.getMainLooper());
    private static final class Buffer extends MediaDataSource {
        private final byte[] data;
        Buffer(byte[] data){this.data=data;}
        @Override public int readAt(long pos,byte[] buf,int off,int count){
            if(pos<0||pos>=data.length)return -1;
            int n=Math.min(count,data.length-(int)pos);System.arraycopy(data,(int)pos,buf,off,n);return n;
        }
        @Override public long getSize(){return data.length;}
        @Override public void close(){}
    }
    @Override public void onCreate(Bundle b){
        super.onCreate(b);
        Intent i=getIntent();id=i.getStringExtra("id");title=i.getStringExtra("title");
        audio=i.hasExtra("audio");
        label(title,19,WHITE);
        status=note(audio?"Загружаем оригинал…":"Предпросмотр без аудио");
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
        if(audio)loadSong(i);else{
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
    void loadSong(Intent i){
        String address=Catalog.safe(i.getStringExtra("audio"),"tracks");
        String lyrics=Catalog.safe(i.getStringExtra("lyrics"),"lyrics");
        task(()->Net.get(address,24000000),data->{
            player=new MediaPlayer();
            player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
            player.setOnErrorListener((p,what,extra)->{failure();return true;});
            player.setOnCompletionListener(p->{play(false);seek(id,0);});
            player.setOnPreparedListener(p->{
                ready=true;bar.setMax(Math.max(1000,p.getDuration()));transport.setEnabled(true);
                status.setText("F_ckCensor · оригинал");
                if(visible)play(true);
            });
            try{player.setDataSource(new Buffer(data));player.prepareAsync();}catch(Exception e){failure();}
        },e->failure());
        fill("F_ckCensor","plain","");
        if(!lyrics.isEmpty())task(()->Net.text(lyrics,1900000),text->{
            Mornye.Result r=new Mornye.Result(text,"F_ckCensor");
            fill(r.source,r.format,r.text);update();
        },e->{});
    }
    void failure(){
        timer.removeCallbacks(pulse);playing=false;ready=false;
        transport.setEnabled(false);status.setText("Запись недоступна или её формат не поддерживается");
    }
    void play(boolean on){
        if(!ready||on==playing)return;
        if(!on)update();
        if(player!=null){if(on)player.start();else player.pause();}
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
        if(player!=null)position=player.getCurrentPosition();
        else if(playing)position+=now-stamp;
        stamp=now;
        if(!audio&&position>=bar.getMax()){playing=false;position=0;transport.setText("Запустить");}
        bar.setProgress((int)position);
        view.position(id,position/1000.0,playing,0,new JSONArray());
    }
    public void seek(String trackId,double seconds){
        if(!ready||!id.equals(trackId))return;
        position=Math.min(bar.getMax(),Math.max(0,Math.round(seconds*1000)));
        stamp=SystemClock.elapsedRealtime();
        if(player!=null)player.seekTo((int)position);
        view.position(id,position/1000.0,playing,0,new JSONArray());
        bar.setProgress((int)position);
    }
    public void apply(JSONObject data){}
    @Override protected void onResume(){super.onResume();visible=true;if(ready&&!audio)play(true);}
    @Override protected void onPause(){visible=false;play(false);super.onPause();}
    @Override protected void onDestroy(){
        timer.removeCallbacks(pulse);
        if(player!=null)player.release();
        view.close();super.onDestroy();
    }
}
