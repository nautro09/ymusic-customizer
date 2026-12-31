package com.ymusic.lab;
import static com.ymusic.lab.LyricTiming.*;
public class LyricCheck {
    static void check(boolean ok){if(!ok)throw new AssertionError();}
    public static void main(String[] args)throws Exception {
        Clock clock=new Clock();
        check(clock.position(320,true)==320&&clock.position(40,true)==320);
        check(clock.position(1200,true)==1200&&clock.position(10,true)==10);
        check(clock.position(0,false)==0);
        check(release(3,3)==1&&release(3.2,3)>0&&release(3.4,3)==0);
        check(!trackKey("1","A","B","",10).equals(trackKey("2","A","B","",10)));
        check(!trackKey(null,"A","B","X",10).equals(trackKey(null,"A","B","Y",10)));
        check(trackKey("1","A","B","",0).equals(trackKey("1","A","B","",10)));
        check(pauseAt(0,0,1,true)&&!pauseAt(1,0,1,true)&&!pauseAt(.1,0,.9,true));
        check(!pauseAt(6,5,8.99,false)&&pauseAt(6,5,9,false)&&!pauseAt(9,5,9,false));
        LyricSheet ttml=LyricSheet.parse("TTML","<tt><body><p begin='00:01.00' end='4s'><span begin='1s' end='1450ms'>Синий </span><span begin='1.5s' end='4s'>туман</span></p></body></tt>");
        check(ttml.rank==3&&ttml.lines.get(0).words.get(0).to==1.45);
        LyricSheet words=LyricSheet.parse("Enhanced","[00:02.30]<00:02.30>Синий <00:02.85>туман<00:05.00>");
        check(words.rank==3&&words.lines.get(0).words.get(1).from==2.85);
        LyricSheet shortTail=LyricSheet.parse("TTML","<tt><body><p begin='1s' end='2s'><span begin='1s'>One </span><span begin='2s' end='2.01s'>two</span></p></body></tt>");
        Word tail=shortTail.lines.get(0).words.get(1);
        check(tail.from==2&&tail.progress(2)==0&&tail.progress(2.09)>.4&&tail.progress(2.09)<.6&&tail.progress(2.2)==1);
        LyricSheet split=LyricSheet.parse("TTML","<tt><body><p begin='1s' end='4s'><span begin='1s'>Тихий</span> <span begin='2s'>рас</span><span begin='2.4s' end='4s'>свет</span>!</p></body></tt>");
        Word joined=split.lines.get(0).words.get(1);
        check(split.rank==3&&split.lines.get(0).words.size()==2&&joined.text.equals("рассвет!"));
        check(joined.from==2&&joined.to==4&&joined.progress(2.4)==.375);
        LyricSheet lrc=LyricSheet.parse("LRC","[offset:100]\n[00:02.30]<00:02.30>Си<00:02.65>ний <00:02.85>туман<00:05.00>");
        check(lrc.rank==3&&lrc.lines.get(0).words.get(0).text.equals("Синий"));
        check(Math.abs(lrc.lines.get(0).words.get(1).from-2.75)<.001);
        LyricSheet line=LyricSheet.parse("LRC","[00:00.00]Синий туман, и ещё облака\n[00:04.00]О-о-о, свет\n[00:22.00]На часах светло");
        LyricSheet[] sources={line,words,ttml};
        check(LyricSheet.best(sources,"012")==words);
        check(LyricSheet.best(sources,"021")==ttml);
        check(LyricSheet.best(new LyricSheet[]{line,null},"10")==line);
        check(line.rank==2&&line.lines.size()==3);
        for(Line l:line.lines){
            double p=l.start;
            for(Word w:l.words){check(w.from>=p&&w.to>w.from);p=w.to;}
        }
        check(line.lines.get(1).words.get(1).to<10);
        LyricSheet estimated=LyricSheet.plain("native","Пример раз\nПример два\nПример три",40);
        check(estimated.rank==1&&estimated.lines.size()==3&&estimated.lines.get(2).end<40);
        check(LyricSheet.parse("plain","Без времени").rank==0);
        check(LyricSheet.parse("empty","[00:00.00]...").rank==0);
        try{LyricSheet.parse("invalid","<!DOCTYPE tt><tt/>");throw new AssertionError();}
        catch(org.xml.sax.SAXException expected){}
        LyricSheet example=LyricSheet.parse("demo","[00:00.00]Свет за облаками\n[00:03.00]Свет за облаками!\n[00:06.00]Снова север ветер\n[00:10.00]Снова север ветер\n[00:13.00]Что это для меня");
        java.util.Set<Word> selected=accents(example.lines,"Свет");
        check(selected.size()==4&&selected.contains(example.lines.get(0).words.get(0)));
        check(!selected.contains(example.lines.get(0).words.get(2)));
        check(selected.contains(example.lines.get(2).words.get(2)));
        check(accents(example.lines,"Облака").contains(example.lines.get(0).words.get(2)));
        LyricSheet single=LyricSheet.parse("single","[00:00.00]Снова север ветер");
        LyricSheet copy=LyricSheet.parse("copy","[00:02.00]Снова север ветер");
        check(accents(single.lines,"",copy).isEmpty());
        check(accents(single.lines,"",example).contains(single.lines.get(0).words.get(2)));
        Word longNote=new Word("голос",1,3),quick=new Word("голос",1,1.4);
        check(accentAmount(.99,quick)==0&&accentAmount(1,quick)==0);
        check(accentAmount(1.016,quick)<.02f&&Math.abs(accentAmount(1.13,quick)-.5)<.001);
        check(accentAmount(1.27,quick)==1&&accentAmount(1.39,longNote)==1);
        Word shortNote=new Word("миг",1,1.08);
        check(accentAmount(1.08,shortNote)==.5f&&accentAmount(1.17,shortNote)==1);
        check(hold(1,longNote)==0&&hold(1.2,quick)==0);
        check(hold(1.3,longNote)<hold(2,longNote)&&hold(2,longNote)<hold(2.5,longNote));
        check(hold(2.5,longNote)==1&&hold(3,longNote)==1&&hold(3.25,longNote)==0);
        check(lift(.95,longNote)==0&&lift(1.5,longNote)==1&&lift(3.4,longNote)==0);
        System.out.println("LyricCheck OK");
    }
}
