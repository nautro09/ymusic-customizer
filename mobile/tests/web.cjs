const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const script=require('fs').readFileSync('build/Music.js','utf8');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.YMC_CHROMIUM,headless:true});
 try {
  const page=await browser.newPage({viewport:{width:393,height:750}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/*',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:
    '<main class="VibePage_root__x"><div class="VibePlayerBar_root__x"><a href="/album/1/track/12" class="VibePlayerbarTrackName_trackNameText__x">Север</a><span class="VibeDynamicArtists_root__x">Тест</span><button aria-label="Следующий трек">›</button></div><audio></audio></main>'}));
  for(const origin of ['https://passport.yandex.ru','https://music.yandex.ru.example.org','http://music.yandex.ru','https://music.yandex.ru:4443']){
    await page.goto(origin);
    await page.evaluate(script);
    assert.equal(await page.evaluate(()=>!!window.__ymcMobile),false);
  }
  await page.goto('https://music.yandex.ru');
  await page.evaluate(()=>{
    const attach=Element.prototype.attachShadow;
    Element.prototype.attachShadow=function(o){const root=attach.call(this,o);if(this.id==="ymc-player-layer")window.layer=root;return root};
    Object.defineProperties(document.querySelector('audio'),{duration:{value:180},currentTime:{value:1.75,writable:true}});
  });
  await page.evaluate(script);await page.evaluate(script);
  assert.equal(await page.locator('#ymc-player-layer').count(),1);
  await page.evaluate(()=>{
    document.querySelector('main').insertAdjacentHTML('beforeend','<section class="VibePage_words__x">ИИ</section><div class="VibePage_wheel__x">Колесо</div><div class="VibePage_vibeAnimation__x"></div><div class="MainPage_actionsBar__x"><div class="MainPageEntryPointButton_root__x">2026</div></div><div class="NavbarMobile_root__x"><nav><ol><li><a href="/search">Поиск</a></li><li><svg><use xlink:href="/icons/sprite.svg#navigationConcerts_xs"></use></svg>Концерты</li><li><a href="/collection">Коллекция</a></li></ol></nav></div>');
    window.__ymcMobile.settings({aiCards:false,waveWheel:false,waveAnimation:false,yearReview:false,dock_concerts:false,dockOrder:'collection,music,concerts,books,wave,search'});
  });
  const targets='[class*=VibePage_words],[class*=VibePage_wheel],[class*=VibePage_vibeAnimation],[class*=MainPageEntryPointButton],nav li:nth-child(2)';
  assert.deepEqual(await page.locator(targets).evaluateAll(ns=>ns.map(n=>getComputedStyle(n).display)),Array(5).fill('none'));
  assert.equal(await page.locator('nav li:last-child').evaluate(n=>getComputedStyle(n).order),'0');
  assert.equal(await page.locator('#ymc-player-layer').evaluate(n=>n.style.zIndex),'-1');
  await page.evaluate(()=>window.__ymcMobile.settings({}));
  assert.equal(await page.locator(targets).evaluateAll(ns=>ns.every(n=>getComputedStyle(n).display!=='none')),true);
  await page.evaluate(()=>{
    document.querySelector('main').insertAdjacentHTML('beforeend','<div class="VibePlayerbarTimecodeContent_trackName__x VibePlayerbarTrackName_scrollingTrackName__x" style="width:155px;height:60px"><div class="rfm-marquee-container"><div class="rfm-marquee"><div class="rfm-child"><span>Очень длинное название для проверки</span></div></div><div class="rfm-marquee">Копия</div></div></div>');
  });
  const marquee=page.locator('.rfm-marquee');
  assert.equal(await marquee.last().isVisible(),false);
  assert.equal(await page.locator('.rfm-child span').evaluate(e=>getComputedStyle(e).textOverflow),'ellipsis');
  await page.evaluate(()=>window.__ymcMobile.settings({scrollTitle:true}));
  assert.equal(await marquee.last().isVisible(),true);
  await page.evaluate(()=>window.__ymcMobile.settings({lightMode:true,scrollTitle:true}));
  assert.equal(await marquee.last().isVisible(),false);
  assert.equal(await page.locator('[class*=VibePage_vibeAnimation]').isVisible(),false);
  await page.evaluate(()=>window.__ymcMobile.settings({dockOrder:'bad',dock_search:false,dock_wave:false,dock_collection:false,dock_books:false,dock_concerts:false,dock_music:false}));
  assert.equal(await page.locator('nav li').first().isVisible(),false);
  const data=await page.evaluate(()=>window.__ymcMobile.metadata());
  assert.equal(data.duration,180);assert.equal(data.title,'Север');assert.equal(data.artist,'Тест');assert.equal(data.trackId,'12');
  await page.evaluate(()=>window.__ymcMobile.settings({smartTheme:false,background:'#124366',show_next:false}));
  assert.equal(await page.locator('button').isVisible(),false);
  assert.match(await page.evaluate(()=>getComputedStyle(window.layer.getElementById("scene")).backgroundImage),/18, 67, 102/);
  assert.equal(await page.evaluate(id=>window.__ymcMobile.words(id,{lyrics:'[00:01.00]Север близко\n[00:04.00]Следом',format:'lrc'}),data.id),true);
  await page.waitForFunction(()=>window.layer.querySelector('#lines .active'),null,{timeout:2500});
  await page.evaluate(()=>window.layer.querySelectorAll('.line')[1].click());
  assert.equal(await page.evaluate(()=>document.querySelector('audio').currentTime),4);
  await page.evaluate(()=>document.querySelector('a').textContent='Другой');
  assert.equal(await page.evaluate(id=>window.__ymcMobile.words(id,{lyrics:'устарело',format:'plain'}),data.id),false);
  await page.waitForFunction(()=>window.layer.querySelector('#lyrics').hidden,null,{timeout:2400});
  // Fake only the service boundary. The playlist, preloading and player adapter
  // use the production script, real blob URLs and Chromium's audio decoder.
  await page.evaluate(()=>{
    document.querySelector('main').insertAdjacentHTML('beforeend',`
      <div id="lost" class="CommonTrack_root__x"><span class="Meta_title__abc">ДРИПСЭТ</span></div>
      <div id="normal" class="CommonTrack_root__x" data-track-id="104427920"><span data-test-id="TRACK_TITLE">Дофамин</span></div>
      <div id="missing" class="CommonTrack_root__x" aria-disabled="true" data-track-id="111"></div>`);
    document.querySelector('#lost span').__reactFiber$test={return:{memoizedProps:{objectType:'track',objectId:43528294}}};
    class Player {
      async getFileInfo({trackId}){
        if(String(trackId)==='43528294')throw Error('missing');
        return {fileInfo:{trackId,url:'stock/'+trackId,urls:['stock/'+trackId],codec:'aac'}};
      }
      async getFileInfoBatch({trackIds}){
        return {fileInfos:trackIds.filter(id=>id!=='43528294').map(trackId=>({trackId,url:'stock/'+trackId,urls:['stock/'+trackId]}))};
      }
    }
    class Lists {
      async changePlaylistRelative(options){this.last=JSON.parse(options.diff);return {revision:42}}
    }
    window.lists=new Lists();
    const runtime=()=>({Player,Lists});runtime.m={5:()=>'/get-file-info',6:()=>'/change-relative'};
    window.webpackChunk_N_E={push:m=>m[2](runtime),at:()=>null};
    window.service=new Player();
    window.__ymcMobile.setOriginals([['104427920','local'],['43528294','local'],['33','local']]);
  });
  const marked=page.locator('[data-ymc-restored]');
  await page.waitForFunction(()=>document.querySelectorAll('[data-ymc-restored]').length===2,null,{timeout:2000});
  assert.equal(await page.locator('[data-ymc-original]').count(),0);
  assert.equal(await page.locator('#lost span').textContent(),'ДРИПСЭТ');
  await page.evaluate(()=>document.querySelector('#lost').dataset.trackId='111');
  await page.waitForFunction(()=>document.querySelectorAll('[data-ymc-restored]').length===1,null,{timeout:2000});
  await page.evaluate(()=>{
    document.querySelector('#lost').classList.add('CommonTrack_root_disabled__x');
    document.querySelector('#lost').dataset.trackId='43528294';
  });
  assert.equal(await page.locator('[data-ymc-recording]').count(),0);
  const requests=[];
  await page.route('**/.ymc-original/*',route=>{
    const id=route.request().url().split('/').pop();requests.push(id);
    if(id==='33')return route.fulfill({status:404,body:''});
    const wav=Buffer.alloc(2444);
    wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
    wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
    wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);
    wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
    return route.fulfill({body:wav,contentType:'audio/wav'});
  });
  const queue=await page.evaluate(async()=>{
    const names=['Миллион Рублей','Дофамин','ДРИПСЭТ','рагу'];
    const tracks=['159867869','104427920','43528294','157384983'].map((id,i)=>({track:{id,title:names[i],available:i!==2,durationMs:150}}));
    const r=new Response(JSON.stringify({tracks}));
    Object.defineProperty(r,'url',{value:'https://api.music.yandex.net/users/test/playlists/3'});
    const visible=(await r.json()).tracks.map(t=>t.track).filter(t=>t.available);
    const ids=visible.map(t=>t.id);
    const [batch,skip]=await Promise.all([service.getFileInfoBatch({trackIds:ids}),service.getFileInfo({trackId:'43528294'})]);
    window.batch=batch;
    return [visible.map(t=>t.title),batch.fileInfos.map(t=>t.trackId),batch.fileInfos.map(t=>t.url.startsWith('blob:')),batch.fileInfos[2]?.url===skip.fileInfo.url];
  });
  assert.deepEqual(queue,[['Миллион Рублей','Дофамин','ДРИПСЭТ','рагу'],['159867869','104427920','43528294','157384983'],[false,true,true,false],true]);
  const played=await page.evaluate(async()=>{
    const a=new Audio();a.muted=true;
    const history=[];
    for(const id of ['104427920','43528294']){
      const {fileInfo}=await service.getFileInfo({trackId:id});
      a.src=fileInfo.url;
      await new Promise((resolve,reject)=>{a.onended=resolve;a.onerror=reject;a.play().catch(reject)});
      history.push(id);
    }
    return history;
  });
  assert.deepEqual(played,['104427920','43528294']);
  assert.deepEqual(requests.sort(),['104427920','43528294']);
  assert.equal(await page.evaluate(async()=>(await service.getFileInfo({trackId:'33'})).fileInfo.url),'stock/33');
  await page.evaluate(()=>window.__ymcMobile.setOriginals([]));
  assert.equal(await marked.count(),0);

  assert.equal(await page.evaluate(()=>batch.fileInfos[1].url),'stock/104427920');
  assert.equal(await page.evaluate(async()=>(await service.getFileInfo({trackId:'104427920'})).fileInfo.url),'stock/104427920');
  await page.evaluate(()=>window.__ymcMobile.settings({enabled:false}));
  assert.equal(await page.locator('button').isVisible(),true);
  assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundImage),'none');
  assert.equal(await page.locator('[data-ymc-settings]').count(),0);
  await page.evaluate(()=>{history.pushState(null,'','/settings');document.querySelector('main').innerHTML='<h1>Настройки</h1><div class="SettingsPage_content__Test"><ul><li><button role="switch">Звук</button></li></ul></div>'});
  const item=page.locator('.SettingsPage_content__Test > ul > li:first-child [data-ymc-settings]');
  await item.waitFor({state:'visible',timeout:2500});
  assert.equal(await item.getAttribute('href'),'ymc-mobile://settings');
  await page.evaluate(()=>document.querySelector('main').innerHTML='<h1>Настройки</h1><div class="SettingsPage_content__Test"><ul><li><button role="switch">Звук</button></li></ul></div>');
  await item.waitFor({state:'visible',timeout:2500});
  assert.equal(await item.count(),1);
  await page.evaluate(()=>{history.pushState(null,'','/');document.querySelector('main h1').textContent='Моя волна'});
  await page.locator('[data-ymc-settings]').waitFor({state:'detached',timeout:2500});
  // On mobile even unavailable native lyrics have a footer slot. The player
  // clock lives on the range element itself, not its parent.
  await page.evaluate(()=>{
    document.querySelector('main').className='CommonLayout_root__x';
    document.querySelector('main').innerHTML=`
      <section class="PlayerBarMobile_root__x">
       <div class="Meta_title__abc">ДРИПСЭТ PROD. BY LEEZY</div>
       <div class="Meta_artists__abc">GONE.Fludd</div>
       <input type="range" class="PlayerBarMobile_sliderChangeTimeCode__x" max="168" value="10">
      </section>
      <div class="FullscreenPlayerMobile_root__x">
       <div class="SonataFullscreenControlsMobile_sonataButtons"><button aria-label="Pause"></button></div>
       <input type="range" class="ChangeTimecode_slider__x" value="1" max="168">
       <div class="FullscreenPlayerMobile_footerContainer__x"><button>Repeat</button><button>Audio</button>
       <button id="native" disabled><svg><use href="sprite.svg#syncLyrics_xs"></use></svg></button><button>Shuffle</button></div>
      </div>`;
    window.__ymcMobile.settings({scale:120});
  });
  const api=await page.evaluate(()=>window.__ymcMobile.metadata());
  assert.equal(api.title,'ДРИПСЭТ');assert.equal(api.duration,168);
  assert.equal(await page.locator('#native').isVisible(),false);
  assert.equal(await page.locator('[class*=footerContainer] [data-ymc-words]').count(),1);
  assert.equal(await page.locator('[class*=sonataButtons] [data-ymc-words]').count(),0);
  assert.equal(await page.locator('main').evaluate(n=>getComputedStyle(n).zoom),'1');
  assert.equal(await page.locator('section').evaluate(n=>getComputedStyle(n).overflow),'hidden');
  await page.evaluate(id=>window.__ymcMobile.words(id,{format:'lrc',lyrics:'[00:00.00]<00:00.00>Длинный <00:02.00>звук<00:04.00>\n[00:06.00]Следом'}),api.id);
  const fill=()=>page.evaluate(()=>parseFloat(window.layer.querySelector('#lines .active')?.style.getPropertyValue('--fill')));
  await page.waitForFunction(()=>window.layer.querySelector('.active')?.textContent==='Длинный');
  const first=await fill();
  await page.waitForTimeout(100);
  assert.ok(await fill()>first);
  await page.evaluate(()=>document.querySelector('.ChangeTimecode_slider__x').value=3);
  await page.waitForFunction(()=>window.layer.querySelector('.active')?.textContent==='звук');
  await page.evaluate(()=>{window.__ymcMobile.closeWords();window.__ymcMobile.settings({enabled:false})});
  assert.equal(await page.locator('#native').isVisible(),true);
  assert.equal(await page.locator('[data-ymc-words]').count(),0);
  await page.evaluate(()=>{
    const main=document.querySelector('main');main.className='VibePage_root__x';
    main.innerHTML='<div class="VibePage_meta__x"><div class="VibePage_entityMetaBody__x"></div><button aria-label="Previous song"></button><button aria-label="Next song"></button><input type="range"></div>';
    window.actions=[];
    main.querySelectorAll('button').forEach(n=>n.onclick=()=>actions.push(n.ariaLabel));
    window.__ymcMobile.settings({waveAnimation:false,spectrum:'bars'});
    for(const [target,dx,dy] of [['div',-100,10],['div',65,-4],['div',4,-200],['input',-120,0],['div',7,0]]){
      const el=main.querySelector(target);
      for(const type of ['pointerdown','pointermove','pointerup'])el.dispatchEvent(new PointerEvent(type,{
        bubbles:true,pointerType:'touch',pointerId:5,isPrimary:true,clientX:200+(type==='pointerdown'?0:dx),clientY:200+(type==='pointerdown'?0:dy)}));
    }
  });
  assert.deepEqual(await page.evaluate(()=>actions),['Next song','Previous song']);
  await page.waitForFunction(()=>{const c=window.layer.querySelector('canvas');return !c.hidden&&c.width>0&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x)});
  await page.evaluate(()=>window.__ymcMobile.settings({spectrum:'off'}));
  assert.equal(await page.evaluate(()=>window.layer.querySelector('canvas').hidden),true);
  // The site creates the search card, artist page, queue and playlist controls.
  // Local IDs have no corresponding online playlist row.
  const native=await page.evaluate(async()=>{
    const id='600000001000049',artist={id:5330511,name:'FACE'};
    const raw=JSON.stringify({sources:[{albums:{2000000004:{title:'SLIME',artists:[artist],volumes:[[id]]}},
      tracks:{[id]:{title:'СПАСАТЕЛЬНЫЙ КРУГ',artists:[artist],durationMs:153000}},
      artistsInsertions:{5330511:{tracks:[{releaseId:id,index:0}]}}}]});
    window.__ymcMobile.setOriginals([[id,'local',153000]],raw);
    const api=async(path,result)=>{
      const r=new Response(JSON.stringify(result));
      Object.defineProperty(r,'url',{value:'https://api.music.yandex.ru/'+path});
      return r.json();
    };
    const search=await api('search/instant/mixed?text=face&type=track,artist,album',{results:[],filters:[]});
    const exact=await api('search/instant/mixed?text=face+спасательный+круг&filter=track',{results:[]});
    const tracks=await api('artists/5330511/tracks',{pager:{page:0,total:0}});
    const batch=await (await fetch('https://api.music.yandex.ru/tracks/v2/tracks/get-batch',{
      method:'POST',body:JSON.stringify({trackIds:[id]})})).json();
    const song=await service.getFileInfo({trackId:id});
    const edit=op=>lists.changePlaylistRelative({userId:8,playlistKind:3,revision:7,diff:JSON.stringify([op])});
    const playlist=()=>api('users/8/playlists/3?richTracks=true',{uid:8,kind:3,tracks:[{id:7}],trackCount:1});
    await edit({op:'insert',at:0,tracks:[{id}]});
    const list=await playlist(),sent=!!lists.last;
    await edit({op:'delete',from:1,to:2});
    const offset=lists.last[0].from;
    await edit({op:'delete',from:0,to:1});
    return [search.results.some(t=>t.artist?.id===artist.id),String(exact.results[0].track.id),tracks.tracks[0].title,
      batch.result.tracks[0].album.title,song.fileInfo.url.startsWith('blob:'),list.tracks[0].track.title,sent,offset,(await playlist()).trackCount];
  });
  assert.deepEqual(native,[true,'600000001000049','СПАСАТЕЛЬНЫЙ КРУГ','SLIME',true,'СПАСАТЕЛЬНЫЙ КРУГ',false,0,1]);
  await page.evaluate(()=>window.__ymcMobile.setOriginals([]));
  // Mobile WebView can expose only a play button on the miniature player.
  const real=await page.evaluate(async()=>{
    const main=document.querySelector('main');
    main.className='CommonLayout_root__x';
    main.innerHTML=`<section class="CommonLayout_compositePlayerBar__x" style="background:red">
      <section class="PlayerBarMobile_root__x"><div class="PlayerBarMobile_infoCard__x">Song</div></section>
      </section><div class="PlaylistPage_root__x">
       <div class="PageHeaderBase_coverCell__x"><div class="PageHeaderPlaylistCover_root__x"></div></div>
       <div class="SearchPlaylistInput_root__x">Search</div><div class="PlaylistPageFilters_staticFilters__x">Filter</div>
      </div>`;
    const mini=main.querySelector('[class*=infoCard]');
    const playback=[];
    mini.onclick=()=>{
      const panel=document.createElement('div');panel.className='FullscreenPlayerMobile_root__x';
      panel.innerHTML='<header class="FullscreenPlayerMobile_header__x"><button>Close</button></header><button aria-label="Next song"></button>';
      panel.querySelector('button').onclick=()=>panel.remove();
      panel.lastChild.onclick=()=>playback.push('next');
      main.append(panel);
    };
    window.__ymcMobile.settings({radius:31,search:false,filters:false,playlistRadius:22,header:131,barBackdrop:false});
    function slide(el,x,to){
      for(const type of ['pointerdown','pointermove','pointerup'])el.dispatchEvent(new PointerEvent(type,{
        bubbles:true,pointerType:'touch',pointerId:6,isPrimary:true,clientX:type==='pointerdown'?x:to,clientY:100}));
    }
    slide(mini,240,40);
    await new Promise(resolve=>setTimeout(resolve,450));
    const css=key=>getComputedStyle(main.querySelector('[class*="'+key+'"]'));
    const output=[playback.length,!!main.querySelector('header'),css('compositePlayerBar').backgroundColor,
      css('PlayerBarMobile_root').borderRadius,css('SearchPlaylistInput_root').display,css('PlaylistPageFilters').display,
      css('PageHeaderPlaylistCover_root').borderRadius,css('PageHeaderBase_coverCell').height];
    window.__ymcMobile.settings({barBackdrop:true});
    output.push(css('compositePlayerBar').backgroundColor,css('SearchPlaylistInput_root').display);
    main.innerHTML='<div class="VibePlayerbarTimecodeContent_root__x VibePlayerBar_root__x" style="width:300px;height:56px"><input type="range" min="0" max="200"></div>';
    const rail=main.firstChild;
    const input=rail.firstChild;
    Object.defineProperty(navigator.mediaSession,'metadata',{writable:true,configurable:true,value:null});
    slide(rail,64,rail.getBoundingClientRect().left+225);
    output.push(input.valueAsNumber);
    delete navigator.mediaSession.metadata;
    return output;
  });
  assert.deepEqual(real,[1,false,'rgba(0, 0, 0, 0)','31px','none','none','22px','131px','rgb(255, 0, 0)','block',150]);
  // The preview comes from the live queue, even when its order differs
  // from the visible list. A cancelled drag must not advance playback.
  const neighbor=await page.evaluate(async()=>{
    const main=document.querySelector('main');
    main.className='VibePage_root__x';
    main.innerHTML='<div class="VibePage_meta__x"><div class="VibePage_entityMetaBody__x"></div><div class="VibePlayerBar_progress__x" style="height:46px">Now</div><button aria-label="Next song"></button></div>';
    const scope=main.firstChild;
    const queueState={currentEntity:{value:{}},nextEntity:{value:{entity:{entityData:{meta:{title:'СПАСАТЕЛЬНЫЙ КРУГ',artists:[{name:'FACE'}]}}}}}};
    scope.__reactFiber$test={dependencies:{firstContext:{memoizedValue:{playbackController:{activePlayback:{value:{state:{queueState}}}}}}}};
    window.__ymcMobile.settings({lightMode:false});
    const pointer=(type,x)=>scope.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:8,isPrimary:true,clientX:x,clientY:100}));
    pointer('pointerdown',300);pointer('pointermove',36);
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const label=document.querySelector('[data-ymc-neighbor]')?.textContent;
    pointer('pointercancel',36);
    return [label,!!document.querySelector('[data-ymc-neighbor]'),scope.children[1].style.translate];
  });
  assert.deepEqual(neighbor,['СПАСАТЕЛЬНЫЙ КРУГFACE',false,'']);
  // The site can publish a blank cover and then an undecodable image
  // between two valid media session updates. Keep the last good palette.
  await page.route('https://avatars.yandex.net/**',route=>{
    if(route.request().url().endsWith('/error'))return route.abort();
    return route.fulfill({contentType:'image/svg+xml',headers:{'Access-Control-Allow-Origin':'*'},
      body:'<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><rect width="48" height="48" fill="#dd2244"/></svg>'});
  });
  const start=await page.evaluate(()=>{
    navigator.mediaSession.metadata=new MediaMetadata({title:'One',artist:'Test',artwork:[{src:'https://avatars.yandex.net/art'}]});
    window.__ymcMobile.settings({smartTheme:true,strength:100});
    return document.documentElement.style.getPropertyValue('--ymc-start');
  });
  await page.waitForFunction(old=>document.documentElement.style.getPropertyValue('--ymc-start')!==old,start,{timeout:3500});
  const stable=await page.evaluate(()=>{
    navigator.mediaSession.metadata=null;
    return document.documentElement.style.getPropertyValue('--ymc-start');
  });
  await page.waitForTimeout(1700);
  assert.equal(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--ymc-start')),stable);
  await page.evaluate(()=>{navigator.mediaSession.metadata=new MediaMetadata({title:'Two',artist:'Test',artwork:[{src:'https://avatars.yandex.net/error'}]})});
  await page.waitForTimeout(900);
  assert.equal(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--ymc-start')),stable);
  // Navigation belongs to the shell even when visual customization is off.
  const gestures=await page.evaluate(async()=>{
    const main=document.querySelector('main');
    main.innerHTML=`
      <div class="MainPage_actionsBar__x"><div class="UserProfile_root__x"></div></div>
      <div class="PlayerBarMobile_root__x"><div class="PlayerBarMobile_infoCard__x"></div><div id="progress"></div></div>
      <div class="FullscreenPlayerMobile_root__x" role="dialog">
        <div class="FullscreenPlayerMobile_header__x"><button aria-label="Close"></button><button aria-label="Playback queue"></button></div>
        <div class="PlayQueue_root__x">Queue</div>
        <div class="FullscreenPlayerMobileContent_coverWrapper__x">Cover</div>
      </div>
      <div class="WheelMobile_root__x"></div>`;
    const wheel=main.lastElementChild;
    for(let i=0;i<15;i++){
      const el=document.createElement('div');
      el.className='swiper-slide';el.textContent=String(i%5);wheel.append(el);
    }
    let ticks=0;
    window.ymcWheelFeedback={postMessage(value){if(value==='tick')ticks++}};
    wheel.swiper={initialized:true,params:{virtualTranslate:true},activeIndex:9,slides:wheel.children,
      slideTo(i){this.activeIndex=i}};
    const api=window.__ymcMobile;
    api.settings({enabled:false,lightMode:true});
    api.settings({enabled:false,lightMode:true});
    const results=[main.querySelectorAll('[data-ymc-home]').length,main.querySelector('[data-ymc-home]').href];
    const panel=main.querySelector('[role=dialog]');
    const cover=panel.lastElementChild;
    panel.querySelector('[aria-label="Close"]').onclick=()=>panel.hidden=true;
    panel.querySelector('[aria-label="Playback queue"]').onclick=()=>panel.querySelector('[class*=PlayQueue]').remove();
    main.querySelector('[class*=infoCard]').onclick=()=>panel.hidden=false;
    results.push(api.navigateBack(),api.navigateBack(),api.navigateBack());
    function drag(el,dx,dy,cancel=false){
      for(const type of ['pointerdown','pointermove',cancel?'pointercancel':'pointerup']){
        el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:13,isPrimary:true,
          clientX:200+(type==='pointerdown'?0:dx),clientY:300+(type==='pointerdown'?0:dy)}));
      }
    }
    drag(main.querySelector('#progress'),0,-200);
    results.push(panel.hidden);
    drag(cover,0,180,true);
    results.push(panel.hidden);
    drag(cover,0,180);
    results.push(panel.hidden);
    drag(wheel,-innerWidth*.4,0,true);
    await new Promise(resolve=>setTimeout(resolve,300));
    results.push(wheel.swiper.activeIndex,ticks);
    drag(wheel,innerWidth*.4,0,true);
    await new Promise(resolve=>setTimeout(resolve,300));
    results.push(wheel.swiper.activeIndex,ticks);
    return results;
  });
  assert.deepEqual(gestures,[1,'ymc-mobile://settings','queue','player',false,false,false,true,5,1,9,2]);
  // The Android presentation must yield to service dialogs and work without a theme.
  const presentation=await page.evaluate(()=>{
    const api=window.__ymcMobile;
    const main=document.querySelector('main');
    main.className='VibePage_root__x';
    main.innerHTML=`
      <div class="VibePlayerBar_root__x">
        <button aria-label="Playback"></button><button aria-label="Next song"></button>
        <button aria-label="Like" aria-pressed="true"></button>
        <div class="VibePlayerbarTrackName_trackNameText__x"><span class="VibePlayerbarMeta_artists__x">Artist —</span>Title</div>
        <input type="range" max="166" value="38">
        <div class="VibePage_albumCover__x"><img alt=""></div>
      </div>
      <div class="WheelMobile_root__x"></div>`;
    navigator.mediaSession.metadata=null;
    let clicks=0;
    main.querySelector('img').onclick=()=>clicks++;
    for(let i=0;i<15;i++)main.lastElementChild.insertAdjacentHTML('beforeend',
      '<div class="WheelMobile_slide__x"><div class="WheelItem_root__x">Station '+i%5+'</div></div>');
    const state=api.nativeSnapshot();
    const results=[state.full,state.title,state.artist,state.duration,state.elapsed,state.liked,
      state.stations.length,state.theme,api.nativeCommand('open'),clicks];
    api.settings({enabled:true,smartTheme:false,uiFont:'serif',radius:8,panel:'#242639',accent:'#62F5D0'});
    const style=api.nativeSnapshot().theme;
    results.push(style.uiFont,style.radius,style.panel,style.accent);
    api.settings({enabled:false});
    main.insertAdjacentHTML('beforeend','<section role="dialog">Account</section>');
    results.push(api.nativeSnapshot());
    main.lastElementChild.remove();
    main.insertAdjacentHTML('beforeend',`
      <div role="dialog" class="FullscreenPlayerMobile_root__x">
        <div class="FullscreenPlayerMobile_header__x"><button aria-label="Close"></button></div>
        <button aria-label="Pause"></button><div class="Meta_title__x">Title</div>
        <div class="Meta_artists__x">Artist</div>
      </div>`);
    const playing=api.nativeSnapshot();
    results.push(playing.full,playing.playing,playing.title);
    main.lastElementChild.insertAdjacentHTML('beforeend','<div class="PlayQueue_root__x">Queue</div>');
    results.push(api.nativeSnapshot(),api.nativeLines({format:'lrc',lyrics:'[00:02.00]First\n[00:05.00]Second'}));
    return results;
  });
  assert.deepEqual(presentation,[false,'Title','Artist',166,38,true,5,null,true,1,
    'serif',8,'#242639','#62F5D0',null,true,true,'Title',null,[[2,'First'],[5,'Second']]]);
  assert.deepEqual(errors,[]);
  console.log('OK: origins, single mount, live theme, metadata, lyrics, seek, track change, reset');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
