const el=id=>document.getElementById(id);
const scene=el('scene'), surface=el('pattern'), canvas=el('visual'), lines=el('lines');
const rules=document.createElement('style');
rules.textContent=patternRules('#pattern');
document.head.append(rules);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let prefs=DEFAULT, effective=DEFAULT, mode='settings', tab=theme, sample=null, cover='';
let track={}, rows=[], repeats=new Map(), rendered=-2, prevBeat=0, lastTime=0;
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const isEditor=()=>mode==='settings';
const isLyrics=()=>isEditor()?tab===lyrics:mode==='lyrics';
const isPlaylist=()=>isEditor()?tab==='Плейлисты':mode==='playlist';
const isFull=()=>isEditor()?[lyrics,full].includes(tab):['fullscreen','lyrics'].includes(mode);
const rgbaColor=(hex,amount)=>'rgba('+rgb(hex)+','+amount+')';
function resolveTheme(t,sample) {
  const p={...t};
  if(t.smartTheme && sample){
    const fromArt=paletteFromSample(sample,t.palette);
    // Some saturated covers produce nearly identical label and action colors.
    if(t.contrast && contrastRatio(fromArt.text,fromArt.accent)<1.5){
      const paper=luminance(fromArt.background)<.4?'#FFFFFF':'#000000';
      fromArt.text=mixHex(fromArt.text,paper,.76);
    }
    for(const k of ['background','gradientEnd','text','accent','panel','likedColor'])
      p[k]=mixHex(t[k],fromArt[k],t.strength/100);
  }
  if(t.backdrop==='solid') p.gradientEnd=p.background;
  const backgrounds=[p.background,p.gradientEnd];
  if(t.contrast) p.text=tintedInk(p.text,backgrounds);
  if(t.smartTheme){
    p.lyricColor=p.text;
    p.sungColor=tintedInk(mixHex(p.text,p.accent,.35),backgrounds);
    p.special=lyricAccentColor(p.accent,backgrounds,p.sungColor,false);
    p.progress=p.waveColor=p.accent;
    p.patternPalette='theme';
  }
  return p;
}
function paint(){
  const p=effective=resolveTheme(prefs,sample);
  scene.hidden=!p.enabled;
  const props={'--bg':p.background,'--end':p.gradientEnd,'--ink':p.text,'--tint':p.accent,
    '--word':p.lyricColor,'--sung':p.sungColor,'--special':p.special,'--speed':p.motion+'ms',
    '--radius':p.radius+'px','--panel':rgbaColor(p.panel,p.opacity/100),'--blur':p.blur+'px',
    '--bar':p.progress,'--height':p.progressHeight+'px','--face':p.font,'--weight':p.weight,
    '--size':p.size+'px','--leading':p.space/100,'--align':p.align,'--angle':p.angle+'deg'};
  for(const [k,v] of Object.entries(props)) document.body.style.setProperty(k,v);
  if(isEditor())el('sample').style.fontFamily=p.uiFont;
  scene.style.backgroundImage=p.backdrop==='cover'&&cover ?
    'linear-gradient('+rgbaColor(p.background,.79)+','+rgbaColor(p.gradientEnd,.82)+'),url("'+cover+'")':
    'linear-gradient(130deg,'+p.background+','+p.gradientEnd+')';
  surface.hidden=!p.patternEnabled||p.patternScope==='wave'&&(isFull()||isPlaylist());
  if(!surface.hidden)paintPattern(surface,p.lightMode?{...p,patternGlow:0,patternMotion:'still',patternBeatEffect:'off'}:p,true,.85);
  if(isEditor())updateSample(p);
  el('lyrics').hidden=!isLyrics();
  el('source').textContent=isLyrics()&&p.credit?String(track.source||''):'';
  rendered=-2;
  if(!isEditor()) emit('theme',p);
  schedule();
}
function setRows(data){
  const text=typeof data.lyrics==='string'?data.lyrics.slice(0,2000000):'';
  activeWords=[];lineNodes.clear();
  rows=data.format==='ttml'?parseLyricTtml(text):parseLyricLrc(text);
  if(data.format==='plain'){
    rows=text.split(/\r?\n/).filter(s=>s.trim()).slice(0,2000).map(text=>({text,start:0,plain:true}));
  }
  rows.sort((a,b)=>a.start-b.start);
  repeats.clear();
  for(const r of rows){
    r.text=r.text.slice(0,1200);
    r.key=lyricKey(r.text);
    repeats.set(r.key,(repeats.get(r.key)||0)+1);
  }
  rendered=-2;
}
function timings(index,tokens) {
  const row=rows[index];
  if(row.plain||!prefs.word) return [];
  const keys=tokens.map(lyricKey).filter(Boolean);
  if(row.words?.length===keys.length&&row.words.every((w,i)=>w.key===keys[i]&&(!i||w.start>=row.words[i-1].start))){
    return row.words.map((w,i)=>({from:w.start,to:w.end>w.start?w.end:(row.words[i+1]?.start??(row.end>w.start?row.end:w.start+.6))}));
  }
  if(!prefs.predict)return [];
  const predicted=predictLyricWords(rows,index,row.start,row.end);
  if(!row.words?.length||predicted.length!==keys.length)return predicted;
  // Partial LRC lines may mark phrases instead of individual words.
  const anchors=new Map();
  let next=0;
  for(const word of row.words){
    const i=keys.indexOf(word.key,next);
    if(i<0)continue;
    if(i>0&&word.start>row.start)anchors.set(i,word.start-row.start);
    next=i+1;
  }
  if(!anchors.size)return predicted;
  const adjusted=predicted.map(t=>({...t}));
  applyLyricAnchors(adjusted,anchors,row.start);
  return adjusted;
}
let activeWords=[];
const lineNodes=new Map();
function showLines(index){
  const p=effective;
  const reuse=rendered!==-2&&index!==null&&rows.length&&!rows[0].plain;
  if(!reuse){lines.replaceChildren();lineNodes.clear()}
  rendered=index;
  activeWords=[];
  lines.classList.toggle('plain',!!rows[0]?.plain);
  if(!rows.length||index===null){
    lines.textContent=p.empty&&(isEditor()||!el('ymc-lyric-status'))?'Текст песни не найден':'';
    lines.style.top='40%';
    return;
  }
  const plain=rows[0].plain;
  const previous=lines.querySelector('[data-position="current"]')||lines.querySelector('.pauseDots');
  const previousY=reuse&&previous?previous.getBoundingClientRect().top:null;
  let focus;
  const first=plain?0:Math.max(0,Math.floor(index)-4);
  const last=plain?rows.length:Math.min(rows.length,index+6);
  lines.querySelector('.pauseDots')?.remove();
  for(const [i,node] of lineNodes){
    if(i<first||i>=last){node.remove();lineNodes.delete(i)}
  }
  for(let i=first;i<last;i++){
    const r=rows[i], d=i-index;
    let line=lineNodes.get(i);
    const state=d<0?'past':d>0?'future':'current';
    if(!line){
      line=document.createElement('div');
      line.className='line';
      lines.insertBefore(line,lines.children[i-first]||null);
      lineNodes.set(i,line);
    }else if(d&&line.dataset.position===state)continue;
    // Keep neighboring lines and their blur layers alive on every lyric change.
    line.dataset.position=state;
    line.replaceChildren();
    line.style.opacity='';
    line.style.filter='';
    if(plain){line.textContent=r.text; continue}
    if(!isEditor()) line.onclick=()=>emit('seek',{id:track.id,seconds:r.start});
    if(d){
      line.style.opacity=(d<0?p.faded:p.ahead)/100;
      line.style.filter='blur('+(d<0?p.blurTop:p.blurBottom)+'px)';
    } else focus=line;
    if(d>0 || d<0&&!p.accents){line.textContent=r.text;continue}
    const tokens=lyricTokens(r.text);
    const marks=p.accents?lyricAccents(tokens,String(track.title||''),repeats.get(r.key)>1):new Set();
    const times=d?[]:timings(i,tokens);
    let pos=0;
    for(const token of tokens){
      const key=lyricKey(token);
      if(!key){line.append(token);continue}
      const span=document.createElement('span');
      span.textContent=token;
      line.append(span);
      const mark=marks.has(key);
      if(!d&&times[pos]) activeWords.push({span,mark,...times[pos]});
      else if(mark) span.className='special';
      pos++;
    }
  }
  if(!focus&&!plain){
    focus=document.createElement('div');
    focus.className='pauseDots';
    focus.textContent='• • •';
    lines.insertBefore(focus,lines.children[Math.min(5,Math.floor(index)+1)]||null);
  }
  lines.getAnimations().forEach(animation=>animation.cancel());
  lines.style.top=plain?'0':(el('lyrics').clientHeight*p.position/100-focus.offsetTop-focus.offsetHeight/2)+'px';
  if(previousY!==null&&previous.isConnected&&!p.lightMode&&!reduced.matches&&p.motion){
    const shift=previousY-previous.getBoundingClientRect().top;
    if(Math.abs(shift)<el('lyrics').clientHeight*.85){
      lines.animate([{translate:'0 '+shift+'px'},{translate:'0 0'}],
        {duration:Math.min(p.motion,380),easing:'cubic-bezier(.22,.74,.24,1)'});
    }
  }
}
function highlight(seconds,emptySample){
  const p=effective;
  let lo=0,hi=rows.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid].start<=seconds) lo=mid+1;else hi=mid}
  let idx=lo-1;
  if(idx>=0&&p.pauseDots&&rows[lo]&&!rows[idx].plain&&rows[lo].start-rows[idx].start>=4){
    const row=rows[idx];
    const end=Number.isFinite(row.end)?row.end:predictLyricWords(rows,idx,row.start).at(-1)?.to;
    if(end<=seconds&&rows[lo].start-end>=4)idx+=.5;
  }
  if(emptySample)idx=null;
  if(idx!==rendered)showLines(idx);
  for(const w of activeWords){
    if(w.state==='done'&&seconds>=w.to||w.state==='wait'&&seconds<=w.from)continue;
    const pct=clamp((seconds-w.from)/Math.max(.01,w.to-w.from),0,1);
    const active=pct>0&&pct<1;
    w.state=active?'active':pct===1?'done':'wait';
    const state=(active?'active '+p.movement:pct===1?'done':'wait')+
      (w.mark&&pct>0?' special':'')+(active&&p.hold&&w.to-w.from>.85?' held':'');
    if(w.span.className!==state)w.span.className=state;
    const fill=p.highlight==='off'?100:p.highlight==='word'&&active?100:pct*100;
    const key=fill.toFixed(1)+'%';
    if(key!==w.fill){w.fill=key;w.span.style.setProperty('--fill',key)}
  }
}
function draw(time,seconds,bass,bands=[]){
  const p=effective;
  if(!p.enabled)return;
  const delta=clamp(time-lastTime,0,500);
  lastTime=time;
  const level=prevBeat=Math.max(bass*p.patternBeatSensitivity/70,prevBeat*Math.exp(-delta*3/p.patternBeatRelease));
  if(!surface.hidden)paintPatternBeat(surface,reduced.matches||p.patternBeatEffect==='off'?0:level*p.patternBeatStrength/100,time);
  if(isLyrics())highlight(seconds+clamp(Number(track.offsetMs)||0,-15000,15000)/1000,
    isEditor()&&demoState==='empty'&&time<demoUntil);
  const showWave=!isFull()&&!isPlaylist()&&p.spectrum!=='off'&&bands.length;
  const showParticles=isFull()&&p.particles!=='off';
  if(!showWave&&!showParticles){
    if(canvas.width)canvas.width=0;
    return;
  }
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,w,h);
  if(showParticles){
    ctx.fillStyle=p.accent;
    ctx.globalAlpha=Math.min(1,p.brightness/100*(1+bass*p.pulse/50));
    for(let i=0;i<p.amount;i++){
      const v=reduced.matches?0:seconds*(.04+i%5*.014);
      const x=w*((i*.618+v*(p.particles==='comets'?.8:.05))%1);
      const y=h*((i*.381+v*(p.particles==='rain'?3:1))%1);
      ctx.font=(10+i%9)+'px system-ui';
      ctx.fillText(({stars:'✦',snow:'❄',rain:'╱',comets:'☄',hearts:'♥'})[p.particles],x,y);
    }
  }else if(showWave){
    ctx.globalAlpha=.82;ctx.lineWidth=2;
    ctx.fillStyle=ctx.strokeStyle=p.waveColor;
    const height=h*(isEditor()? .3 : .63)*p.response/100;
    const y=i=>h-2-height*clamp(bands[i],0,1);
    if(p.spectrum==='bars'){
      const width=w/bands.length;
      bands.forEach((v,i)=>ctx.fillRect(i*width,y(i),width*.72,h-y(i)));
      return;
    }
    const step=w/Math.max(1,bands.length-1);
    ctx.beginPath();ctx.moveTo(0,y(0));
    for(let i=1;i<bands.length;i++)
      ctx.quadraticCurveTo((i-1)*step,y(i-1),(i-.5)*step,(y(i-1)+y(i))/2);
    ctx.lineTo(w,y(bands.length-1));ctx.stroke();
    if(p.spectrum==='wave'){
      ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();
      ctx.globalAlpha=.34;ctx.fill();
    }
  }
}
