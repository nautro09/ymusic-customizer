// Run with node --test scripts/test-lyric-prediction.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const source = fs.readFileSync(path.join(__dirname,'../windows/mod/ymusic-customizer.js'),'utf8');
const context = {window:{},document:{},MutationObserver:class {},URL,location:{href:'https://demo.test/'}};
vm.runInNewContext(source.replace('  function initialize() {',
  '  window.test={predictLyricWords,predictedLyricTime}; return; function initialize() {'),context);
const {predictLyricWords,predictedLyricTime} = context.window.test;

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
