// Read the actual ordered, shuffled or radio queue on gesture start. Never
// reconstruct it from search results. The site can change this component tree.
function playbackQueue(scope){
  for(const node of [scope.querySelector(direction.next),scope.querySelector('[class*="VibePage_entityMetaBody"]'),scope.querySelector('button'),scope]){
    if(!node)continue;
    try{
      const key=Object.keys(node).find(k=>k.startsWith('__reactFiber$'));
      let f=node[key];
      for(let i=0;f&&i<28;i++,f=f.return){
        for(let d=f.dependencies?.firstContext;d;d=d.next){
          const q=d.memoizedValue?.playbackController?.activePlayback?.value?.state?.queueState;
          if(q?.currentEntity?.value)return q;
        }
      }
    }catch{ /* The standard gesture works without queue access. */ }
  }
}
function neighborPreview(g){
  const next=g.dx<0;
  if(g.preview?.next===next)return g.preview;
  g.preview?.remove();
  g.preview=null;
  try{
    const q=g.queue;
    const item=(next?q.nextEntity:q.prevEntity)?.value?.entity?.entityData?.meta;
    if(!item?.title)return;
    const home=g.scope.matches('[class*="VibePage_meta__"]');
    const mini=g.scope.matches('[class*="PlayerBarMobile_root"]');
    const rail=home?g.scope.querySelector('[class*="VibePlayerBar_progress"]'):g.part;
    if(!rail)return;
    const r=home?rail.getBoundingClientRect():g.partRect;
    if(!r.width||!r.height)return;
    const card=page.createElement('div');
    card.dataset.ymcNeighbor=next?'next':'previous';
    card.setAttribute('aria-hidden','true');
    const color=tintedInk(effective.text,[effective.panel]);
    const height=home||mini?r.height:64;
    const top=home||mini?r.top:r.bottom-height;
    const width=home?r.width:Math.min(innerWidth-16,r.width);
    const left=home||mini?r.left:(innerWidth-width)/2;
    card.style.cssText='position:fixed;pointer-events:none;z-index:2147483640;box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:10px;padding:0 12px;will-change:transform;'+
      'font:650 15px/1.18 system-ui;color:'+color+';background:'+effective.panel+';border-radius:'+effective.radius+'px;'+
      'top:'+top+'px;left:'+left+'px;width:'+width+'px;height:'+height+'px;';
    const id=String(item.id).split(':')[0];
    const uri=String(item.coverUri||item.albums?.[0]?.coverUri||'').replace(/^https?:\/\//,'').replace('%%','200x200')
      .replace(/^music-avatars[.]music[.]yandex[.]net\//,'avatars.mds.yandex.net/');
    const url=neighborArt(id)||(/^avatars[\w.-]*\.yandex\.(net|ru)\/[\w./-]+$/.test(uri)?'https://'+uri:'');
    const art=home&&g.scope.querySelector(controls.cover)?.getBoundingClientRect();
    if(url&&(!home||art?.width)){
      const img=page.createElement('img');
      img.alt='';img.referrerPolicy='no-referrer';
      img.style.cssText=home?'position:absolute;left:50%;transform:translateX(-50%);border-radius:16px;top:'+(art.top-r.top)+'px;width:'+art.width+'px;height:'+art.height+'px;object-fit:cover;':
        'width:38px;height:38px;border-radius:8px;object-fit:cover';
      img.onerror=()=>img.remove();img.src=url;card.append(img);
    }
    const label=page.createElement('div');
    label.style.cssText='min-width:0;text-align:center';
    for(const text of [!home||prefs.show_title?item.title:'',!home||prefs.show_artist?item.artists?.map(a=>a.name).join(', '):'']){
      if(!text)continue;
      const line=page.createElement('div');
      line.style.cssText='white-space:nowrap;overflow:hidden;text-overflow:ellipsis;'+(label.childElementCount?'font-size:12px;opacity:.76':'');
      line.textContent=text;label.append(line);
    }
    card.append(label);
    const outgoing=home?[rail,g.scope.querySelector(controls.cover)].filter(Boolean):[];
    const offsets=outgoing.map(n=>[n,n.style.translate,n.style.getPropertyPriority('translate')]);
    page.body.append(card);
    return g.preview={next,move(){
      const progress=clamp(Math.abs(g.dx)/Math.max(1,innerWidth*.7),0,1);
      const shift=(next?1:-1)*Math.pow(progress,.73)*innerWidth;
      card.style.transform='translate3d('+((next?1:-1)*innerWidth-shift)+'px,0,0)';
      for(const el of outgoing)el.style.setProperty('translate',-shift+'px','important');
    },remove(commit){
      for(const [el,value,priority] of offsets)el.style.setProperty('translate',value,priority);
      if(!commit||!prefs.motion||!card.animate){card.remove();return}
      const animation=card.animate([{transform:card.style.transform,opacity:1},
        {transform:'translateX(0)',opacity:1,offset:.46},{transform:'translateX(0)',opacity:0}],
        {duration:Math.min(360,prefs.motion+90),easing:'ease-out'});
      animation.onfinish=animation.oncancel=()=>card.remove();
    }};
  }catch{ /* Missing queue metadata must never block the actual swipe. */ }
}
