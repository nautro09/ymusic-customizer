package com.ymusic.lab;

import java.text.Normalizer;
import java.util.*;
import java.util.regex.*;

/** Seconds throughout. Mirror predictLyricWords in windows/mod/ymusic-customizer.js. */
final class LyricTiming {
    // MediaSession can publish an older position while its first frames settle.
    // Keep small corrections monotonic; honour seeks and track changes immediately.
    static final class Clock {
        private double previous=-1;
        void reset(){previous=-1;}
        double position(double ms,boolean playing){
            if(playing&&ms<previous&&previous-ms<600)ms=previous;
            return previous=Math.max(0,ms);
        }
    }
    static double release(double time,double last){
        return 1-ease((time-last)/.36);
    }
    // Same root matching, per-line frequencies and last-wins ties as lyricAccents on PC.
    private static final Set<String> STOP=new HashSet<>(Arrays.asList(
            "это как для что где когда меня тебя мои мой твой этот потом только чтобы почему будет снова много the and feat with you your have when what that were been just".split(" ")));
    private static final Pattern ENDING=Pattern.compile("(?:ами|ями|ому|ему|ого|его|ах|ях|ов|ев|ый|ий|ая|ое|ую|ые|ам|ям|ом|ем|[аеёиоуыэюя])$");
    private static final Pattern SUFFIX=Pattern.compile("к|ок|ик|очк|ечк|н|ник|ск|щик|очн|ечн");
    private static final Pattern TITLE=Pattern.compile("[\\p{L}\\p{N}]+");
    private static String key(String value){
        return Normalizer.normalize(value,Normalizer.Form.NFKC).toLowerCase(Locale.ROOT)
                .replace('ё','е').replaceAll("[^\\p{L}\\p{N}]","");
    }
    private static String root(String word){return ENDING.matcher(word).replaceFirst("");}
    private static boolean related(String a,String b){
        if(a.equals(b))return true;
        a=root(a);b=root(b);
        if(a.equals(b)&&a.length()>=4)return true;
        String shorter=a.length()<b.length()?a:b,longer=a.length()<b.length()?b:a;
        return shorter.length()>=5&&longer.startsWith(shorter)
                &&SUFFIX.matcher(longer.substring(shorter.length())).matches();
    }
    private static String accentPhrase(Line line){
        StringBuilder text=new StringBuilder();
        for(Word w:line.words)text.append(w.accentKey);
        return text.toString();
    }
    static Set<Word> accents(List<Line> lines,String title,LyricSheet... alternatives){
        Set<Word> result=new HashSet<>();
        Set<String> titles=new HashSet<>();
        Matcher m=TITLE.matcher(title);
        while(m.find()){
            String k=key(m.group());
            if(k.length()>=3&&!STOP.contains(k))titles.add(k);
        }
        Map<String,Integer> repeats=new HashMap<>(),freq=new HashMap<>();
        Map<Line,String> phrases=new HashMap<>();
        for(Line line:lines){
            Set<String> roots=new HashSet<>();
            for(Word w:line.words)roots.add(root(w.accentKey));
            String text=accentPhrase(line);phrases.put(line,text);
            repeats.put(text,repeats.getOrDefault(text,0)+1);
            for(String r:roots)freq.put(r,freq.getOrDefault(r,0)+1);
        }
        // A chorus must repeat within one source, not just match two providers.
        for(LyricSheet other:alternatives){
            if(other==null||other.lines==lines||other.rank<2)continue;
            Set<String> seen=new HashSet<>();
            for(Line line:other.lines){
                String text=accentPhrase(line);
                if(!seen.add(text))repeats.put(text,2);
            }
        }
        for(Line line:lines){
            boolean repeated=repeats.get(phrases.get(line))>1,matched=false;
            String candidate=null;int best=-1;
            for(Word w:line.words){
                String k=w.accentKey;
                if(k.length()<3||STOP.contains(k))continue;
                for(String t:titles)if(related(k,t)){matched=true;result.add(w);break;}
                if(repeated&&k.length()>=4){
                    int score=k.length()+Math.min(3,freq.get(root(k)));
                    if(score>=best){best=score;candidate=k;}
                }
            }
            if(!matched&&candidate!=null)
                for(Word w:line.words)if(candidate.equals(w.accentKey))result.add(w);
        }
        return result;
    }
    static float ease(double value){
        double x=Math.max(0,Math.min(1,value));
        return (float)(x*x*(3-2*x));
    }
    // Keep the onset soft even for very short syllables. Use media time so
    // seeking, pausing and replaying reproduce the same colour at each cue.
    static float accentAmount(double time,Word word){
        double ramp=Math.max(.16,Math.min(.38,(word.to-word.from)*.65));
        return ease((time-word.from)/ramp);
    }
    static float lift(double time,Word w){
        return ease((time-w.from+.04)/.28)*(1-ease((time-w.to+.08)/.36));
    }
    static float hold(double time,Word w){
        double duration=w.to-w.from;
        if(duration<.72||w.key.isEmpty()||time<=w.from)return 0;
        double phase=(time-w.from)/duration;
        // Approach the cap while sung. Release the brightness after the end.
        return ease(phase/.68)*(.45f+.55f*ease((duration-.72)/1.1))
                *(1-ease((time-w.to)/.24));
    }

    static final class Word {
        final String text,key,accentKey;
        final double weight;
        double from,to;
        // Internal syllable cues stay inside a single drawable, unbreakable word.
        final List<Double> cues=new ArrayList<>();
        final List<Integer> cuts=new ArrayList<>();
        double progress(double time){
            double t=from;int pos=0;
            for(int i=0;i<cuts.size();i++){
                double next=cues.get(i);
                if(next<=t||next>=to)continue;
                int stop=cuts.get(i);
                if(time<next)return (pos+(stop-pos)*Math.max(0,(time-t)/(next-t)))/text.length();
                t=next;pos=stop;
            }
            return (pos+(text.length()-pos)*Math.max(0,Math.min(1,(time-t)/Math.max(.001,to-t))))/text.length();
        }
        Word append(Word part){
            Word joined=new Word(text+part.text,from>=0?from:part.from,part.from>=0?part.to:to);
            joined.cues.addAll(cues);joined.cuts.addAll(cuts);
            if(from>=0&&part.from>from&&!part.key.isEmpty()){
                joined.cues.add(part.from);joined.cuts.add(text.length());
            }
            return joined;
        }
        Word(String text,double a,double b) {
            this.text=text;
            key=text.toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]","");
            accentKey=key(text);
            weight=weight(key);
            from=a; to=b;
        }
    }
    static String trackKey(String id,String name,String artist,String album,int duration){
        if(id!=null&&!id.isEmpty()&&!id.equals("0")&&!id.equals("-1"))return "id:"+id;
        return "meta:"+name+"\n"+artist+"\n"+(album==null?"":album)+"\n"+duration;
    }
    static boolean pauseAt(double time,double from,double to,boolean intro){
        return to-from>=(intro?1:4)&&time>=from&&time<to;
    }
    static final class Line {
        final double start,end;
        final List<Word> words=new ArrayList<>();
        double units;
        boolean measured;
        Line(double start,double end){this.start=start;this.end=end;}
        double lastCue(){return words.isEmpty()?start:words.get(words.size()-1).to;}
        void add(String s,double a,double b){
            if(s.trim().isEmpty())return;
            Word w=new Word(s,a,b);
            words.add(w);units+=w.weight;
        }
        void split(String s) {
            Matcher m=TOKENS.matcher(s);
            while(m.find()) add(m.group(),-1,-1);
        }
    }
    private static final Pattern TOKENS=Pattern.compile("[\\p{IsHan}\\p{IsHiragana}\\p{IsKatakana}]|[^\\s\\p{IsHan}\\p{IsHiragana}\\p{IsKatakana}]+");
    private static final Pattern BLOCKS=Pattern.compile("[\\p{IsHangul}\\p{IsHan}\\p{IsHiragana}\\p{IsKatakana}]");
    private static final Pattern VOWELS=Pattern.compile("[аеёиоуыэюяіїєәөүұіαεηιουω]|[aeiouyæœ]+");
    private static final Pattern HELD=Pattern.compile("([аеёиоуыэюяaeiou])\\1{2,}|[~…]|([аеёиоуыэюяaeiou])(?:-\\2)+",Pattern.CASE_INSENSITIVE|Pattern.UNICODE_CASE);
    private static final Set<String> SHORT=new HashSet<>(Arrays.asList(("в во с со к ко из за на по под от до у о об и а но да не бы же ли что "+
            "a an the to of for in on at as by and or but is was with that de la el le les en et un une").split(" ")));
    private static int count(Pattern p,String s){int n=0;Matcher m=p.matcher(s);while(m.find())n++;return n;}
    static double weight(String key){
        if(key.isEmpty())return 0;
        int blocks=count(BLOCKS,key);
        if(blocks>0)return .58+.42*blocks;
        String s=Normalizer.normalize(key.replace('й','j'),Normalizer.Form.NFD).replaceAll("\\p{M}","");
        int n=count(VOWELS,s),length=key.codePointCount(0,key.length());
        if(n>1&&key.matches("[a-z]+[^aeiouyl]e"))n--;
        if(n==0&&!key.matches(".*[a-zа-я].*"))n=(length+1)/2;
        return .58+.42*Math.max(1,n)+.065*Math.min(8,length-1);
    }
    static double span(List<Line> rows,int i){
        Line r=rows.get(i);
        return (r.end>r.start?r.end:i+1<rows.size()?rows.get(i+1).start:Double.POSITIVE_INFINITY)-r.start;
    }
    private static double pace(List<Line> rows,int i){
        List<Double> samples=new ArrayList<>();
        for(int j=Math.max(0,i-4);j<=Math.min(rows.size()-1,i+4);j++){
            Line r=rows.get(j);
            double p=span(rows,j)/r.units;
            if(j!=i&&r.words.size()>=3&&p>=.08&&p<=.9)samples.add(p);
        }
        Collections.sort(samples);
        return samples.isEmpty()?.34:samples.get((samples.size()-1)/2);
    }
    static boolean open(Word w){return w.key.matches(".*[aeiouyаеёиоуыэюя]");}
    static String phrase(Line r){StringBuilder b=new StringBuilder();for(Word w:r.words)b.append(w.key).append(' ');return b.toString();}
    static double opening(List<Line> rows,int i,double gap){
        Line r=rows.get(i);
        if(gap<3||gap>8||r.words.size()<4)return 0;
        Word w=r.words.get(0);
        if(w.key.equals(r.words.get(1).key))return 0;
        Set<String> seen=new HashSet<>();
        List<Double> lengths=new ArrayList<>();
        for(int j=Math.max(0,i-3);j<=Math.min(rows.size()-1,i+3);j++){
            Line p=rows.get(j);double len=span(rows,j);
            if(Math.abs(gap-len)<Math.max(gap,len)*.18&&Math.abs(p.units-r.units)<=Math.max(p.units,r.units)*.24
                    &&seen.add(phrase(p)))lengths.add(len);
        }
        boolean verse=lengths.size()>=4&&gap>=4&&r.words.size()>=8;
        if(!verse&&!w.text.matches(".*([,，…~—–]|\\.{2,}).*")&&!(w.weight<1.2&&open(w)))return 0;
        Collections.sort(lengths);
        return Math.min(1.95,(verse?lengths.get(lengths.size()/2):gap)*.3);
    }
    static void predict(List<Line> rows,int i){
        Line r=rows.get(i);
        int n=r.words.size();
        if(n==0||r.measured||r.units<=0)return;
        double next=i+1<rows.size()?rows.get(i+1).start:Double.POSITIVE_INFINITY;
        double gap=Math.min(span(rows,i),next-r.start);
        if(gap<=0)return;
        double opening=opening(rows,i,gap),pace=pace(rows,i),typical=Math.max(.65,r.units*pace);
        boolean explicit=r.end>r.start,shortLine=explicit&&n<=3;
        double duration=Double.isInfinite(gap)?typical:gap-(explicit?0:Math.min(.38,gap*.085));
        if((!explicit||gap>Math.max(7,typical*3.4)||Math.abs(r.end-next)<.05)&&gap>3&&gap>typical*1.6&&gap-typical>1.5){
            double sparse=Math.min(1,Math.max(0,(gap/r.units-1)*3));
            double floor=Math.min(gap*(.53+.14*sparse),typical*2.7);
            duration=Math.min(duration,Math.min(Math.max(floor,Math.sqrt(typical*gap)),Math.max(1.8,typical*3)));
            if(n<=2&&gap-typical>=4)duration=Math.min(duration,Math.max(1.5,typical*1.6));
        }
        double stretch=Math.max(0,Math.min(1,(duration/typical-.82)/.95));
        double total=0,strength=0;int boundary=-1;
        double[] sung=new double[n],rest=new double[n];
        for(int k=0;k<n;k++){
            Word w=r.words.get(k);
            boolean last=k==n-1,drawn=HELD.matcher(w.text).find();
            double punct=w.text.matches(".*[.!?…;:。！？].*|.*[—–]$")?.65:w.text.matches(".*[,，、].*")?.35:0;
            boolean weak=SHORT.contains(w.key)&&!last&&punct==0;
            double score=0,mid=1-Math.abs(2.0*(k+1)/n-1);
            if(!last&&(drawn||punct==.65))score=1;
            else if(n>=5&&k>0&&k<n-2){
                if(punct>0)score=.68*mid;
                else if(mid>=.8&&w.weight<=1.4&&!w.key.equals(r.words.get(k-1).key)&&!w.key.equals(r.words.get(k+1).key))score=mid*(open(w)?.86:.3);
            }
            if(score>strength){strength=score;boundary=k;}
            sung[k]=w.weight*(weak?.67:1)+(drawn?1.2+stretch:0);
            if(last)sung[k]+=shortLine?.25+stretch*.4:.45+stretch*.85;
            else if(punct>0)sung[k]+=.8+stretch*.7;
            if(k==0&&!weak&&n>2&&(shortLine||opening>0||drawn))sung[k]+=stretch*1.1;
            rest[k]=last?0:punct;total+=sung[k]+rest[k];
        }
        double confidence=strength==1?1:opening>0?0:strength*Math.min(1,Math.max(.35,(duration/r.units-.25)*10));
        double reserve=confidence*Math.min(Math.max(0,duration-r.units*.2)*.55,Math.min(duration*.32,pace*2.6+Math.max(0,duration-typical)*.65));
        double seconds=(duration-reserve)/total,cursor=r.start;
        for(int k=0;k<n;k++){
            Word w=r.words.get(k);double held=k==boundary?reserve:0;
            w.from=cursor;w.to=k==n-1?r.start+duration:cursor+sung[k]*seconds+held*.56;
            cursor=w.to+rest[k]*seconds+held*.44;
        }
        if(opening>0&&opening<=duration*.42){
            Word first=r.words.get(0);
            double target=Math.min(opening,Math.min(duration*.43,duration-(r.units-first.weight)*.205));
            double original=r.words.get(1).from-r.start;
            if(target>original+.12){
                double scale=(duration-target)/(duration-original),end=r.start+duration;
                first.to=r.start+target*.58;
                for(int k=1;k<n;k++){
                    Word w=r.words.get(k);w.from=end-(end-w.from)*scale;w.to=end-(end-w.to)*scale;
                }
            }
        }
    }
}
