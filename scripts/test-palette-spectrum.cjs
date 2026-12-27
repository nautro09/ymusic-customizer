const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const src=fs.readFileSync('windows/mod/ymusic-customizer.js','utf8');
const part=(start,end)=>src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)));
const {paletteArcs,frameDeadline}=vm.runInNewContext(
  part('const linearChannel =','const luminance =')+
  part('function paletteArcs()', '// Compile the end palette')+
  part('function frameDeadline(', 'const spectrumSurfaces =')+
  '({paletteArcs,frameDeadline})'
);
test('Spectrum uses the short hue arc, with exact endpoints and shared paths',()=>{
  const arc=paletteArcs();
  const blue=0x3578fa, amber=0xf9953e, at=arc(blue,amber);
  assert.equal(arc(blue,amber),at);
  assert.equal(at(0),blue);
  assert.equal(at(.5),0xde65bc);
  assert.equal(at(1),amber);
  const inverse=arc(amber,blue);
  for (let t=0;t<=100;t++) assert.equal(at(t/100),inverse(1-t/100));
  const midway=arc(0xff0010,0xff1000)(.5);
  assert((midway>>16)>245 && (midway&255)<28 && (midway>>8&255)<28);
});
test('neutral colours stay neutral and extreme hues stay inside sRGB',()=>{
  const arc=paletteArcs();
  for(let i=0;i<=100;i++) {
    const t=i/100;
    const c=arc(0,0xffffff)(t);
    assert.equal(c>>>16,c>>8&255);
    assert.equal(c&255,c>>>16);
    const v=arc(0x808180,0x818082)(t);
    const rgb=[v>>>16,v>>8&255,v&255];
    assert.ok(Math.max(...rgb)-Math.min(...rgb)<=3);
    const green=arc(0xff0000,0x00ff00)(t);
    assert.ok(green>=0 && green<=0xffffff && Math.max(green>>>16,green>>8&255)>155);
  }
});
test('equalizer deadlines keep phase without a burst after suspension',()=>{
  for (const hz of [60,75,90,120,144,165]) {
    const period=1000/30;
    let next=0,frames=0;
    for(let i=0;i<5*hz;i++) {
      const now=i*1000/hz;
      if(now+.8<next) continue;
      next=frameDeadline(now,next,period);
      frames++;
    }
    assert.equal(frames,150,'display Hz '+hz);
    assert.equal(frameDeadline(9000,next,period),9000+period);
  }
});
test('transition pacing covers every slider value and respects the display ceiling',()=>{
  for (const hz of [60,75,90,120,144,165,240,360,500]) {
    for(let fps=15;fps<=500;fps++) {
      const interval=1000/fps;
      let next=0,frames=0;
      for(let i=0;i<2*hz;i++) {
        const now=i*1000/hz;
        if(now+Math.min(.8,interval*.08)<next) continue;
        next=frameDeadline(now,next,interval);
        frames++;
      }
      assert.ok(Math.abs(frames-2*Math.min(hz,fps))<=1,hz+' Hz, '+fps+' FPS, '+frames+' frames');
    }
  }
});
