package com.ymusic.lab;

import java.nio.*;
import java.util.Arrays;

/** Synthetic test tone only. No audio devices or network required. */
public final class SpectrumCheck {
    public static void main(String[] args)throws InterruptedException{
        if(SpectrumView.length(300,0,120,350)!=0 || SpectrumView.length(300,.25f,120,350)<=120
                || SpectrumView.length(300,.25f,0,350)!=75 || SpectrumView.length(300,1,120,350)>350)
            throw new AssertionError("Navigation extension");
        for(int encoding:new int[]{2,4}){
            int n=SpectrumLevels.N;
            SpectrumLevels levels=new SpectrumLevels();
            ByteBuffer b=ByteBuffer.allocateDirect(n*encoding*2).order(ByteOrder.LITTLE_ENDIAN);
            for(int i=0;i<n;i++){
                float x=(float)Math.sin(2*Math.PI*1000*i/48000);
                for(int ch=0;ch<2;ch++)if(encoding==2)b.putShort((short)(x*30000));else b.putFloat(x);
            }
            int position=b.position();
            b.order(ByteOrder.BIG_ENDIAN);
            if(!levels.append(b,position,encoding,2,48000)||position!=b.position()||
                b.order()!=ByteOrder.BIG_ENDIAN||levels.append(b,position+1,encoding,2,48000))throw new AssertionError();
            for(int count:new int[]{16,44,48,56,72,80,120}){
                Arrays.fill(levels.levels,0);
                if(!levels.update(count,72,125,0,33,true))throw new AssertionError();
                int best=0;
                for(int i=1;i<count;i++)if(levels.levels[i]>levels.levels[best])best=i;
                if(Math.abs(best-count*Math.log(1000./32)/Math.log(500))>1.5)throw new AssertionError(best);
                float[] spike=new float[count];
                spike[count/2]=1;
                SpectrumLevels.smooth(spike,new float[count],count);
                if(spike[count/2]>=.5f||spike[count/2-1]<=0||spike[count/2-1]!=spike[count/2+1])
                    throw new AssertionError("Contour");
                float[] previous=levels.levels.clone();
                for(int i=0;i<400;i++){
                    levels.update(count,72,125,0,8,false);
                    for(int k=0;k<count;k++){
                        if(levels.levels[k]>previous[k])throw new AssertionError("Pause rebound");
                        previous[k]=levels.levels[k];
                    }
                }
                if(levels.update(count,72,125,0,33,false))throw new AssertionError("Idle");
            }
            Runnable write=()->{
                for(int i=0;i<200;i++)levels.append(b,position,encoding,2,48000);
            };
            Thread other=new Thread(write);
            other.start();write.run();other.join();
            for(int i=0;i<12;i++)levels.update(72,72,125,0,16,true);
            if(levels.visibility!=1f)throw new AssertionError("Concurrent handoff");
            for(int i=0;i<45;i++){
                float before=levels.visibility;
                levels.update(72,72,125,0,16,false);
                if(levels.visibility>=before||before-levels.visibility>.024f)
                    throw new AssertionError("Fade discontinuity");
            }
            if(levels.update(72,72,125,0,16,false))throw new AssertionError("Fade stuck");
            for(int i=0;i<100;i++){
                levels.append(b,position,encoding,2,48000);
                if(!levels.update(72,72,125,0,33,true))throw new AssertionError("Resume");
                levels.update(72,72,125,0,16,false);
            }
            ByteBuffer zero=ByteBuffer.allocate(position);
            zero.position(position);
            levels.append(zero,position,encoding,2,48000);
            for(int i=0;i<55;i++)levels.update(72,72,125,0,16,true);
            if(levels.visibility!=0f)throw new AssertionError("Silent PCM");
        }
        System.out.println("SpectrumCheck OK");
    }
}
