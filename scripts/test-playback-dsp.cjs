// Run with node --test scripts/test-playback-dsp.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname,'../windows/mod/ymusic-customizer.js'),'utf8');
const start = source.indexOf('class PlaybackDSP');
const end = source.indexOf('function registerPlaybackDSP',start);
const PlaybackDSP = vm.runInNewContext(source.slice(start,end)+';PlaybackDSP');

function render(rate,ratio,signal) {
  const dsp = new PlaybackDSP(rate);
  dsp.tuning = PlaybackDSP.tuning(ratio);
  const left = new Float32Array(128), right = new Float32Array(128);
  const out = new Float32Array(128), other = new Float32Array(128);
  const result = new Float32Array(rate);
  for (let frame=0;frame<rate;frame+=128) {
    for (let i=0;i<128;i++) {
      left[i]=signal((frame+i)/rate);
      right[i]=-left[i];
    }
    dsp.render(left,right,out,other);
    for (let i=0;i<128;i++) {
      assert.ok(Number.isFinite(out[i]) && out[i]===-other[i],'channels lost alignment');
      result[frame+i]=out[i];
    }
  }
  return result.subarray(Math.floor(rate*.3));
}

function rms(samples) {
  return Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length);
}

test('slowdown and transposition keep a sustained chord stable across audio blocks',()=>{
  const notes=[196,246.94,293.66,392,493.88,587.33];
  for (const rate of [44100,48000]) {
    const speed=.7, pitch=2**(3/12);
    const chord=t=>notes.reduce((sum,f)=>sum+.1*Math.sin(2*Math.PI*f*t*speed),0);
    const out=render(rate,pitch/speed,chord);
    const size=Math.round(rate*.05);
    for (let i=0;i+size<=out.length;i+=size) {
      const level=rms(out.subarray(i,i+size));
      assert.ok(level>.14 && level<.21,'unexpected chord level '+level);
    }
  }
});

test('pitch correction rejects frequencies that would fold back into the audible range',()=>{
  const tone=f=>t=>.5*Math.sin(2*Math.PI*f*t);
  const low=rms(render(48000,2,tone(410)));
  const high=rms(render(48000,2,tone(18000)));
  assert.ok(low>.33 && high<.005,{low,high});
});

test('extreme ratios preserve stereo and do not read unfilled or overwritten samples',()=>{
  for (const ratio of [.25,4]) {
    const out=render(44100,ratio,()=>.25);
    assert.ok(out.every(x=>Math.abs(x-.25)<1e-5));
  }
});
