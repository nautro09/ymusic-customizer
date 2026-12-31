package com.ymusic.lab;

import java.util.*;
import java.util.regex.*;
import java.io.StringReader;
import javax.xml.parsers.SAXParserFactory;
import org.xml.sax.*;
import org.xml.sax.helpers.DefaultHandler;
import static com.ymusic.lab.LyricTiming.*;

final class LyricSheet {
    final List<Line> lines=new ArrayList<>();
    final String source;
    int rank;
    String label;
    LyricSheet(String source){this.source=source;}
    static LyricSheet best(LyricSheet[] results,String order){
        LyricSheet best=null;
        for(int i=0;i<order.length();i++){
            LyricSheet s=results[order.charAt(i)-'0'];
            if(s!=null&&s.rank>0&&(best==null||s.rank>best.rank))best=s;
        }
        return best;
    }
    static final Pattern TAG=Pattern.compile("\\[(\\d+:\\d+(?:[.:]\\d+)?)\\]");
    static final Pattern STAMP=Pattern.compile("<(\\d+:\\d+(?:[.:]\\d+)?)>");
    static double seconds(String raw){
        if(raw==null)return -1;
        try{
            if(raw.endsWith("ms"))return Double.parseDouble(raw.substring(0,raw.length()-2))/1000;
            double n=0;
            for(String s:raw.replaceFirst("s$","").split(":"))n=n*60+Double.parseDouble(s);
            return n>=0&&n<86400?n:-1;
        }catch(NumberFormatException e){return -1;}
    }
    // Whitespace in TTML and enhanced LRC belongs to the lyric, not to
    // individual time tags. Preserve it until the word boundaries are known.
    static final class Tokens {
        boolean separated=true;
        void feed(Line row,String raw,double from,double to){
            String text=raw.replace('\u00a0',' ').replace('\u202f',' ');
            Matcher parts=PART.matcher(text);
            int last=0;
            while(parts.find()){
                String token=parts.group();
                Word w=new Word(token,from,to);
                if(!row.words.isEmpty()&&((!separated&&parts.start()==0)
                        ||token.matches("[,.;:!?…。，！？]+"))){
                    Word prev=row.words.remove(row.words.size()-1);
                    row.units-=prev.weight;
                    w=prev.append(w);
                }
                row.words.add(w);row.units+=w.weight;
                last=parts.end();
                separated=false;
            }
            if(last<text.length())separated=true;
        }
    }
    static final Pattern PART=Pattern.compile("\\S+");
    static final Pattern OFFSET=Pattern.compile("(?im)^\\s*\\[offset\\s*:\\s*([+-]?\\d+)\\s*\\]");
    static LyricSheet parse(String source,String raw)throws Exception{
        LyricSheet sheet=new LyricSheet(source);
        if(raw==null||raw.length()>1500000)return sheet;
        if(raw.contains("<tt")||raw.contains(":tt ")){
            if(raw.contains("<!DOCTYPE")||raw.contains("<!ENTITY"))throw new SAXException("Unexpected declaration");
            SAXParserFactory factory=SAXParserFactory.newInstance();
            factory.setNamespaceAware(true);
            factory.newSAXParser().parse(new InputSource(new StringReader(raw)),new DefaultHandler(){
                Line row; StringBuilder text=new StringBuilder(); double begin,end;
                int skip;
                Tokens tokens;
                final Deque<double[]> parents=new ArrayDeque<>();
                void flush(){
                    if(row!=null&&text.length()>0)tokens.feed(row,text.toString(),begin,end);
                    text.setLength(0);
                }
                public void startElement(String uri,String name,String q,Attributes attrs)throws SAXException{
                    if(skip>0){skip++;return;}
                    String role=attrs.getValue("ttm:role");
                    if("metadata".equals(name)||"x-translation".equals(role)||"x-roman".equals(role)||"x-bg".equals(role)){skip=1;return;}
                    if("p".equals(name)){
                        tokens=new Tokens();parents.clear();
                        row=new Line(seconds(attrs.getValue("begin")),seconds(attrs.getValue("end")));
                        begin=end=-1;
                    }else if(row!=null&&"span".equals(name)){
                        flush();parents.push(new double[]{begin,end});
                        if(attrs.getValue("begin")!=null){
                            begin=seconds(attrs.getValue("begin"));end=seconds(attrs.getValue("end"));
                        }
                    }else if(row!=null&&"br".equals(name)){
                        text.append(' ');
                    }
                    if(sheet.lines.size()>3000)throw new SAXException("Too many lines");
                }
                public void characters(char[] ch,int start,int len){if(row!=null&&skip==0)text.append(ch,start,len);}
                public void endElement(String uri,String name,String q){
                    if(skip>0){skip--;return;}
                    if(row==null)return;
                    if("span".equals(name)&&!parents.isEmpty()){
                        flush();double[] outer=parents.pop();begin=outer[0];end=outer[1];
                    }
                    if("p".equals(name)){
                        flush();
                        if(!row.words.isEmpty()){
                            if(row.start<0&&row.words.get(0).from>=0){
                                Line fixed=new Line(row.words.get(0).from,row.end);
                                fixed.words.addAll(row.words);fixed.units=row.units;row=fixed;
                            }
                            if(row.start>=0)sheet.lines.add(row);
                        }
                        row=null;
                    }
                }
            });
        }else{
            Matcher offset=OFFSET.matcher(raw);
            double shift=offset.find()?Double.parseDouble(offset.group(1))/1000:0;
            for(String s:raw.split("\\r?\\n")){
                Matcher m=TAG.matcher(s);List<Double> stamps=new ArrayList<>();
                while(m.find()&&stamps.size()<20)stamps.add(seconds(m.group(1).replaceFirst("^(\\d+:\\d+):","$1.")));
                if(stamps.isEmpty())continue;
                String body=m.replaceAll("").trim();
                for(double start:stamps){
                    if(start<0||body.isEmpty())continue;
                    double correction=start-stamps.get(0)-shift;
                    start=Math.max(0,start-shift);
                    Tokens tokens=new Tokens();
                    Line row=new Line(start,-1);
                    Matcher w=STAMP.matcher(body);int last=0;double from=start;
                    while(w.find()){
                        double to=Math.max(0,seconds(w.group(1))+correction);
                        tokens.feed(row,body.substring(last,w.start()),from,to);
                        from=to;last=w.end();
                    }
                    tokens.feed(row,body.substring(last),last==0?-1:from,-1);
                    if(!row.words.isEmpty())sheet.lines.add(row);
                    if(sheet.lines.size()>3000)throw new IllegalArgumentException("Too many lines");
                }
            }
        }
        sheet.finish();return sheet;
    }
    static LyricSheet plain(String name,String raw,int duration){
        LyricSheet out=new LyricSheet(name);
        if(duration<=0||raw==null||raw.length()>150000)return out;
        List<String> texts=new ArrayList<>();
        List<Double> weights=new ArrayList<>();
        double total=0;
        for(String part:raw.split("\\r?\\n")){
            String text=part.trim();
            if(text.isEmpty()||text.matches("\\[.*\\]"))continue;
            Line r=new Line(0,-1);r.split(text);
            if(r.units==0||r.words.size()>100)continue;
            double weight=r.units+1.15;
            total+=weight;weights.add(weight);texts.add(text);
            if(texts.size()>2000)return out;
        }
        if(texts.size()<3)return out;
        double intro=Math.min(8,duration*.04),step=(duration-intro*2)/total,time=intro;
        for(int i=0;i<texts.size();i++){
            double next=time+step*weights.get(i);
            Line r=new Line(time,next);r.split(texts.get(i));out.lines.add(r);time=next;
        }
        out.finish();out.rank=1;out.label=name+" · примерное время";return out;
    }
    void finish(){
        lines.removeIf(r->r.units<=0||r.words.size()>400);
        Collections.sort(lines,(a,b)->Double.compare(a.start,b.start));
        for(int i=lines.size()-1;i>0;i--)if(lines.get(i).start==lines.get(i-1).start)lines.remove(i);
        for(int i=0;i<lines.size();i++){
            Line r=lines.get(i);
            boolean valid=r.words.size()>1||!r.words.get(0).cuts.isEmpty();
            double prev=-1;
            for(Word w:r.words){if(w.from<r.start-.1||w.from<=prev)valid=false;prev=w.from;}
            if(valid){
                r.measured=true;rank=3;
                for(int j=0;j<r.words.size();j++){
                    Word w=r.words.get(j);
                    double limit=j+1<r.words.size()?r.words.get(j+1).from:r.start+span(lines,i);
                    if(w.to<=w.from)w.to=Math.min(limit,w.from+(j+1==r.words.size()?1.2:10));
                    w.to=Math.max(w.from+.01,Math.min(w.to,limit));
                    // Some providers terminate the row on the final syllable's start.
                    // Give its wipe time to finish within the outgoing row's fade.
                    if(j+1==r.words.size()){
                        double tail=w.from;
                        for(double cue:w.cues)if(cue>tail&&cue<=limit+.01)tail=cue;
                        w.to=Math.max(w.to,tail+.18);
                    }
                }
            }else{
                StringBuilder b=new StringBuilder();
                for(Word w:r.words)b.append(w.text).append(' ');
                r.words.clear();r.units=0;r.split(b.toString());
            }
        }
        for(int i=0;i<lines.size();i++)predict(lines,i);
        if(!lines.isEmpty())rank=Math.max(rank,2);
        label=source+(rank==3?" · метки слов":" · расчёт слов");
    }
}
