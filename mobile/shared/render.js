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
const isFull=()=>isEditor()?[lyrics,full].includes(tab):['fullscreen','lyrics'].includes(mode);
const rgbaColor=(hex,amount)=>'rgba('+rgb(hex)+','+amount+')';
function resolveTheme(t,sample) {
  const p={...t};
  if(t.smartTheme && sample){
    const fromArt=paletteFromSample(sample,t.palette);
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
  scene.style.backgroundImage=p.backdrop==='cover'&&cover ?
    'linear-gradient('+rgbaColor(p.background,.79)+','+rgbaColor(p.gradientEnd,.82)+'),url("'+cover+'")':
    'linear-gradient(130deg,'+p.background+','+p.gradientEnd+')';
  surface.hidden=!p.patternEnabled||p.patternScope==='wave'&&(isFull()||mode==='playlist');
  if(!surface.hidden) paintPattern(surface,p,true,.85);
  el('sample').hidden=!isEditor()||isLyrics()||!p.enabled;
  el('sample').querySelector('strong').textContent=tab===full?'Полный экран':tab==='Плейлисты'?'Плейлисты':'Моя волна';
  el('lyrics').hidden=!isLyrics();
  el('source').textContent=isLyrics()&&p.credit?String(track.source||''):'';
  rendered=-2;
  if(!isEditor()) emit('theme',p);
  schedule();
}
function setRows(data){
  const text=typeof data.lyrics==='string'?data.lyrics.slice(0,2000000):'';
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
  return prefs.predict?predictLyricWords(rows,index,row.start,row.end):[];
}
let activeWords=[];
function showLines(index){
  const p=effective;
  rendered=index;
  lines.replaceChildren();
  activeWords=[];
  lines.classList.toggle('plain',!!rows[0]?.plain);
  if(!rows.length){
    lines.textContent=p.empty?'Текст песни не найден':'';
    lines.style.top='40%';
    return;
  }
  const plain=rows[0].plain;
  let focus;
  for(let i=plain?0:Math.max(0,Math.floor(index)-4);i<(plain?rows.length:Math.min(rows.length,index+6));i++){
    const r=rows[i], d=i-index, line=document.createElement('div');
    line.className='line';
    lines.append(line);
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
    focus.textContent='• • •';
    lines.insertBefore(focus,lines.children[Math.min(5,Math.floor(index)+1)]||null);
  }
  lines.style.top=plain?'0':(el('lyrics').clientHeight*p.position/100-focus.offsetTop-focus.offsetHeight/2)+'px';
}
function highlight(seconds){
  const p=effective;
  let lo=0,hi=rows.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid].start<=seconds) lo=mid+1;else hi=mid}
  let idx=lo-1;
  if(idx>=0&&p.pauseDots&&rows[lo]&&!rows[idx].plain&&rows[lo].start-rows[idx].start>=4){
    const row=rows[idx];
    const end=Number.isFinite(row.end)?row.end:predictLyricWords(rows,idx,row.start).at(-1)?.to;
    if(end<=seconds&&rows[lo].start-end>=4)idx+=.5;
  }
  if(idx!==rendered)showLines(idx);
  for(const w of activeWords){
    const pct=clamp((seconds-w.from)/Math.max(.01,w.to-w.from),0,1);
    const active=pct>0&&pct<1;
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
  if(isLyrics())highlight(seconds+clamp(Number(track.offsetMs)||0,-15000,15000)/1000);
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,w,h);
  if(isFull()&&p.particles!=='off'){
    ctx.fillStyle=p.accent;
    ctx.globalAlpha=Math.min(1,p.brightness/100*(1+bass*p.pulse/50));
    for(let i=0;i<p.amount;i++){
      const v=reduced.matches?0:seconds*(.04+i%5*.014);
      const x=w*((i*.618+v*(p.particles==='comets'?.8:.05))%1);
      const y=h*((i*.381+v*(p.particles==='rain'?3:1))%1);
      ctx.font=(10+i%9)+'px system-ui';
      ctx.fillText(({stars:'✦',snow:'❄',rain:'╱',comets:'☄',hearts:'♥'})[p.particles],x,y);
    }
  }else if(!isFull()&&mode!=='playlist'&&p.spectrum!=='off'&&bands.length){
    ctx.globalAlpha=p.patternEnabled?p.patternNativeOpacity/100:.7;
    ctx.fillStyle=ctx.strokeStyle=p.waveColor;
    ctx.beginPath();ctx.moveTo(0,h);
    bands.forEach((v,i)=>{
      const x=w*i/bands.length,a=h*.3*clamp(v,0,1)*p.response/100;
      if(p.spectrum==='bars')ctx.fillRect(x,h-a,w/bands.length*.75,a);
      else ctx.lineTo(x,h-2-a);
    });
    ctx.lineTo(w,h);
    if(p.spectrum==='wave')ctx.fill();else ctx.stroke();
  }
}
