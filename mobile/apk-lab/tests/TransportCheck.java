package com.ymusic.lab;

/** Rapid reversals, changing native row sizes and different navigation insets. */
public final class TransportCheck {
    public static void main(String[] args){
        int checks=0;
        for(int system:new int[]{0,90,180}){
            int height=2992,cover=2500;
            int expected=height-Math.max(195,system+90);
            for(int delay:new int[]{8,16,50,100,170,325,400}){
                Transport t=new Transport();
                long now=0;
                int last=t.frame(false,cover,now);
                for(int i=0;i<101;i++){
                    boolean lyrics=i%2==0;
                    int target=lyrics?Transport.lyricBottom(height,system,3.75f,
                        2300+i%5, i%4==0?2967:2785,true):cover;
                    if(t.frame(lyrics,target,now)!=last)throw new AssertionError("Reversal jumped");
                    now+=delay;
                    last=t.frame(lyrics,target,now);
                    if(last<cover||last>expected)throw new AssertionError("Overshoot");
                    checks++;
                }
                if(t.frame(true,expected,now+340)!=expected||t.moving)throw new AssertionError("Drift");
                t.frame(false,cover,now+350);
                if(t.frame(false,cover,now+700)!=cover)throw new AssertionError("Cover");
            }
        }
        if(Transport.lyricBottom(2400,63,2.625f,1981,2251,false)!=2251)
            throw new AssertionError("Visible wave");
        System.out.println("TransportCheck OK: "+checks+" toggles");
    }
}
