package local.ymusic.customizer.preview;

import android.app.Activity;
import android.view.View;
import android.webkit.WebView;
import org.json.JSONException;
import org.json.JSONObject;
import java.util.function.BooleanSupplier;

/** One in-flight snapshot per document. Invalidated on navigation and on pause. */
final class PlayerController {
    private final WebView web;
    private final NativePlayer player;
    private final BooleanSupplier ready;
    private final String guard;
    private final Activity host;
    private final Runnable settings, lyrics;
    private final Runnable refresh=this::sample;
    private int epoch;
    private boolean running;
    private boolean closing;
    private String visibilityMode="";
    private String previous;
    private String presentation;

    PlayerController(Activity host, WebView web, String guard, BooleanSupplier ready, Runnable settings, Runnable lyrics) {
        this.host=host;
        this.web=web;
        this.guard=guard;
        this.ready=ready;
        this.settings=settings;
        this.lyrics=lyrics;
        player=new NativePlayer(host,this::send);
    }
    NativePlayer view(){return player;}
    void start(){
        running=host.getSharedPreferences("preview",0).getBoolean("nativeUI",true);
        if(!running){reset();return;}
        schedule(0);
    }
    void pause(){
        running=false;
        epoch++;
        web.removeCallbacks(refresh);
    }
    void reset(){
        pause();
        display(null);
    }
    void close(){reset();player.close();}
    private void display(PlaybackState state){
        boolean visible=state!=null;
        closing=false;
        boolean chrome=visible&&state.screen.equals("chrome");
        String mode=chrome?"\"chrome\"":Boolean.toString(visible);
        if(!visibilityMode.equals(mode)&&ready.getAsBoolean()){
            web.evaluateJavascript(guard+"nativeVisible("+mode+")",null);
        }
        visibilityMode=mode;
        if(!visible){previous=null;presentation=null;}
        if(visible)player.bind(state);
        else if(player.getVisibility()==View.VISIBLE)player.hide();
        web.setAlpha(visible&&!chrome?0f:1f);
        web.setImportantForAccessibility(visible&&!chrome?View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS:View.IMPORTANT_FOR_ACCESSIBILITY_AUTO);
    }
    private void schedule(int delay){
        web.removeCallbacks(refresh);
        if(running)web.postDelayed(refresh,delay);
    }
    private void sample(){
        if(!running||!ready.getAsBoolean())return;
        if(!player.editingSearch()&&(web.getHeight()<MusicUi.dp(host,540)||web.getWidth()>web.getHeight())){
            display(null);
            schedule(700);
            return;
        }
        int ticket=++epoch;
        web.evaluateJavascript(guard+"nativeSnapshot()",result->{
            if(ticket!=epoch||!running)return;
            if(closing){player.restore();closing=false;}
            if(previous!=null&&previous.equals(result)){
                schedule(600);
                return;
            }
            PlaybackState state=null;
            if(result!=null&&result.startsWith("{")&&result.length()<128000){
                try {
                    JSONObject data=new JSONObject(result);
                    state=new PlaybackState(data);
                    previous=result;
                    data.remove("elapsed");
                    String layout=data.toString();
                    if(layout.equals(presentation)){
                        player.progress(state);
                        schedule(state.playing?400:750);
                        return;
                    }
                    presentation=layout;
                }
                catch(JSONException ignored){ /* Unknown page layout keeps the web UI. */ }
            }
            display(state);
            schedule(state==null?450:state.playing?400:750);
        });
    }
    boolean back(){
        if(player.dismissSearch())return true;
        if(player.closeLyrics())return true;
        if(!player.isFull())return false;
        send("close",null);
        return true;
    }
    private void send(String key,Object value){
        if(!running||!ready.getAsBoolean())return;
        switch(key){
            case "settings":settings.run();return;
            case "lyrics":if(!player.closeLyrics())lyrics.run();return;
            case "share":player.share();return;
            case "wave":player.performHapticFeedback(android.view.HapticFeedbackConstants.CLOCK_TICK);return;
            case "catalog":key="nav";value="/landing/main";break;
            case "collection":key="nav";value="/collection";break;
            case "concerts":key="nav";value="/concerts";break;
            case "search":key="nav";value="/search";break;
        }
        String arg=value instanceof Number?value.toString():value==null?"null":JSONObject.quote(value.toString());
        String action=key;
        if(action.equals("close")){
            if(closing)return;
            closing=true;
            player.dismiss();
        }
        int ticket=++epoch;
        web.removeCallbacks(refresh);
        web.evaluateJavascript(guard+"nativeCommand("+JSONObject.quote(key)+","+arg+")",result->{
            if(ticket!=epoch||!running)return;
            if(!"true".equals(result))MusicUi.notice(host,"Действие пока недоступно");
            else if(action.equals("profile")||action.equals("queue")||action.equals("itemMenu")||
                action.equals("more")||action.equals("sound")||action.equals("artist")||action.equals("cast"))display(null);
            schedule(action.equals("close")?300:120);
        });
    }
}
