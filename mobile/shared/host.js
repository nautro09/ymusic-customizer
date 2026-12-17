// The host owns playback, storage and network. No navigation or remote scripts.
function emit(type,data){
  const msg=JSON.stringify({type,data});
  if(window.webkit?.messageHandlers?.ymc)window.webkit.messageHandlers.ymc.postMessage(msg);
  else window.YMCNative?.postMessage(msg);
}
let sequence=0, frame=0, clock={time:0,stamp:0,playing:false,bass:0,bands:[]};
async function artwork(data){
  const current=++sequence;
  sample=null;cover='';
  if(typeof data!=='string'||data.length>1500000||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(data))return;
  const image=new Image();
  image.src=data;
  try{await image.decode()}catch{return}
  if(current!==sequence)return;
  const temp=document.createElement('canvas');
  temp.width=temp.height=48;
  const ctx=temp.getContext('2d');
  ctx.drawImage(image,0,0,48,48);
  sample=extractCoverColors(ctx.getImageData(0,0,48,48).data,48,48);
  cover=data;paint();
  if(isEditor())controls();
}
function previewCover(){
  const temp=document.createElement('canvas');
  temp.width=temp.height=48;
  const ctx=temp.getContext('2d');
  const g=ctx.createLinearGradient(0,0,48,48);
  g.addColorStop(0,'#1c1d47');g.addColorStop(.68,'#664477');g.addColorStop(1,'#ffb083');
  ctx.fillStyle=g;ctx.fillRect(0,0,48,48);
  return temp.toDataURL();
}
function tick(now){
  frame=0;
  let {time,playing,stamp,bass,bands}=clock;
  if(isEditor()){
    time=now/1000%10;
    bass=Math.pow(Math.max(0,Math.sin(time*5)),6);
    bands=Array.from({length:48},(_,i)=>(1+Math.sin(i*.6+time))*.36+bass*.24);
  }else if(playing){
    time+=Math.max(0,now-stamp)/1000;
    if(now-stamp>250)bass=0;
  }
  draw(now,time,bass,bands);
  const animating=isEditor()? !reduced.matches :
    (playing && (isLyrics() || isFull()&&prefs.particles!=='off')) || prevBeat>.01;
  if(!document.hidden&&prefs.enabled&&animating) schedule();
}
function schedule(){if(!frame)frame=requestAnimationFrame(tick)}
document.addEventListener('visibilitychange',schedule);
new ResizeObserver(()=>{rendered=-2;schedule()}).observe(el('lyrics'));
const demo={title:'Ритм',source:'Предпросмотр',format:'lrc',
  lyrics:'[00:00.00]Город засыпает\n[00:02.30]Услышь ритм ночи\n[00:05.00]И свет в окне\n[00:07.50]Услышь ритм ночи'};
window.Customizer=Object.freeze({
  mount(config){
    if(!['settings','home','playlist','fullscreen','lyrics'].includes(config.mode))throw Error('Unknown view');
    mode=config.mode; prefs=normalize(config.prefs);
    if(isEditor()){el('preview').prepend(scene);editor();}
    else{document.body.className='';document.body.append(scene);el('settings').hidden=true}
    this.track(isEditor()?{...demo,cover:config.track?.cover}:config.track||{});
  },
  settings(input){prefs=normalize(input);paint();if(isEditor())controls();schedule()},
  track(data){
    clock={time:0,stamp:performance.now(),playing:false,bass:0,bands:[]};
    track=data;
    prevBeat=0;
    setRows(isLyrics()||isEditor()?data:{});
    artwork(data.cover || (isEditor()?previewCover():''));
    paint();schedule();
  },
  position(id,seconds,playing,bass=0,bands=[]){
    if(isEditor()||id!==track.id||!Number.isFinite(seconds))return;
    clock={time:Math.max(0,seconds),stamp:performance.now(),playing:!!playing,
      bass:playing?clamp(Number(bass)||0,0,1):0,bands:Array.isArray(bands)?bands.slice(0,128):[]};
    schedule();
  },
  snapshot:()=>({...prefs})
});
emit('ready',1);
