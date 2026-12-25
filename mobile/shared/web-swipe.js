let gesture=null,suppressClick=null;
const direction={
  next:'[data-test-id="NEXT_TRACK_BUTTON"],[class*="button_forward"],button[aria-label*="Следующ" i],button[aria-label="Next song" i],button[aria-label="Next track" i]',
  previous:'[data-test-id="PREVIOUS_TRACK_BUTTON"],[data-test-id="PREV_TRACK_BUTTON"],[class*="button_backward"],button[aria-label*="Предыдущ" i],button[aria-label="Previous song" i],button[aria-label="Previous track" i]'
};
function actionFor(key){
  return ms?.[mediaActions]?.get(key==='next'?'nexttrack':key==='previous'?'previoustrack':key);
}
// Some mobile builds render Next/Previous only while the full player is mounted.
// Request that control from the site and dismiss only the panel we opened.
let compactPending=false;
function compactAction(scope,key){
  const opener=scope.querySelector('[class*="PlayerBarMobile_infoCard"]');
  if(compactPending||!opener||page.querySelector(modal))return false;
  compactPending=true;
  const flag='data-ymc-compact-action';
  page.documentElement.setAttribute(flag,'');
  const stop=()=>{
    clearTimeout(timeout);observer.disconnect();
    page.documentElement.removeAttribute(flag);compactPending=false;
  };
  const observer=new MutationObserver(()=>{
    const panel=page.querySelector(modal);
    if(!panel||!scope.isConnected)return;
    const close=panel.querySelector('[class*="FullscreenPlayerMobile_header"] > button:first-child');
    const button=nativeControl(panel,key);
    if(!button||!close)return;
    observer.disconnect();
    button.click();
    requestAnimationFrame(()=>{
      if(panel.isConnected)close.click();
      setTimeout(stop,300);
    });
  });
  const timeout=setTimeout(stop,1250);
  observer.observe(page.body,{childList:true,subtree:true});
  opener.click();
  return true;
}
function changeSong(scope,key){
  const button=nativeControl(scope,key);
  if(button){button.click();return true}
  const action=actionFor(key);
  if(action){action({action:key==='next'?'nexttrack':'previoustrack'});return true}
  return scope.matches('[class*="PlayerBarMobile_root"]')&&compactAction(scope,key);
}
function seekTo(seconds){
  if(!Number.isFinite(seconds))return;
  const action=actionFor('seekto');
  if(action){action({action:'seekto',seekTime:seconds,fastSeek:false});return}
  const audio=media();
  if(audio?.duration>=1){audio.currentTime=clamp(seconds,0,audio.duration);return}
  const input=slider();
  const length=metadata().duration;
  if(!input||!length)return;
  const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
  set.call(input,clamp(seconds/length,0,1)*Number(input.max));
  for(const name of ['input','change'])input.dispatchEvent(new Event(name,{bubbles:true}));
}
function wireSwipe(){
  const seekZone='[class*="VibePlayerbarTimecodeContent_root"],[class*="ChangeTimecode_root_fullscreen"]';
  const swipable='[class*="VibePage_meta__"],[class*="PlayerBarMobile_root"],[class*="FullscreenPlayerMobileContent_coverWrapper"]';
  function end(commit=false){
    const g=gesture;
    if(!g)return;
    gesture=null;
    cancelAnimationFrame(g.frame);
    if(wantsFrames()&&!frame)frame=requestAnimationFrame(tick);
    g.preview?.remove(commit);
    if(g.native)return;
    if(g.moved)suppressClick={scope:g.scope,until:performance.now()+400};
    if(g.rail){
      g.bubble?.remove();
      if(commit&&g.moved&&g.id===metadata().id)seekTo(g.seconds);
      return;
    }
    const key=g.dx<0?'next':'previous';
    const offset=g.part.style.translate;
    g.part.style.translate=g.initial;
    if(!g.moved)return;
    const switched=commit&&changeSong(g.scope.closest(modal)||g.scope,key);
    const duration=reduced.matches||prefs.lightMode?0:Math.min(280,prefs.motion);
    if(duration&&offset){
      const from=switched?(g.dx<0?'20%':'-20%'):offset;
      g.part.animate([{translate:from},{translate:g.initial||'0px'}],{duration,easing:'cubic-bezier(.2,.72,.24,1)'});
    }
  }
  window.addEventListener('pointerdown',e=>{
    suppressClick=null;
    if(!e.isPrimary){end();return}
    if(isLyrics()||e.button!==0||!e.target.closest)return;
    const rail=prefs.enabled&&e.target.closest(seekZone);
    const scope=rail||e.target.closest(swipable);
    if(!scope||e.target.closest('[data-ymc-transport],textarea,select,[class*="WordsCard"],[class*="ResetButton"],[class*="WheelMobile"]'))return;
    if(!prefs.enabled&&scope.matches('[class*="VibePage_meta__"]'))return;
    if(!rail&&e.target.closest('button,input,[role=slider]')&&!e.target.closest('[class*="VibeDynamicArtists_root"]'))return;
    // On the native carousel we only paint the missing artwork and title.
    // It owns artist movement and commits the change exactly once.
    const native=!rail&&scope.matches('[class*="VibePage_meta__"]')&&scope.querySelector('[class*="VibePage_entityMeta_swipeable"]')&&!e.target.closest(bar);
    const queue=native&&playbackQueue(scope);
    if(native&&!queue)return;
    if(!rail&&e.pointerType==='mouse')return;
    const part=scope.querySelector('[class*="PlayerBarMobile_infoCard"],[class*="VibePage_entityMetaBody"]')||scope;
    const data=rail?metadata():{};
    if(rail&&!data.duration)return;
    gesture={scope,rail,part,native,queue,partRect:part.getBoundingClientRect(),initial:part.style.translate,pointer:e.pointerId,x:e.clientX,y:e.clientY,
      dx:0,start:e.timeStamp,frame:0,id:data.id,length:data.duration,rect:scope.getBoundingClientRect()};
    if(rail||scope.matches('[class*="PlayerBarMobile_root"]'))e.stopPropagation();
  },true);
  window.addEventListener('touchstart',e=>{
    if(gesture&&(gesture.rail||gesture.scope.matches('[class*="PlayerBarMobile_root"]')))e.stopPropagation();
  },{passive:true,capture:true});
  function update(g,x){
    if(g.rail){
      const fraction=clamp((x-g.rect.left)/Math.max(1,g.rect.width),0,1);
      g.seconds=fraction*g.length;
      const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
      if(!g.bubble){
        g.bubble=page.createElement('output');
        g.bubble.style.cssText='position:fixed;z-index:2147483647;pointer-events:none;border-radius:20px;padding:8px 13px;background:#17171def;color:white;font:600 14px system-ui;transform:translateX(-50%);font-variant-numeric:tabular-nums';
        page.body.append(g.bubble);
      }
      g.bubble.style.top=Math.max(2,g.rect.top-44)+'px';
      g.bubble.style.left=clamp(x,75,innerWidth-75)+'px';
      g.bubble.textContent=clock(g.seconds)+' / '+clock(g.length);
    }else if(!g.frame&&!reduced.matches&&!prefs.lightMode){
      g.frame=requestAnimationFrame(()=>{
        g.frame=0;
        if(g.queue)neighborPreview(g)?.move();
        if(g.native)return;
        g.part.style.translate=clamp(g.dx*.72,-g.rect.width*.7,g.rect.width*.7)+'px';
      });
    }
  }
  window.addEventListener('pointermove',e=>{
    const g=gesture;
    if(!g||e.pointerId!==g.pointer)return;
    g.dx=e.clientX-g.x;
    const dy=e.clientY-g.y;
    if(!g.moved){
      if(Math.max(Math.abs(g.dx),Math.abs(dy))<6)return;
      if(Math.abs(g.dx)<Math.abs(dy)*1.15){end();return}
      g.moved=true;
      if(!g.rail&&!g.native&&prefs.enabled)g.queue=playbackQueue(g.scope.closest(modal)||g.scope);
      if(!g.native)try{g.scope.setPointerCapture(e.pointerId)}catch{}
    }
    if(g.native){update(g,e.clientX);return}
    e.stopPropagation();
    if(e.cancelable)e.preventDefault();
    update(g,e.clientX);
  },{passive:false,capture:true});
  window.addEventListener('pointerup',e=>{
    const g=gesture;
    if(!g||e.pointerId!==g.pointer)return;
    const dx=e.clientX-g.x,distance=Math.abs(dx);
    if(!g.native&&(g.moved||g.rail))e.stopPropagation();
    if(g.rail&&g.moved)update(g,e.clientX);
    if(g.moved)g.dx=dx;
    end(g.scope.isConnected&&(g.rail||distance>Math.abs(e.clientY-g.y)*1.15&&
      (distance>=Math.min(66,innerWidth*.15)||distance>=30&&distance/Math.max(1,e.timeStamp-g.start)>.4)));
  },true);
  window.addEventListener('click',e=>{
    if(e.detail&&suppressClick?.until>performance.now()&&suppressClick.scope.contains(e.target)){
      suppressClick=null;e.stopPropagation();e.preventDefault();
    }
  },true);
  window.addEventListener('pointercancel',()=>end(),true);
  window.addEventListener('blur',()=>end());
}
