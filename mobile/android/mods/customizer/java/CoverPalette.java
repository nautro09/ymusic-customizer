package com.ymusic.lab;

import java.util.ArrayList;
import java.util.List;
import static java.lang.Math.*;

/** Android port of extractCoverColors, paletteFromSample and paintCustomWave.
 * The input is the same 48x48 RGBA sample, packed as Android ARGB integers. */
final class CoverPalette {
    static final int SIZE=48;
    private static final int WHITE=0xffffffff, BLACK=0xff000000;
    final int accent,background,end,panel,player,text,secondary,wave,alternate;
    final boolean light,neutral,faithfulSurface;

    private static class Hue {
        double h,s,c,l,share,level,score,top,coverage;
        Hue(double r,double g,double b) {
            r/=255; g/=255; b/=255;
            double hi=max(r,max(g,b)),lo=min(r,min(g,b));
            c=hi-lo;
            l=(hi+lo)/2;
            if(c==0) return;
            h=(((hi==r ? (g-b)/c : hi==g ? (b-r)/c+2 : (r-g)/c+4)*60)%360+360)%360;
            s=c/(1-abs(2*l-1));
        }
        double distance(Hue other) { double d=abs(h-other.h); return min(d,360-d); }
    }

    private static class Bin {
        double frame,r,g,b,level,ink,ir,ig,ib;
        int area,hits,top,above;
        int[] cells=new int[36];
        void add(Bin v) {
            frame+=v.frame; r+=v.r; g+=v.g; b+=v.b; level+=v.level;
            ink+=v.ink; ir+=v.ir; ig+=v.ig; ib+=v.ib;
            area+=v.area; hits+=v.hits; top+=v.top; above+=v.above;
            for(int j=0;j<36;j++) cells[j]+=v.cells[j];
        }
    }

    static final class Sample {
        Hue backdrop,end,feature,alternate;
        boolean bright;
        double field,detail;
        double[] bias=new double[3];
    }

    static int[] grid(int[] source,int w,int h){
        int[] out=new int[SIZE*SIZE];
        for(int y=0;y<SIZE;y++)for(int x=0;x<SIZE;x++){
            int x0=x*w,x1=x0+w,y0=y*h,y1=y0+h;
            long a=0,r=0,g=0,b=0;
            for(int j=y0/SIZE;j*SIZE<y1;j++)for(int i=x0/SIZE;i*SIZE<x1;i++){
                int c=source[j*w+i];
                int area=(min(x1,(i+1)*SIZE)-max(x0,i*SIZE))*(min(y1,(j+1)*SIZE)-max(y0,j*SIZE));
                long weight=(c>>>24)*area;
                a+=weight;r+=weight*(c>>16&255);g+=weight*(c>>8&255);b+=weight*(c&255);
            }
            if(a>0)out[y*SIZE+x]=(int)round((double)a/(w*h))<<24 |
                    (rgb((double)r/a,(double)g/a,(double)b/a)&0xffffff);
        }
        return out;
    }

    static Sample extract(int[] pixels) {
        Bin[] bins=new Bin[36];
        for(int i=0;i<36;i++) bins[i]=new Bin();
        Bin gray=new Bin();
        double[] lights=new double[64];
        int[] sizes=new int[36];
        int count=0,tops=0;
        double total=0,sum=0,squared=0,paper=0,paperLight=0,upper=0,pale=0,shadow=0;
        for(int i=0;i<pixels.length;i++) {
            int argb=pixels[i];
            if((argb>>>24)<140) continue;
            int r=argb>>16&255,g=argb>>8&255,b=argb&255;
            double x=(i%SIZE+.5)/SIZE,y=(i/SIZE+.5)/SIZE;
            int cell=(int)(y*6)*6+(int)(x*6);
            double level=(.2126*r+.7152*g+.0722*b)/255;
            Hue h=new Hue(r,g,b);
            Bin band=bins[(int)round(h.h/10)%36];
            double frame=min(min(x,y),min(1-x,1-y))<.16 ? 1.65 : 1;
            double threshold=.08*(2*level-1)*(2*level-1);
            Bin surface=h.c<.042+threshold ? gray : band;
            surface.frame+=frame; surface.area++;
            surface.r+=frame*r; surface.g+=frame*g; surface.b+=frame*b;
            surface.level+=frame*level;
            total+=frame; lights[min(63,(int)(level*64))]+=frame;
            boolean white=level>=.72 && h.c<.13;
            if(white) { paper+=frame; paperLight+=level*frame; }
            if(surface==gray && level<.23) shadow+=frame;
            if(y<.60 && min(min(x,1-x),y)<.16) { upper+=frame; if(white) pale+=frame; }
            count++; sum+=level; squared+=level*level;
            boolean top=y<.34 && x>.30 && x<.70;
            if(top) tops++;
            sizes[cell]++;
            if(h.c<.06+threshold) continue;
            double weight=h.c*(.5+h.s)*(.5+h.c);
            band.ink+=weight; band.ir+=r*weight; band.ig+=g*weight; band.ib+=b*weight;
            band.hits++; band.cells[cell]++;
            if(top) band.top++;
            if(y<.91) band.above++;
        }
        if(count==0) return null;
        List<Hue> fields=new ArrayList<>(),inks=new ArrayList<>();
        for(int i=0;i<36;i++) {
            Bin cur=bins[i],v=new Bin();
            v.add(bins[(i+35)%36]); v.add(cur); v.add(bins[(i+1)%36]);
            if(cur.frame>0) {
                Hue field=new Hue(v.r/v.frame,v.g/v.frame,v.b/v.frame);
                field.share=v.frame/total; field.coverage=(double)v.area/count;
                field.level=v.level/v.frame;
                fields.add(field);
            }
            if(cur.ink==0 || v.hits<max(2,count*.004)) continue;
            double density=0;
            for(int j=0;j<36;j++) if(v.cells[j]>=max(2,count*.002))
                density=max(density,(double)v.cells[j]/sizes[j]);
            Hue ink=new Hue(v.ir/v.ink,v.ig/v.ink,v.ib/v.ink);
            ink.share=(double)v.hits/count;
            ink.top=(double)v.top/max(1,tops);
            if(ink.share<.08 && (density<.17 || v.above==0)) continue;
            ink.score=ink.c*(.5+.5*ink.s)*(.48+.52*sqrt(min(1,ink.share/.18)))*(.60+.40*density);
            inks.add(ink);
        }
        Sample out=new Sample();
        fields.sort((a,b)->Double.compare(b.share,a.share));
        boolean paperFrame=paper/total>=.24 && pale>=upper*.54 && upper>0;
        if(!fields.isEmpty() && gray.frame/total<.58 && fields.get(0).share>=.17
                && !paperFrame && shadow/total<=.52) {
            Hue bg=out.backdrop=out.end=fields.get(0);
            for(Hue col:fields) if(col.coverage>=max(.19,bg.coverage*.60) && col.distance(bg)>=42) {
                out.end=col; break;
            }
            for(Hue ink:inks) ink.score*=1+.65*bg.share*min(1,ink.distance(bg)/60);
        }
        inks.sort((a,b)->Double.compare(b.score,a.score));
        out.feature=out.backdrop;
        if(!inks.isEmpty()) {
            Hue strongest=inks.get(0),vivid=strongest;
            for(Hue ink:inks) if(ink.c>max(.32,strongest.c*1.22) && ink.score>=strongest.score*.56
                    && ink.distance(strongest)>=16) { vivid=ink; break; }
            out.feature=vivid;
            for(Hue ink:inks) if(ink.top>=.32 && ink.share>=.08 && ink.c>=vivid.c*.76
                    && ink.score>=vivid.score*.67 && (vivid==strongest || ink.distance(vivid)<16)) {
                out.feature=ink; break;
            }
            List<Hue> distinct=new ArrayList<>();
            for(Hue ink:inks) {
                boolean unique=true;
                for(Hue seen:distinct) if(seen.distance(ink)<24) unique=false;
                if(unique) distinct.add(ink);
                if(distinct.size()==5) break;
            }
            for(Hue ink:distinct) if(ink.distance(out.feature)>=22) { out.alternate=ink; break; }
        }
        if(gray.frame>0) {
            double avg=(gray.r+gray.g+gray.b)/(3*gray.frame);
            double[] channels={gray.r,gray.g,gray.b};
            for(int i=0;i<3;i++) out.bias[i]=clamp((channels[i]/gray.frame-avg)*.32,-4,4);
        }
        double cumulative=0,mean=sum/count;
        int median=0;
        for(;median<63;median++) if((cumulative+=lights[median])>=total*.5) break;
        double bgLight=out.backdrop!=null ? out.backdrop.level : gray.frame>0 ? gray.level/gray.frame : mean;
        double mid=(median+.5)/64;
        boolean bright=paperFrame || paper/total>=.45;
        out.field=bright ? .82*paperLight/paper+.18*mid : .62*mid+.38*bgLight;
        out.bright=bright || out.field>=.59;
        out.detail=sqrt(max(0,squared/count-mean*mean));
        return out;
    }

    private static double clamp(double n,double lo,double hi) { return max(lo,min(hi,n)); }
    private static int rgb(double r,double g,double b) {
        return BLACK | (int)round(r)<<16 | (int)round(g)<<8 | (int)round(b);
    }
    static int mix(int a,int b,double t) {
        int result=BLACK;
        for(int i=0;i<24;i+=8) {
            int from=a>>i&255,to=b>>i&255;
            result|=(int)round(from+(to-from)*t)<<i;
        }
        return result;
    }
    private static double linear(int value) {
        double n=(value&255)/255.;
        return n<=.04045 ? n/12.92 : pow((n+.055)/1.055,2.4);
    }
    static double luminance(int color) {
        return .2126*linear(color>>16)+.7152*linear(color>>8)+.0722*linear(color);
    }
    private static double contrast(int color,int[] surfaces) {
        double l=luminance(color)+.05,score=100;
        for(int bg:surfaces) {
            double b=luminance(bg)+.05;
            score=min(score,max(b,l)/min(b,l));
        }
        return score;
    }
    static int ink(int color,double minimum,int... surfaces) {
        double best=contrast(color,surfaces),amount=2;
        if(best>=minimum) return color;
        int result=color;
        for(int end:new int[]{WHITE,BLACK}) {
            double score=contrast(end,surfaces);
            if(score<minimum) {
                if(score>best && amount>1) { best=score; result=end; }
                continue;
            }
            double lo=0,hi=1;
            for(int i=0;i<9;i++) {
                double mid=(lo+hi)/2;
                if(contrast(mix(color,end,mid),surfaces)>=minimum) hi=mid; else lo=mid;
            }
            if(hi<amount) { amount=hi; result=mix(color,end,hi); }
        }
        return result;
    }
    private static int gray(Sample sample,double light) {
        double v=255*clamp(light,.025,.965);
        return rgb(v+sample.bias[0],v+sample.bias[1],v+sample.bias[2]);
    }
    private static double channel(double h,double l,double a,int shift) {
        double k=(shift+h/30)%12;
        return 255*(l-a*max(-1,min(1,min(k-3,9-k))));
    }
    private static int tone(Hue color,double saturation,double light) {
        double s=min(.99,saturation*(.60+color.s*.45)),l=clamp(light,.025,.965);
        double a=s*min(l,1-l);
        return rgb(channel(color.h,l,a,0),channel(color.h,l,a,8),channel(color.h,l,a,4));
    }
    private static int feature(Sample sample,double light,double vivid,boolean bright) {
        Hue h=sample.feature;
        if(h==null) return gray(sample,light);
        double boost=clamp((max(h.c,h.s*.85)-.18)/.36,0,1);
        double sat=min(.98,h.s+boost*.44*vivid);
        return tone(h,sat/(.60+h.s*.45),bright ? light : light+(clamp(h.l,.46,.76)-light)*.72);
    }
    private static int safe(int color,boolean bright) {
        return bright || luminance(color)<=.158 ? color : ink(color,5.05,WHITE);
    }
    private static int surface(Sample sample,Hue h,double light,double sat,boolean bright) {
        return safe(h==null ? gray(sample,light) : tone(h,min(sat,h.s*(bright ? .92 : 1.2)),light),bright);
    }
    private static int gradient(Hue h,double sat,double light,double highlight) {
        sat=min(sat,h.s*1.28);
        if(highlight==0) return safe(tone(h,sat,light),false);
        double prominence=clamp((h.c-.16)/.38,0,1);
        sat+=(max(sat,h.s)-sat)*prominence;
        double low=.025,high=light+(max(highlight,min(h.l,.65))-light)*prominence;
        if(luminance(tone(h,sat,high))<=.158) return tone(h,sat,high);
        for(int i=0;i<9;i++) {
            double mid=(low+high)/2;
            if(luminance(tone(h,sat,mid))<=.158) low=mid; else high=mid;
        }
        return tone(h,sat,low);
    }

    // Surface, depth, highlight, saturation, accent, vivid, text, neutral surface/depth.
    private static final double[][] RECIPES={
        {.17,.13,.48,.72,.63,.86,.86,.16,.13,.955,-.06}, // balanced
        {.24,.09,0,.36,.75,.51,.92,.23,.11,.962,-.045}, // calm
        {.105,.17,.59,.91,.64,.99,.84,.10,.13,.14,.16}, // neon
        {.075,.065,0,.75,.56,.72,.81,.065,.08,.16,.09}, // dark
        {.965,-.067,0,.60,.42,.83,.16,.95,-.06,.965,-.045}, // light
        {.08,.13,.56,.62,.71,.94,.89,.075,.11,.946,-.09} // contrast
    };

    CoverPalette(Sample s,int style) {
        double[] r=RECIPES[style];
        boolean auto=style==0 || style==1 || style==5;
        light=style==4 || auto && s.bright;
        neutral=s.feature==null;
        boolean plain=s.backdrop==null;
        faithfulSurface=plain || s.bright || style==4;
        double base=light ? r[9] : plain ? r[7] : r[0];
        double depth=light ? r[10] : plain ? r[8] : r[1];
        if(auto) {
            base=light ? base-.55*max(0,.90-s.field) : clamp(base-.12+s.field*.36,.030,.32);
            if(plain && !light) depth*=.46+min(.95,s.detail*2.8);
        }
        background=surface(s,s.backdrop,base,r[3],light);
        end=plain || light ? surface(s,s.end,base+depth,r[3],light) : gradient(s.end,r[3],base+depth,r[2]);
        panel=surface(s,s.backdrop,base+depth*.5,r[3],light);
        player=surface(s,s.backdrop,base+depth*.43,r[3],light);
        double a=light ? min(.44,r[4]) : r[4],t=light ? min(.16,r[6]) : r[6];
        accent=ink(feature(s,a,r[5],light),3,background,panel);
        int primary=neutral ? gray(s,t) : !light && s.feature!=s.backdrop ?
                feature(s,t,r[5],false) : tone(s.feature,r[5]*.85,t);
        if(!neutral && s.feature.share<.08) primary=mix(primary,gray(s,t),.58);
        text=ink(primary,light ? 6 : 4.5,background,end,panel);
        double secondaryLevel=t+(light ? .08 : -.09);
        int other=neutral ? gray(s,secondaryLevel) :
            tone(s.alternate!=null ? s.alternate : s.feature,r[5]*.71,secondaryLevel);
        secondary=ink(mix(text,other,.52),4.5,background,end,panel);
        // Desktop paintCustomWave takes its seed from the balanced cover sample.
        boolean bright=s.bright;
        int seed=neutral ? gray(s,bright ? .33 : .71) :
            ink(feature(s,bright ? .37 : .70,.86,bright),2.8,style==0 ? background : balancedBackground(s));
        wave=ink(seed,3.6,background);
        Hue second=s.alternate;
        if(second==null && s.feature!=null && s.backdrop!=null && s.feature.distance(s.backdrop)>=30)
            second=s.backdrop;
        alternate=second==null?wave:ink(tone(second,.82,light?.36:.68),4.5,background,player);
    }

    private static int balancedBackground(Sample s) {
        double base=s.bright ? .955-.55*max(0,.90-s.field)
            : clamp((s.backdrop==null ? .16 : .17)-.12+s.field*.36,.03,.32);
        return surface(s,s.backdrop,base,.72,s.bright);
    }
}
