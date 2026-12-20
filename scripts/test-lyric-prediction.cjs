// Run with node --test scripts/test-lyric-prediction.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const source = fs.readFileSync(path.join(__dirname,'../windows/mod/ymusic-customizer.js'),'utf8');
function engine(localStorage) {
  const context = {window:{},document:{},MutationObserver:class {},URL,location:{href:'https://demo.test/'},localStorage,clearTimeout};
  vm.runInNewContext(source.replace('  function initialize() {',
    '  window.test={predictLyricWords,predictedLyricTime,observeLyricTail,restoreLyricRhythm,resetLyricAnalysis,lineRhythm,alignLyricWords,lyricHarmonics,lyricPulse,lyricAccentOnset,scanLyricAudio,previewLyricWords}; return; function initialize() {'),context);
  return context.window.test;
}
const {predictLyricWords,predictedLyricTime,observeLyricTail} = engine();

test('a rest fits inside a line without stretching fast delivery or spilling into the next line',()=>{
  const text='All my letters are flying so far that I lose them now';
  const rows=[{text,start:0},{text,start:5.75},{text,start:11.22}];
  const times=predictLyricWords(rows,0,0);
  assert.equal(predictLyricWords(rows,0,0),times);
  assert.ok(times[5].to-times[5].from>.7);
  assert.ok(times[6].from-times[5].to>.25);
  assert.ok(times.at(-1).to<=5.75);
  const fast=predictLyricWords(rows,0,0,2);
  assert.equal(fast[6].from,fast[5].to);
  assert.equal(fast.at(-1).to,2);
});

// Use a synthetic spectrum with steady bass and a dip in both mid bands.
function play(dipEnd,low=-35) {
  const times=Array.from({length:6},(_,i)=>({from:i,to:i+1}));
  const state={},bins=new Float32Array(2048);
  const input={bins,analyser:{context:{sampleRate:48000}}};
  const samples=[];
  for (let frame=0;frame<=125;frame++) {
    const time=frame/20;
    const dip=time>=1.55 && time<dipEnd;
    bins.fill(dip ? -65 : -40);
    bins[10]=dip ? low : -35;
    samples.push(predictedLyricTime(state,times,time,input));
  }
  return samples;
}

test('the next word waits for recovery, then the line finishes on the original clock',()=>{
  const samples=play(2.75);
  assert.ok(samples[45]<2);
  assert.equal(samples[45],samples[53]);
  assert.ok(samples[60]>2);
  assert.ok(samples.every((t,i)=>!i || t>=samples[i-1]));
  assert.equal(samples[120],6);
  assert.equal(samples[125],6.25);
  assert.ok(play(Infinity)[70]>2,'a persistent dip cannot stall a line');
});

test('brief dips and uniform volume changes do not stall the words',()=>{
  for (const samples of [play(1.65),play(3,-60)]) {
    assert.ok(samples.every((t,i)=>t===i/20));
  }
});

test('opening note and instrumental rest leave enough time for the rest of the verse',()=>{
  const rows=[{start:80.10,text:'So I’m always walking down a quiet street after the rain stops'},
    {start:85.89,text:'Every light in all the houses fades away'}];
  const times=predictLyricWords(rows,0,80.10);
  assert.ok(Math.abs(times[1].from-80.10-1.71)<.05);
  assert.ok(times[0].to<times[1].from-.3);
  assert.ok(times.at(-1).to<=85.89);
  const fast=predictLyricWords(rows,0,80.10,82.1);
  assert.ok(fast[1].from-80.10<.4);
});

test('confirmed vocal-band returns can be reused on nearby lines, isolated hits cannot',()=>{
  const rows=Array.from({length:5},(_,i)=>({start:i*5.7,text:'Light crosses the water and reaches the far shore tonight'}));
  const initial=predictLyricWords(rows,2,11.4)[1].from;
  for (let i=0;i<2;i++) {
    const row=rows[i], times=predictLyricWords(rows,i,row.start);
    const state={},bins=new Float32Array(2048);
    const input={bins,analyser:{context:{sampleRate:48000}}};
    let previous=row.start;
    for (let frame=0;frame<145;frame++) {
      const time=row.start+frame*.04;
      // On the second pass the first vowel lasts beyond the text-only estimate.
      const quiet=frame>=(i ? 16 : 6) && frame<43;
      bins.fill(quiet && frame!==24 ? -62 : -38);
      bins[10]=-34;
      if (i && frame<16) bins[40]=-24;
      if (quiet) bins[65]=-35; // an instrument masks one of the bands
      const at=predictedLyricTime(state,times,time,input,row);
      assert.ok(at>=previous);
      if (frame<43) assert.ok(at<times[1].from);
      if (frame===45) assert.ok(at>=times[1].from);
      previous=at;
    }
    assert.ok(Math.abs(row.anchors.get(1)-1.72)<.01);
    assert.ok(Math.abs(predictLyricWords(rows,i,row.start)[1].from-row.start-1.72)<.01);
    if (!i) assert.equal(predictLyricWords(rows,2,11.4)[1].from,initial);
  }
  assert.ok(Math.abs(predictLyricWords(rows,2,11.4)[1].from-11.4-1.72)<.01);
  rows[4].start=19.8;
  assert.ok(predictLyricWords(rows,3,17.1)[1].from-17.1<.5);
});

test('a shared verse rhythm survives different words, alphabets and apostrophes',()=>{
  const starts=[80.1,85.89,91.22,97.62,102.95];
  for (const first of ['So','Don’t',"Don't",'dont','Change','Свет','Luz']) {
    const rows=[
      'Rain falls across the quiet streets while all the lights turn gold',
      first+' let the evening fade until we see the stars above',
      'Clouds rush across the sky and make the shadows disappear',
      'Look how the little boats are floating slowly down the stream',
      'One last note'
    ].map((text,i)=>({text,start:starts[i]}));
    for (let i=0;i<4;i++) {
      const times=predictLyricWords(rows,i,starts[i]);
      const interval=times[1].from-starts[i];
      assert.ok(interval>1.45 && interval<1.9,first+' '+i+' '+interval);
      assert.ok(times.every((word,j)=>word.to>word.from && (!j || word.from>=times[j-1].to)));
      assert.ok(times.at(-1).to<=starts[i+1]);
    }
  }
});

test('two breaks in one line adjust separate words and survive replay',()=>{
  const row={text:'Свет над рекой горит далеко в тумане',start:0};
  const times=Array.from({length:7},(_,i)=>({from:i,to:i+1}));
  const input={bins:new Float32Array(2048),analyser:{context:{sampleRate:48000}}};
  const state={};
  let prev=0;
  for (let frame=0;frame<=175;frame++) {
    const time=frame*.04;
    const quiet=time>=1.55 && time<2.6 || time>=3.88 && time<4.96;
    input.bins.fill(quiet ? -62 : -38);
    input.bins[10]=-34;
    const at=predictedLyricTime(state,times,time,input,row);
    assert.ok(at>=prev && at<=7);
    if (time>=2 && time<2.6) assert.ok(at<2);
    if (time>=4.5 && time<4.96) assert.ok(at<4);
    prev=at;
  }
  assert.equal(prev,7);
  assert.equal(row.anchors.size,2);
  const replay=predictLyricWords([row],0,0,7);
  assert.equal(replay[2].from,2.6);
  assert.equal(replay[4].from,4.96);
  assert.equal(replay.at(-1).to,7);
});

test('a continuing phrase can cancel a predicted rest, a brief hit cannot',()=>{
  const times=[{from:0,to:1},{from:1.72,to:2.5},{from:2.5,to:4}];
  for (const sustained of [false,true]) {
    const state={},row={},bins=new Float32Array(2048);
    const input={bins,analyser:{context:{sampleRate:48000}}};
    let at;
    for (let frame=0;frame<=20;frame++) {
      bins.fill(-42);
      if (frame===10 || sustained && frame>10) {
        bins.fill(-30,25,62);
        bins.fill(-54,94,210);
      }
      at=predictedLyricTime(state,times,frame*.04,input,row);
    }
    if (sustained) {
      assert.equal(row.anchors.get(1),.4);
      assert.ok(at>1.72 && at<2.5);
    } else {
      assert.equal(row.anchors,undefined);
      assert.equal(at,.8);
    }
  }
});

test('a slower verse after fast lines does not trigger an early instrumental pause',()=>{
  const rows=[0,2,4,6,14].map(start=>({start,text:'We walk into the evening light again'}));
  const result=predictLyricWords(rows,3,6);
  assert.ok(result.at(-1).to>10 && result.at(-1).to<12);
  assert.equal(predictLyricWords(rows,3,6,10.6).at(-1).to,10.6);
  const sparse=[{start:0,text:'Oh oh'},{start:10,text:'Here again'}];
  assert.ok(predictLyricWords(sparse,0,0,10).at(-1).to<3);
  assert.ok(Number.isFinite(predictLyricWords(sparse,1,10).at(-1).to));
});

function followNote(api,row,quiet,uniform=false) {
  const times=[{from:0,to:1},{from:1,to:2}];
  const state={},bins=new Float32Array(2048);
  const input={bins,analyser:{context:{sampleRate:48000}}};
  const samples=[];
  for (let frame=0;frame<=75;frame++) {
    const t=frame*.04;
    const drop=quiet(t) ? 22 : 0;
    bins.fill(-42-drop);
    bins[28]=-28-drop;
    bins[10]=-32-(uniform ? drop : 0);
    samples.push(api.observeLyricTail(state,times,t,input,row,7,t));
  }
  return {state,samples};
}

test('the last note holds the highlight until the accompaniment outlasts it',()=>{
  const {state,samples}=followNote({observeLyricTail},{},t=>t>=2.12);
  assert.ok(samples[52]<2);
  assert.ok(samples[62]>=2);
  assert.ok(Math.abs(state.finishedAt-2.12)<.05);
  assert.ok(samples.every((t,i)=>!i || t>=samples[i-1]));
  for (const [quiet,uniform] of [[t=>t>1.5 && t<1.7,false],[t=>t>=1.5,true],[()=>false,false]]) {
    const row={};
    const result=followNote({observeLyricTail},row,quiet,uniform);
    assert.equal(row.vocalEnd,undefined);
    assert.ok(result.samples.at(-1)>=2,'a steady backing track cannot cause an indefinite hold');
  }
});

test('phrase timing is reused in memory for this recording only, never persisted',()=>{
  const data=new Map();
  const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const api=engine(storage);
  const phrase='Crystal lantern';
  const rows=[{text:phrase,start:0},{text:phrase,start:7},{text:'Next verse',start:14}];
  api.restoreLyricRhythm(rows,'recording-a');
  rows[0].anchors=new Map([[1,.92]]);
  followNote(api,rows[0],t=>t>=1.56);
  assert.ok(Math.abs(rows[0].vocalEnd-1.56)<.05);
  const repeat=api.predictLyricWords(rows,1,7);
  assert.equal(repeat[1].from,7+.92);
  assert.equal(repeat.at(-1).to,7+rows[0].vocalEnd);
  assert.equal(data.size,0);
  for (const [track,span,expected] of [['recording-a',4,false],['recording-a',7,true],['recording-b',7,false],['recording-a',7,false]]) {
    const lines=[{text:phrase,start:0},{text:'Next verse',start:span}];
    api.restoreLyricRhythm(lines,track);
    api.predictLyricWords(lines,0,0);
    assert.equal(lines[0].vocalEnd===rows[0].vocalEnd,expected);
    assert.equal(lines[0].anchors?.get(1)===.92,expected);
  }
  api.resetLyricAnalysis();
  assert.equal(data.size,0);
});

test('split lines, a missing word and mixed scripts retain original onsets',()=>{
  const {lineRhythm,alignLyricWords}=engine();
  const make=(text,start)=>({text,start,words:lineRhythm({text}).words.map(({key},i)=>
    ({key,start:start+i*.5,end:start+i*.5+.32}))});
  const table=[make('Снова тихо',1),make('café 안녕',2.45),make('Снова тихо',9)];
  const tokens=lineRhythm({text:'Снова тихо где café 안녕'}).words;
  const times=alignLyricWords(tokens,table,1,3.8);
  assert.deepEqual(Array.from(times,t=>t.from),[1,1.5,1.82,2.45,2.95]);
  assert.equal(times[2].to,2.45);
  assert.equal(alignLyricWords(tokens,table,4,8),undefined);
  assert.equal(alignLyricWords(tokens,[make('Снова тихо дальше темно',1)],1,4),undefined);
  assert.equal(alignLyricWords(tokens,[make('Снова тихо café 안녕',1)].map(line=>{
    for (const w of line.words) w.start=1;
    return line;
  }),1,4),undefined);
});

test('script-aware tokens remain ordered for non-Latin and mixed-language lines',()=>{
  const {lineRhythm}=engine();
  for (const text of ['Я вижу 星の光','แสงสว่างในเมือง','بداية يوم جديد','노래 안녕','दुनिया फिर से','خاطره déjà vu']) {
    const row={text,start:0};
    const rhythm=lineRhythm(row);
    assert.ok(rhythm.words.length>=2,text);
    assert.equal(rhythm.tokens.join(''),text);
    const times=predictLyricWords([row],0,0,4);
    assert.equal(times.length,rhythm.words.length);
    assert.ok(times.every((t,i)=>t.from<t.to && (!i || t.from>=times[i-1].to) && t.to<=4));
  }
});

test('harmonic support and steady pulse give bounded evidence, never beat-only guesses',()=>{
  const {lyricHarmonics,lyricPulse,lyricAccentOnset}=engine();
  const input={analyser:{context:{sampleRate:48000}},bins:new Float32Array(2048).fill(-85)};
  input.bins[16]=-38;
  assert.equal(lyricHarmonics(input),false);
  input.bins[32]=input.bins[48]=-45;
  assert.equal(lyricHarmonics(input),true);
  const grid={};
  for (let frame=0;frame<=81;frame++) lyricPulse(grid,frame/40,frame && frame%20===0 ? -32 : -60);
  assert.ok(grid.count>=3);
  assert.ok(Math.abs(60/grid.period-120)<.1);
  const word={key:'빛'},state={articulation:{at:2}};
  assert.equal(lyricAccentOnset({},grid,2.13,2.04,word),undefined);
  assert.equal(lyricAccentOnset(state,grid,2.13,2.04,word),2);
  assert.equal(lyricAccentOnset(state,grid,2.3,2.04,word),undefined);
  lyricPulse(grid,9,-55);
  assert.equal(lyricAccentOnset(state,grid,2.13,2.04,word),undefined);
  assert.equal(lyricAccentOnset({articulation:{at:2,hiss:true}},grid,2.13,2.04,{key:'шум'}),2);
});

test('local analysis rejects a transient, preserves anchor times and never mutates cached timing',()=>{
  const {scanLyricAudio,previewLyricWords}=engine();
  const samples=new Float32Array(24000);
  samples[4000]=1;
  for (let i=8800;i<13000;i++) samples[i]=.6*Math.sin(2*Math.PI*220*i/8000);
  const attacks=scanLyricAudio(samples);
  assert.equal(attacks.length,1);
  assert.ok(Math.abs(attacks[0]-1.1)<.035);
  const times=[{from:0,to:1},{from:1,to:2},{from:2,to:3}];
  const adjusted=previewLyricWords(times,{anchors:new Map([[2,2]])},[...attacks,2.08],0);
  assert.equal(adjusted[1].from,attacks[0]);
  assert.equal(adjusted[2].from,2);
  assert.equal(times[1].from,1);
  assert.equal(previewLyricWords(times,{},[],0),times);
});
