package com.ymusic.lab;

import android.app.AlertDialog;
import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.animation.ValueAnimator;
import java.util.function.BooleanSupplier;
import java.util.function.Consumer;
import java.util.IdentityHashMap;
import android.widget.*;
import java.util.function.IntConsumer;

/** Per-recording adjustment, shared by every lyric source. */
final class TimingControls extends LinearLayout {
    private static final int LIMIT=LyricOffsets.LIMIT;
    private final int tint,ink;
    private final SeekBar slider;
    private final TextView value,reset;
    private final IntConsumer save;
    private Window window;
    private View menu;
    private LinearLayout bar;
    private BooleanSupplier allowed;
    private Consumer<Boolean> preview;
    private ValueAnimator animator;
    private final IdentityHashMap<View,Float> siblings=new IdentityHashMap<>();
    private float dim,amount;
    private boolean showing;
    private final Runnable reveal=()->animatePreview(true);

    void bind(AlertDialog dialog,View menu,BooleanSupplier enabled,Consumer<Boolean> listener){
        this.menu=menu;
        window=dialog.getWindow();
        dim=window.getAttributes().dimAmount;
        allowed=enabled;
        preview=listener;
    }
    private void animatePreview(boolean on){
        if(window==null || on==showing || on&&(!isAttachedToWindow()||!allowed.getAsBoolean()))return;
        if(animator!=null)animator.cancel();
        showing=on;
        if(on && siblings.isEmpty()){
            // Keep the original SeekBar attached and under the finger throughout the gesture.
            View child=this;
            while(child.getParent() instanceof ViewGroup){
                ViewGroup group=(ViewGroup)child.getParent();
                for(int i=0;i<group.getChildCount();i++){
                    View other=group.getChildAt(i);
                    if(other!=child)siblings.put(other,other.getAlpha());
                }
                child=group;
            }
            if(menu!=null && menu.isAttachedToWindow())siblings.put(menu,menu.getAlpha());
            siblings.put(getChildAt(2),1f);
            siblings.put(getChildAt(3),1f);
            siblings.put(((ViewGroup)getChildAt(0)).getChildAt(0),1f);
            preview.accept(true);
        }
        animator=ValueAnimator.ofFloat(amount,on?1f:0f);
        animator.setDuration(on?185:225);
        animator.setInterpolator(new android.view.animation.PathInterpolator(.2f,0f,0f,1f));
        animator.addUpdateListener(a->{
            amount=(float)a.getAnimatedValue();
            window.setDimAmount(dim*(1-amount));
            android.graphics.drawable.Drawable background=window.getDecorView().getBackground();
            if(background!=null)background.setAlpha(Math.round(255*(1-amount)));
            for(java.util.Map.Entry<View,Float> entry:siblings.entrySet())
                entry.getKey().setAlpha(entry.getValue()*(1-amount));
            bar.getBackground().setAlpha(Math.round(242*amount));
            if(!showing&&amount==0)finishPreview();
        });
        animator.start();
    }
    private void finishPreview(){
        if(siblings.isEmpty())return;
        for(java.util.Map.Entry<View,Float> entry:siblings.entrySet())entry.getKey().setAlpha(entry.getValue());
        siblings.clear();
        preview.accept(false);
    }
    void finish(){
        slider.removeCallbacks(reveal);
        if(animator!=null)animator.cancel();
        finishPreview();
        window=null;
    }
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private TextView label(String name,int size,int color){
        TextView t=new TextView(getContext());
        t.setText(name);t.setTextColor(color);t.setTextSize(size);t.setGravity(Gravity.CENTER_VERTICAL);
        return t;
    }
    private TextView button(String name,int size){
        TextView t=label(name,size,tint);
        GradientDrawable bg=new GradientDrawable();bg.setCornerRadius(dp(18));bg.setColor((tint&0xffffff)|0x20000000);
        t.setBackground(bg);t.setGravity(Gravity.CENTER);
        return t;
    }
    private LinearLayout row(){
        LinearLayout row=new LinearLayout(getContext());row.setGravity(Gravity.CENTER_VERTICAL);
        addView(row,-1,dp(52));return row;
    }
    private void update(int ms){
        value.setText((ms>0?"+":"")+ms+" мс");
        reset.setEnabled(ms!=0);reset.setAlpha(ms==0?.42f:1f);
    }
    TimingControls(Context c,int accent,boolean dark,String key,int offset,IntConsumer change){
        super(c);tint=accent;ink=dark?0xffefeff1:0xff232325;save=change;
        setOrientation(VERTICAL);setPadding(dp(20),dp(12),dp(20),dp(6));
        LinearLayout title=row();
        TextView caption=label("Смещение текста",17,ink);caption.setTypeface(Typeface.DEFAULT_BOLD);
        title.addView(caption,new LayoutParams(0,-2,1));
        value=button("",15);title.addView(value,dp(104),dp(38));
        bar=row();
        GradientDrawable capsule=new GradientDrawable();
        capsule.setColor(dark?0xff1d1d20:0xfff6f6f8);
        capsule.setCornerRadius(dp(26));capsule.setAlpha(0);
        bar.setBackground(capsule);
        TextView minus=button("−",23),plus=button("+",23);
        minus.setContentDescription("На 50 миллисекунд позже");
        plus.setContentDescription("На 50 миллисекунд раньше");
        bar.addView(minus,dp(44),dp(44));
        slider=new SeekBar(c);slider.setContentDescription("Смещение текста в миллисекундах");
        slider.setMax(2*LIMIT);slider.setProgress(offset+LIMIT);
        slider.setProgressTintList(ColorStateList.valueOf(tint));slider.setThumbTintList(ColorStateList.valueOf(tint));
        bar.addView(slider,new LayoutParams(0,-1,1));bar.addView(plus,dp(44),dp(44));
        LinearLayout note=row();
        note.addView(label("− позже   ·   + раньше",13,dark?0xffbcbac3:0xff606064),new LayoutParams(0,-2,1));
        reset=button("Сбросить",14);note.addView(reset,dp(104),dp(38));
        TextView sources=label("Источник текста",17,ink);sources.setTypeface(Typeface.DEFAULT_BOLD);
        addView(sources,-1,dp(38));
        update(offset);
        for(TextView t:new TextView[]{minus,plus,value})t.setEnabled(!key.isEmpty());
        slider.setEnabled(!key.isEmpty());
        minus.setOnClickListener(v->slider.setProgress(slider.getProgress()-50));
        plus.setOnClickListener(v->slider.setProgress(slider.getProgress()+50));
        reset.setOnClickListener(v->slider.setProgress(LIMIT));
        value.setOnClickListener(v->{
            EditText input=new EditText(c);
            input.setInputType(InputType.TYPE_CLASS_NUMBER|InputType.TYPE_NUMBER_FLAG_SIGNED);
            input.setText(String.valueOf(slider.getProgress()-LIMIT));input.selectAll();
            new AlertDialog.Builder(c).setTitle("Смещение от −10 000 до +10 000 мс").setView(input)
                .setPositiveButton("Применить",(d,i)->{
                    try{slider.setProgress(LIMIT+Math.max(-LIMIT,Math.min(LIMIT,Integer.parseInt(input.getText().toString()))));}
                    catch(NumberFormatException ignored){}
                }).setNegativeButton("Отмена",null).show();
        });
        slider.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
            public void onStartTrackingTouch(SeekBar s){s.postDelayed(reveal,95);}
            public void onStopTrackingTouch(SeekBar s){s.removeCallbacks(reveal);animatePreview(false);}
            public void onProgressChanged(SeekBar s,int progress,boolean user){
                update(progress-LIMIT);save.accept(progress-LIMIT);
            }
        });
    }
}
