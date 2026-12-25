package local.ymusic.customizer.preview;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import org.json.*;
import androidx.webkit.UserAgentMetadata;
import androidx.webkit.WebSettingsCompat;
import androidx.webkit.WebViewFeature;
import androidx.webkit.WebViewCompat;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.Collections;

public final class Music extends Activity {
    private volatile Catalog catalog;
    private final android.util.LruCache<String,byte[]> images=new android.util.LruCache<String,byte[]>(6*1024*1024){
        @Override protected int sizeOf(String key,byte[] data){return data.length;}
    };
    private long catalogModified;
    private int catalogRequest;
    private WebView web;
    private PlayerController player;
    private boolean searching, mounted, foreground;
    private int lyricRequest;
    private String requestedTrack;
    private final android.util.LruCache<String,Mornye.Result> lyricsCache=new android.util.LruCache<>(6);
    private final Runnable followLyrics=()->{
        if(!foreground||!mounted||!isMusic()||searching)return;
        web.evaluateJavascript(GUARD+"followingWords()",result->{
            if(!foreground||!isMusic())return;
            if("\"next\"".equals(result))lookup();
            else if("true".equals(result))watchLyrics();
        });
    };
    private void watchLyrics(){
        web.removeCallbacks(followLyrics);
        if(foreground)web.postDelayed(followLyrics,550);
    }
    static void showNotes(Activity owner){
        new AlertDialog.Builder(owner).setTitle("Что нового · 0.3.7")
            .setMessage("Поиск и страницы исполнителей F_ckCensor теперь работают в самой Музыке. Треки играют в общей очереди. Записи с локальными ID можно добавлять в свои плейлисты на этом устройстве.\n\nНа главной две компоновки и отдельный ряд кнопок. Свайп по полосе перематывает, по обложке или мини-плееру переключает трек. Подложка мини-плеера отключается в настройках.")
            .setPositiveButton("Понятно",null).show();
    }
    private String applied;
    private String script;
    private int generation;
    private final ExecutorService worker=Executors.newFixedThreadPool(2);
    private static final String START="https://music.yandex.ru/";
    private static final String GUARD="window===top&&/^https:\\/\\/music\\.yandex\\.(ru|by|kz|uz|com)$/.test(location.origin)&&window.__ymcMobile?.";
    private static boolean allowed(Uri uri,boolean login){
        if(uri==null||!"https".equals(uri.getScheme())||uri.getUserInfo()!=null||
            (uri.getPort()!=-1&&uri.getPort()!=443)||uri.getHost()==null)return false;
        String host=uri.getHost();
        return host.matches("music\\.yandex\\.(ru|by|kz|uz|com)")||login&&
            host.matches("(((sso\\.)?passport|id|oauth|pass)\\.yandex\\.(ru|by|kz|uz|com)|sso\\.ya\\.ru)");
    }
    private void message(String text){MusicUi.notice(this,text);}
    private static void desktop(WebSettings settings){
        settings.setSupportMultipleWindows(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        Matcher chromium=Pattern.compile("Chrome/([0-9.]+)").matcher(settings.getUserAgentString());
        if(!chromium.find())return;
        String version=chromium.group(1);
        settings.setUserAgentString("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "+
            "(KHTML, like Gecko) Chrome/"+version+" Safari/537.36");
        // The mobile landing page offers Plus but has no player. Keep UA and Client Hints consistent.
        if(WebViewFeature.isFeatureSupported(WebViewFeature.USER_AGENT_METADATA)){
            UserAgentMetadata.BrandVersion brand=new UserAgentMetadata.BrandVersion.Builder()
                .setBrand("Chromium").setMajorVersion(version.split("[.]")[0]).setFullVersion(version).build();
            WebSettingsCompat.setUserAgentMetadata(settings,new UserAgentMetadata.Builder()
                .setBrandVersionList(Collections.singletonList(brand)).setFullVersion(version)
                .setPlatform("Linux").setPlatformVersion("").setArchitecture("x86")
                .setBitness(64).setModel("").setMobile(false).build());
        }
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        try(InputStream in=getAssets().open("ymc/Music.js");ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[8192];
            for(int n;(n=in.read(buf))!=-1;)out.write(buf,0,n);
            script=out.toString(StandardCharsets.UTF_8.name());
        }catch(IOException e){throw new IllegalStateException(e);}
        LinearLayout layout=new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);layout.setBackgroundColor(Screen.DARK);
        layout.setOnApplyWindowInsetsListener((v,i)->{
            v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());return i;
        });
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(Screen.DARK));
        web=new WebView(this);
        if(android.os.Build.VERSION.SDK_INT>=33){
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::navigateBack);
        }
        web.setBackgroundColor(Screen.DARK);
        Button retry=new Button(this);
        retry.setText("Нет соединения · Повторить");
        retry.setVisibility(View.GONE);
        retry.setOnClickListener(v->web.loadUrl(START));
        layout.addView(retry,new LinearLayout.LayoutParams(-1,-2));
        MusicUi.surface(retry,0xff29292d,22);
        retry.setAllCaps(false);
        FrameLayout content=new FrameLayout(this);
        player=new PlayerController(this,web,GUARD,()->foreground&&mounted&&isMusic(),
            this::openSettings,this::toggleLyrics);
        content.addView(web,-1,-1);
        content.addView(player.view(),-1,-1);
        layout.addView(content,new LinearLayout.LayoutParams(-1,0,1));
        setContentView(layout);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setMediaPlaybackRequiresUserGesture(false);
        desktop(s);
        java.util.Set<String> origins=new java.util.HashSet<>(java.util.Arrays.asList(
            "https://music.yandex.ru","https://music.yandex.by","https://music.yandex.kz",
            "https://music.yandex.uz","https://music.yandex.com"));
        if(WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)){
            WebViewCompat.addWebMessageListener(web,"ymcWheelFeedback",origins,(view,message,origin,main,reply)->{
                if(!main||!foreground||!isMusic()||!view.hasWindowFocus()
                    ||message.getType()!=androidx.webkit.WebMessageCompat.TYPE_STRING
                    ||!"tick".equals(message.getData()))return;
                long now=android.os.SystemClock.uptimeMillis();
                if(now-lastTick<45)return;
                lastTick=now;
                view.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
            });
        }
        if(WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)){
            WebViewCompat.addDocumentStartJavaScript(web,script.substring(0,script.indexOf("/*BODY*/"))+"})();",
                origins);
        }
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient(){
            // Serve only the catalog's own URLs to the in-page audio loader.
            // No page-supplied URLs, cookies, or service request headers are forwarded.
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                Uri uri=r.getUrl();
                String path=uri.getEncodedPath();
                if(!allowed(uri,false)||path==null||(!path.startsWith("/.ymc-original/")&&!path.startsWith("/.ymc-cover/")))return null;
                Catalog db=catalog;
                if(!r.isForMainFrame()&&"GET".equals(r.getMethod())&&db!=null&&useOriginals()
                    &&path.matches("/[.]ymc-(original|cover)/[0-9]{1,20}")){
                    String id=uri.getLastPathSegment();
                    Catalog.Song song=db.songs.get(id);
                    if(song!=null&&!getSharedPreferences("preview",MODE_PRIVATE).contains("except."+id)){
                        try{
                            if(path.startsWith("/.ymc-cover/")){
                                if(!song.cover.matches(".+[.](jpg|jpeg|png|webp)([?].*)?"))throw new IOException();
                                byte[] cover=images.get(song.cover);
                                if(cover==null){cover=Net.get(song.cover,3500000);images.put(song.cover,cover);}
                                String type=song.cover.contains(".png")?"image/png":song.cover.contains(".webp")?"image/webp":"image/jpeg";
                                return new WebResourceResponse(type,null,200,"OK",Collections.singletonMap("Cache-Control","private, max-age=3600"),new ByteArrayInputStream(cover));
                            }
                            byte[] data=Net.get(song.audio,24000000);
                            return new WebResourceResponse("audio/mpeg",null,200,"OK",
                                Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(data));
                        }catch(IOException ignored){}
                    }
                }
                return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",
                    Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                Uri uri=r.getUrl();
                if("ymc-mobile".equals(uri.getScheme())){
                    if(isMusic()&&r.isForMainFrame()&&r.hasGesture()){
                        if("ymc-mobile://settings".equals(uri.toString()))openSettings();
                        if("ymc-mobile://lyrics".equals(uri.toString()))toggleLyrics();

                    }
                    return true;
                }
                return r.isForMainFrame()&&!allowed(uri,true);
            }
            @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){
                player.reset();
                retry.setVisibility(View.GONE);
                web.setVisibility(View.VISIBLE);
                generation++;catalogRequest++;lyricRequest++;searching=false;mounted=false;applied=null;
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest request,WebResourceError error){
                if(!request.isForMainFrame()||!request.getUrl().toString().equals(v.getUrl()))return;
                player.reset();retry.setVisibility(View.VISIBLE);web.setVisibility(View.INVISIBLE);
            }
            @Override public void onPageCommitVisible(WebView v,String url){
                if(!mounted&&v.getVisibility()==View.VISIBLE&&isMusic()&&allowed(Uri.parse(url),false))apply();
            }
            @Override public void onPageFinished(WebView v,String url){
                if(!mounted&&v.getVisibility()==View.VISIBLE&&isMusic()&&allowed(Uri.parse(url),false))apply();
            }
        });

        web.loadUrl(START);
        SharedPreferences prefs=getSharedPreferences("preview",MODE_PRIVATE);
        if(prefs.getInt("releaseSeen",0)<10){
            showNotes(this);
            prefs.edit().putInt("releaseSeen",10).apply();
        }
        if(prefs.getBoolean("auto",true))worker.submit(()->{
            try{
                Updates update=Updates.check(getApplicationContext());
                if(update==null)return;
                if(prefs.getBoolean("prefetch",false))update.fetch(getApplicationContext());
                runOnUiThread(()->{if(!isFinishing()&&!isDestroyed())message("Обновление доступно в настройках");});
            }catch(Exception ignored){ /* Manual status and retry in settings. */ }
        });
    }
    private boolean isMusic(){return web.getUrl()!=null&&allowed(Uri.parse(web.getUrl()),false);}
    private void apply(){
        String prefs=getSharedPreferences("ymc.local",MODE_PRIVATE).getString("settings.v1","{}");
        if(mounted&&prefs.equals(applied)){
            applyOriginals();
            if(!getSharedPreferences("preview",MODE_PRIVATE).getBoolean("mornye",false))
                web.evaluateJavascript(GUARD+"closeWords()",null);
            return;
        }
        int pageGeneration=generation;
        web.evaluateJavascript((mounted?"":script)+"\n;"+GUARD+"settings(JSON.parse("+JSONObject.quote(prefs)+"))",
            ok->{
                if(pageGeneration!=generation||!"true".equals(ok))return;
                mounted=true;applied=prefs;applyOriginals();
                if(foreground)player.start();
                if(!getSharedPreferences("preview",MODE_PRIVATE).getBoolean("mornye",false))
                    web.evaluateJavascript(GUARD+"closeWords()",null);
            });
    }
    @Override protected void onResume(){
        super.onResume();foreground=true;
        if(isMusic()){apply();watchLyrics();if(mounted)player.start();}
    }
    @Override protected void onPause(){
        foreground=false;
        player.pause();
        web.removeCallbacks(followLyrics);
        super.onPause();
    }
    @Override protected void onDestroy(){generation++;worker.shutdownNow();player.close();web.destroy();super.onDestroy();}
    // API 26–32 use the legacy callback. Newer devices use the dispatcher above.
    @android.annotation.SuppressLint("GestureBackNavigation")
    @Override public void onBackPressed(){navigateBack();}
    private long lastTick,lastBack;
    private boolean handlingBack;
    private void navigateBack(){
        long now=android.os.SystemClock.uptimeMillis();
        if(handlingBack||now-lastBack<300)return;
        lastBack=now;
        if(player.back())return;
        if(!isMusic()){back();return;}
        int ticket=generation;
        handlingBack=true;
        web.evaluateJavascript(GUARD+"navigateBack()",result->{
            handlingBack=false;
            if(ticket!=generation||!foreground||isDestroyed())return;
            if("\"lyrics\"".equals(result)){lyricRequest++;searching=false;web.removeCallbacks(followLyrics);}
            if("false".equals(result)||!mounted)back();
        });
    }
    private void back(){if(web.canGoBack())web.goBack();else moveTaskToBack(true);}
    private boolean useOriginals(){
        SharedPreferences p=getSharedPreferences("preview",MODE_PRIVATE);
        return p.getBoolean("fc",false)&&p.getBoolean("prefer",true);
    }
    private void applyOriginals(){
        int ticket=++catalogRequest;
        File file=getFileStreamPath("catalog-v2.json");
        if(!useOriginals()){
            catalog=null;
            web.evaluateJavascript(GUARD+"setOriginals([])",null);
            return;
        }
        long modified=file.lastModified();
        Catalog cached=modified==catalogModified?catalog:null;
        worker.submit(()->{
            try{
                Catalog db=cached!=null?cached:!file.isFile()?Plugins.download(file):new Catalog(new String(java.nio.file.Files.readAllBytes(file.toPath()),StandardCharsets.UTF_8));
                SharedPreferences p=getSharedPreferences("preview",MODE_PRIVATE);
                JSONArray ids=new JSONArray();
                for(Catalog.Song song:db.songs.values()){
                    if(p.contains("except."+song.id))continue;
                    ids.put(new JSONArray().put(song.id).put("local").put(song.seconds*1000)
                        .put(song.title).put(song.artist).put(song.album));
                }
                String command=GUARD+"setOriginals("+ids+","+JSONObject.quote(db.source)+")";
                runOnUiThread(()->{
                    if(ticket!=catalogRequest||isDestroyed()||!isMusic()||!useOriginals())return;
                    catalog=db;catalogModified=modified!=0?modified:file.lastModified();
                    web.evaluateJavascript(command,null);
                });
            }catch(Exception e){
                runOnUiThread(()->{
                    if(ticket!=catalogRequest||isDestroyed()||!isMusic())return;
                    catalog=null;
                    web.evaluateJavascript(GUARD+"setOriginals([])",null);
                    message("F_ckCensor · обновите базу замен в плагинах");
                });
            }
        });
    }
    private void openSettings(){
        Intent intent=new Intent(this,Home.class);
        if(!isMusic()){startActivity(intent);return;}
        web.evaluateJavascript(GUARD+"metadata()",json->{
            try{JSONObject data=new JSONObject(json);
                String id=data.optString("trackId");
                intent.putExtra("query",id.matches("[0-9]{1,20}")?id:data.optString("title").substring(0,Math.min(250,data.optString("title").length())));
            }catch(Exception ignored){}
            if(!isDestroyed())startActivity(intent);
        });
    }
    private void toggleLyrics(){
        if(!isMusic())return;
        if(searching){
            lyricRequest++;searching=false;
            web.evaluateJavascript(GUARD+"closeWords()",null);
            return;
        }
        web.evaluateJavascript(GUARD+"closeWords()",closed->{
            if("true".equals(closed))return;
            SharedPreferences p=getSharedPreferences("preview",MODE_PRIVATE);
            if(!p.getBoolean("mornye",false)){
                new AlertDialog.Builder(this).setTitle("Включить Mornye?")
                    .setMessage("Для поиска текста название, исполнитель и длительность отправляются в сервисы текстов LRCLIB, Unison и BiniLyrics.")
                    .setPositiveButton("Включить",(d,i)->{p.edit().putBoolean("mornye",true).apply();lookup();})
                    .setNegativeButton("Отмена",null).show();
            }else lookup();
        });
    }
    private void lookup(){
        final int request=++lyricRequest;
        requestedTrack=player.view().isFull()?player.view().trackKey():null;
        searching=true;
        web.evaluateJavascript(GUARD+"metadata()",json->{
            if(request!=lyricRequest)return;
            try{
                JSONObject data=new JSONObject(json);
                String title=data.getString("title"),artist=data.getString("artist"),id=data.getString("id");
                int duration=data.optInt("duration");
                if(title.isEmpty()||artist.isEmpty()||title.length()>250||artist.length()>250||id.length()>1500)
                    throw new JSONException("metadata");
                if(player.view().isFull())message("Ищу текст…");
                else web.evaluateJavascript(GUARD+"loadingWords("+JSONObject.quote(id)+")",null);
                String key=id+"|"+duration;
                Mornye.Result cached=lyricsCache.get(key);
                if(cached!=null){deliver(request,id,cached);return;}
                worker.submit(()->{
                    Mornye.Result found=null;
                    try{
                        Catalog db=catalog;
                        String trackId=data.optString("trackId");
                        Catalog.Song song=db==null?null:db.songs.get(trackId);
                        if(song!=null&&useOriginals()&&!song.lyrics.isEmpty()&&
                            !getSharedPreferences("preview",MODE_PRIVATE).contains("except."+trackId)){
                            try{found=new Mornye.Result(Net.text(song.lyrics,1900000),"F_ckCensor");}
                            catch(IOException ignored){}
                        }
                        if(found==null||found.rank<2){
                            Mornye.Result other=Mornye.find(title,artist,duration);
                            if(other!=null&&(found==null||other.rank>found.rank))found=other;
                        }
                    }catch(Exception ignored){}
                    if(found!=null&&found.rank>0)lyricsCache.put(key,found);
                    Mornye.Result result=found;
                    runOnUiThread(()->deliver(request,id,result));
                });
            }catch(JSONException e){
                searching=false;
                web.evaluateJavascript(GUARD+"closeWords()",null);
                if(foreground)message("Сначала включите трек в Музыке");
            }
        });
    }
    private void deliver(int request,String id,Mornye.Result words){
        if(request!=lyricRequest||isDestroyed()||!isMusic())return;
        searching=false;
        if(!getSharedPreferences("preview",MODE_PRIVATE).getBoolean("mornye",false))return;
        JSONObject result=new JSONObject();
        try{
            if(words!=null)result.put("lyrics",words.text).put("format",words.format).put("source",words.source);
        }catch(JSONException ignored){}
        if(requestedTrack!=null){
            String key=requestedTrack;
            if(!player.view().isFull()||!key.equals(player.view().trackKey()))return;
            if(words==null){message("Текст пока недоступен");return;}
            web.evaluateJavascript(GUARD+"nativeLines("+result+")",data->{
                if(request!=lyricRequest||isDestroyed()||!key.equals(player.view().trackKey()))return;
                try{player.view().showLyrics(new JSONArray(data));}
                catch(JSONException e){message("Не удалось открыть текст");}
            });
        }else web.evaluateJavascript(GUARD+"finishWords("+JSONObject.quote(id)+","+result+")",ok->watchLyrics());
    }
}
