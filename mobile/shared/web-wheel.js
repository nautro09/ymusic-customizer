// The mobile site uses three copies of the same stations, with a virtual
// Swiper track. Keep its real links, artwork and selection handlers intact.
let wheelBinding=null,wheelMoving=false;
mobileStyle.textContent+=`
  [data-ymc-wheel] .swiper-slide{visibility:hidden!important;transition:none!important}
  [data-ymc-wheel] .swiper-slide[data-ymc-petal]{
    visibility:visible!important;opacity:1!important;filter:none!important;
    transform:var(--ymc-petal)!important;will-change:transform}
`;
function mountWheel(){
  if(wheelBinding?.valid())return;
  wheelBinding?.dispose();wheelBinding=null;
  const root=page.querySelector('[class*="WheelMobile_root"]');
  const swiper=root?.swiper;
  if(!swiper?.initialized||!swiper.params?.virtualTranslate||swiper.params.loop||!swiper.slideTo)return;
  const slides=Array.from(swiper.slides);
  const count=slides.length/3;
  if(!Number.isInteger(count)||count<5||!slides.every((el,i)=>
    el.textContent.trim()&&el.textContent===slides[i%count].textContent))return;
  const abort=new AbortController();
  const options={capture:true,signal:abort.signal};
  const wrap=i=>count+((i%count)+count)%count;
  let index=swiper.activeIndex,pos=index,drag=null,frame=0,visible=new Set();
  function hide(el){
    el.removeAttribute('data-ymc-petal');
    el.style.removeProperty('--ymc-petal');
  }
  function drawWheel(value){
    pos=value;
    const center=Math.round(value);
    const next=new Set();
    for(let i=center-2;i<=center+2;i++){
      const slide=slides[wrap(i)],d=i-value;
      // Two petals straddle the centre, their neighbours follow the arc.
      const x=7+40*d,y=4+6.6*d*(d-1)+3*d;
      slide.style.setProperty('--ymc-petal','translate3d('+x+'vw,'+y+'vw,0) rotate(30deg)');
      if(!visible.has(slide))slide.dataset.ymcPetal='';
      next.add(slide);
    }
    for(const el of visible)if(!next.has(el))hide(el);
    visible=next;
    if(index!==center){
      index=center;
      if(wheelMoving)window.ymcWheelFeedback?.postMessage?.('tick');
      if(!swiper.destroyed&&swiper.activeIndex!==wrap(center))swiper.slideTo(wrap(center),0,false);
    }
  }
  function settle(cancel){
    const g=drag;
    drag=null;
    if(!g)return;
    cancelAnimationFrame(frame);
    if(g.moved)suppressClick={scope:root,until:performance.now()+400};
    const speed=!cancel&&performance.now()-g.last<90?g.velocity:0;
    const from=g.moved?g.value:pos;
    const dest=Math.round(from+clamp(speed*155,-4,4));
    const duration=reduced.matches||from===dest?0:Math.min(460,160+Math.abs(dest-from)*90);
    const start=performance.now();
    function step(now){
      if(!root.isConnected||swiper.destroyed){wheelMoving=false;return}
      const t=duration?clamp((now-start)/duration,0,1):1;
      drawWheel(from+(dest-from)*(1-(1-t)**3));
      if(t<1)frame=requestAnimationFrame(step);
      else {wheelMoving=false;frame=0;if(wantsFrames())schedule()}
    }
    step(start);
  }
  root.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0){settle(true);return}
    cancelAnimationFrame(frame);
    wheelMoving=true;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:pos,value:pos,last:performance.now(),
      velocity:0,width:Math.max(1,innerWidth*.4)};
    e.stopPropagation();
  },options);
  root.addEventListener('pointermove',e=>{
    const g=drag;
    if(!g||e.pointerId!==g.id)return;
    const dx=e.clientX-g.x,dy=e.clientY-g.y;
    if(!g.moved){
      if(Math.max(Math.abs(dx),Math.abs(dy))<6)return;
      if(Math.abs(dy)>Math.abs(dx)){settle(true);return}
      g.moved=true;
      try{root.setPointerCapture(e.pointerId)}catch{}
    }
    const now=performance.now(),value=g.start-dx/g.width;
    g.velocity=.5*g.velocity+.5*(value-g.value)/Math.max(4,now-g.last);
    g.last=now;g.value=value;
    if(!g.frame)frame=g.frame=requestAnimationFrame(()=>{g.frame=0;drawWheel(g.value)});
    e.stopPropagation();
  },options);
  window.addEventListener('pointerup',e=>{if(drag?.id===e.pointerId)settle(false)},options);
  window.addEventListener('pointercancel',()=>settle(true),options);
  window.addEventListener('blur',()=>settle(true),options);
  root.dataset.ymcWheel='';
  drawWheel(pos);
  wheelBinding={
    valid(){
      if(!root.isConnected||root.swiper!==swiper||swiper.destroyed||slides.length!==swiper.slides.length||
        slides.some((el,i)=>el!==swiper.slides[i]))return false;
      if(!wheelMoving&&wrap(swiper.activeIndex)!==wrap(index))drawWheel(swiper.activeIndex);
      return true;
    },
    dispose(){
      cancelAnimationFrame(frame);abort.abort();wheelMoving=false;
      root.removeAttribute('data-ymc-wheel');visible.forEach(hide);
    }
  };
}
