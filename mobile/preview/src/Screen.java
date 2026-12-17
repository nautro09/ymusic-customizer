package local.ymusic.customizer.preview;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.*;
import android.os.*;
import android.text.*;
import android.view.*;
import android.widget.*;
import java.util.concurrent.*;
import java.util.function.*;

abstract class Screen extends Activity {
    static final int GOLD=0xffffd749,WHITE=0xfff7f6fb,GREY=0xffb5b5c3,DARK=0xff101012;
    final ExecutorService worker=Executors.newSingleThreadExecutor();
    LinearLayout page;
    SharedPreferences prefs;
    int dp(int d){return Math.round(getResources().getDisplayMetrics().density*d);}
    @Override public void onCreate(Bundle b){
        super.onCreate(b);
        prefs=getSharedPreferences("preview",MODE_PRIVATE);
        ScrollView root=new ScrollView(this);
        root.setBackgroundColor(DARK);
        root.setOnApplyWindowInsetsListener((v,i)->{
            v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());
            return i;
        });
        page=new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(dp(20),dp(16),dp(20),dp(30));
        root.addView(page);
        setContentView(root);
    }
    void add(View v,int top){
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);
        lp.topMargin=dp(top);page.addView(v,lp);
    }
    TextView label(String name,int size,int color){
        TextView t=new TextView(this);t.setText(name);t.setTextSize(size);t.setTextColor(color);
        t.setLineSpacing(0,1.08f);if(size>16)t.setTypeface(Typeface.DEFAULT_BOLD);
        add(t,size>16?18:9);return t;
    }
    void heading(String name){label(name,22,WHITE);}
    TextView note(String s){return label(s,14,GREY);}
    void rounded(View v,int fill){
        GradientDrawable g=new GradientDrawable();g.setColor(fill);g.setCornerRadius(dp(16));
        v.setBackground(g);v.setPadding(dp(16),dp(12),dp(16),dp(12));
    }
    Button button(String name,Runnable action){
        Button b=new Button(this);b.setAllCaps(false);b.setTextSize(16);b.setTextColor(WHITE);
        rounded(b,0xff252529);b.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);
        b.setMinHeight(dp(52));b.setText(name);b.setOnClickListener(v->action.run());add(b,10);return b;
    }
    EditText input(String hint){
        EditText t=new EditText(this);t.setHint(hint);t.setSingleLine(true);t.setTextSize(16);
        t.setFilters(new InputFilter[]{new InputFilter.LengthFilter(160)});
        rounded(t,0xff1f1f22);add(t,10);return t;
    }
    Switch toggle(String key,String name,boolean fallback,Consumer<Boolean> change){
        Switch sw=new Switch(this);sw.setText(name);sw.setTextSize(16);sw.setMinHeight(dp(48));
        sw.setChecked(prefs.getBoolean(key,fallback));
        sw.setOnCheckedChangeListener((v,on)->{prefs.edit().putBoolean(key,on).apply();change.accept(on);});
        add(sw,5);return sw;
    }
    <T> void task(Callable<T> work,Consumer<T> success,Consumer<Exception> fail){
        worker.submit(()->{
            try{T obj=work.call();runOnUiThread(()->{if(!isFinishing()&&!isDestroyed())success.accept(obj);});}
            catch(Exception e){runOnUiThread(()->{if(!isFinishing()&&!isDestroyed())fail.accept(e);});}
        });
    }
    @Override protected void onDestroy(){worker.shutdownNow();super.onDestroy();}
}
