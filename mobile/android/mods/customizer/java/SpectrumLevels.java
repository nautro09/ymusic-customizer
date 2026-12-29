package com.ymusic.lab;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Arrays;

/** Single playback writer, one display reader. No allocation or FFT on the audio thread. */
final class SpectrumLevels {
    static final int N=4096,MAX=120;
    private final float[] ring=new float[N],re=new float[N],im=new float[N];
    private final float[] window=new float[N],cos=new float[N/2],sin=new float[N/2];
    private final float[] fraction=new float[MAX];
    private final int[] index=new int[MAX],low=new int[MAX],high=new int[MAX];
    final float[] levels=new float[MAX],peaks=new float[MAX];
    private final float[] targets=new float[MAX];
    private int analyzed=-1,previousGain,previousDynamics;
    private long elapsed;
    private int count,sampleRate,head,rate;
    private volatile int sequence;
    SpectrumLevels(){
        for(int i=0;i<N;i++){
            double a=2*Math.PI*i/N;
            window[i]=(float)(.42-.5*Math.cos(a)+.08*Math.cos(2*a));
            if(i<N/2){cos[i]=(float)Math.cos(a);sin[i]=(float)-Math.sin(a);}
        }
    }
    // During a handoff two AudioTracks can write concurrently. Serialize
    // writers so the sequence cannot remain odd and block all later FFTs.
    synchronized boolean append(ByteBuffer data,int bytes,int encoding,int channels,int hz){
        if((encoding!=2&&encoding!=4)||channels<1||channels>8||hz<8000||bytes<=0||bytes>data.position())return false;
        int stride=channels*(encoding==2?2:4),end=data.position();
        if(bytes%stride!=0)return false;
        boolean swap=data.order()!=ByteOrder.LITTLE_ENDIAN;
        sequence++;
        try{
            if(hz!=rate){Arrays.fill(ring,0);rate=hz;}
            int next=head;
            for(int i=end-Math.min(bytes,N*stride);i<end;i+=stride){
                float x;
                if(encoding==2){
                    short s=data.getShort(i);
                    x=(swap?Short.reverseBytes(s):s)/32768f;
                    if(channels>1){
                        short right=data.getShort(i+2);
                        x=(x+(swap?Short.reverseBytes(right):right)/32768f)*.5f;
                    }
                }else{
                    int bits=data.getInt(i);
                    x=Float.intBitsToFloat(swap?Integer.reverseBytes(bits):bits);
                    if(channels>1){
                        int right=data.getInt(i+4);
                        x=(x+Float.intBitsToFloat(swap?Integer.reverseBytes(right):right))*.5f;
                    }
                    if(!(x>=-1&&x<=1))x=0;
                }
                ring[next]=x;
                next=(next+1)&(N-1);
            }
            head=next;
        }finally{sequence++;}
        return true;
    }
    private void map(int n,int hz){
        count=n;sampleRate=hz;
        double range=Math.min(16000,hz*.46)/32;
        for(int i=0;i<n;i++){
            double a=32*Math.pow(range,(double)i/n)*N/hz,b=32*Math.pow(range,(i+1.)/n)*N/hz;
            index[i]=(int)((a+b)*.5);
            fraction[i]=(float)((a+b)*.5-index[i]);
            low[i]=(int)Math.ceil(a);high[i]=b-a>1.25?(int)Math.ceil(b):0;
        }
    }
    private boolean fft(int n){
        int seq=sequence;
        if((seq&1)!=0||rate==0)return false;
        int start=head,hz=rate;
        for(int i=0;i<N;i++)re[Integer.reverse(i)>>>20]=window[i]*ring[(start+i)&(N-1)];
        if(seq!=sequence)return false;
        if(count!=n||sampleRate!=hz)map(n,hz);
        Arrays.fill(im,0);
        for(int width=2;width<=N;width*=2){
            int half=width/2,step=N/width;
            for(int base=0;base<N;base+=width){
                for(int j=0,k=0;j<half;j++,k+=step){
                    int a=base+j,b=a+half;
                    float x=cos[k]*re[b]-sin[k]*im[b],y=cos[k]*im[b]+sin[k]*re[b];
                    re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y;
                }
            }
        }
        for(int i=0;i<N/2;i++)re[i]=(float)(10*Math.log10(Math.max(1e-11,(re[i]*re[i]+im[i]*im[i])/(N*N))));
        return true;
    }
    // Two symmetric low-pass passes soften narrow spikes without shifting peaks.
    // Only the rendered contour is filtered, not the audio or the discrete bars.
    static void smooth(float[] values,float[] scratch,int n){
        int radius=Math.max(1,Math.round(n/36f));
        for(int pass=0;pass<2;pass++){
            float[] src=pass==0?values:scratch,dst=pass==0?scratch:values;
            for(int i=0;i<n;i++){
                float sum=0;
                for(int k=-radius;k<=radius;k++)
                    sum+=src[Math.max(0,Math.min(n-1,i+k))]*(radius+1-Math.abs(k));
                dst[i]=sum/((radius+1)*(radius+1));
            }
        }
    }
    float visibility;
    boolean update(int n,int response,int gain,int dynamics,long dt,boolean signal){
        elapsed+=dt;
        // Analyze at most ~40 times/sec, interpolate levels on every display frame.
        int seq=sequence;
        boolean changed=count!=n||previousGain!=gain||previousDynamics!=dynamics;
        if(signal&&(changed||analyzed<0||seq!=analyzed&&elapsed>=25)&&fft(n)){
            analyzed=seq;elapsed=0;previousGain=gain;previousDynamics=dynamics;
            double curve=dynamics==2?1.9:dynamics==1?1.05:1.4;
            for(int i=0;i<n;i++){
                int j=index[i];
                float energy=re[j]+(re[j+1]-re[j])*fraction[i];
                for(int k=low[i];k<high[i];k++)energy=Math.max(energy,re[k]-3);
                double norm=Math.max(0,(energy+83+9.*i/n)/62);
                targets[i]=(float)(1-Math.exp(-Math.pow(norm,curve)*gain*.0142));
            }
        }
        if(!signal){analyzed=-1;Arrays.fill(targets,0);}
        double inertia=1-response*.01;
        double attack=1-Math.exp(-dt/(12+inertia*155)),release=1-Math.exp(-dt/(signal?72+inertia*350:235+inertia*160));
        float drop=(float)(dt/(370+inertia*480));
        boolean audible=false;
        for(int i=0;i<n;i++){
            double target=targets[i];
            float level=(float)(levels[i]+(target-levels[i])*(target>levels[i]?attack:release));
            levels[i]=level<.001f?0:level;
            peaks[i]=Math.max(levels[i],peaks[i]-drop);
            audible|=target>.002;
        }
        visibility=audible?Math.min(1f,visibility+dt/125f):Math.max(0f,visibility-dt/720f);
        if(visibility==0f){
            Arrays.fill(peaks,0);
            Arrays.fill(levels,0);
        }
        return visibility>0f;
    }
}
