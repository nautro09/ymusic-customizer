// Adapted from F_ckCensor (S4YN3X, MIT) and the desktop Customizer plugin.
// The site still owns its queue, controls and play history. Only recordings
// in the local catalog can supply audio. No row click handlers or second player.
let neighborArt=()=>'',recordId='',recordCover='',refreshCover=()=>{};
const setOriginals=(()=>{
  let catalog=new Map(),retry=0,attempt=0,observerTimer=0;
  const artistArt=new Map();
  const artistSelector='[class*="ArtistCard_root"],[class*="EntityCard_root"]';
  const rowSelector='[class*="CommonTrack_root__"],[data-test-id="TRACK_CONTAINER"]';
  const cardSelector=rowSelector+','+artistSelector;
  const nameSelector='[data-test-id="TRACK_TITLE"],[class*="Meta_title__"]';
  const pending=new Map(),files=new Map(),failed=new Map();
  const providers=new WeakSet(),queued=new Set();
  let database,installed=false,playlistsReady=false;
  const settings={enabled:false,restore:true,search:true,wave:false};
  const active=true, ready=Promise.resolve();
  function wrap(target,key,make){target[key]=make(target[key])}
  function scheduleBadges(){queueBadges()}
  /*CATALOG*/
  function updateCatalog(entries,raw){
    byTitle.clear();artistArt.clear();
    settings.enabled=entries.length>0;
    if(!settings.enabled){database=null;learned.clear();index=null;return}
    const json=JSON.parse(raw||'{"sources":[]}',(key,value)=>
      ['__proto__','constructor','prototype'].includes(key)?undefined:value);
    const parsed=parseListV2(json);
    // Audio is restricted to the native host's validated IDs, including exceptions.
    const allowed=new Set(entries.map(row=>row[0]));
    parsed.replacements=Object.create(null);
    const meta=parsed.meta;
    for(const id of Object.keys(meta.tracks))if(!allowed.has(id))delete meta.tracks[id];
    for(const list of Object.values(meta.insertions)){
      if(Array.isArray(list.tracks))list.tracks=list.tracks.filter(t=>allowed.has(String(t.releaseId)));
    }
    for(const [id,,duration,title,artist] of entries){
      parsed.replacements[id]={durationMs:duration};
      const item=meta.tracks[id]??={};
      if(!item.durationMs&&duration)item.durationMs=duration;
      if(!item.title&&title)item.title=title;
      if(!item.artists?.length&&artist)item.artists=artist.split(', ').map(name=>({name}));
      if(isCustomId(id))unavailable.add(id);
    }
    database=parsed;index=null;
    for(const [id,item] of Object.entries(meta.tracks)){
      if(!isCustomId(id)||!item.title)continue;
      for(const artist of item.artists||[]){
        const artistId=idOf(artist);
        if(artistId&&!artistArt.has(artistId)&&(item.coverUri||meta.albums[meta.trackAlbums[id]]?.coverUri))artistArt.set(artistId,id);
      }
      const title=normalized(item.title);
      byTitle.set(title,byTitle.has(title)?null:{id,artist:normalized(item.artists?.[0]?.name)});
    }
    if(!installed){observeCatalog();installed=true}
  }
  const usable=id=>catalog.has(id)&&navigator.onLine!==false&&!(failed.get(id)>Date.now());
  const style=page.createElement('style');
  style.textContent='[data-ymc-restored]::after{content:" *";font:inherit;color:currentColor}';
  page.head.append(style);
  function originalId(row){
    const direct=row.getAttribute('data-track-id');
    if(direct&&/^\d{1,20}$/.test(direct))return direct;
    const link=row.querySelector('a[href*="/track/"],a[href*="trackId="]');
    const id=link?.getAttribute('href')?.match(/(?:\/track\/|[?&]trackId=)(\d{1,20})(?=[/?&#:]|$)/)?.[1];
    if(id)return id;
    const title=row.querySelector(nameSelector)||row;
    const key=Object.keys(title).find(k=>k.startsWith('__reactFiber$'));
    let f=key&&title[key];
    for(let i=0;f&&i<32;i++,f=f.return){
      const p=f.memoizedProps;
      const value=idOf(p?.objectType==='track'?p.objectId:p?.track?.id??p?.data?.track?.id);
      if(value!=null&&/^\d{1,20}$/.test(value))return String(value);
    }
    return '';
  }
  function artUrl(id){
    if(!database||!catalog.has(id))return '';
    const meta=database.meta;
    const uri=meta.tracks[id]?.coverUri||meta.albums[meta.trackAlbums[id]]?.coverUri;
    if(typeof uri!=='string')return '';
    const url=httpsify(uri);
    return /^https:\/\/raw\.githubusercontent\.com\/fcensor-data\/FkCensorData(?:_\d+)?\/(?:refs\/heads\/)?main\/covers\/[\w.-]+(?:\?v=[\w.-]+)?$/.test(url)?catalog.get(id).key==='local'?location.origin+'/.ymc-cover/'+id:url:'';
  }
  neighborArt=artUrl;
  function decorate(el,url){
    if(!el)return;
    if(url&&prefs.enabled){
      const bg='url("'+url+'")';
      if(el.style.getPropertyValue('--ymc-art')!==bg)el.style.setProperty('--ymc-art',bg);
      el.toggleAttribute('data-ymc-cover',true);
    }else if(el.hasAttribute('data-ymc-cover')){
      el.removeAttribute('data-ymc-cover');el.style.removeProperty('--ymc-art');
    }
  }
  refreshCover=()=>{

    const current=media()?.currentSrc?.split('#')[0];
    const file=current&&Array.from(files.values()).find(row=>row.url===current);
    const meta=navigator.mediaSession?.metadata;
    const title=meta?.title||page.querySelector('[class*="FullscreenPlayerMobileContent_trackInfo"] [class*="Meta_title"],[class*="PlayerBarMobile_description"] [class*="Meta_title"],[class*="VibePlayerbarTrackName_trackNameText"]')?.textContent;
    let id=file?.id;
    if(!id&&title&&database){
      const match=byTitle.get(normalized(title));
      if(match&&(!meta?.artist||normalized(meta.artist).includes(match.artist)))id=match.id;
    }
    recordId=id||'';recordCover=artUrl(recordId);
    for(const el of page.querySelectorAll('[class*="VibePage_albumCover"],[class*="PlayerBarMobile_coverContainer"],[class*="FullscreenPlayerMobileContent_coverWrapper"]')){
      const pausedArt=el.matches('[class*="VibePage_albumCover"]')&&el.querySelector('[class*="AlbumCover_playButtonContainer"]');
      const pic=meta?.artwork?.at(-1)?.src;
      decorate(el,recordCover||(pausedArt&&/^https:\/\/avatars[\w.-]*\.yandex\.net\/[\w%/.-]+$/.test(pic)?pic:''));
    }
  };
  const byTitle=new Map();
  // Recycled list items only need a badge check when their identity changes.
  // Never iterate the entire virtual list on a scrolling frame.
  const dirty=new Set();
  function badges(){
    observerTimer=0;
    for(const row of dirty){
      if(!row.isConnected)continue;
      if(row.matches(artistSelector)&&!row.matches(rowSelector)){
        const link=row.querySelector('a:is([class*="ArtistCard_"],[class*="EntityCard_titleLink"])[href*="/artist/"]');
        const artist=link?.getAttribute('href')?.match(/\/artist\/(\d+)/)?.[1];
        const fallback=row.querySelector('div[class*="ArtistCard_image"],div[class*="PlayButtonWithCover_coverImage"]');
        if(fallback)decorate(fallback,artist?artUrl(artistArt.get(artist)):'');
        continue;
      }
      const name=row.querySelector(nameSelector);
      if(!name)continue;
      const id=originalId(row);
      const disabled=row.matches('[class*="CommonTrack_root_disabled"],[class*="CommonTrack_disabled"],[aria-disabled=true]')||!!row.querySelector('[class*="Cover_disabled"],[class*="NonPlayable"],[class*="UnavailableTrack"]');
      const valid=!!id&&usable(id);
      decorate(row.querySelector('[class*="PlayButtonWithCover_cover__"]'),valid?artUrl(id):'');
      name.toggleAttribute('data-ymc-restored',valid&&!disabled);
    }
    dirty.clear();
  }
  function queueBadges(){
    if(!observerTimer&&dirty.size&&!page.hidden)observerTimer=setTimeout(badges,120);
  }
  function refresh(){
    if(!catalog.size||page.hidden)return;
    page.querySelectorAll(cardSelector).forEach(n=>dirty.add(n));
    queueBadges();
  }
  const changes=new MutationObserver(records=>{
    for(const r of records){
      const row=r.target.closest?.(cardSelector);
      if(row){dirty.add(row);continue}
      for(const n of r.addedNodes){
        if(n.nodeType!==1)continue;
        if(n.matches(cardSelector))dirty.add(n);
        else n.querySelectorAll(cardSelector).forEach(el=>dirty.add(el));
      }
    }
    queueBadges();
  });
  page.addEventListener('visibilitychange',refresh);

  function probe(url){
    return new Promise((resolve,reject)=>{
      const audio=new Audio();
      const timer=setTimeout(()=>end(false),3500);
      function end(ok){
        clearTimeout(timer);
        audio.onloadedmetadata=audio.onerror=null;
        audio.removeAttribute('src');
        if(ok)resolve();else reject(Error('audio'));
      }
      audio.onloadedmetadata=()=>end(audio.duration>0&&Number.isFinite(audio.duration));
      audio.onerror=()=>end(false);
      audio.preload='metadata';audio.src=url;
    });
  }
  async function load(id,entry,signal){
    const res=await fetch(entry.source,{credentials:'omit',referrerPolicy:'no-referrer',signal,redirect:'error'});
    const max=24000000;
    if(!res.ok||Number(res.headers.get('content-length'))>max||!res.body)throw Error('source');
    const reader=res.body.getReader(),blocks=[];
    let size=0;
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      if((size+=value.length)>max){await reader.cancel();throw Error('size')}
      blocks.push(value);
    }
    if(!size)throw Error('empty');
    const url=URL.createObjectURL(new Blob(blocks,{type:'audio/mpeg'}));
    try{
      await probe(url);
      if(signal.aborted||catalog.get(id)?.key!==entry.key)throw Error('stale');
      const file={id,url,key:entry.key,size};
      files.set(id,file);failed.delete(id);
      // Keep a small window for Previous and Next. Never evict a playing URL.
      let bytes=0;
      for(const f of files.values())bytes+=f.size;
      for(const [old,f] of files){
        if(files.size<=8&&bytes<=48000000)break;
        if(old===id||media()?.currentSrc?.split('#')[0]===f.url)continue;
        bytes-=f.size;discard(old);
      }
      return file;
    }catch(error){URL.revokeObjectURL(url);throw error}
  }
  function discard(id){
    const file=files.get(id);
    if(!file)return;
    files.delete(id);
    for(const saved of queued){
      const info=saved.ref.deref();
      if(!info){queued.delete(saved);continue}
      if(saved.url!==file.url)continue;
      if(info.url===file.url){
        for(const k of Object.keys(info))if(!Object.hasOwn(saved.stock,k))delete info[k];
        Object.assign(info,saved.stock);
      }
      queued.delete(saved);
    }
    URL.revokeObjectURL(file.url);
  }
  function prepare(id){
    const entry=catalog.get(id);
    if(!entry||!usable(id))return Promise.resolve(null);
    const cached=files.get(id);
    if(cached){
      files.delete(id);files.set(id,cached);
      return Promise.resolve(cached);
    }
    if(pending.has(id))return pending.get(id).promise;
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),12500);
    const request={controller};
    request.promise=load(id,entry,controller.signal).catch(()=>{
      if(pending.get(id)===request){failed.set(id,Date.now()+30000);refresh()}
      return null;
    }).finally(()=>{
      clearTimeout(timer);
      if(pending.get(id)===request)pending.delete(id);
    });
    pending.set(id,request);
    return request.promise;
  }
  const valid=info=>!info?.error&&!!(info?.url||info?.urls?.[0]);
  function replacement(id,base,file,quality){
    if(!file||!usable(id)||files.get(id)!==file)return null;
    const info={...base,trackId:base?.trackId??id,realId:id,quality:base?.quality||quality||'nq',
      codec:'mp3',bitrate:320,transport:'raw',gain:false,urls:[file.url],url:file.url};
    delete info.key;delete info.error;
    if(valid(base)&&typeof WeakRef==='function'){
      for(const saved of queued)if(!saved.ref.deref())queued.delete(saved);
      queued.add({ref:new WeakRef(info),url:file.url,stock:{...base}});
    }
    return info;
  }
  function deadline(promise,ms){
    let timer;
    return Promise.race([promise,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),ms)})])
      .finally(()=>clearTimeout(timer));
  }
  function patch(proto){
    if(providers.has(proto))return;
    const one=proto.getFileInfo,batch=proto.getFileInfoBatch;
    proto.getFileInfo=async function(params,...rest){
      const id=idOf(params?.trackId);
      if(!usable(id))return one.call(this,params,...rest);
      const task=prepare(id);
      let stock,error;
      if(!unavailable.has(id)){
        try{stock=await one.call(this,params,...rest)}catch(e){error=e}
      }
      const base=stock?.fileInfo||stock?.downloadInfo;
      const file=await (valid(base)?deadline(task,3000):task);
      const info=replacement(id,base,file,params.quality);
      if(info)return {responseTime:0,...stock,url:info.url,fileInfo:info,downloadInfo:info};
      if(error)throw error;
      if(unavailable.has(id))throw Error("Запись недоступна");
      return stock||one.call(this,params,...rest);
    };
    if(typeof batch==='function')proto.getFileInfoBatch=async function(params,...rest){
      const raw=params?.trackIds;
      const ids=(Array.isArray(raw)?raw:String(raw||'').split(',')).map(idOf);
      const hits=[...new Set(ids.filter(usable))];
      if(!hits.length)return batch.call(this,params,...rest);
      // Start prefetch in playlist order, without issuing a second signed request.
      const warm=hits.slice(0,3).map(prepare);
      let stock,error;
      const remote=ids.filter(id=>!usable(id)||!isCustomId(id)&&!unavailable.has(id));
      if(remote.length)try{
        stock=await batch.call(this,remote.length===ids.length?params:{...params,trackIds:Array.isArray(raw)?remote:remote.join(',')},...rest);
      }catch(e){error=e}
      const list=stock?.fileInfos||stock?.downloadInfos||[];
      if(!Array.isArray(list))return stock;
      await deadline(Promise.all(warm),hits.some(id=>unavailable.has(id))?11000:2400);
      const items=new Map(list.map(info=>[idOf(info?.trackId),info]));
      for(const id of hits){
        const info=replacement(id,items.get(id),files.get(id),params.quality);
        if(info)items.set(id,info);
        else if(pending.has(id)||!valid(items.get(id)))items.delete(id);
      }
      const ordered=ids.map(id=>items.get(id)).filter(valid);
      if(error&&!ordered.length)throw error;
      return {...stock,fileInfos:ordered,downloadInfos:ordered};
    };
    providers.add(proto);
  }
  function connect(){
    clearTimeout(retry);
    if(!catalog.size)return;
    const chunks=window.webpackChunk_N_E;
    let runtime,found=false;
    if(chunks&&chunks.push!==Array.prototype.push){
      const marker=[[Symbol('ymc-queue')],{},req=>{runtime=req}];
      chunks.push(marker);
      if(chunks.at(-1)===marker)chunks.pop();
      for(const [id,factory] of Object.entries(runtime?.m||{})){
        const src=String(factory);
        if(!src.includes('get-file-info')&&!src.includes('resources/v2/file-info')&&!src.includes('change-relative'))continue;
        try{
          for(const item of Object.values(runtime(id))){
            const proto=item?.prototype;
            if(typeof proto?.changePlaylistRelative==='function'){patchPlaylists(proto);playlistsReady=true}
            if(typeof proto?.getFileInfo==='function'){patch(proto);found=true}
          }
        }catch{ /* Retry lazy resources after the player mounts. */ }
      }
    }
    if((!found||!playlistsReady)&&++attempt<12)retry=setTimeout(connect,1000);
  }
  return (rows,raw)=>{
    const entries=[];
    const next=new Map();
    for(const entry of rows){
      const [id,key,duration]=entry;
      if(!/^\d{1,20}$/.test(id))continue;
      if(key!=='local'&&!/^https:\/\/raw\.githubusercontent\.com\/fcensor-data\/FkCensorData(?:_\d+)?\/(?:refs\/heads\/)?main\/tracks\/[\w.-]+(?:\?v=[\w.-]+)?$/.test(key))continue;
      entries.push(entry);
      next.set(id,{key,duration,source:key==='local'?location.origin+'/.ymc-original/'+id:key});
    }
    updateCatalog(entries,raw);
    for(const [id,entry] of catalog){
      if(next.get(id)?.key===entry.key)continue;
      pending.get(id)?.controller.abort();pending.delete(id);discard(id);failed.delete(id);unavailable.delete(id);
    }
    const start=!catalog.size&&next.size;
    catalog=next;changes.disconnect();dirty.clear();clearTimeout(observerTimer);observerTimer=0;
    if(!catalog.size){
      clearTimeout(retry);
      recordId=recordCover="";page.querySelectorAll("[data-ymc-cover]").forEach(n=>decorate(n,""));
      page.querySelectorAll('[data-ymc-restored]').forEach(n=>n.removeAttribute('data-ymc-restored'));
      return;
    }
    if(start){attempt=0;connect()}
    changes.observe(page.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-track-id','aria-disabled','href']});
    refresh();
  };
})();
