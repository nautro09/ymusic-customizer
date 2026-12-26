package com.ymusic.lab;

import android.app.AlertDialog;
import android.app.Dialog;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.graphics.*;
import android.graphics.drawable.*;
import android.util.AttributeSet;
import android.view.*;
import android.widget.*;
import java.util.ArrayList;
import java.util.List;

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

    public Customizer(Context context, AttributeSet attrs) {
        super(context, attrs);
        updateMode();
        settings = context.getSharedPreferences("ymc.customizer.v1", Context.MODE_PRIVATE);
    }

    public static View wrap(View wave) {
        Context c = wave.getContext();
        int id = c.getResources().getIdentifier("ymc_customizer", "layout", c.getPackageName());
        Customizer root = (Customizer) View.inflate(c, id, null);
        root.addView(wave, 0);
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
    private int rendered = -1;
    private Bitmap wave;
    private ImageView preview;

    @Override protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        if (android.os.SystemClock.uptimeMillis()<reopenUntil) {
            reopenUntil=0;
            post(() -> { if (isAttachedToWindow()) open(); });
        }
        SmartTheme.menu = new java.lang.ref.WeakReference<>(this);
        styleLauncher();
    }

    void trackChanged() {
        styleLauncher();
        if (screen!=null && tab==0) render();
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
        if (prompt != null) prompt.dismiss();
        if (screen != null) screen.dismiss();
        super.onDetachedFromWindow();
    }

    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    private int color() { return SmartTheme.color(settings); }
    private int radius() { return new int[]{24, 15, 6}[settings.getInt("shape", 0)]; }
    private boolean left() { return settings.getInt("side", 1) == 0; }
    private void styleLauncher() {
        LayoutParams p = new LayoutParams(dp(48), dp(48), Gravity.TOP | (left() ? Gravity.LEFT : Gravity.RIGHT));
        p.leftMargin = p.rightMargin = dp(16);
        p.topMargin = dp(84);
        launcher.setLayoutParams(p);
        launcher.setColorFilter(color());
        launcher.setBackground(button(0xeb111113, radius()));
        launcher.setAlpha(settings.getInt("opacity", 100) / 100f);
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
        if (SmartTheme.cover==null) captureWave();
        screen = new Dialog(getContext(), dark ? android.R.style.Theme_Material_NoActionBar : android.R.style.Theme_Material_Light_NoActionBar);
        screen.setOnDismissListener(d -> { screen = null; content = null; viewport=null; rendered=-1; wave=null; preview=null; sampleView=null; previewButton=null; });
        Window window = screen.getWindow();
        window.setBackgroundDrawable(new ColorDrawable(BG));
        window.setStatusBarColor(BG);
        window.setNavigationBarColor(BG);
        render();
        screen.show();
        window.setLayout(-1, -1);
        bars(window);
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

    private void render() {
        int scrollY = rendered==tab && viewport!=null ? viewport.getScrollY() : 0;
        int previous = rendered;
        rendered = tab;
        LinearLayout page = group(true);
        page.setBackgroundColor(BG);
        page.setFitsSystemWindows(true);
        LinearLayout header = group(false);
        header.setPadding(dp(20),dp(12),dp(16),0);
        TextView title = text("Customizer", 30, WHITE, true);
        title.setLetterSpacing(-.04f);
        expand(header, title);
        TextView close = action("×", WHITE, CARD, v -> screen.dismiss());
        close.setContentDescription("Закрыть");
        close.setTextSize(25);
        header.addView(close, dp(48), dp(48));
        add(page, header, 0);

        LinearLayout tabs = group(false);
        tabs.setPadding(dp(12),0,dp(12),0);
        for (int i = 0; i < TABS.length; i++) {
            final int index = i;
            TextView t = action(TABS[i], i == tab ? DARK : MUTED, i == tab ? color() : 0, v -> {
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
        if (tab == 0) appearance();
        else if (tab == 1) modList();
        else preferences();
        screen.setContentView(page);
        if (scrollY>0) scroll.post(() -> scroll.scrollTo(0,scrollY));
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
        sample.setColorFilter(color());
        sample.setPadding(dp(10),dp(10),dp(10),dp(10));
        sample.setBackground(shape(0xeb111113, radius()));
        sample.setAlpha(launcher.getAlpha());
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
        Switch auto=toggle("Умная тема",smart,(v,on) -> {
            settings.edit().putBoolean("smart",on).apply();
            SmartTheme.refresh();
            styleLauncher();
            v.postDelayed(() -> { if (screen!=null && tab==0) render(); },210);
        });
        auto.setTypeface(Typeface.DEFAULT_BOLD);
        auto.setTextSize(19);
        add(theme,auto,0);
        add(theme,text(smart && color()==COLORS[settings.getInt("color",0)]
            ? "Пока нет цветной обложки, используем ручной акцент."
            : "Цвет кнопок и фона подстраивается под обложку трека.",14,MUTED,false),0);
        if (smart) {
            choices(theme,"Палитра","style",0,"Баланс","Мягкая","Яркая");
            slider(theme,"Насыщенность","strength",0,100,92);
            slider(theme,"Переход","duration",0,40,22);
        }

        LinearLayout palette = card();
        LinearLayout label = group(false);
        expand(label, text("Ручной акцент", 17, WHITE, true));
        label.addView(text(NAMES[settings.getInt("color",0)], 14, MUTED, false));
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
            dot.setBackground(shape(COLORS[i], 20));
            box.addView(dot, new LayoutParams(dp(36), dp(36), Gravity.CENTER));
            if (selected) pop(dot);
            box.setOnClickListener(v -> choose("color", index));
            expand(row, box);
        }
        add(palette, row, 12);
        LinearLayout panel = card();
        add(panel, text("Кнопка Customizer", 18, WHITE, true), 0);
        choices(panel, "Положение", "side", 1, "Слева", "Справа");
        choices(panel, "Форма", "shape", 0, "Круг", "Мягкая", "Квадрат");
        slider(panel,"Непрозрачность","opacity",35,100,100);
        sampleView=sample;
    }

    private ImageView sampleView;
    private TextView previewButton;

    // Keep native touch handling, keyboard controls and accessibility range.
    private final class ExpressiveSlider extends SeekBar {
        private final Paint ink=new Paint(Paint.ANTI_ALIAS_FLAG);
        private float stretch;
        private android.animation.ValueAnimator press;

        ExpressiveSlider() {
            super(Customizer.this.getContext());
            setPadding(dp(12),0,dp(12),0);
            setBackground(null);
        }
        void stretchTo(float target) {
            if (press!=null) press.cancel();
            press=android.animation.ValueAnimator.ofFloat(stretch,target);
            press.setDuration(target==1 ? 130 : 320);
            press.setInterpolator(new android.view.animation.OvershootInterpolator(1.5f));
            press.addUpdateListener(a -> { stretch=(float)a.getAnimatedValue(); invalidate(); });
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

    private String amount(String key,int n) {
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
                slider.stretchTo(1);
            }
            public void onStopTrackingTouch(SeekBar s) {
                slider.stretchTo(0);
                if (key.equals("strength")) s.postDelayed(() -> {
                    if (screen!=null && tab==0 && s.isAttachedToWindow()) render();
                },310);
            }
            public void onProgressChanged(SeekBar s,int progress,boolean user) {
                if (!user) return;
                int n=progress+min;
                settings.edit().putInt(key,n).apply();
                value.setText(amount(key,n));
                if (key.equals("opacity")) {
                    sampleView.setAlpha(n/100f);
                    launcher.setAlpha(n/100f);
                } else if (key.equals("strength")) {
                    SmartTheme.refresh();
                    styleLauncher();
                    value.setTextColor(ink());
                    if (previewButton!=null) previewButton.setBackground(shape(color(),24));
                    sampleView.setColorFilter(color());
                }
            }
        });
        panel.addView(slider,-1,dp(48));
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
            window.setBackgroundDrawable(new ColorDrawable(BG));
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
        LinearLayout row = group(false);
        row.setBackground(shape(dark ? 0xff111113 : 0xffeeeef2,24));
        for (int i=0; i<options.length; i++) {
            final int index = i;
            boolean selected = ("mode".equals(key) ? SmartTheme.mode(getContext()) : settings.getInt(key, fallback)) == i;
            TextView item = action(options[i], selected ? DARK : MUTED, selected ? color() : 0,
                                   v -> choose(key,index));
            item.setSelected(selected);
            if (selected) pop(item);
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
        GradientDrawable thumb=shape(WHITE,13);
        thumb.setSize(dp(24),dp(24));
        sw.setThumbDrawable(thumb);
        GradientDrawable track=shape(WHITE,18);
        track.setSize(dp(54),dp(26));
        sw.setTrackDrawable(track);
        sw.setSwitchMinWidth(dp(54));
        sw.setSplitTrack(false);
        sw.setThumbTintList(new ColorStateList(states,new int[]{DARK, MUTED}));
        sw.setTrackTintList(new ColorStateList(states,new int[]{color(), 0xff55555a}));
        sw.setOnCheckedChangeListener(listener);
        return sw;
    }

    private void preferences() {
        LinearLayout panel = card();
        add(panel,text("Поведение",19,WHITE,true),0);
        add(panel,toggle("Запоминать вкладку", settings.getBoolean("remember",false),
            (v,on) -> settings.edit().putBoolean("remember",on).putInt("tab",tab).apply()),8);
        add(panel,toggle("Виброотклик кнопок", settings.getBoolean("haptic",true),
            (v,on) -> settings.edit().putBoolean("haptic",on).apply()),0);
        LinearLayout reset = card();
        add(reset,text("Сброс оформления",18,WHITE,true),0);
        add(reset,text("Вернуть исходный цвет и вид кнопки. Настройки модов сохранятся.",14,MUTED,false),8);
        add(reset,action("Сбросить оформление",RED,dark ? 0xff332326 : 0xffffe8e8,v ->
            confirm("Сбросить оформление?", "Сбросить", () -> {
                settings.edit().remove("shape").remove("side").remove("color").remove("opacity")
                    .remove("smart").remove("style").remove("duration").remove("strength").apply();
                SmartTheme.refresh();
                styleLauncher();
                render();
            })),16);
    }

    /** Modules register here when bundled. Each owns only its own preferences and views. */
    interface Module {
        String title();
        SharedPreferences preferences();
        void setActive(boolean active);
    }

    void register(Module mod) {
        modules.add(mod);
        SharedPreferences p = mod.preferences();
        mod.setActive(!p.getBoolean("removed",false) && p.getBoolean("enabled",true));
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
            SharedPreferences p = mod.preferences();
            LinearLayout item = card();
            if (p.getBoolean("removed",false)) {
                add(item,text(mod.title(),17,WHITE,true),0);
                add(item,action("Добавить",DARK,color(),v -> {
                    p.edit().clear().apply();
                    mod.setActive(true);
                    render();
                }),12);
            } else {
                add(item,toggle(mod.title(),p.getBoolean("enabled",true),(v,on) -> {
                    p.edit().putBoolean("enabled",on).apply();
                    mod.setActive(on);
                }),0);
                add(item,action("Удалить",RED,dark ? 0xff332326 : 0xffffe8e8,v ->
                    confirm("Удалить мод «" + mod.title() + "» вместе с настройками?", "Удалить", () -> {
                        mod.setActive(false);
                        p.edit().clear().putBoolean("removed",true).apply();
                        render();
                    })),8);
            }
        }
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
