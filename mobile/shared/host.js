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
  if(isEditor())refreshPalette();
}
function tick(now){
  frame=0;
  if(document.hidden||!prefs.enabled)return;
  const waveDemo=isEditor()&&!isFull()&&!isPlaylist()&&prefs.spectrum!=='off';
  const rhythm=isEditor()&&!prefs.lightMode&&!surface.hidden&&prefs.patternBeatEffect!=='off';
  const liveDemo=waveDemo||rhythm||isLyrics()||isFull()&&prefs.particles!=='off';
  if(isEditor()&&liveDemo&&!reduced.matches&&now-lastTime<32){schedule();return}
  let {time,playing,stamp,bass,bands}=clock;
  if(isEditor()){
    time=reduced.matches?3.35:now/1000%10;
    if(isLyrics()&&now<demoUntil){
      if(demoState==='pauseDots')time=12;
      else time=2.65+(reduced.matches ? .8 : (now-demoUntil+2200)/1200);
    }
    bass=Math.pow(Math.max(0,Math.sin(time*5)),6);
    if(waveDemo)bands=Array.from({length:48},(_,i)=>(1+Math.sin(i*.6+time))*.36+bass*.24);
  }else if(playing){
    time+=Math.max(0,now-stamp)/1000;
    if(now-stamp>250)bass=0;
  }
  draw(now,time,bass,bands);
  const animating=isEditor()? liveDemo&&!reduced.matches||now<demoUntil :
    (playing && (isLyrics() || isFull()&&prefs.particles!=='off')) || prevBeat>.01;
  if(!document.hidden&&prefs.enabled&&animating) schedule();
}
function schedule(){if(!frame)frame=requestAnimationFrame(tick)}
document.addEventListener('visibilitychange',schedule);
new ResizeObserver(()=>{rendered=-2;schedule()}).observe(el('lyrics'));
const demo={title:'Ритм',source:'Предпросмотр',format:'lrc',
  lyrics:'[00:00.00]Город засыпает\n[00:02.30]Услышь ритм ночи\n[00:05.00]И свет в окне\n[00:07.50]Услышь ритм ночи\n[00:16.00]Город засыпает'};
window.Customizer=Object.freeze({
  mount(config){
    if(!['settings','home','playlist','fullscreen','lyrics'].includes(config.mode))throw Error('Unknown view');
    mode=config.mode; prefs=normalize(config.prefs);
    if(isEditor()){el('preview').prepend(scene);editor();}
    else{document.body.className='';document.body.append(scene);el('settings').hidden=true}
    this.track(isEditor()?{...demo,cover:config.track?.cover}:config.track||{});
  },
  settings(input){prefs=normalize(input);paint();if(isEditor())controls();schedule()},
  exportTheme(){if(isEditor())return themeDocument(prefs)},
  importTheme(raw){
    if(!isEditor())return false;
    let next;
    try { next=readTheme(raw,prefs); } catch { return false; }
    tab=theme;
    save(next,false);
    editor();
    window.scrollTo(0,0);
    schedule();
    return true;
  },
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
