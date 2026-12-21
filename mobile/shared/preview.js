// Display-only controls in the editor. Keep the miniature out of the host playback view.
const icons={
  heart:'M12 21C9 18 2 14 2 8a5.4 5.4 0 0 1 10-3 5.4 5.4 0 0 1 10 3c0 6-7 10-10 13Z',
  play:'M6 4Q6 2 8 3L21 11Q23 12 21 13L8 21Q6 22 6 20Z',
  previous:'M5 4H7V20H5ZM19 4V20L7 12Z',next:'M19 4H17V20H19ZM5 4V20L17 12Z',
  more:'M4 12h.2M12 12h.2M20 12h.2',
  dislike:'M3 3l18 18M6 6a5 5 0 0 0-3 5q0 4 9 10l4-3M11 5q1 0 1 2c4-8 14-1 8 7',
  wave:'M12 0l1.5 8L18 2l-2.6 7L22 6l-5.8 5L24 12l-8 1.6L22 18l-7-2.6 2 7-4-6.5L11 24l-.7-8L2 21l6-7-8-1 8-2L1 6l8 3L6 2l5 6Z',
  music:'M8 17V5l13-3v13M8 17a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0M21 15a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0',
  concerts:'M2 3h7a3 3 0 0 0 6 0h7v18h-7a3 3 0 0 0-6 0H2v-6a3 3 0 0 0 0-6Z',
  books:'M11 20c-3-2-6-2-10 0V4c4-2 7-2 10 0 3-2 7-2 10 0v5M11 4v16M16 7h6v6a3 3 0 0 1-6 0zM14 13a5 5 0 0 0 10 0M19 18v4',
  collection:'M12 17C9 14 3 11 3 6a4.7 4.7 0 0 1 9-1 4.7 4.7 0 0 1 9 1c0 5-6 8-9 11ZM2 17v2a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3v-2',
  search:'M18 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6',
  filter:'M3 6h18M6 12h12M9 18h6',
  shuffle:'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2q3 0 5-4m4-6q1-2 4-2h3m-3-3 3 3-3 3'
};
for(const key of dockKeys){
  const button=document.createElement('i');
  button.dataset.icon=key;
  button.title=tabs[key][0];
  el('dock').append(button);
}
function drawIcon(node){
  const name=node.dataset.icon;
  const solid=['wave','play','heart','previous','next'].includes(name);
  node.innerHTML='<svg viewBox="0 0 24 24" fill="'+(solid?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+
    (solid?0:name==='more'?4:2)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[name]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(drawIcon);
const examples=[
  ['Ритм ночи','Mira','#131735','#5544b8','#ff564a','#ffca7b'],
  ['По течению','Север','#062825','#039d97','#d6f46b','#fff5dc'],
  ['Тёплый свет','Лето','#591536','#ed4364','#ffbf70','#fff6cb']
];
let example=0;
function previewCover(){
  const [,,night,mountain,sky,light]=examples[example];
  const art=document.createElement('canvas');
  art.width=art.height=320;
  const ctx=art.getContext('2d');
  const g=ctx.createLinearGradient(0,0,0,270);
  g.addColorStop(0,night);g.addColorStop(.38,sky);g.addColorStop(.78,light);
  ctx.fillStyle=g;ctx.fillRect(0,0,320,320);
  ctx.fillStyle=light;ctx.beginPath();ctx.arc(190,134,70,0,2*Math.PI);ctx.fill();
  for(let i=0;i<5;i++){
    ctx.fillStyle=mixHex(mountain,night,i/4);
    ctx.beginPath();ctx.moveTo(0,320);
    for(let x=0;x<=320;x++){
      const y=147+i*29+Math.sin(x/54+i*2)*37+Math.cos(x/27)*10+Math.sin(x/8+i)*3;
      ctx.lineTo(x,y);
    }
    ctx.lineTo(320,320);ctx.fill();
  }
  ctx.fillStyle=light;ctx.font='800 24px sans-serif';ctx.fillText(examples[example][1].toUpperCase(),18,294);
  return art.toDataURL();
}
el('switchCover').onclick=()=>{
  example=(example+1)%examples.length;
  artwork(previewCover());
};
function updateSample(p){
  const view=tab===theme?'theme':tab===home?'home':tab===full?'player':tab==='Узоры'?'pattern':tab===lyrics?'lyrics':'playlist';
  const card=el('preview'), deck=el('deck'), wave=tab===home;
  card.dataset.view=view;
  card.dataset.homeLayout=p.homeLayout;
  card.classList.toggle('hasBackdrop',p.barBackdrop);
  el('disabledPreview').hidden=p.enabled;
  el('switchCover').hidden=!p.enabled||tab!==theme;
  el('sample').hidden=!p.enabled||isLyrics()||view==='pattern';
  if(el('sample').hidden)return;
  const [title,artist]=examples[example];
  for(const id of ['sleeve','album','thumb']){
    const img=el(id);
    if(cover && img.src!==cover) img.src=cover;
  }
  el('song').textContent=title;
  el('singer').textContent=artist;
  el('playlistTrack').querySelector('b').textContent=title+' · '+artist;
  const vars={
    '--playIcon':readableText(p.background,p.accent),'--zoom':p.scale/100,'--liked':p.likedColor,'--buttons':rgbaColor(p.panel,p.buttonOpacity/100),
    '--buttonEdge':rgbaColor(p.text,p.buttonOpacity/300),'--listEdge':rgbaColor(p.text,p.playlistButtons/300),
    '--dock':rgbaColor(p.panel,p.navOpacity/100),'--controls':rgbaColor(p.panel,p.controls/100),
    '--listButtons':rgbaColor(p.panel,p.playlistButtons/100),'--listRadius':p.playlistRadius+'px',
    '--head':(25+p.header*.11)+'%','--open':p.transition+'ms'
  };
  for(const [key,value] of Object.entries(vars))card.style.setProperty(key,value);
  const photo=el('portraitArt');
  photo.hidden=!wave||!p.portrait;
  photo.dataset.effect=p.portraitEffect;
  deck.classList.toggle('solo',photo.hidden);
  el('waveExtras').hidden=!wave;
  el('waveGlow').hidden=!wave||!p.waveAnimation||p.lightMode;
  el('yearBadge').hidden=!p.yearReview;
  el('aiCard').hidden=!p.aiCards;
  el('wheelDemo').hidden=!p.waveWheel;
  card.classList.toggle('economy',p.lightMode);
  el('song').classList.toggle('scrolling',wave&&p.scrollTitle);
  const order=p.dockOrder.split(',');
  for(const item of el('dock').children){
    item.hidden=!p['dock_'+item.dataset.icon];
    item.style.order=order.indexOf(item.dataset.icon);
  }
  el('sleeve').hidden=wave&&!p.show_cover;
  el('song').hidden=wave&&!p.show_title;
  el('singer').hidden=wave&&!p.show_artist;
  el('credits').hidden=wave&&!p.show_title&&!p.show_artist;
  for(const [key,icon] of Object.entries({like:'heart',previous:'previous',next:'next',dislike:'dislike',more:'more'}))
    deck.querySelector('[data-icon="'+icon+'"]').hidden=wave&&!p['show_'+key];
  el('meta').hidden=wave&&[...el('meta').children].every(n=>n.hidden);
  el('tools').querySelector('[data-icon="search"]').hidden=!p.search;
  el('tools').querySelector('[data-icon="filter"]').hidden=!p.filters;
}

// Replay transient effects as their sliders change, even if the screen is already open.
let previewAnimation, demoUntil=0, demoState='';
function illustrate(key){
  if(!prefs.enabled)return;
  if(key==='motion'||key==='transition'){
    if(reduced.matches)return;
    previewAnimation?.cancel();
    const start=key==='motion'?'translateX(26px)':'translateY(35%) scale(.86)';
    previewAnimation=el('deck').animate([{transform:start,opacity:.2},{transform:'none',opacity:1}],
      {duration:prefs[key],easing:'ease-out'});
  }
  if(tab===lyrics){
    demoState=key;
    demoUntil=performance.now()+2200;
    rendered=-2;
    schedule();
  }
}
