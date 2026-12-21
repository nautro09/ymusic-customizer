// Some versions of the web player use an Audio object that never enters the DOM.
// Keep its clock, but don't replace the element or route its output through Web Audio.
let playingElement=null, meter=null, context=null;
const observed=new WeakSet();
function followAudio(a){
  if(!(a instanceof HTMLAudioElement)||observed.has(a))return;
  observed.add(a);
  const update=()=>{
    if(a.muted||a!==playingElement&&a.paused)return;
    if(playingElement!==a)stopMeter();
    playingElement=a;
    if(a.paused||a.ended)stopMeter();
    schedule();
  };
  for(const name of ['playing','pause','seeked','ended','loadedmetadata'])a.addEventListener(name,update);
}
const playAudio=HTMLAudioElement.prototype.play;
try{
  HTMLAudioElement.prototype.play=function(...args){
    followAudio(this);
    return playAudio.apply(this,args);
  };
}catch{ /* A read-only player still has a timeline. */ }

function stopMeter(){
  if(!meter)return;
  meter.source?.disconnect();
  meter.stream?.getTracks().forEach(t=>t.stop());
  meter=null;
  if(context?.state==='running')context.suspend().catch(()=>{});
}
function startMeter(a){
  if(meter?.element===a&&meter.url===a.currentSrc)return;
  stopMeter();
  if(!a?.captureStream||!window.AudioContext||a.paused||a.readyState<2)return;
  meter={element:a,url:a.currentSrc};
  try{
    // A read-only copy of this element's output. No microphone or system capture.
    const stream=meter.stream=a.captureStream();
    if(!stream.getAudioTracks().length)throw Error('No audio track');
    context??=new AudioContext();
    if(context.state==='suspended')context.resume().catch(()=>{});
    const source=meter.source=context.createMediaStreamSource(stream);
    const analyser=meter.analyser=context.createAnalyser();
    analyser.fftSize=1024;
    analyser.smoothingTimeConstant=.73;
    meter.data=new Uint8Array(analyser.frequencyBinCount);
    source.connect(analyser);
  }catch{
    stopMeter();
    meter={element:a,url:a.currentSrc};
  }
}
const levels=new Float32Array(40);
function spectrum(seconds,playing){
  if(playing&&sound)startMeter(sound);
  const data=meter?.data;
  if(data&&playing)meter.analyser.getByteFrequencyData(data);
  const available=playing&&data&&context.state==='running'&&data.some(v=>v>0);
  for(let i=0;i<levels.length;i++){
    const bin=Math.floor(Math.pow(230,i/(levels.length-1)));
    // A time-driven visualization for media whose samples WebView doesn't expose.
    const v=available?(data[bin]+data[bin+1])/510:
      playing? .36+.16*Math.sin(i*.39+seconds*3.2)+.13*Math.sin(i*.74-seconds*4.3):.08;
    levels[i]=Math.max(.04,v);
  }
  return available?(levels[0]+levels[6]+levels[10])/3:0;
}
