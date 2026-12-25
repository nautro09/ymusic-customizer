package local.ymusic.customizer;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Local renderer only. It never loads a player, account page or external content. */
public final class CustomizerView extends FrameLayout implements AutoCloseable {
    public enum Mode { SETTINGS, HOME, FULLSCREEN, LYRICS, PLAYLIST }
    public interface Host {
        void apply(JSONObject resolved);
        void seek(String trackId, double seconds);
    }
    private static final String KEY = "settings.v1";
    private final SharedPreferences store;
    private final Mode mode;
    private final Host host;
    private final WebView web;
    private boolean ready, closed;
    private JSONObject track = new JSONObject();
    private JSONArray pending;
    private final SharedPreferences.OnSharedPreferenceChangeListener observer = (s,k)->{
        if (KEY.equals(k)) refresh();
    };
    public CustomizerView(Context context, Mode mode, Host host) {
        super(context);
        this.mode = mode;
        this.host = host;
        store = context.getSharedPreferences("ymc.local",Context.MODE_PRIVATE);
        web = new WebView(context);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setWebChromeClient(new android.webkit.WebChromeClient());
        if (mode != Mode.SETTINGS && mode != Mode.LYRICS) {
            web.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
            web.setFocusable(false);
        }
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setBlockNetworkLoads(true);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest request) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest request) {
                if ("data".equals(request.getUrl().getScheme())) return null;
                return new WebResourceResponse("text/plain","utf-8",null);
            }
        });
        web.addJavascriptInterface(new Endpoint(), "YMCNative");
        addView(web,new LayoutParams(-1,-1));
        try (InputStream in = context.getAssets().open("ymc/Customizer.html");
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            for (int n;(n=in.read(buf))!=-1;) out.write(buf,0,n);
            web.loadData(Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP),"text/html","base64");
        } catch (IOException e) { throw new IllegalStateException("Missing Customizer resource",e); }
    }
    @Override public boolean dispatchTouchEvent(android.view.MotionEvent event) {
        return (mode == Mode.SETTINGS || mode == Mode.LYRICS) && super.dispatchTouchEvent(event);
    }
    private JSONObject preferences() {
        try { return new JSONObject(store.getString(KEY,"{}")); }
        catch(JSONException e){return new JSONObject();}
    }
    private void refresh() {
        if (mode!=Mode.SETTINGS) call("settings",new JSONArray().put(preferences()));
    }
    @Override protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        if (!closed) {
            store.registerOnSharedPreferenceChangeListener(observer);
            refresh();
        }
    }
    @Override protected void onDetachedFromWindow(){
        store.unregisterOnSharedPreferenceChangeListener(observer);
        super.onDetachedFromWindow();
    }
    public void setTrack(JSONObject data) {
        track = data;
        pending = null;
        call("track",new JSONArray().put(data));
    }
    public void position(String id,double seconds,boolean playing,double bass,JSONArray bands) {
        if (!Double.isFinite(seconds)||!Double.isFinite(bass)||!id.equals(track.optString("id"))) return;
        try {
            pending = new JSONArray().put(id).put(seconds).put(playing).put(bass).put(bands);
            call("position",pending);
        } catch(JSONException ignored) {}
    }
    private void call(String method,JSONArray args){
        if(!closed&&ready)web.evaluateJavascript("Customizer."+method+".apply(Customizer,"+args+")",null);
    }
    void themeFile(String input, android.webkit.ValueCallback<String> result) {
        if (closed || !ready || mode != Mode.SETTINGS) {
            result.onReceiveValue("null");
            return;
        }
        String expression = input == null ? "Customizer.exportTheme()"
            : "Customizer.importTheme(" + JSONObject.quote(input) + ")";
        web.evaluateJavascript(expression, result);
    }
    public final class Endpoint {
        @JavascriptInterface public void postMessage(String raw) {
            if(raw==null||raw.length()>32768)return;
            post(()->receive(raw));
        }
    }
    private void receive(String raw){
        if(closed)return;
        try {
            JSONObject msg=new JSONObject(raw);
            String type=msg.getString("type");
            if(type.equals("ready")){
                ready=true;
                JSONObject config=new JSONObject().put("mode",mode.name().toLowerCase(Locale.ROOT))
                    .put("prefs",preferences()).put("track",track);
                call("mount",new JSONArray().put(config));
                if(pending!=null)call("position",pending);
                return;
            }
            JSONObject data=msg.getJSONObject("data");
            if(type.equals("save")&&mode==Mode.SETTINGS){
                store.edit().putString(KEY,data.toString()).apply();
            }else if(host!=null&&type.equals("theme")){
                host.apply(data);
            }else if(host!=null&&mode==Mode.LYRICS&&type.equals("seek")){
                String id=data.getString("id");
                double seconds=data.getDouble("seconds");
                if(id.equals(track.optString("id"))&&seconds>=0&&Double.isFinite(seconds))host.seek(id,seconds);
            }
        } catch(JSONException ignored) {}
    }
    @Override public void close(){
        if(closed)return;
        closed=true;
        store.unregisterOnSharedPreferenceChangeListener(observer);
        web.removeJavascriptInterface("YMCNative");
        removeView(web);
        web.destroy();
    }
}
