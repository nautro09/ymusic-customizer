// The site opens the player in a portal without pushing a history entry.
const fullHeader='[class*="FullscreenPlayerMobile_header__"]';
const coverArea='[class*="FullscreenPlayerMobileContent_coverWrapper"]';
const miniArea='[class*="PlayerBarMobile_root"]';
function playerClose(panel){
  return panel.querySelector(fullHeader+' > button:first-child,button[aria-label="Close" i],button[aria-label="Закрыть" i]');
}
function navigateBack(){
  if(closeWords())return 'lyrics';
  const panel=page.querySelector(modal);
  const dialog=Array.from(page.querySelectorAll('[role=dialog],[aria-modal=true]')).reverse()
    .find(el=>el.getClientRects().length&&!el.closest('[aria-hidden=true]'));
  if(dialog&&dialog!==panel&&!dialog.contains(panel)){
    const close=dialog.querySelector('button[aria-label="Close" i],button[aria-label="Закрыть" i]');
    if(close)close.click();
    else dialog.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}));
    return 'dialog';
  }
  if(!panel?.getClientRects().length)return false;
  const queue=panel.querySelector('[class*="PlayQueue_root"]');
  const toggle=panel.querySelector(fullHeader+' button:is([aria-label="Playback queue" i],[aria-label*="очеред" i])');
  if(queue?.getClientRects().length&&toggle){toggle.click();return 'queue'}
  playerClose(panel)?.click();
  return 'player';
}
let pull=null;
function wirePlayerPull(){
  function release(commit){
    const g=pull;
    if(!g)return;
    pull=null;
    if(!g.active)return;
    cancelAnimationFrame(g.frame);
    const el=g.el;
    el.style.translate=g.initial;
    if(!el.isConnected)return;
    suppressClick={scope:el,until:performance.now()+400};
    const accept=commit&&(g.distance>Math.min(96,innerHeight*.14)
      ||g.distance>36&&g.speed>.5&&performance.now()-g.last<100);
    const finish=()=>{
      if(!el.isConnected||!accept)return;
      if(g.mini)el.querySelector('[class*="PlayerBarMobile_infoCard"]')?.click();
      else playerClose(el)?.click();
    };
    if(reduced.matches||prefs.lightMode||!el.animate){finish();return}
    const to=accept&&!g.mini?'100vh':'0px';
    const animation=el.animate([{translate:'0 '+g.offset+'px'},{translate:'0 '+to}],
      {duration:accept?155:205,easing:'cubic-bezier(.2,.72,.24,1)',fill:'forwards'});
    animation.onfinish=()=>{
      finish();
      // Keep the dismissed panel off screen while its own exit animation runs.
      if(accept&&!g.mini)setTimeout(()=>animation.cancel(),350);
      else animation.cancel();
    };
  }
  window.addEventListener('pointerdown',e=>{
    release(false);
    if(!e.isPrimary||e.button!==0||isLyrics()||!e.target.closest||
      e.target.closest('button,input,textarea,select,[role=slider]'))return;
    const mini=e.target.closest(miniArea);
    if(!mini&&!e.target.closest(fullHeader+','+coverArea))return;
    const el=mini||e.target.closest(modal);
    if(!el||!mini&&!playerClose(el))return;
    pull={el,mini,id:e.pointerId,x:e.clientX,y:e.clientY,last:performance.now(),
      initial:el.style.translate,distance:0,offset:0};
  },true);
  window.addEventListener('pointermove',e=>{
    const g=pull;
    if(!g||g.id!==e.pointerId)return;
    const dx=Math.abs(e.clientX-g.x),dy=(e.clientY-g.y)*(g.mini?-1:1);
    if(!g.active){
      if(Math.max(dx,Math.abs(dy))<8)return;
      if(dy<=dx*1.15){pull=null;return}
      g.active=true;
      try{g.el.setPointerCapture(e.pointerId)}catch{}
    }
    const now=performance.now();
    g.speed=(dy-g.distance)/Math.max(1,now-g.last);
    g.last=now;g.distance=dy;
    g.offset=g.mini?-Math.min(50,Math.max(0,dy)*.32):Math.max(0,dy);
    if(!g.frame&&!reduced.matches)g.frame=requestAnimationFrame(()=>{
      g.frame=0;g.el.style.translate='0 '+g.offset+'px';
    });
  },true);
  window.addEventListener('pointerup',e=>{if(pull?.id===e.pointerId)release(true)},true);
  window.addEventListener('pointercancel',()=>release(false),true);
  window.addEventListener('blur',()=>release(false));
}
