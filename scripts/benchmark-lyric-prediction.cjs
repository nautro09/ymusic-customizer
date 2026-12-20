// node scripts/benchmark-lyric-prediction.cjs audio.m4a reference.ttml [clipStartSeconds] [renderer.js]
// Uses the same Playwright and YMC_CHROMIUM setup as test-wave-lyrics.cjs.
// Audio stays in an offline context. Only aggregate timing errors are printed.
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

async function measure({audio,ttml,offset}) {
  const {parseLyricTtml,predictLyricWords,predictedLyricTime,lineRhythm,observe,restore}=window.benchmark;
  const refs=parseLyricTtml(ttml);
  const decoder=new OfflineAudioContext(1,1,44100);
  const buffer=await decoder.decodeAudioData(Uint8Array.from(atob(audio),c=>c.charCodeAt(0)).buffer);
  const context=new OfflineAudioContext(1,buffer.length,buffer.sampleRate);
  const source=context.createBufferSource(),analyser=context.createAnalyser();
  analyser.fftSize=4096;
  analyser.smoothingTimeConstant=.12;
  source.buffer=buffer;
  source.connect(analyser).connect(context.destination);
  source.start();

  // Capture once so cold and warm runs receive identical spectral frames.
  const frames=[];
  let ready=context.suspend(0);
  const rendering=context.startRendering();
  for (let frame=1;frame/30<buffer.duration;frame++) {
    await ready;
    const bins=new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(bins);
    frames.push({bins,time:offset+context.currentTime});
    ready=context.suspend(frame/30);
    context.resume();
  }
  await ready;
  await context.resume();
  await rendering;

  function run(withAudio,attacks) {
    // No ends, words or future observations reach the predictor.
    const rows=refs.map(({start,text},index)=>({index,start,text}));
    restore?.(rows,attacks ? 'preview' : 'benchmark');
    const stream={analyser};
    const words=[],ends=[];
    let cursor=0;
    for (let i=0;i<rows.length-1;i++) {
      const row=rows[i],start=row.start,next=rows[i+1].start;
      if (start<offset || next>offset+buffer.duration || next<=start) continue;
      let times=predictLyricWords(rows,i,start);
      if (attacks) times=window.benchmark.adjust(times,row,attacks,offset);
      if (!times.length) continue;
      const state={},onsets=[];
      let end;
      while (cursor<frames.length && frames[cursor].time<next) {
        const {bins,time}=frames[cursor++];
        if (time<start) continue;
        stream.bins=bins;
        const input=withAudio ? stream : null;
        let at=predictedLyricTime(state,times,time,input,row);
        if (observe) at=observe(state,times,time,input,row,next,at);
        state.at=Math.max(state.at??-Infinity,at);
        while (onsets.length<times.length && state.at>=times[onsets.length].from) onsets.push(time);
        if (state.at>=times.at(-1).to) end??=time;
      }
      // A TTML word may span several syllable cues. Match by character offset.
      const cues=refs[i].words;
      if (cues.length<2) continue;
      const boundaries=new Map();
      let pos=0;
      for (const cue of cues) { boundaries.set(pos,cue.start); pos+=cue.key.length; }
      const tokens=lineRhythm(row).words;
      if (tokens.map(w=>w.key).join('')!==cues.map(w=>w.key).join('')) continue;
      pos=0;
      for (let j=0;j<tokens.length;j++) {
        // The first word is already given by the line timestamp.
        if (j && boundaries.has(pos)) words.push(Math.abs((onsets[j]??next)-boundaries.get(pos)));
        pos+=tokens[j].key.length;
      }
      if (Number.isFinite(cues.at(-1).end)) ends.push(Math.abs((end??next)-cues.at(-1).end));
    }
    if (!words.length || !ends.length) throw Error('No complete word-timed phrases within the clip');
    const mae=values=>Math.round(1000*values.reduce((sum,value)=>sum+value,0)/values.length);
    return {words:words.length,wordStartMAEms:mae(words),lines:ends.length,lineEndMAEms:mae(ends)};
  }
  const results={textOnly:run(false),first:run(true),replay:run(true)};
  const api=window.benchmark;
  if (api.prepare && buffer.duration<=300 && audio.length<=16*1024*1024) {
    const blob=new Blob([Uint8Array.from(atob(audio),c=>c.charCodeAt(0))],{type:'audio/mp4'});
    const url=URL.createObjectURL(blob);
    try {
      await api.prepare({currentSrc:url,duration:buffer.duration});
      for (let i=0;i<100 && !api.attacks();i++) await new Promise(resolve=>setTimeout(resolve,25));
      if (!api.attacks()) throw Error('Local audio analysis did not finish');
      results.localFile=run(true,api.attacks());
    } finally { URL.revokeObjectURL(url); }
  }
  return results;
}

(async()=>{
  const [clip,reference,position='0',renderer=path.resolve(__dirname,'../windows/mod/ymusic-customizer.js')]=process.argv.slice(2);
  if (!clip || !reference || !(Number(position)>=0)) throw Error('Expected audio path, TTML path and optional clip start in seconds');
  const code=fs.readFileSync(renderer,'utf8').replace('  function initialize() {',
    '  window.benchmark={parseLyricTtml,predictLyricWords,predictedLyricTime,lineRhythm,'+
    'prepare:typeof prepareLyricPreview==="function"?prepareLyricPreview:null,'+
    'attacks:()=>lyricPreview?.attacks,adjust:typeof previewLyricWords==="function"?previewLyricWords:null,'+
    'observe:typeof observeLyricTail==="function"?observeLyricTail:null,'+
    'restore:typeof restoreLyricRhythm==="function"?restoreLyricRhythm:null};return;function initialize(){');
  const browser=await chromium.launch({executablePath:process.env.YMC_CHROMIUM});
  try {
    const page=await browser.newPage();
    await page.route('**/*',route=>route.abort());
    await page.addScriptTag({content:code});
    console.log(await page.evaluate(measure,{audio:fs.readFileSync(clip).toString('base64'),
      ttml:fs.readFileSync(reference,'utf8'),offset:Number(position)}));
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
