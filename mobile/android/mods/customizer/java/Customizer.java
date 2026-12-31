package com.ymusic.lab;

import android.app.AlertDialog;
import android.app.Dialog;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.graphics.*;
import android.graphics.drawable.*;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.animation.ValueAnimator;
import android.util.AttributeSet;
import android.view.*;
import android.widget.*;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** A single settings screen scoped to the My Vibe fragment. */
public final class Customizer extends FrameLayout {
    private static final int DARK=0xff101011;
    private int BG, CARD, WHITE, MUTED, RED;
    private boolean dark;
    private static long reopenUntil;

    private void updateMode() {
        dark=SmartTheme.dark(getContext());
        BG=dark ? 0xff0d0d0e : 0xfff3f3f6;
        CARD=dark ? 0xff1d1d20 : 0xffffffff;
        WHITE=dark ? 0xfffafafa : 0xff19191c;
        MUTED=dark ? 0xffababaf : 0xff626269;
        RED=dark ? 0xffff8888 : 0xffa51b26;
    }
    private int ink() {
        return dark ? color() : Color.rgb(Color.red(color())/3,Color.green(color())/3,Color.blue(color())/3);
    }
    private static final int[] COLORS = SmartTheme.COLORS;
    private static final String[] NAMES = {"Жёлтый","Мятный","Голубой","Сиреневый","Розовый","Оранжевый"};
    private static final String[] TABS = {"Оформление", "Моды", "Настройки"};
    private final SharedPreferences settings;
    private final List<Module> modules = new ArrayList<>();
    private ImageButton launcher;
    private Dialog screen;
    private AlertDialog prompt;
    private LinearLayout content;
    private int tab;
    private boolean fallback;
    private static final String SHORTCUT="ymc.fallback";
    private static final String SETTINGS_ENTRY="ymc.settings";
    private TextView settingsAction;
    private static final ExecutorService UPDATE_WORKER = Executors.newSingleThreadExecutor(r -> {
        Thread thread = new Thread(r, "ymc-updates");
        thread.setDaemon(true);
        return thread;
    });
    private final Handler updateHandler = new Handler(Looper.getMainLooper());
    private Updates.Release updateRelease;
    private Updates.Control updateControl;
    private boolean updateChecking;
    private static final String AUTO_CHECK="autoCheckUpdates";
    private static boolean startupChecked;
    private static java.lang.ref.WeakReference<Customizer> automaticOwner=new java.lang.ref.WeakReference<>(null);
    private boolean updateChecked;
    private boolean updateDownloading;
    private boolean updateReady;
    private String updateError;
    private long updateDone;
    private long updateTotal;
    private boolean updatePendingInstall;
    private Dialog updateDialog;
    private TextView updatePrimary, updateSecondary;
    private TextSwitcher updateHeadline;
    private ScrollView updateNotes;
    private boolean updatePermission;
    private String updateStage;
    private ValueAnimator progressAnimation;
    private ProgressBar updateDialogBar;
    private TextView updateDialogStatus;
    private TextView updateSummary;
    private TextView updateAction;

    static void installSettingsEntry(android.app.Activity activity){
        if(!"ru.yandex.music.settings.SettingsActivity".equals(activity.getClass().getName()))return;
        View frame=activity.findViewById(0x7f0a0327);
        if(frame==null || !(frame.getParent() instanceof ViewGroup))return;
        ViewGroup host=(ViewGroup)frame.getParent();
        Customizer entry=host.findViewWithTag(SETTINGS_ENTRY);
        if(entry==null){
            int id=activity.getResources().getIdentifier("ymc_customizer","layout",activity.getPackageName());
            entry=(Customizer)View.inflate(activity,id,null);
            entry.setTag(SETTINGS_ENTRY);
            entry.addSettingsAction();
            // Same stacking order as the settings fragment, below the player.
            host.addView(entry,host.indexOfChild(frame)+1,new ViewGroup.LayoutParams(-1,-1));
        }
        SmartTheme.menu=new java.lang.ref.WeakReference<>(entry);
        entry.styleLauncher();
    }

    private void addSettingsAction(){
        launcher.setVisibility(GONE);
        settingsAction=text("Customizer",15,WHITE,true);
        settingsAction.setGravity(Gravity.CENTER);
        settingsAction.setPadding(dp(12),0,dp(12),0);
        settingsAction.setBackground(button(Color.TRANSPARENT,24));
        Drawable glyph=launcher.getDrawable().getConstantState().newDrawable().mutate();
        glyph.setBounds(0,0,dp(21),dp(21));
        settingsAction.setCompoundDrawablesRelative(glyph,null,null,null);
        settingsAction.setCompoundDrawablePadding(dp(7));
        settingsAction.setOnClickListener(v->open());
        spring(settingsAction);
        LayoutParams p=new LayoutParams(-2,dp(48),Gravity.TOP|Gravity.END);
        p.setMarginEnd(dp(6));
        p.topMargin=dp(4);
        addView(settingsAction,p);
    }

    @Override protected void onLayout(boolean changed,int l,int t,int r,int b){
        super.onLayout(changed,l,t,r,b);
        if(settingsAction==null)return;
        WindowInsets insets=getRootWindowInsets();
        int[] pos=new int[2];
        getLocationInWindow(pos);
        int top=insets==null?dp(24):insets.getSystemWindowInsetTop();
        settingsAction.offsetTopAndBottom(Math.max(0,top-pos[1]));
    }

    private boolean homeHidden(){
        return settings.getBoolean("hideHomeButton",false) && (WaveUi.visibleTabs&8)!=0;
    }

    // Keep the settings entry reachable even when My Vibe has no tab.
    static void shortcut(View root) {
        View frame=root.findViewById(0x7f0a01f0);
        if(frame==null || !(frame.getParent() instanceof ViewGroup)
                || root.findViewById(0x7f0a00d5)==null) return;
        ViewGroup host=(ViewGroup)frame.getParent();
        Customizer extra=host.findViewWithTag(SHORTCUT);
        boolean noWave=(WaveUi.visibleTabs & 1)==0;
        boolean needed=noWave && ((WaveUi.visibleTabs&8)==0 ||
            !host.getContext().getSharedPreferences("ymc.customizer.v1",0).getBoolean("hideHomeButton",false));
        if(needed && extra==null) {
            Context c=host.getContext();
            int id=c.getResources().getIdentifier("ymc_customizer","layout",c.getPackageName());
            extra=(Customizer)View.inflate(c,id,null);
            extra.fallback=true;
            extra.setTag(SHORTCUT);
            // Above the tab content but below the full player and bottom sheet.
            host.addView(extra,host.indexOfChild(frame)+1,new ViewGroup.LayoutParams(-1,-1));
        } else if(!needed && extra!=null && extra.screen==null) {
            host.removeView(extra);
        }
        syncLauncher(frame,noWave);
    }

    private static void syncLauncher(View v,boolean hidden) {
        if(v instanceof Customizer) {
            Customizer menu=(Customizer)v;
            menu.launcher.setVisibility(hidden || menu.homeHidden() ? INVISIBLE : VISIBLE);
            if(!hidden) {
                SmartTheme.menu=new java.lang.ref.WeakReference<>(menu);
                menu.styleLauncher();
            }
        } else if(v instanceof ViewGroup) {
            ViewGroup group=(ViewGroup)v;
            for(int i=0;i<group.getChildCount();i++) syncLauncher(group.getChildAt(i),hidden);
        }
    }

    public Customizer(Context context, AttributeSet attrs) {
        super(context, attrs);
        updateMode();
        settings = context.getSharedPreferences("ymc.customizer.v1", Context.MODE_PRIVATE);
        try{
            Class<?> local=Class.forName("com.ymusic.lab.FckCensor");
            SharedPreferences p=context.getSharedPreferences("ymc.fckcensor",0);
            register(new Module(){
                public String title(){return "F_ckCensor";}
                public SharedPreferences preferences(){return p;}
                public void setActive(boolean on){
                    if(!p.getBoolean("removed",false))p.edit().putBoolean("enabled",on).apply();
                    try{local.getMethod("active",boolean.class).invoke(null,on);}
                    catch(ReflectiveOperationException e){android.util.Log.w("Customizer","Catalog unavailable",e);}
                }
                public void bind(TextView status){
                    try{local.getMethod("bind",TextView.class).invoke(null,status);}
                    catch(ReflectiveOperationException e){status.setText("База недоступна");}
                }
                public void manage(){
                    try{local.getMethod("manage",boolean.class,int.class).invoke(null,dark,color());}
                    catch(ReflectiveOperationException e){Toast.makeText(getContext(),"Не удалось открыть замены",Toast.LENGTH_SHORT).show();}
                }
                public void clear(){
                    try{local.getMethod("clear").invoke(null);}
                    catch(ReflectiveOperationException e){android.util.Log.w("Customizer","Cannot clear catalog",e);}
                }
            });
        }catch(ClassNotFoundException ignored){}
        if(LyricSources.PLUGIN!=null){
            SharedPreferences p=context.getSharedPreferences("ymc.mornye",0);
            if(!p.contains("enabled")&&!p.getBoolean("removed",false))p.edit().putBoolean("enabled",false).apply();
            register(new Module(){
                public String title(){return "Mornye";}
                public SharedPreferences preferences(){return p;}
                public void setActive(boolean on){
                    if(on!=p.getBoolean("enabled",false))p.edit().putBoolean("enabled",on).apply();
                    Lyrics.reset();
                }
            });
        }
    }

    public static View wrap(View wave) {
        Context c = wave.getContext();
        int id = c.getResources().getIdentifier("ymc_customizer", "layout", c.getPackageName());
        Customizer root = (Customizer) View.inflate(c, id, null);
        root.addView(wave, 0);
        root.addView(new SpectrumView(c,root.settings,false),1,new LayoutParams(-1,-1));
        return root;
    }

    @Override protected void onFinishInflate() {
        super.onFinishInflate();
        launcher = (ImageButton) getChildAt(0);
        spring(launcher);
        launcher.setOnClickListener(v -> open());
        styleLauncher();
    }

    private ScrollView viewport;
    private SettingsPage page;
    private ExpressiveSlider held;
    private boolean pendingRender;

    // Keep the original SeekBar attached and in charge of the touch sequence.
    private final class SettingsPage extends LinearLayout {
        private final Rect bounds=new Rect();
        private ExpressiveSlider focusSlider;
        private float reveal;
        private android.animation.ValueAnimator fade;

        void preview(ExpressiveSlider slider,boolean show){
            if(fade!=null)fade.cancel();
            focusSlider=slider;
            float target=show?1f:0f;
            if(reveal==target){if(!show)finishPreview();return;}
            fade=android.animation.ValueAnimator.ofFloat(reveal,target);
            fade.setDuration(show?210:240);
            fade.setInterpolator(new android.view.animation.PathInterpolator(.2f,0f,.2f,1f));
            fade.addUpdateListener(a->{
                if(this!=page)return;
                reveal=(float)a.getAnimatedValue();
                invalidate();
                if(!show && reveal==0f)finishPreview();
            });
            fade.start();
        }

        private void finishPreview(){
            focusSlider=null;
            if(pendingRender)post(()->{if(this==page && pendingRender)render();});
        }

        SettingsPage() {
            super(Customizer.this.getContext());
            setOrientation(VERTICAL);
            setMotionEventSplittingEnabled(false);
        }

        @Override protected void dispatchDraw(Canvas canvas) {
            if (focusSlider==null || reveal==0f) {
                canvas.drawColor(BG);
                super.dispatchDraw(canvas);
                return;
            }
            if(reveal<1f){
                int layer=canvas.saveLayerAlpha(0,0,getWidth(),getHeight(),Math.round(255*(1-reveal)));
                canvas.drawColor(BG);
                super.dispatchDraw(canvas);
                canvas.restoreToCount(layer);
            }
            focusSlider.getDrawingRect(bounds);
            offsetDescendantRectToMyCoords(focusSlider,bounds);
            int save=canvas.save();
            canvas.translate(bounds.left,bounds.top);
            focusSlider.draw(canvas);
            canvas.restoreToCount(save);
        }

        @Override public void onWindowFocusChanged(boolean focused) {
            super.onWindowFocusChanged(focused);
            if (!focused && this==page && held!=null) held.release();
        }
    }
    private int rendered = -1;
    private Bitmap wave;
    private ImageView preview;

    @Override protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        post(this::checkOnLaunch);
        if (android.os.SystemClock.uptimeMillis()<reopenUntil) {
            reopenUntil=0;
            post(() -> { if (isAttachedToWindow()) open(); });
        }
        if(settingsAction==null && !fallback && (WaveUi.visibleTabs&1)==0) launcher.setVisibility(INVISIBLE);
        else SmartTheme.menu = new java.lang.ref.WeakReference<>(this);
        styleLauncher();
    }

    void trackChanged() {
        styleLauncher();
        if (screen!=null && (tab==0 || query!=null)) render();
    }

    private void spring(View view) {
        android.animation.StateListAnimator states = new android.animation.StateListAnimator();
        for (boolean pressed : new boolean[]{true,false}) {
            float scale = pressed ? .91f : 1f;
            android.animation.ObjectAnimator a = android.animation.ObjectAnimator.ofPropertyValuesHolder(view,
                android.animation.PropertyValuesHolder.ofFloat("scaleX",scale),
                android.animation.PropertyValuesHolder.ofFloat("scaleY",scale));
            a.setDuration(pressed ? 105 : 310);
            if (!pressed) a.setInterpolator(new android.view.animation.OvershootInterpolator(1.7f));
            states.addState(pressed ? new int[]{android.R.attr.state_pressed} : new int[]{},a);
        }
        view.setStateListAnimator(states);
    }

    @Override protected void onDetachedFromWindow() {
        if (SmartTheme.menu.get()==this) SmartTheme.menu.clear();
        cancelUpdateWork();
        if (updateDialog != null) updateDialog.dismiss();
        if (prompt != null) prompt.dismiss();
        if (screen != null) screen.dismiss();
        super.onDetachedFromWindow();
    }

    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            continuePendingInstall();
            checkOnLaunch();
        }
    }

    private void checkOnLaunch() {
        if(startupChecked || !isAttachedToWindow() || !hasWindowFocus())return;
        startupChecked=true;
        if(!settings.getBoolean(AUTO_CHECK,true)){
            android.util.Log.i("YmcUpdates","Startup check disabled");
            return;
        }
        checkUpdates(false);
    }

    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    private int color() { return SmartTheme.color(settings); }
    // Optional modules are compiled separately. Keep the UI bridge independent
    // of the current menu instance, which may be detached on the player screen.
    public static int[] moduleTheme(Context c){
        return new int[]{SmartTheme.dark(c)?1:0,
            SmartTheme.color(c.getSharedPreferences("ymc.customizer.v1",Context.MODE_PRIVATE))};
    }
    private int radius() { return new int[]{24, 15, 6}[settings.getInt("shape", 0)]; }
    private boolean left() { return settings.getInt("side", 1) == 0; }
    private void styleLauncher() {
        if(settingsAction!=null){tintLauncher();return;}
        launcher.setVisibility(homeHidden() || !fallback && (WaveUi.visibleTabs&1)==0 ? INVISIBLE : VISIBLE);
        LayoutParams p = new LayoutParams(dp(48), dp(48), Gravity.TOP | (left() ? Gravity.LEFT : Gravity.RIGHT));
        // Match the search action's 28 dp centre inset and 48 dp touch target.
        p.leftMargin = p.rightMargin = dp(4);
        p.topMargin = dp(76);
        launcher.setLayoutParams(p);
        tintLauncher();
        launcher.setBackground(button(Color.TRANSPARENT, radius()));
        launcher.setAlpha(settings.getInt("opacity", 100) / 100f);
    }
    void tintLauncher(){
        if(launcher!=null)launcher.setColorFilter(SmartTheme.searchColor());
        if(settingsAction!=null){
            int tint=SmartTheme.dark(getContext())?SmartTheme.searchColor():ink();
            settingsAction.setTextColor(tint);
            settingsAction.getCompoundDrawablesRelative()[0].setTint(tint);
        }
    }

    private GradientDrawable shape(int fill, int radius) {
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(fill);
        bg.setCornerRadius(dp(radius));
        return bg;
    }
    private Drawable button(int fill, int radius) {
        return new RippleDrawable(ColorStateList.valueOf(0x33ffffff), shape(fill, radius), shape(WHITE, radius));
    }
    private LinearLayout group(boolean vertical) {
        LinearLayout row = new LinearLayout(getContext());
        row.setOrientation(vertical ? LinearLayout.VERTICAL : LinearLayout.HORIZONTAL);
        row.setGravity(vertical ? Gravity.TOP : Gravity.CENTER_VERTICAL);
        return row;
    }
    private void add(LinearLayout parent, View view, int gap) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2);
        p.topMargin = dp(gap);
        parent.addView(view, p);
    }
    private void expand(LinearLayout row, View v) {
        row.addView(v, new LinearLayout.LayoutParams(0, -2, 1));
    }
    private TextView text(String title, int size, int tint, boolean bold) {
        TextView v = new TextView(getContext());
        v.setText(title);
        v.setTextSize(size);
        v.setTextColor(tint);
        v.setGravity(Gravity.CENTER_VERTICAL);
        if (bold) v.setTypeface(Typeface.DEFAULT_BOLD);
        return v;
    }
    private TextView action(String title, int tint, int fill, OnClickListener listener) {
        TextView v = text(title, 14, tint, true);
        v.setGravity(Gravity.CENTER);
        v.setMinHeight(dp(48));
        v.setBackground(button(fill, 24));
        spring(v);
        v.setOnClickListener(view -> {
            if (settings.getBoolean("haptic", true)) view.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
            listener.onClick(view);
        });
        return v;
    }
    private LinearLayout card() {
        LinearLayout v = group(true);
        v.setBackground(shape(CARD, 22));
        v.setPadding(dp(16),dp(16),dp(16),dp(16));
        add(content, v, 14);
        return v;
    }
    private void open() {
        if (screen != null) return;
        updateMode();
        tab = settings.getBoolean("remember", false) ? settings.getInt("tab", 0) : 0;
        if (SmartTheme.cover==null && settingsAction==null) captureWave();
        screen = new Dialog(getContext(), dark ? android.R.style.Theme_Material_NoActionBar : android.R.style.Theme_Material_Light_NoActionBar);
        screen.setOnDismissListener(d -> {
            if (updateDialog != null) updateDialog.dismiss();
            if(!updateChecking || automaticOwner.get()!=this)cancelUpdateWork();
            updatePendingInstall=false;
            updateSummary=null; updateAction=null;
            SpectrumView.adjusting(false);
            query=null; screen=null; page=null; held=null; pendingRender=false;
            content=null; viewport=null; rendered=-1; wave=null; preview=null; sampleView=null; previewButton=null;
            if(fallback && isAttachedToWindow()) post(() -> shortcut(getRootView()));
        });
        Window window = screen.getWindow();
        window.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
        window.clearFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
        window.setFormat(PixelFormat.TRANSLUCENT);
        window.setStatusBarColor(BG);
        window.setNavigationBarColor(BG);
        render();
        screen.show();
        window.setLayout(-1, -1);
        bars(window);
        window.getDecorView().getViewTreeObserver().addOnWindowFocusChangeListener(focused -> {
            if (focused) continuePendingInstall();
        });

    }

    private void bars(Window window) {
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            window.getInsetsController().setSystemBarsAppearance(dark ? 0 : 24,
                WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS |
                WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
        } else {
            window.getDecorView().setSystemUiVisibility(dark ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
    }

    private String query;
    private static String normalized(String s) {
        return s.toLowerCase(java.util.Locale.ROOT).replace('ё','е');
    }

    private void keywords(View v,StringBuilder b) {
        if (v instanceof TextView) b.append(' ').append(((TextView)v).getText());
        if (v.getContentDescription()!=null) b.append(' ').append(v.getContentDescription());
        if (v instanceof ViewGroup) {
            ViewGroup group=(ViewGroup)v;
            for(int i=0;i<group.getChildCount();i++) keywords(group.getChildAt(i),b);
        }
    }

    private void searchResults(boolean focus) {
        appearance();
        preferences();
        if (!modules.isEmpty()) modList();
        int count=content.getChildCount();
        String[] index=new String[count];
        for(int i=0;i<count;i++) {
            StringBuilder b=new StringBuilder();
            keywords(content.getChildAt(i),b);
            index[i]=normalized(b.toString());
        }
        TextView empty=text("Ничего не найдено. Попробуйте другое слово.",16,MUTED,false);
        add(content,empty,24);
        EditText input=new EditText(getContext());
        input.setSingleLine(true);
        input.setHint("Поиск по настройкам");
        input.setTextColor(WHITE);
        input.setHintTextColor(MUTED);
        input.setTextSize(16);
        input.setBackground(shape(CARD,24));
        input.setPadding(dp(18),0,dp(12),0);
        input.setImeOptions(android.view.inputmethod.EditorInfo.IME_ACTION_DONE);
        LinearLayout row=group(false);
        row.setPadding(dp(16),dp(12),dp(12),0);
        row.addView(input,new LinearLayout.LayoutParams(0,dp(48),1));
        row.addView(action("Готово",ink(),0,v -> {
            getContext().getSystemService(android.view.inputmethod.InputMethodManager.class)
                .hideSoftInputFromWindow(input.getWindowToken(),0);
            query=null;
            rendered=-1;
            render();
        }),dp(76),dp(48));
        page.addView(row,0);
        input.addTextChangedListener(new android.text.TextWatcher() {
            public void beforeTextChanged(CharSequence s,int a,int b,int c) {}
            public void afterTextChanged(android.text.Editable s) {}
            public void onTextChanged(CharSequence s,int a,int b,int c) {
                query=s.toString();
                String[] words=normalized(query.trim()).split("\\s+");
                boolean any=false;
                for(int i=0;i<count;i++) {
                    boolean show=i!=0; // Skip the decorative cover.
                    for(String word:words) show &= index[i].contains(word);
                    content.getChildAt(i).setVisibility(show ? VISIBLE : GONE);
                    any |= show;
                }
                empty.setVisibility(any ? GONE : VISIBLE);
                viewport.scrollTo(0,0);
            }
        });
        input.setText(query);
        input.setSelection(query.length());
        if (focus) input.post(() -> {
            input.requestFocus();
            getContext().getSystemService(android.view.inputmethod.InputMethodManager.class)
                .showSoftInput(input,0);
        });
    }

    private void render() {
        if (held!=null || page!=null && page.reveal>0f) {
            pendingRender=true;
            return;
        }
        pendingRender=false;
        int scrollY = rendered==tab && viewport!=null ? viewport.getScrollY() : 0;
        int previous = rendered;
        rendered = tab;
        updateSummary=null; updateAction=null;
        page = new SettingsPage();
        page.setFitsSystemWindows(true);
        LinearLayout header = group(false);
        header.setPadding(dp(20),dp(12),dp(16),0);
        TextView title = text("Customizer", 30, WHITE, true);
        title.setLetterSpacing(-.04f);
        expand(header, title);
        ImageButton find=new ImageButton(getContext());
        find.setImageResource(android.R.drawable.ic_menu_search);
        find.setColorFilter(WHITE);
        find.setContentDescription("Поиск по настройкам");
        find.setBackground(button(CARD,24));
        spring(find);
        find.setOnClickListener(v -> { query=""; rendered=-2; render(); });
        LinearLayout.LayoutParams fp=new LinearLayout.LayoutParams(dp(48),dp(48));
        fp.rightMargin=dp(8);
        header.addView(find,fp);
        TextView close = action("×", WHITE, CARD, v -> screen.dismiss());
        close.setContentDescription("Закрыть");
        close.setTextSize(25);
        header.addView(close, dp(48), dp(48));
        add(page, header, 0);

        LinearLayout tabs = new CapsuleRow(previous,tab);
        tabs.setPadding(dp(12),0,dp(12),0);
        for (int i = 0; i < TABS.length; i++) {
            final int index = i;
            TextView t = action(TABS[i], i == tab ? DARK : MUTED, 0, v -> {
                if (tab==index) return;
                tab = index;
                settings.edit().putInt("tab", tab).apply();
                render();
            });
            t.setSelected(i == tab);
            tabs.addView(t, new LinearLayout.LayoutParams(0, -2, i == 0 ? 1.28f : i == 1 ? .75f : 1.1f));
        }
        add(page, tabs, 16);
        ScrollView scroll = new ScrollView(getContext());
        viewport = scroll;
        content = group(true);
        content.setPadding(dp(16), dp(6), dp(16), dp(28));
        scroll.addView(content);
        page.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
        if (query!=null) {
            header.setVisibility(GONE);
            tabs.setVisibility(GONE);
            searchResults(previous==-2);
        } else if (tab == 0) appearance();
        else if (tab == 1) modList();
        else preferences();
        screen.setContentView(page);
        if (scrollY>0) scroll.addOnLayoutChangeListener(new View.OnLayoutChangeListener(){
            public void onLayoutChange(View v,int l,int t,int r,int b,int ol,int ot,int or,int ob){
                v.removeOnLayoutChangeListener(this);
                v.scrollTo(0,scrollY);
            }
        });
        if (previous!=tab) {
            content.setAlpha(0f);
            content.setTranslationX(dp(previous<tab ? 22 : -22));
            content.animate().alpha(1f).translationX(0).setDuration(320)
                .setInterpolator(new android.view.animation.DecelerateInterpolator(2)).start();
        }
    }

    private void captureWave() {
        if (android.os.Build.VERSION.SDK_INT<26 || getWidth()<1 || getHeight()<1) return;
        Context c = getContext();
        while (c instanceof android.content.ContextWrapper && !(c instanceof android.app.Activity))
            c=((android.content.ContextWrapper)c).getBaseContext();
        if (!(c instanceof android.app.Activity)) return;
        int[] pos=new int[2];
        getLocationInWindow(pos);
        int h=Math.min(getHeight(),getWidth()/2);
        int top=pos[1]+(getHeight()-h)/2;
        Bitmap frame=Bitmap.createBitmap(800,400,Bitmap.Config.ARGB_8888);
        try {
            PixelCopy.request(((android.app.Activity)c).getWindow(),
                new Rect(pos[0],top,pos[0]+getWidth(),top+h),frame,status -> {
                    if (status==PixelCopy.SUCCESS && screen!=null) {
                        wave=frame;
                        if (SmartTheme.cover==null && preview!=null) preview.setImageBitmap(frame);
                    }
                },getHandler());
        } catch (IllegalArgumentException ignored) { /* window is leaving */ }
    }

    private void appearance() {
        FrameLayout hero = new FrameLayout(getContext());
        hero.setBackground(shape(0xff19191c, 24));
        hero.setClipToOutline(true);
        preview = new ImageView(getContext());
        preview.setScaleType(ImageView.ScaleType.CENTER_CROP);
        Bitmap art=SmartTheme.cover;
        preview.setImageBitmap(art!=null ? art : wave);
        hero.addView(preview,-1,-1);
        View shade = new View(getContext());
        shade.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
            new int[]{color() & 0x33ffffff,0x00000000,0x1709090a,0xc509090a,0xf509090a}));
        hero.addView(shade,-1,-1);
        previewButton=null;
        LinearLayout info=group(false);
        info.setPadding(dp(16),0,dp(16),dp(14));
        LinearLayout meta=group(true);
        TextView title=text(SmartTheme.title.isEmpty() ? "Яндекс Музыка" : SmartTheme.title,19,Color.WHITE,true);
        title.setSingleLine();
        title.setEllipsize(android.text.TextUtils.TruncateAt.END);
        add(meta,title,0);
        TextView artist=text(SmartTheme.artist,14,0xffeeeeee,false);
        artist.setSingleLine();
        if (!SmartTheme.artist.isEmpty()) add(meta,artist,2);
        expand(info,meta);
        TextView play=text("▶",19,DARK,true);
        previewButton=play;
        play.setGravity(Gravity.CENTER);
        play.setBackground(shape(color(),24));
        info.addView(play,dp(46),dp(46));
        hero.addView(info,new LayoutParams(-1,-2,Gravity.BOTTOM));
        ImageView sample = new ImageView(getContext());
        sample.setImageDrawable(launcher.getDrawable().getConstantState().newDrawable().mutate());
        sample.setColorFilter(SmartTheme.searchColor());
        sample.setPadding(dp(10),dp(10),dp(10),dp(10));
        sample.setAlpha(homeHidden()?0f:settings.getInt("opacity",100)/100f);
        LayoutParams p = new LayoutParams(dp(42),dp(42),Gravity.TOP | (left() ? Gravity.LEFT : Gravity.RIGHT));
        p.topMargin = p.leftMargin = p.rightMargin = dp(12);
        hero.addView(sample,p);
        LinearLayout.LayoutParams hp = new LinearLayout.LayoutParams(-1,dp(188));
        hp.topMargin = dp(14);
        content.addView(hero, hp);

        LinearLayout modes=card();
        choices(modes,"Тема приложения","mode",0,"Системная","Светлая","Тёмная");
        boolean smart=settings.getBoolean("smart",false);
        LinearLayout theme=card();
        theme.setContentDescription("Умная тема, фон волны, насыщенность, палитра, переход, шейдер, видимость анимации");
        Switch auto=toggle("Умная тема",smart,(v,on) -> {
            settings.edit().putBoolean("smart",on).apply();
            SmartTheme.refresh();
            styleLauncher();
            v.postDelayed(() -> { if (screen!=null && (tab==0 || query!=null)) render(); },210);
        });
        auto.setTypeface(Typeface.DEFAULT_BOLD);
        auto.setTextSize(19);
        add(theme,auto,0);
        add(theme,text(smart && !SmartTheme.hasPalette()
            ? "Пока нет обложки, используем ручной акцент."
            : "Цвет кнопок и фона подстраивается под обложку трека.",14,MUTED,false),0);
        if (smart) {
            add(theme,toggle("Фон «Моей волны»",settings.getBoolean("waveBackground",true),(v,on) -> {
                settings.edit().putBoolean("waveBackground",on).apply();
                SmartTheme.refresh();
            }),8);
            add(theme,toggle("Два цвета обложки",settings.getBoolean("dualAccent",false),(v,on)->{
                settings.edit().putBoolean("dualAccent",on).apply();
                SmartTheme.refresh();
            }),8);
            add(theme,text("Градиент эквалайзера и подсветки слов, если на обложке есть второй оттенок.",14,MUTED,false),4);
            choices(theme,"Палитра","style",3,"Баланс","Мягкая","Яркая","По теме");
            slider(theme,"Насыщенность","strength",0,100,92);
            slider(theme,"Переход","duration",0,40,22);
            add(theme,text("Анимация «Моей волны»",17,WHITE,true),12);
            slider(theme,"Видимость волны","waveVisibility",0,300,100);
            slider(theme,"Насыщенность волны","waveSaturation",0,250,100);
        }

        spectrumPanel();
        LinearLayout palette = card();
        LinearLayout label = group(false);
        expand(label, text("Ручной акцент", 17, smart?MUTED:WHITE, true));
        label.addView(text(smart?"Умная тема":NAMES[settings.getInt("color",0)], 14, MUTED, false));
        add(palette, label, 0);
        LinearLayout row = group(false);
        for (int i = 0; i < COLORS.length; i++) {
            final int index = i;
            FrameLayout box = new FrameLayout(getContext());
            boolean selected = !smart && color() == COLORS[i];
            spring(box);
            box.setContentDescription(NAMES[i]);
            box.setSelected(selected);
            box.setMinimumHeight(dp(48));
            TextView dot = text(selected ? "✓" : "", 19, DARK, true);
            dot.setGravity(Gravity.CENTER);
            dot.setBackground(shape(smart?(dark?0xff555559:0xffc7c7cc):COLORS[i], 20));
            box.addView(dot, new LayoutParams(dp(36), dp(36), Gravity.CENTER));
            if (selected) pop(dot);
            box.setEnabled(!smart);
            if(!smart)box.setOnClickListener(v -> choose("color", index));
            expand(row, box);
        }
        add(palette, row, 12);
        LinearLayout panel = card();
        add(panel, text("Кнопка Customizer", 18, WHITE, true), 0);
        add(panel,toggle("Показывать на главном экране",!homeHidden(),(v,on)->{
            if(!on && (WaveUi.visibleTabs&8)==0){
                v.setChecked(true);
                Toast.makeText(getContext(),"Сначала верните вкладку «Коллекция» для доступа к настройкам",Toast.LENGTH_LONG).show();
                return;
            }
            settings.edit().putBoolean("hideHomeButton",!on).apply();
            styleLauncher();
            sample.setAlpha(on?settings.getInt("opacity",100)/100f:0f);
        }),8);
        add(panel,text("Другой вход — Коллекция → Профиль → Настройки → Customizer.",14,MUTED,false),4);
        choices(panel, "Положение", "side", 1, "Слева", "Справа");
        choices(panel, "Форма при нажатии", "shape", 0, "Круг", "Мягкая", "Квадрат");
        slider(panel,"Непрозрачность","opacity",35,100,100);
        sampleView=sample;
    }

    private ImageView sampleView;
    private TextView previewButton;

    // Keep native touch handling, keyboard controls and accessibility range.
    private final class ExpressiveSlider extends SeekBar {
        private final Paint ink=new Paint(Paint.ANTI_ALIAS_FLAG);
        private float stretch;
        private float downX;
        private boolean previewing;
        private final Runnable revealSlider=()->{
            if(held!=this || page==null || previewing || !isAttachedToWindow()
                    || !settings.getBoolean("sliderPreview",true))return;
            previewing=true;
            page.preview(this,true);
        };
        private android.animation.ValueAnimator press;

        ExpressiveSlider() {
            super(Customizer.this.getContext());
            setPadding(dp(12),0,dp(12),0);
            setBackground(null);
        }
        private void redraw() {
            invalidate();
            if (page!=null && page.focusSlider==this) page.invalidate();
        }

        @Override public boolean onTouchEvent(MotionEvent event) {
            int action=event.getActionMasked();
            if (action==MotionEvent.ACTION_DOWN && isEnabled()) {
                held=this;
                downX=event.getX();
                postDelayed(revealSlider,180);
            }else if(action==MotionEvent.ACTION_MOVE && held==this && !previewing
                    && Math.abs(event.getX()-downX)>ViewConfiguration.get(getContext()).getScaledTouchSlop()){
                revealSlider.run();
            }
            boolean handled=super.onTouchEvent(event);
            if (!handled || action==MotionEvent.ACTION_UP || action==MotionEvent.ACTION_CANCEL)
                release();
            return handled;
        }

        void release() {
            removeCallbacks(revealSlider);
            if (held!=this) return;
            held=null;
            if (screen==null) return;
            if(previewing)page.preview(this,false);
            else if(pendingRender)post(()->{if(screen!=null && pendingRender)render();});
            previewing=false;
        }

        void stretchTo(float target) {
            if (press!=null) press.cancel();
            press=android.animation.ValueAnimator.ofFloat(stretch,target);
            press.setDuration(target==1 ? 130 : 320);
            press.setInterpolator(new android.view.animation.OvershootInterpolator(1.5f));
            press.addUpdateListener(a -> { stretch=(float)a.getAnimatedValue(); redraw(); });
            press.start();
        }
        @Override protected synchronized void onDraw(Canvas canvas) {
            float center=getHeight()/2f, h=dp(6)+stretch*dp(2);
            float start=getPaddingLeft(), end=getWidth()-getPaddingRight();
            float x=start+(end-start)*getProgress()/getMax();
            float gap=dp(5), thumb=dp(2)+stretch*dp(1);
            if (getLayoutDirection()==LAYOUT_DIRECTION_RTL) canvas.scale(-1,1,getWidth()/2f,center);
            ink.setColor(dark ? 0xff444448 : 0xffdbdbe0);
            if (x+gap<end) canvas.drawRoundRect(x+gap,center-h,end,center+h,h,h,ink);
            ink.setColor(color());
            if (x-gap>start) canvas.drawRoundRect(start,center-h,x-gap,center+h,h,h,ink);
            float height=dp(15)+stretch*dp(4);
            canvas.drawRoundRect(x-thumb,center-height,x+thumb,center+height,thumb,thumb,ink);
        }
    }

    private void pop(View v) {
        v.setScaleX(.82f);
        v.setScaleY(.82f);
        v.animate().scaleX(1).scaleY(1).setDuration(320)
            .setInterpolator(new android.view.animation.OvershootInterpolator(2)).start();
    }

    private void spectrumPanel(){
        LinearLayout panel=card();
        panel.setContentDescription("Эквалайзер, спектр, визуализатор, лента, столбцы, контур, пиксели, точки");
        boolean on=settings.getBoolean("spectrumEnabled",false);
        Switch master=toggle("Эквалайзер",on,(v,checked)->{
            settings.edit().putBoolean("spectrumEnabled",checked).apply();
            WaveUi.refresh(getRootView(),settings);
            v.postDelayed(()->{if(v.isAttachedToWindow())render();},220);
        });
        master.setTextSize(19);master.setTypeface(Typeface.DEFAULT_BOLD);
        add(panel,master,0);
        add(panel,text("Спектр музыки на главном экране. Не меняет звучание.",14,MUTED,false),4);
        if(!on)return;
        SpectrumView demo=new SpectrumView(getContext(),settings,true);
        demo.setBackground(shape(0xff141418,18));
        demo.setClipToOutline(true);
        add(panel,demo,14);
        demo.getLayoutParams().height=dp(92);
        int style=settings.getInt("spectrumStyle",0);
        add(panel,action(SpectrumView.STYLES[style]+"   ▾",ink(),dark?0xff303035:0xffeeeef2,v->
            new AlertDialog.Builder(getContext()).setTitle("Стиль эквалайзера")
                .setSingleChoiceItems(SpectrumView.STYLES,style,(dialog,index)->{
                    SpectrumView.preset(settings,index);dialog.dismiss();render();
                }).show()),10);
        add(panel,toggle("До нижнего края экрана",settings.getBoolean("spectrumEdge",false),(v,x)->
            settings.edit().putBoolean("spectrumEdge",x).apply()),8);
        slider(panel,"Яркость рисунка","spectrumOpacity",0,100,81);
        slider(panel,"Чувствительность к звуку","spectrumGain",25,250,125);
        slider(panel,"Высота на фоне","spectrumHeight",6,45,23);
        choices(panel,"Цвета","spectrumColors",0,"Из темы","Свои");
        int gradient=settings.getInt("spectrumGradient",2);
        choices(panel,"Заливка","spectrumGradient",2,"Один","Вверх","Вправо","Наискось");
        if(settings.getInt("spectrumColors",0)==1){
            LinearLayout colors=group(false);
            String[] keys={"spectrumStart","spectrumMid","spectrumEnd"};
            int[] defaults={0xff8b5cf6,0xffc688ff,0xff22d3ee};
            for(int i=0;i<(gradient==0?1:3);i++){
                String key=keys[i];
                int col=settings.getInt(key,defaults[i]);
                String hex=String.format("#%06X",col&0xffffff);
                TextView pick=action(hex,Color.luminance(col)>.4?Color.BLACK:Color.WHITE,col,v->{
                    EditText input=new EditText(getContext());input.setText(hex);input.selectAll();
                    AlertDialog d=new AlertDialog.Builder(getContext()).setTitle("Цвет #RRGGBB").setView(input)
                        .setNegativeButton("Отмена",null).setPositiveButton("Применить",null).show();
                    d.getButton(-1).setOnClickListener(ok->{
                        String value=input.getText().toString().trim();
                        if(!value.matches("#?[0-9a-fA-F]{6}")){input.setError("Введите 6 цифр HEX");return;}
                        settings.edit().putInt(key,Color.parseColor(value.startsWith("#")?value:"#"+value)).apply();
                        d.dismiss();render();
                    });
                });
                pick.setTextSize(12);expand(colors,pick);
            }
            add(panel,colors,8);
        }
        slider(panel,"Свечение","spectrumGlow",0,100,34);
        choices(panel,"Дополнительный слой","spectrumOverlay",2,"Нет","Сетка","Эхо");
        if(settings.getInt("spectrumOverlay",2)!=0)slider(panel,"Видимость слоя","spectrumOverlayAmount",0,100,32);
        choices(panel,"Распределение частот","spectrumLayout",0,"Слева направо","Зеркально");
        choices(panel,"Динамика","spectrumDynamics",0,"Ровная","Мягкая","Резкая");
        slider(panel,"Число полос","spectrumBands",16,120,72);
        slider(panel,"Скорость реакции","spectrumResponse",5,100,72);
        slider(panel,"Затухание к краям","spectrumTaper",0,100,52);
        if(style==0||style==2)slider(panel,"Толщина контура","spectrumLineWidth",1,8,2);
        else{
            slider(panel,"Ширина элементов","spectrumWidth",20,100,78);
            if(style!=4){
                slider(panel,"Скругление","spectrumRound",0,14,5);
                add(panel,toggle("Пиковые отметки",settings.getBoolean("spectrumPeaks",true),
                    (v,x)->settings.edit().putBoolean("spectrumPeaks",x).apply()),8);
            }
        }
        choices(panel,"Когда звука нет","spectrumIdle",0,"Тихая линия","Скрывать");
    }

    private String amount(String key,int n) {
        if(key.equals("spectrumBands"))return String.valueOf(n);
        if(key.equals("spectrumLineWidth")||key.equals("spectrumRound")||key.equals("waveCoverLift"))return n+" dp";
        return key.equals("duration") ? String.format("%.1f с",n/10f) : n+"%";
    }

    private void slider(LinearLayout panel,String label,String key,int min,int max,int def) {
        LinearLayout row=group(false);
        expand(row,text(label,14,MUTED,false));
        int initial=settings.getInt(key,def);
        TextView value=text(amount(key,initial),14,ink(),true);
        row.addView(value);
        add(panel,row,16);
        ExpressiveSlider slider=new ExpressiveSlider();
        slider.setContentDescription(label);
        slider.setMax(max-min);
        slider.setProgress(initial-min);
        slider.setThumbTintList(ColorStateList.valueOf(color()));
        slider.setProgressTintList(ColorStateList.valueOf(color()));
        slider.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            public void onStartTrackingTouch(SeekBar s) {
                if(key.startsWith("spectrum")&&settings.getBoolean("sliderPreview",true))SpectrumView.adjusting(true);
                slider.stretchTo(1);
            }
            public void onStopTrackingTouch(SeekBar s) {
                if(key.startsWith("spectrum"))SpectrumView.adjusting(false);
                slider.stretchTo(0);
                if (key.equals("strength")) s.postDelayed(() -> {
                    if (screen!=null && (tab==0 || query!=null) && s.isAttachedToWindow()) render();
                },310);
            }
            public void onProgressChanged(SeekBar s,int progress,boolean user) {
                if (!user) return;
                int n=progress+min;
                settings.edit().putInt(key,n).apply();
                value.setText(amount(key,n));
                slider.redraw();
                if(key.startsWith("spectrum"))return;
                if(key.startsWith("waveCover")){
                    WaveUi.refresh(getRootView(),settings);
                    return;
                }
                if(key.equals("lyricSize")){
                    TextView sample=panel.findViewWithTag("lyricSample");
                    if(sample!=null)sample.setTextSize(25*n/100f);
                    Lyrics.refresh();
                } else if (key.equals("tabsOpacity")) {
                    WaveUi.opacity(getRootView(),settings);
                } else if (key.equals("opacity")) {
                    sampleView.setAlpha(homeHidden()?0f:n/100f);
                    launcher.setAlpha(n/100f);
                } else if (key.equals("waveVisibility") || key.equals("waveSaturation")) {
                    SmartTheme.updateArtworkColors();
                } else if (key.equals("strength")) {
                    SmartTheme.applyStrength();
                    styleLauncher();
                    value.setTextColor(ink());
                    if (previewButton!=null) previewButton.setBackground(shape(color(),24));
                    sampleView.setColorFilter(SmartTheme.searchColor());
                } else if (key.equals("duration") && slider.previewing) {
                    slider.removeCallbacks(durationPreview);
                    slider.postDelayed(durationPreview,80);
                }
            }
        });
        panel.addView(slider,-1,dp(48));
    }
    private final Runnable durationPreview=()->{
        if(held!=null && held.previewing)SmartTheme.previewDuration();
    };

    private String movingGroup;
    private int movingFrom;

    private final class CapsuleRow extends LinearLayout {
        private final Paint fill=new Paint(Paint.ANTI_ALIAS_FLAG);
        private final android.animation.ArgbEvaluator labels=new android.animation.ArgbEvaluator();
        private final int from, to;
        private float fraction=1f;

        CapsuleRow(int start,int end) {
            super(Customizer.this.getContext());
            from=start<0 ? end : start;
            to=end;
            setGravity(Gravity.CENTER_VERTICAL);
            setWillNotDraw(false);
            fill.setColor(color());
            if (from!=to) {
                fraction=0;
                android.animation.ValueAnimator slide=android.animation.ValueAnimator.ofFloat(0,1);
                slide.setDuration(300);
                slide.setInterpolator(new android.view.animation.PathInterpolator(.22f,0,.12f,1));
                slide.addUpdateListener(a -> {
                    fraction=(float)a.getAnimatedValue();
                    ((TextView)getChildAt(from)).setTextColor((int)labels.evaluate(fraction,DARK,MUTED));
                    ((TextView)getChildAt(to)).setTextColor((int)labels.evaluate(fraction,MUTED,DARK));
                    invalidate();
                });
                post(slide::start);
            }
        }

        @Override protected void onDraw(Canvas canvas) {
            super.onDraw(canvas);
            View start=getChildAt(from), end=getChildAt(to);
            float stretch=dp(13)*4*fraction*(1-fraction);
            float left=start.getLeft()+(end.getLeft()-start.getLeft())*fraction-stretch;
            float right=start.getRight()+(end.getRight()-start.getRight())*fraction+stretch;
            float inset=dp(3);
            float radius=(getHeight()-2*inset)/2;
            canvas.drawRoundRect(left+inset,inset,right-inset,getHeight()-inset,radius,radius,fill);
        }
    }

    private void choose(String key, int index) {
        if ("mode".equals(key)) {
            if (index==SmartTheme.mode(getContext())) return;
            boolean wasDark=dark;
            if (wasDark!=(index==2 || (index==0 && (getResources().getConfiguration().uiMode & 48)==32)))
                reopenUntil=android.os.SystemClock.uptimeMillis()+3500;
            SmartTheme.changeMode(getContext(),index);
            updateMode();
            Window window=screen.getWindow();
            window.setStatusBarColor(BG);
            window.setNavigationBarColor(BG);
            bars(window);
            render();
            return;
        }
        SharedPreferences.Editor edit=settings.edit().putInt(key,index);
        if (key.equals("color")) edit.putBoolean("smart",false);
        edit.apply();
        SmartTheme.refresh();
        styleLauncher();
        render();
    }

    private void choices(LinearLayout parent, String label, String key, int fallback, String... options) {
        add(parent,text(label,14,MUTED,false),"mode".equals(key) ? 0 : 16);
        int active="mode".equals(key) ? SmartTheme.mode(getContext()) : settings.getInt(key, fallback);
        LinearLayout row = new CapsuleRow(key.equals(movingGroup) ? movingFrom : active,active);
        if (key.equals(movingGroup)) movingGroup=null;
        row.setBackground(shape(dark ? 0xff111113 : 0xffeeeef2,24));
        for (int i=0; i<options.length; i++) {
            final int index = i;
            boolean selected = active==i;
            TextView item = action(options[i], selected ? DARK : MUTED, 0, v -> {
                if (selected) return;
                movingFrom=active;
                movingGroup=key;
                choose(key,index);
            });
            item.setSelected(selected);
            item.setSingleLine();
            item.setTextSize(13);
            item.setMinHeight(dp(48));
            expand(row,item);
        }
        add(parent,row,8);
    }

    private Switch toggle(String label, boolean checked, CompoundButton.OnCheckedChangeListener listener) {
        Switch sw = new Switch(getContext());
        sw.setText(label);
        sw.setTextColor(WHITE);
        sw.setTextSize(16);
        sw.setMinHeight(dp(56));
        sw.setChecked(checked);
        int[][] states = {{android.R.attr.state_checked}, {}};
        // The switch stretches its thumb to the track height. Inset the painted circle
        // inside a square thumb so both endpoints have the same clearance.
        GradientDrawable circle=shape(WHITE,12);
        circle.setShape(GradientDrawable.OVAL);
        circle.setSize(dp(22),dp(22));
        LayerDrawable thumb=new LayerDrawable(new Drawable[]{circle}) {
            @Override public boolean getPadding(Rect padding) {
                padding.setEmpty();
                return false;
            }
        };
        int gap=dp(5);
        thumb.setLayerInset(0,gap,gap,gap,gap);
        sw.setShowText(false);
        sw.setSwitchPadding(dp(10));
        sw.setThumbDrawable(thumb);
        GradientDrawable track=shape(WHITE,18);
        track.setSize(dp(60),dp(32));
        sw.setTrackDrawable(track);
        sw.setSwitchMinWidth(dp(60));
        sw.setSplitTrack(false);
        sw.setThumbTintList(new ColorStateList(states,new int[]{DARK, 0xffededf1}));
        sw.setTrackTintList(new ColorStateList(states,new int[]{color(), 0xff55555a}));
        sw.setOnCheckedChangeListener(listener);
        return sw;
    }

    private void visibility(LinearLayout panel,String key,String title) {
        add(panel,toggle(title,settings.getBoolean(key,false),(v,on) -> {
            settings.edit().putBoolean(key,on).apply();
            WaveUi.refresh(getRootView(),settings);
        }),0);
    }

    private void navigationPanel() {
        LinearLayout panel=card();
        add(panel,text("Нижние вкладки",19,WHITE,true),0);
        add(panel,text("Оставьте хотя бы одну вкладку. Стрелки меняют порядок слева направо.",14,MUTED,false),6);
        String order=WaveUi.order;
        for(int i=0;i<order.length();i++) {
            int id=order.charAt(i)-'0';
            String title=new String[]{"Моя волна","Главная","Концерты","Коллекция"}[id];
            LinearLayout row=group(false);
            Switch sw=toggle(title,(WaveUi.visibleTabs & (1<<id))!=0,(v,on) -> {
                int mask=WaveUi.visibleTabs;
                int next=on ? mask|(1<<id) : mask&~(1<<id);
                if(next==0) {
                    v.setChecked(true);
                    Toast.makeText(getContext(),"Нужна хотя бы одна вкладка",Toast.LENGTH_SHORT).show();
                    return;
                }
                settings.edit().putInt("visibleTabs",next).apply();
                WaveUi.refresh(getRootView(),settings);
            });
            sw.setTextSize(15);
            expand(row,sw);
            for(int step:new int[]{-1,1}) {
                int from=i,to=i+step;
                TextView arrow=action(step<0 ? "↑" : "↓",ink(),0,v -> {
                    char[] ids=order.toCharArray();
                    ids[from]=ids[to];
                    ids[to]=order.charAt(from);
                    settings.edit().putString("tabOrder",new String(ids)).apply();
                    WaveUi.refresh(getRootView(),settings);
                    render();
                });
                arrow.setTextSize(22);
                arrow.setContentDescription(title+(step<0 ? " левее" : " правее"));
                if(to<0 || to>=order.length()) arrow.setVisibility(INVISIBLE);
                row.addView(arrow,dp(46),dp(48));
            }
            add(panel,row,4);
        }
        add(panel,text("Если скрыть «Мою волну», кнопка Customizer будет доступна на других вкладках.",13,MUTED,false),6);
        slider(panel,"Непрозрачность вкладок","tabsOpacity",25,100,100);
        add(panel,action("Вернуть все по порядку",ink(),BG,v -> {
            settings.edit().remove("visibleTabs").remove("tabOrder").apply();
            WaveUi.refresh(getRootView(),settings);
            render();
        }),10);
    }

    private View lyricSettings;
    private void lyricsPanel() {
        LinearLayout panel=card();
        lyricSettings=panel;
        add(panel,text("Текст песен",19,WHITE,true),0);
        lyricOption(panel,"Синхронизация по словам","wordSync",true);
        lyricOption(panel,"Оценивать время без меток","estimatePlain",true);
        lyricOption(panel,"Акцент на ключевых словах","lyricKeywords",true);
        add(panel,text("Цветом темы выделяются слова из названия и повторяющихся строк.",14,MUTED,false),0);
        lyricOption(panel,"Свечение долгих нот","lyricGlow",true);
        lyricOption(panel,"Три точки в паузах","lyricPauseDots",true);
        lyricOption(panel,"Скрывать управление через 4 секунды","lyricAutoHide",true);
        lyricOption(panel,"Размывать неактивные строки","lyricBlur",true);
        choices(panel,"Шрифт","lyricFont",3,"Обычный","Узкий","Засечки","Как на ПК");
        choices(panel,"Начертание","lyricWeight",2,"Среднее","Жирное","Плотное");
        slider(panel,"Размер текста","lyricSize",75,135,100);
        TextView sample=text("Музыка внутри",25,ink(),true);
        sample.setGravity(Gravity.CENTER);
        sample.setTypeface(LyricCanvas.face(getContext(),settings.getInt("lyricFont",3),settings.getInt("lyricWeight",2)));
        sample.setTextSize(25*settings.getInt("lyricSize",100)/100f);
        sample.setTag("lyricSample");
        sample.setPadding(0,dp(16),0,dp(16));
        sample.setBackground(shape(BG,18));
        add(panel,sample,10);
        add(panel,text("Сначала ищем метки слов. Если есть только время строк, рассчитываем ритм слов.",14,MUTED,false),6);
        lyricOption(panel,"Внешний поиск текста","lyricsNetwork",false);
        add(panel,text("Выбранные сервисы получат название, исполнителя и длительность. Mornye и Paxsenix также ищут трек в iTunes. Для выбора источника откройте ⋮ → Источник текста в плеере.",14,MUTED,false),4);
        add(panel,text("Приоритет источников",16,WHITE,true),18);
        String order=LyricSources.order(settings.getString("lyricsOrder",LyricSources.ORDER));
        if(LyricSources.PLUGIN==null)order=order.replace("4","");
        final String visibleOrder=order;
        for(int i=0;i<order.length();i++){
            int id=order.charAt(i)-'0';
            String name=LyricSources.NAMES[id];
            if(id==4&&LyricSources.PLUGIN==null)continue;
            LinearLayout row=group(false);
            if(id==3)expand(row,text(name,15,WHITE,true));
            else{
                String key="lyricsSource"+id;
                Switch sw=toggle(name,settings.getBoolean(key,true),(v,on)->{
                    settings.edit().putBoolean(key,on).apply();Lyrics.reset();
                });
                sw.setTextSize(15);expand(row,sw);
            }
            for(int step:new int[]{-1,1}){
                int from=i,to=i+step;
                TextView arrow=action(step<0?"↑":"↓",ink(),0,v->{
                    char[] ids=visibleOrder.toCharArray();ids[from]=ids[to];ids[to]=visibleOrder.charAt(from);
                    settings.edit().putString("lyricsOrder",new String(ids)+(LyricSources.PLUGIN==null?"4":"")).apply();
                    Lyrics.reset();render();
                });
                arrow.setTextSize(22);arrow.setContentDescription(name+(step<0?" выше":" ниже"));
                if(to<0||to>=order.length())arrow.setVisibility(INVISIBLE);
                row.addView(arrow,dp(46),dp(48));
            }
            add(panel,row,4);
        }
        if(LyricSources.PLUGIN!=null)add(panel,text("Для поиска через Mornye включите его на вкладке «Моды».",13,MUTED,false),8);
    }

    private void lyricOption(LinearLayout panel,String name,String key,boolean fallback){
        add(panel,toggle(name,settings.getBoolean(key,fallback),(v,on)->{
            settings.edit().putBoolean(key,on).apply();Lyrics.reset();
        }),6);
    }

    private void playerPanel() {
        LinearLayout panel=card();
        add(panel,text("Плеер",19,WHITE,true),0);
        add(panel,toggle("Чистый плеер",settings.getBoolean("cleanPlayer",true),(v,on) -> {
            settings.edit().putBoolean("cleanPlayer",on).apply();
            WaveUi.refresh(getRootView(),settings);
        }),6);
        add(panel,text("Без прокрутки, карточек артистов, похожих треков и плейлистов под плеером.",14,MUTED,false),0);
        add(panel,text("Скрыть элементы управления",14,MUTED,true),18);
        visibility(panel,"hideTrackWave","Моя волна по треку");
        visibility(panel,"hideRepeat","Повтор");
        visibility(panel,"hideShuffle","Перемешивание");
        visibility(panel,"hideLyrics","Текст песни");
    }

    private void preferences() {
        LinearLayout wavePanel=card();
        wavePanel.setContentDescription("Моя волна, карусель, колесо прокрутки, Яндекс Музыка, надпись, ИИ, билеты");
        add(wavePanel,text("Моя волна",19,WHITE,true),0);
        add(wavePanel,text("Выберите, что скрыть на главном экране.",14,MUTED,false),6);
        visibility(wavePanel,"hideWheel","Колесо рекомендаций");
        visibility(wavePanel,"hideHints","ИИ-подсказки под треком");
        visibility(wavePanel,"hideTickets","Концерты и билеты");
        visibility(wavePanel,"hideLogo","Логотип Яндекс Музыки");
        visibility(wavePanel,"hideRewind","Итоги года и Яндекс Плюс");
        LinearLayout art=card();
        art.setContentDescription("Моя волна, обложка трека, фото исполнителя, портрет, размер, подъём");
        boolean enlarge=settings.getBoolean("waveCoverEnabled",false);
        add(art,toggle("Увеличивать обложку",enlarge,(v,on)->{
            settings.edit().putBoolean("waveCoverEnabled",on).apply();
            WaveUi.refresh(getRootView(),settings);
            v.postDelayed(()->{if(v.isAttachedToWindow())render();},220);
        }),0);
        add(art,text("Без фото исполнителя обложка увеличивается, а имя поднимается вместе с ней.",14,MUTED,false),4);
        if(enlarge){
            slider(art,"Размер обложки","waveCoverScale",100,200,145);
            slider(art,"Подъём","waveCoverLift",0,72,16);
        }
        LinearLayout ui=card();
        ui.setContentDescription("Интерфейс, реклама, люмен, прозрачность, нижнее меню");
        add(ui,text("Интерфейс",19,WHITE,true),0);
        visibility(ui,"hideAds","Скрыть рекламные баннеры");
        visibility(ui,"hideLumen","Скрыть промо Люмена");
        navigationPanel();
        playerPanel();
        lyricsPanel();

        LinearLayout panel = card();
        add(panel,text("Поведение",19,WHITE,true),0);
        add(panel,toggle("Предпросмотр ползунков", settings.getBoolean("sliderPreview",true),
            (v,on) -> settings.edit().putBoolean("sliderPreview",on).apply()),8);
        add(panel,toggle("Запоминать вкладку", settings.getBoolean("remember",false),
            (v,on) -> settings.edit().putBoolean("remember",on).putInt("tab",tab).apply()),8);
        add(panel,toggle("Виброотклик кнопок", settings.getBoolean("haptic",true),
            (v,on) -> settings.edit().putBoolean("haptic",on).apply()),0);
        updatePanel();
        LinearLayout reset = card();
        add(reset,text("Сброс оформления",18,WHITE,true),0);
        add(reset,text("Вернуть исходный цвет и вид кнопки. Настройки модов сохранятся.",14,MUTED,false),8);
        add(reset,action("Сбросить оформление",RED,dark ? 0xff332326 : 0xffffe8e8,v ->
            confirm("Сбросить оформление?", "Сбросить", () -> {
                settings.edit().remove("shape").remove("side").remove("color").remove("opacity").remove("hideHomeButton")
                    .remove("waveVisibility").remove("waveSaturation")
                    .remove("smart").remove("waveBackground").remove("style").remove("duration").remove("strength").apply();
                SmartTheme.refresh();
                styleLauncher();
                render();
            })),16);
    }

    /** Modules register here when bundled. Each owns only its own preferences and views. */
    interface Module {
        default void manage(){}
        default void bind(TextView status){}
        default void clear(){}
        String title();
        SharedPreferences preferences();
        void setActive(boolean active);
    }

    void register(Module mod) {
        modules.add(mod);
        SharedPreferences p = mod.preferences();
        if(!"Mornye".equals(mod.title()))mod.setActive(!p.getBoolean("removed",false) && p.getBoolean("enabled",true));
    }

    private void modList() {
        if (modules.isEmpty()) {
            LinearLayout empty = card();
            empty.setGravity(Gravity.CENTER_HORIZONTAL);
            empty.setPadding(dp(24),dp(40),dp(24),dp(40));
            ImageView icon = new ImageView(getContext());
            icon.setImageDrawable(launcher.getDrawable().getConstantState().newDrawable().mutate());
            icon.setColorFilter(color());
            icon.setBackground(shape(0xff333336,32));
            icon.setPadding(dp(16),dp(16),dp(16),dp(16));
            empty.addView(icon,dp(64),dp(64));
            TextView title = text("Модов пока нет",21,WHITE,true);
            title.setGravity(Gravity.CENTER);
            add(empty,title,18);
            TextView note = text("Когда в сборке появятся моды, здесь их можно будет включать, отключать и удалять.",15,MUTED,false);
            note.setGravity(Gravity.CENTER);
            add(empty,note,8);
            return;
        }
        for (Module mod : modules) {
            boolean local="F_ckCensor".equals(mod.title());
            SharedPreferences p = mod.preferences();
            LinearLayout item = card();
            boolean removed=p.getBoolean("removed",false);
            LinearLayout header=group(false);
            {
                ImageView avatar=new ImageView(getContext());
                try(java.io.InputStream in=getContext().getAssets().open(local?"fckcensor-badge.png":"mornye-badge.png")){
                    avatar.setImageBitmap(BitmapFactory.decodeStream(in));
                }catch(java.io.IOException missing){avatar.setVisibility(GONE);}
                LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(dp(54),dp(54));
                lp.rightMargin=dp(14);header.addView(avatar,lp);
            }
            LinearLayout meta=group(true);
            add(meta,text(mod.title(),20,WHITE,true),0);
            add(meta,text(removed?"Удалён":local?"Каталог версий":"Источник текста",13,MUTED,false),2);
            expand(header,meta);
            if(!removed){
                Switch sw=toggle("",p.getBoolean("enabled",true),(v,on) -> {
                    p.edit().putBoolean("enabled",on).apply();
                    mod.setActive(on);
                });
                sw.setContentDescription(mod.title());
                header.addView(sw,-2,dp(48));
            }
            add(item,header,0);
            add(item,text(local?"Находит версии без цензуры в каталоге. Для отдельных треков можно отключить замену.":"Ищет текст по нескольким источникам и синхронизирует слова со звуком.",15,WHITE,false),16);
            if(!removed){
                add(item,action(local?"Трек и каталог":"Настройки текста",DARK,color(),v->{
                    if(local){mod.manage();return;}
                    query=null;tab=2;
                    settings.edit().putInt("tab",tab).apply();
                    render();
                    ScrollView target=viewport;
                    target.post(()->{if(target==viewport&&lyricSettings!=null)target.scrollTo(0,lyricSettings.getTop());});
                }),12);
            }
            if(removed){
                add(item,action("Добавить",DARK,color(),v -> {
                    p.edit().clear().apply();
                    mod.setActive(true);
                    render();
                }),12);
            }else{
                LinearLayout footer=group(false);
                TextView status=text(local?"Загрузка базы…":settings.getBoolean("lyricsNetwork",false)
                        ?"Внешний поиск включён":"Внешний поиск выключен",13,MUTED,false);
                if(local)mod.bind(status);
                expand(footer,status);
                View trash=new View(getContext()){
                    final Paint pen=new Paint(Paint.ANTI_ALIAS_FLAG);
                    protected void onDraw(Canvas canvas){
                        int save=canvas.save();
                        canvas.translate(getWidth()/2f,getHeight()/2f);
                        canvas.scale(getWidth()/48f,getHeight()/48f);
                        pen.setColor(RED);pen.setStyle(Paint.Style.STROKE);
                        pen.setStrokeCap(Paint.Cap.ROUND);pen.setStrokeWidth(1.7f);
                        canvas.drawLine(-8,-6,8,-6,pen);
                        canvas.drawRoundRect(-3,-9,3,-6,1.3f,1.3f,pen);
                        canvas.drawRoundRect(-6,-6,6,9,2,2,pen);
                        canvas.drawLine(-2,-2,-2,5,pen);canvas.drawLine(2,-2,2,5,pen);
                        canvas.restoreToCount(save);
                    }
                };
                trash.setBackground(button(Color.TRANSPARENT,24));
                trash.setContentDescription("Удалить мод "+mod.title());
                trash.setOnClickListener(v -> confirm("Удалить мод «"+mod.title()+"» вместе с настройками?", "Удалить", () -> {
                    mod.setActive(false);
                    mod.clear();
                    p.edit().clear().putBoolean("removed",true).apply();
                    render();
                }));
                footer.addView(trash,dp(48),dp(48));
                add(item,footer,6);
            }
        }
    }

    private void updatePanel() {
        LinearLayout panel=card();
        panel.setContentDescription("Обновления, GitHub Releases, APK");
        add(panel,text("Обновления",19,WHITE,true),0);
        updateSummary=text("",14,MUTED,false);
        updateSummary.setLineSpacing(0,1.15f);
        add(panel,updateSummary,6);
        add(panel,toggle("Проверять при запуске",settings.getBoolean(AUTO_CHECK,true),(v,on)->{
            settings.edit().putBoolean(AUTO_CHECK,on).apply();
            Customizer owner=automaticOwner.get();
            if(!on && owner!=null && owner.updateChecking){
                owner.cancelUpdateWork();
                owner.syncUpdatePanel();
            }
        }),10);
        updateAction=action("Проверить обновления",DARK,color(),v->onUpdateAction());
        add(panel,updateAction,12);
        syncUpdatePanel();
    }

    private void onUpdateAction() {
        if(updateChecking || updateDownloading)return;
        if(updateRelease!=null && updateError==null) {
            showUpdateDialog();
            return;
        }
        checkUpdates(true);
    }

    private void checkUpdates(boolean announce) {
        if(updateChecking || updateDownloading || updateDialog!=null)return;
        final Updates.Control control=new Updates.Control();
        updateControl=control;
        if(!announce)automaticOwner=new java.lang.ref.WeakReference<>(this);
        else if(automaticOwner.get()==this)automaticOwner.clear();
        android.util.Log.i("YmcUpdates",announce?"Manual check":"Startup check");
        updateChecking=true;
        updateChecked=false;
        updateError=null;
        final Context appContext=getContext().getApplicationContext();
        syncUpdatePanel();
        UPDATE_WORKER.execute(() -> {
            try {
                final Updates.Release found=Updates.check(appContext,control,announce);
                updateHandler.post(() -> {
                    if(updateControl!=control)return;
                    updateControl=null;
                    updateChecking=false;
                    updateChecked=true;
                    android.util.Log.i("YmcUpdates",found==null?"Up to date":"Update available");
                    updateError=null;
                    if(found==null) {
                        if(announce && screen!=null)
                            Toast.makeText(getContext(),"Установлена последняя версия",Toast.LENGTH_SHORT).show();
                        updateRelease=null;
                        updateReady=false;
                    } else {
                        if(updateRelease==null || !updateRelease.digest.equals(found.digest)
                                || !updateRelease.version.equals(found.version)) {
                            updateRelease=found;
                            updateReady=false;
                            updateDone=0;
                            updateTotal=found.size;
                        }
                        if((announce || settings.getBoolean(AUTO_CHECK,true)) && (prompt==null || !prompt.isShowing()))showUpdateDialog();
                    }
                    syncUpdatePanel();
                });
            } catch (Updates.CancelledException cancelled) {
                updateHandler.post(() -> {
                    if(updateControl!=control)return;
                    updateControl=null;
                    updateChecking=false;
                    syncUpdatePanel();
                });
            } catch (Exception failure) {
                updateHandler.post(() -> {
                    if(updateControl!=control)return;
                    updateControl=null;
                    updateChecking=false;
                    updateRelease=null;
                    updateReady=false;
                    updateChecked=false;
                    updateError=Updates.describe(failure);
                    if(announce)Toast.makeText(getContext(),updateError,Toast.LENGTH_LONG).show();
                    syncUpdatePanel();
                });
            }
        });
    }

    private void startUpdateDownload() {
        final Updates.Release release=updateRelease;
        if(release==null || updateDownloading)return;
        final Updates.Control control=new Updates.Control();
        updateControl=control;
        updateDownloading=true;
        updateReady=false;
        updateError=null;
        updateDone=0;
        updateTotal=release.size;
        final Context appContext=getContext().getApplicationContext();
        syncUpdateDialog();
        syncUpdatePanel();
        UPDATE_WORKER.execute(() -> {
            try {
                Updates.download(appContext,release,control,(done,total) -> updateHandler.post(() -> {
                    if(updateControl!=control)return;
                    updateDone=done;
                    if(total>0)updateTotal=total;
                    syncUpdateDialog();
                    syncUpdatePanel();
                }));
                updateHandler.post(() -> {
                    if(updateControl!=control)return;
                    updateControl=null;
                    updateDownloading=false;
                    updateReady=true;
                    updateDone=release.size;
                    updateTotal=release.size;
                    updateError=null;
                    syncUpdateDialog();
                    syncUpdatePanel();
                });
            } catch (Updates.CancelledException cancelled) {
                updateHandler.post(() -> {
                    if(updateControl!=control)return;
                    updateControl=null;
                    updateDownloading=false;
                    updateDone=0;
                    syncUpdateDialog();
                    syncUpdatePanel();
                });
            } catch (Exception failure) {
                updateHandler.post(() -> {
                    if(updateControl!=control)return;
                    updateControl=null;
                    updateDownloading=false;
                    updateError=Updates.describe(failure);
                    syncUpdateDialog();
                    syncUpdatePanel();
                });
            }
        });
    }

    private void cancelUpdateDownload() {
        Updates.Control current=updateControl;
        updateControl=null;
        if(current!=null)current.cancel();
        updateDownloading=false;
        updateReady=false;
        updateDone=0;
        updateError=null;
        syncUpdatePanel();
    }

    private void cancelUpdateWork() {
        Updates.Control current=updateControl;
        updateControl=null;
        if(current!=null)current.cancel();
        if(updateChecking) {
            updateChecking=false;
            updateChecked=false;
        }
        if(updateDownloading) {
            updateDownloading=false;
            updateReady=false;
            updateDone=0;
            updateError=null;
        }
    }

    private void showUpdateDialog() {
        if(updateRelease==null || !isAttachedToWindow())return;
        if(screen==null ? !hasWindowFocus() : !screen.isShowing())return;
        updateMode();
        if(updateDialog!=null)return;
        Context context=getContext();
        Dialog dialog=new Dialog(context,dark ? android.R.style.Theme_Material_Dialog_NoActionBar
            : android.R.style.Theme_Material_Light_Dialog_NoActionBar);
        updateDialog=dialog;
        Window window=dialog.getWindow();
        window.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
        window.setDimAmount(.58f);
        window.setWindowAnimations(0);
        LinearLayout body=group(true);
        body.setPadding(dp(20),dp(20),dp(20),dp(18));
        body.setBackground(shape(CARD,28));

        LinearLayout header=group(false);
        expand(header,text("Customizer",16,WHITE,true));
        TextView badge=text("v"+updateRelease.version,13,ink(),true);
        badge.setPadding(dp(12),dp(6),dp(12),dp(6));
        badge.setBackground(shape((color()&0xffffff)|0x23000000,18));
        header.addView(badge);
        add(body,header,0);

        updateHeadline=new TextSwitcher(context);
        updateHeadline.setFactory(() -> text("",23,WHITE,true));
        android.view.animation.Animation enter=new android.view.animation.AlphaAnimation(0,1);
        enter.setDuration(190);
        updateHeadline.setInAnimation(enter);
        android.view.animation.Animation exit=new android.view.animation.AlphaAnimation(1,0);
        exit.setDuration(110);
        updateHeadline.setOutAnimation(exit);
        add(body,updateHeadline,14);

        String notes=Updates.formatNotes(updateRelease.notes);
        updateNotes=new ScrollView(context) {
            @Override protected void onMeasure(int width, int height) {
                int limit=Math.min(dp(248),getResources().getDisplayMetrics().heightPixels/4);
                if(MeasureSpec.getMode(height)!=MeasureSpec.UNSPECIFIED)
                    limit=Math.min(limit,MeasureSpec.getSize(height));
                super.onMeasure(width,MeasureSpec.makeMeasureSpec(limit,MeasureSpec.AT_MOST));
            }
        };
        updateNotes.setBackground(shape(BG,18));
        TextView changes=text(notes.isEmpty()?"Описание для этой версии пока не добавлено.":notes,15,WHITE,false);
        changes.setLineSpacing(dp(2),1.12f);
        changes.setPadding(dp(15),dp(14),dp(15),dp(14));
        updateNotes.addView(changes);
        LinearLayout.LayoutParams notesParams=new LinearLayout.LayoutParams(-1,-2,1);
        notesParams.topMargin=dp(12);
        body.addView(updateNotes,notesParams);

        updateDialogStatus=text("",14,MUTED,false);
        updateDialogStatus.setLineSpacing(0,1.12f);
        add(body,updateDialogStatus,14);
        updateDialogBar=new ProgressBar(context,null,android.R.attr.progressBarStyleHorizontal);
        updateDialogBar.setMax(1000);
        Drawable track=shape(dark?0xff39393e:0xffe6e6ec,4);
        ClipDrawable fill=new ClipDrawable(shape(ink(),4),Gravity.LEFT,ClipDrawable.HORIZONTAL);
        LayerDrawable layers=new LayerDrawable(new Drawable[]{track,fill});
        layers.setId(0,android.R.id.background);
        layers.setId(1,android.R.id.progress);
        updateDialogBar.setProgressDrawable(layers);
        LinearLayout.LayoutParams bar=new LinearLayout.LayoutParams(-1,dp(8));
        bar.topMargin=dp(10);
        body.addView(updateDialogBar,bar);

        updatePrimary=action("",DARK,color(),v -> {
            if(updatePermission)requestInstallPermission();
            else if(updateReady)openSystemInstaller();
            else if(!updateDownloading)startUpdateDownload();
        });
        updateSecondary=action("",WHITE,BG,v -> dialog.dismiss());
        add(body,updatePrimary,18);
        add(body,updateSecondary,8);
        dialog.setContentView(body);
        dialog.setOnDismissListener(d -> {
            if(updateDialog!=dialog)return;
            updateDialog=null;
            updatePermission=false;
            updatePendingInstall=false;
            updateStage=null;
            if(progressAnimation!=null)progressAnimation.cancel();
            progressAnimation=null;
            updateHeadline=null;
            updateNotes=null;
            updatePrimary=updateSecondary=updateDialogStatus=null;
            updateDialogBar=null;
            if(updateDownloading)cancelUpdateDownload();
            else syncUpdatePanel();
        });
        syncUpdateDialog();
        dialog.show();
        window.getDecorView().getViewTreeObserver().addOnWindowFocusChangeListener(focused -> {
            if(focused && updateDialog==dialog)continuePendingInstall();
        });
        window.setLayout(Math.min(dp(440),getResources().getDisplayMetrics().widthPixels-dp(32)),-2);
        body.setAlpha(0f);
        body.setTranslationY(dp(24));
        body.animate().translationY(0).alpha(1).setDuration(280)
            .setInterpolator(new android.view.animation.DecelerateInterpolator(1.7f)).start();
    }

    private void syncUpdateDialog() {
        if(updateDialog==null || updateRelease==null)return;
        boolean verifying=updateDownloading && updateTotal>0 && updateDone>=updateTotal;
        String stage=updatePermission?"Разрешить установку":updateDownloading?
            (verifying?"Проверяем файл":"Загрузка обновления"):updateReady?"Всё готово к установке":
            updateError!=null?"Ошибка загрузки":"Что нового";
        if(!stage.equals(updateStage)) {
            if(updateStage!=null) {
                android.transition.AutoTransition transition=new android.transition.AutoTransition();
                transition.setOrdering(android.transition.TransitionSet.ORDERING_TOGETHER);
                transition.setDuration(210);
                transition.excludeTarget(updateHeadline,true);
                transition.excludeTarget(updateDialogBar,true);
                android.transition.TransitionManager.beginDelayedTransition((ViewGroup)updatePrimary.getParent(),transition);
            }
            if(updateStage==null)updateHeadline.setCurrentText(stage);
            else updateHeadline.setText(stage);
            updateStage=stage;
            updateNotes.setVisibility(updatePermission?GONE:VISIBLE);
            updatePrimary.setVisibility(updateDownloading?GONE:VISIBLE);
            updatePrimary.setText(updatePermission?"Открыть настройки":updateReady?"Установить":
                updateError!=null?"Повторить загрузку":"Скачать · "+formatSize(updateRelease.size));
            updateSecondary.setText(updateDownloading || updatePermission?"Отмена":"Позже");
            updateDialogBar.setVisibility(updateDownloading || updateReady && !updatePermission?VISIBLE:GONE);
        }
        updateDialogStatus.setTextColor(updateError!=null?RED:MUTED);
        updateDialogStatus.setText(updatePermission?
            "В настройках Android разрешите установку из этого приложения. Вернитесь сюда, чтобы продолжить.":
            updateDownloading?progressText():updateError!=null?updateError:updateReady?
            "Подпись и целостность APK проверены":"Установлена версия "+Updates.currentVersion(getContext()));
        int target=updateReady?1000:updateTotal>0?(int)Math.min(1000,updateDone*1000/updateTotal):0;
        if(progressAnimation!=null)progressAnimation.cancel();
        if(target==0)updateDialogBar.setProgress(0);
        else if(updateDialogBar.getProgress()!=target) {
            ProgressBar bar=updateDialogBar;
            progressAnimation=ValueAnimator.ofInt(bar.getProgress(),target);
            progressAnimation.setDuration(145);
            progressAnimation.setInterpolator(new android.view.animation.LinearInterpolator());
            progressAnimation.addUpdateListener(a -> bar.setProgress((int)a.getAnimatedValue()));
            progressAnimation.start();
        }
    }

    private void syncUpdatePanel() {
        if(updateSummary==null || updateAction==null)return;
        String message;
        int tint=MUTED;
        if(updateError!=null) {
            message=updateError;
            tint=RED;
        } else if(updateDownloading) {
            message="Скачивание версии "+(updateRelease==null?"":updateRelease.version)+"… "+progressText();
        } else if(updateChecking) {
            message="Проверяем GitHub Releases…";
        } else if(updateRelease!=null) {
            if(updateReady)message="Версия "+updateRelease.version+" загружена и проверена.";
            else message="Доступна версия "+updateRelease.version+". Установлена "+Updates.currentVersion(getContext())+".";
        } else if(updateChecked) {
            message="Установлена последняя версия · "+Updates.currentVersion(getContext());
        } else {
            message="Версия "+Updates.currentVersion(getContext())+" · GitHub Releases";
        }
        updateSummary.setText(message);
        updateSummary.setTextColor(tint);
        boolean busy=updateChecking || updateDownloading;
        updateAction.setEnabled(!busy);
        updateAction.setAlpha(busy?.55f:1f);
        String label;
        if(updateChecking)label="Проверка…";
        else if(updateError!=null)label="Проверить ещё раз";
        else if(updateDownloading)label="Загрузка… "+(updateTotal>0?Math.round(updateDone*100.0/updateTotal)+"%":"");
        else if(updateRelease!=null)label=updateReady?"Установить версию "+updateRelease.version:"Что нового в "+updateRelease.version;
        else label="Проверить обновления";
        updateAction.setText(label);
    }

    private static String formatSize(long bytes) {
        if(bytes<=0)return "0 МБ";
        double mb=bytes/(1024.0*1024.0);
        if(mb>=100)return String.format(Locale.ROOT,"%.0f МБ",mb);
        if(mb>=10)return String.format(Locale.ROOT,"%.1f МБ",mb).replace('.',',');
        return String.format(Locale.ROOT,"%.2f МБ",mb).replace('.',',');
    }

    private String progressText() {
        if(updateTotal>0) {
            int percent=(int)Math.max(0,Math.min(100,Math.round(updateDone*100.0/updateTotal)));
            return percent+"% · "+formatSize(updateDone)+" из "+formatSize(updateTotal);
        }
        return formatSize(updateDone);
    }

    private void openSystemInstaller() {
        final Context context=getContext();
        if(!UpdateProvider.file(context).isFile()) {
            updateReady=false;
            updateError="Файл обновления не найден. Скачайте его снова.";
            syncUpdatePanel();
            syncUpdateDialog();
            return;
        }
        if(Build.VERSION.SDK_INT>=26 && !context.getPackageManager().canRequestPackageInstalls()) {
            updatePermission=true;
            if(updateDialog==null)showUpdateDialog();
            else syncUpdateDialog();
            return;
        }
        try {
            Intent intent=new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(UpdateProvider.uri(),UpdateProvider.TYPE);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            if(updateDialog!=null)updateDialog.dismiss();
        } catch (RuntimeException failure) {
            Toast.makeText(context,"Не удалось открыть установщик Android",Toast.LENGTH_SHORT).show();
        }
    }

    private void requestInstallPermission() {
        try {
            Intent intent=new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:"+getContext().getPackageName()));
            getContext().startActivity(intent);
            updatePendingInstall=true;
        } catch (RuntimeException failure) {
            updatePendingInstall=false;
            Toast.makeText(getContext(),"Не удалось открыть настройки Android",Toast.LENGTH_SHORT).show();
        }
    }

    private void continuePendingInstall() {
        if(!updatePendingInstall || updateDialog==null || !updateDialog.isShowing())return;
        updatePendingInstall=false;
        if(Build.VERSION.SDK_INT>=26 && !getContext().getPackageManager().canRequestPackageInstalls())return;
        openSystemInstaller();
    }

    private void confirm(String message, String positive, Runnable apply) {
        prompt = new AlertDialog.Builder(getContext(),android.R.style.Theme_Material_Dialog_Alert)
            .setTitle(message).setNegativeButton("Отмена",null)
            .setPositiveButton(positive,(d,i) -> apply.run())
            .setOnDismissListener(d -> prompt = null).show();
        prompt.getButton(AlertDialog.BUTTON_POSITIVE).setTextColor(0xffff8888);
        prompt.getButton(AlertDialog.BUTTON_NEGATIVE).setTextColor(Color.WHITE);
    }

}
