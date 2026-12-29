package com.ymusic.check;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import java.lang.reflect.Field;
import java.lang.reflect.Method;

/** Exercise tab motion on the paused My Vibe screen with the wheel hidden. */
public final class WaveBoundsCheck extends Instrumentation {
    public void onCreate(Bundle args){start();}
    private static View find(View v,String type){
        if(v.getClass().getName().equals(type))return v;
        if(v instanceof ViewGroup){
            ViewGroup group=(ViewGroup)v;
            for(int i=0;i<group.getChildCount();i++){
                View child=find(group.getChildAt(i),type);
                if(child!=null)return child;
            }
        }
        return null;
    }
    public void onStart(){
        Bundle result=new Bundle();
        try{
            Intent intent=getTargetContext().getPackageManager().getLaunchIntentForPackage("ru.yandex.music");
            Activity a=startActivitySync(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            Thread.sleep(4500);
            View root=a.getWindow().getDecorView();
            View tabs=root.findViewById(0x7f0a00d5);
            View spectrum=find(root,"com.ymusic.lab.SpectrumView");
            Class<?> wave=getTargetContext().getClassLoader().loadClass("com.ymusic.lab.WaveUi");
            Method bottom=wave.getDeclaredMethod("waveBottom",View.class);
            bottom.setAccessible(true);
            Field offset=wave.getDeclaredField("waveOffset");
            Field edge=spectrum.getClass().getDeclaredField("navigationTop");
            Field controls=spectrum.getClass().getDeclaredField("controlsBottom");
            offset.setAccessible(true);edge.setAccessible(true);controls.setAccessible(true);
            int y=spectrum.getHeight()-tabs.getMeasuredHeight(),end=controls.getInt(spectrum);
            float dy=offset.getFloat(null),initial=tabs.getTranslationY();
            if(y<=0||end<=0||dy<=0)throw new AssertionError("Enable spectrum and hide wheel on My Vibe");
            try{
                for(int step:new int[]{0,1,2,3,4,3,2,1,0}){
                    float shift=tabs.getHeight()*step/4f;
                    runOnMainSync(()->{
                        tabs.setTranslationY(initial+shift);
                        spectrum.requestLayout();
                        root.findViewById(0x7f0a01f0).invalidate();
                    });
                    Thread.sleep(250);
                    if((int)bottom.invoke(null,spectrum)!=y||edge.getInt(spectrum)!=y||
                        dy!=offset.getFloat(null)||controls.getInt(spectrum)!=end)
                        throw new AssertionError("Layout moved at "+shift);
                }
            }finally{runOnMainSync(()->tabs.setTranslationY(initial));}
            result.putString("result","PASS controls="+end+" edge="+y+" offset="+dy);
            finish(-1,result);
        }catch(Throwable failure){
            result.putString("result",android.util.Log.getStackTraceString(failure));
            finish(0,result);
        }
    }
}
