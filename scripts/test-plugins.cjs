// Run after build-local-plugins.sh. All HTTP requests are intercepted in Chromium.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const os = require('node:os');
const { chromium } = require('playwright');
const { unpack } = require('../shared/plugins.cjs');
const dir = path.resolve(__dirname, process.env.YMC_TEST_PLUGIN_DIR || '../dist/plugins-local');
const read = file => fs.readFileSync(file, 'utf8');
const fixture = { sources: [{
  tracksStorages: [{ tracks: { 10:'https://test.invalid/song', 11:'https://test.invalid/song',
    12:'https://test.invalid/missing', 15:'https://test.invalid/song', 13:'https://test.invalid/song', 600000001000001:'https://test.invalid/slow' } }],
  albums: { 43:{title:'Полюс',artists:[{id:9,name:'Архивист'}],volumes:[[600000001000001]]}, 42:{ title:'Архив', artists:[{id:7,name:'Тест'}], volumes:[[11,14]] } },
  tracks: { 600000001000001:{title:'Северный свет',artists:[{id:9,name:'Архивист'}],durationMs:5000}, 10:{title:'Версия', __fckCensor:{lyrics:'https://test.invalid/original.lrc'}},
    11:{title:'Восстановлен', artists:[{id:7,name:'Тест'}]}, 14:{title:'Нет файла'} }
}] };
function wav() {
  const b = Buffer.alloc(80044);
  b.write('RIFF'); b.writeUInt32LE(b.length-8,4); b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16); b.writeUInt16LE(1,20); b.writeUInt16LE(1,22);
  b.writeUInt32LE(8000,24); b.writeUInt32LE(16000,28); b.writeUInt16LE(2,32);
  b.writeUInt16LE(16,34); b.write('data',36); b.writeUInt32LE(b.length-44,40);
  for (let n=44;n<b.length;n+=2) b.writeInt16LE(Math.round(400*Math.sin(n/8)),n);
  return b;
}
async function check(browser, platform, tmp) {
  const windows = platform === 'win32';
  const base = windows ? dir+'/windows' : dir+'/mac/YMusic Customizer.app/Contents/Resources';
  const catalog = windows ? tmp+'/YandexMusic/ymc-plugins/catalog' : tmp+'/catalog';
  const packageName = '/fckcensor.ymcp';
  fs.mkdirSync(catalog,{recursive:true});
  const raw = read((windows ? base : dir)+'/catalog'+packageName);
  const pkg = JSON.parse(raw);
  const verify = value => unpack(Buffer.from(JSON.stringify(value)), 'fckcensor', read(dir+'/catalog/public.pem'));
  assert.throws(()=>verify({...pkg, signature:'AAAA'}),/Подпись/);
  assert.throws(()=>verify({...pkg, source:pkg.source+' '}),/Контрольная сумма/);
  fs.writeFileSync(catalog+packageName,raw);
  fs.writeFileSync(catalog+'/list_v2.json', JSON.stringify(fixture));
  const code = read(base+(windows ? '/scripts/update.cjs' : '/update.cjs'))
    .replace(JSON.stringify(path.join(dir,'catalog')),JSON.stringify(catalog));
  const handlers = {}, mod = {exports:{}};
  vm.runInNewContext(code,{require,module:mod,Buffer,URL,AbortController,AbortSignal,console,
    process:{platform,env:{APPDATA:tmp},arch:'arm64'},setTimeout,clearTimeout});
  mod.exports.attachUpdater({getPath:()=>tmp, once(){}},{handle:(n,f)=>handlers[n]=f},e=>e.trusted);
  assert.equal(handlers['ymc:update:check']().available,false);
  const page = await browser.newPage({viewport:{width:1250,height:950}});
  page.setDefaultTimeout(4800);
  const errors = [];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{if(m.text().includes('F_ckCensor')) console.log(m.text())});
  const frame = {executeJavaScript:code=>page.evaluate(code)};
  const event = {senderFrame:frame,sender:{mainFrame:frame},trusted:true};
  const ipc = handlers['ymc:plugin'];
  assert.match((await ipc({...event,trusted:false},'install','fckcensor')).error,/доступа/);
  await page.exposeFunction('invokePlugin',(action,id)=>ipc(event,action,id));
  await page.addInitScript(windows=>{
    window[windows?'ymMods':'ymcMac']={plugin:(...args)=>window.invokePlugin(...args)};
    if(windows) Object.defineProperty(navigator,'platform',{value:'Win32'});
    class Resource {
      async getFileInfo({trackId}) {
        if (trackId==='11') throw Error('Deleted');
        return {fileInfo:{trackId,url:'stock',urls:['stock'],key:'stock'}};
      }
      async getFileInfoBatch({trackIds}) {
        return {downloadInfos:trackIds.split(',').map(trackId=>({trackId,url:'stock',urls:['stock']}))};
      }
    }
    class Local {
      async getFileInfoBatch(params){
        if(params.trackIds.includes('60000000')) throw Error('local ID sent to native queue');
        return window.player.getFileInfoBatch(params);
      }
      localFileInfoProvider={isTrackDownloaded:async()=>true};
      async getFileInfo(params) {
        if(await this.localFileInfoProvider.isTrackDownloaded(params.trackId)) return {fileInfo:{url:'offline'}};
        return window.player.getFileInfo(params);
      }
    }
    class Radio {
      n=0;
      batch(params) {
        this.last=params;
        return {radioSessionId:'personal',batchId:String(++this.n),sequence:Array.from({length:3},(_,i)=>({
          track:{id:100+3*this.n+i,title:'Трек '+i,artists:[{id:params.artist || 9}]}
        }))};
      }
      async sessionNew(params){return this.batch(params)}
      async sessionTracks(params){return this.batch(params)}
      async sessionFeedback(params){this.sent=params}
      async sessionsFeedbacks(params){this.group=params}
    }
    window.radio=new Radio();
    class Playlists {
      async changePlaylistRelative(options){this.last=JSON.parse(options.diff);return {revision:42}}
    }
    window.lists=new Playlists();
    window.editList=op=>lists.changePlaylistRelative({userId:8,playlistKind:3,revision:7,diff:JSON.stringify([op])});
    const runtime=id=>id==='1'?{Resource}:id==='3'?{Radio}:id==='4'?{Playlists}:{Local};
    runtime.m={1:function(){return 'get-file-info'},2:function(){return 'localFileInfoProvider'},3:function(){return 'rotor/session/new'},4:function(){return 'change-relative'}};
    window.webpackChunk_N_E={push(x){x[2](runtime)},at(){}};
    window.player=new Resource();
    window.localPlayer=new Local();
    window.api=async suffix=>(await (await fetch('https://api.music.yandex.net/'+suffix)).json()).result;
  }, windows);
  const renderer = read(base+(windows?'/mod':'')+'/ymusic-customizer.js');
  const demo = read(path.resolve(__dirname,windows?'../windows/demo.html':'../macos/demo.html'));
  const cover='raw.githubusercontent.com/fcensor-data/FkCensorData/refs/heads/main/covers/15.jpg';
  let reads=0;
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    const headers={'access-control-allow-origin':'*'};
    if (url.href==='https://'+cover) {
      reads++;
      return route.fulfill({headers,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><rect width="48" height="48" fill="#ec3856"/></svg>'});
    }
    if (url.hostname==='api.music.yandex.ru' && url.pathname==='/playlist/sparse') {
      const track=url.searchParams.has('first') ?
        {id:15,title:'Север',artists:[{id:7,name:'Тест'}],durationMs:120000,albums:[{id:44,title:'Снег',coverUri:cover}],available:false} :
        {id:15,title:'Без названия',albums:[],artists:[],available:false};
      return route.fulfill({headers,json:{result:{uid:8,kind:55,tracks:[{id:15,track}]}}});
    }
    if(url.hostname==='test.invalid'){
      if(url.pathname==='/') return route.fulfill({contentType:'text/html; charset=utf-8',body:demo});
      if(url.pathname==='/mod/ymusic-customizer.js') return route.fulfill({contentType:'text/javascript',body:renderer});
      if(url.pathname==='/slow') return new Promise(resolve=>setTimeout(resolve,300)).then(()=>route.fulfill({contentType:'audio/wav',body:wav()}));
      if(url.pathname==='/song') return route.fulfill({contentType:'audio/wav',body:wav()});
      if(url.pathname==='/original.lrc') return route.fulfill({body:'[00:00.20]Оригинальная строка\n[00:02.30]Вторая строка'});
    }
    if(url.hostname==='api.music.yandex.net'){
      if(url.pathname==='/playlist/test') return route.fulfill({headers,json:{result:{uid:8,kind:3,tracks:[{id:7}],trackCount:1}}});
      if(url.pathname==='/artists/999/similar') return route.fulfill({headers,json:{result:{similarArtists:[{id:9}]}}});
      if(url.pathname==='/search/instant/mixed') return route.fulfill({headers,json:{result:{
        results:[{type:'track',track:{id:99,title:'Обычный'}}],filters:[]}}});
      if(url.pathname.includes('direct-albums')) return route.fulfill({headers,json:{result:{albums:[]}}});
      if(url.pathname==='/tracks/v2/tracks/get-batch') return route.fulfill({headers:{...headers,'access-control-allow-methods':'PUT','access-control-allow-headers':'content-type'},json:{result:{tracks:[],errors:[{id:"600000001000001:43"},{id:"77"}]}}});
      if(url.pathname==='/tracks') return route.fulfill({headers,json:{result:url.searchParams.get('track-ids')==='10' ?
        [{id:10,title:'Версия',available:true,durationMs:5000}]:[]}});
    }
    if(route.request().method()==='OPTIONS') return route.fulfill({headers:{...headers,'access-control-allow-headers':'x-yandex-music-without-invocation-info'},status:204});
    return route.fulfill({headers,status:404});
  });
  const button = name=>page.locator('[data-plugin-action="'+name+'"]');
  const click = name=>button(name).click();
  const status=page.locator('#ymc-plugin-fckcensor [data-status]');
  const open = async()=>{
    await page.goto('https://test.invalid/');
    await page.waitForFunction(()=>window.YMusicCustomizer);
    await page.evaluate(()=>YMusicCustomizer.open());
    await page.locator('[data-tab="plugins"]').click();
  };
  const song = id=>page.evaluate(async trackId=>(await player.getFileInfo({trackId})).fileInfo.url,String(id));
  const batch = ()=>page.evaluate(async ()=>(await player.getFileInfoBatch({trackIds:'10,11,12'})).downloadInfos.map(f=>f.url));
  const toggle = name=>page.locator('#fckcensor-'+name).evaluate(el=>el.click());
  const releases = ()=>page.evaluate(async ()=>(await api('artists/7/direct-albums')).albums);
  const waveTitle='[data-test-id="VIBE_PLAYERBAR_TRACK_NAME"]';
  const assertTitle = async (marked,selector='.CommonTrack_root__test [data-test-id="TRACK_TITLE"]')=>{
    const title = page.locator(selector);
    await page.waitForFunction(({selector,marked})=>{
      const node=document.querySelector(selector);
      return node && getComputedStyle(node,'::after').content.includes('*')===marked;
    },{selector,marked});
    const state=await title.evaluate(el=>{
      const css=getComputedStyle(el);
      return {text:el.textContent,opacity:css.opacity,width:el.getBoundingClientRect().width,clip:css.clipPath};
    });
    assert.equal(state.text,'Версия');
    assert(Number(state.opacity)>0 && state.width>1 && state.clip==='none',JSON.stringify(state));
  };
  const menu = async()=>{
    await page.evaluate(async ()=>{
      await api('tracks?track-ids=10');
      document.body.insertAdjacentHTML('beforeend','<div class="CommonTrack_root__test"><a data-test-id="TRACK_TITLE" href="/album/track?trackId=10">Версия</a><button id="openMenu"></button></div><div aria-labelledby="openMenu" data-test-id="TRACK_CONTEXT_MENU"><button role="menuitem">X</button></div>');
    });
    await page.waitForSelector('[data-ymc-version="10"]',{state:'attached'});
  };
  try {
    await open();
    await page.locator('[data-pane=plugins] #ymc-mornye-info').click();
    assert(await page.locator('#ymc-mornye-description').isVisible());
    await page.locator('#ymc-mornye-info').click();
    assert.equal(await page.evaluate(()=>YMusicCustomizer.getTheme().lyricAttribution),false);
    assert.equal(await page.evaluate(()=>YMusicCustomizer.getTheme().lyricSources.split(',')[0]),'replacement');
    await click('install');
    await click('settings');
    await status.filter({hasText:'База обновлена'}).waitFor();
    assert.deepEqual(await page.locator('#ymc-plugin-fckcensor input').evaluateAll(nodes=>nodes.map(n=>n.checked)),[true,true,true,false,true,true]);
    await click('info');
    assert.equal(await page.locator('#ymc-plugin-fckcensor [data-info] a').count(),2);
    await click('info');
    await click('update');
    const search=(text,filter='top',pageIndex=0)=>page.evaluate(async ([text,filter,i])=>
      (await api('search/instant/mixed?type=track&type=album&type=artist&text='+encodeURIComponent(text)+'&filter='+filter+'&page='+i)).results,
      [text,filter,pageIndex]);
    const local=600000001000001;
    assert.equal((await search('Нет файла','track'))[1].track.available,false);
    assert.equal((await search('АРХИВИСТ','artist'))[1].artist.id,9);
    assert.equal((await search('Архивист','album'))[1].album.id,43);
    assert.equal((await search('северный-свет','track'))[1].track.id,local);
    assert.equal((await search('архивист')).length,4);
    assert.equal((await search('архивист','track',1)).length,1);
    assert.equal((await page.evaluate(()=>api('artists/9/tracks'))).tracks[0].id,local);
    assert.deepEqual(await page.evaluate(()=>api('artists/9/track-ids')),[String(local)]);
    assert.equal((await page.evaluate(()=>api('artists/9/skeletons/main'))).title,'Архивист');
    assert.equal(await page.evaluate(async()=>{
      const res=await fetch('https://api.music.yandex.net/artists/9/tracks',{headers:{'x-yandex-music-without-invocation-info':'1'}});
      return (await res.json()).pager.total;
    }),1);
    assert.equal((await page.evaluate(()=>api('tracks/v2/tracks/600000001000001'))).title,'Северный свет');
    assert.equal(await page.evaluate(async()=>{
      const body=new FormData();
      body.append('trackIds','600000001000001:43');
      const req=new Request('https://api.music.yandex.net/tracks',{method:'POST',body});
      return (await (await fetch(req)).json()).result[0]?.id;
    }),local);
    assert.deepEqual(await page.evaluate(async id=>{
      const response=await fetch('https://api.music.yandex.net/tracks/v2/tracks/get-batch',{
        method:'PUT',body:JSON.stringify({trackIds:[id+':43','77']})});
      const {tracks,errors}=(await response.json()).result;
      return [tracks[0].id,tracks[0].playable,tracks[0].album.id,errors.map(e=>e.id)];
    },local),[String(local),true,43,['77']]);
    const playlist=await page.evaluate(async id=>{
      const added=await editList({op:'insert',at:0,tracks:[{id}]});
      const data=await api('playlist/test?richTracks=true');
      return [added.revision,lists.last,data.tracks[0].track.title,data.trackCount];
    },local);
    assert.deepEqual(playlist,[7,undefined,'Северный свет',2]);
    await toggle('search');
    assert.equal((await search('архивист')).length,1);
    await toggle('search');
    const station=opts=>page.evaluate(async opts=>{
      await radio.sessionNew({seeds:['user:onyourwave'],...opts});
      return (await radio.sessionTracks({radioSessionId:'personal',artist:opts.artist})).sequence.length;
    },opts);
    assert.equal(await station({seeds:['artist:9']}),3);
    assert.equal(await station({artist:999}),3);
    assert.equal(await station({allowExplicit:false}),3);
    await toggle('wave');
    assert.equal(await station({}),3);
    await toggle('wave');
    await page.evaluate(()=>api('artists/999/similar'));
    assert.equal(await station({artist:999}),3); // Slow audio must not block native results.
    assert.match(await song(local),/^blob:/);
    const preload=await page.evaluate(async id=>(await localPlayer.getFileInfoBatch({trackIds:'21,'+id+',22'})).downloadInfos,local);
    assert.deepEqual(preload.map(x=>x.trackId),['21',String(local),'22']);
    assert.match(preload[1].url,/^blob:/);
    const mixed=await page.evaluate(async id=>{
      const radioSessionId='personal';
      const {sequence}=await radio.sessionTracks({radioSessionId,artist:999});
      const feedback={event:{type:'dislike',trackId:id+':43'}};
      await radio.sessionFeedback({radioSessionId,feedback});
      await radio.sessionsFeedbacks({sessions:[{radioSessionId,feedbacks:[feedback,{event:{type:'skip',trackId:'145'}}]}]});
      await radio.sessionTracks({radioSessionId,queue:['145',String(id)]});
      return {ids:sequence.map(s=>s.track.id),sent:!!radio.sent,group:radio.group.sessions[0].feedbacks.length,
        queue:radio.last.queue,taste:JSON.parse(localStorage.getItem('ymc:plugins:fckcensor:wave'))};
    },local);
    const first=mixed.ids[0];
    assert.deepEqual(mixed.ids,[first,first+1,local,first+2]);
    assert.deepEqual(mixed.queue,['145']);
    assert.equal(mixed.sent,false);
    assert.equal(mixed.group,1);
    assert.deepEqual(mixed.taste.blocked,[String(local)]);
    assert.equal((await releases())[0].id,42);
    const album = await page.evaluate(()=>api('albums/42/with-tracks'));
    assert.equal(album.volumes[0][0].title,'Восстановлен');
    assert.equal(album.volumes[0][1].available,false);
    assert.match(await song(11),/^blob:/);
    assert.equal(await song(12),'stock');
    assert.equal(await page.evaluate(async ()=>(await localPlayer.getFileInfo({trackId:'13'})).fileInfo.url),'offline');
    await toggle('downloads');
    assert.match(await page.evaluate(async ()=>(await localPlayer.getFileInfo({trackId:'13'})).fileInfo.url),/^blob:/);
    await toggle('downloads');
    await toggle('restore');
    assert.equal((await releases()).length,0);
    assert.match(await song(10),/^blob:/);
    await toggle('restore');
    await toggle('replace');
    assert.equal(await song(10),'stock');
    assert.match(await song(11),/^blob:/);
    await toggle('replace');
    await menu();
    await assertTitle(true);
    await toggle('enabled');
    await assertTitle(false);
    await toggle('enabled');
    await assertTitle(true);
    assert.equal(await page.locator('[data-ymc-version]').textContent(),'Играть штатную версию');
    await page.evaluate(async()=>{window.preloaded=(await player.getFileInfoBatch({trackIds:'10'})).downloadInfos[0];});
    await page.locator('[data-ymc-version]').evaluate(e=>e.click());
    assert.equal(await page.evaluate(()=>preloaded.url),'stock');
    assert.equal(await song(10),'stock');
    assert.equal((await batch())[0],'stock');
    const sparse=first=>page.evaluate(async first=>{
      const response=await fetch('https://api.music.yandex.ru/playlist/sparse'+(first?'?first':''));
      const {track}=(await response.json()).result.tracks[0];
      return [track.title,track.artists[0]?.name,track.coverUri,track.albums[0]?.id];
    },first);
    assert.deepEqual(await sparse(true),['Север','Тест',cover,44]);
    await page.waitForTimeout(800);
    await open();
    await click('settings');
    await status.filter({hasText:'База обновлена'}).waitFor();
    assert.equal(await song(10),'stock');
    assert.deepEqual(await sparse(false),['Север','Тест',cover,44]);
    await page.evaluate(()=>{
      navigator.mediaSession.metadata=new MediaMetadata({title:'Север',artist:'Тест'});
      document.querySelector('.PlayerBarDesktop_root__demo').insertAdjacentHTML('beforeend','<a id="sparse-title" href="/track/15">Север</a>');
      YMusicCustomizer.update({smartTheme:true,smartTransition:400});
    });
    await page.waitForFunction(()=>document.querySelector('#ymusic-customizer-root').shadowRoot
      .querySelector('#ymc-smart-status').textContent.includes('Используется палитра обложки «Север»'));
    assert(reads>0);
    await page.evaluate(()=>{
      YMusicCustomizer.update({smartTheme:false});
      document.querySelector('#sparse-title').remove();
      navigator.mediaSession.metadata=null;
    });
    assert.deepEqual(await page.evaluate(async()=>{
      const count=(await api('playlist/test')).tracks.length;
      await editList({op:'delete',from:1,to:2});
      await editList({op:'delete',from:0,to:1});
      return [count,lists.last,(await api('playlist/test')).tracks.length];
    }),[2,[{op:'delete',from:0,to:1}],1]);
    assert.equal(await station({}),3); // Persisted dislike excludes the local track.
    await menu();
    assert.equal(await page.locator('[data-ymc-version]').textContent(),'Вернуть автоматический выбор');
    await page.locator('[data-ymc-version]').evaluate(e=>e.click());
    const [normal,restored,broken]=await batch();
    assert.match(normal,/^blob:/);
    assert.match(restored,/^blob:/);
    assert.equal(broken,'stock');
    await page.locator('[data-ymc-version]').evaluate(e=>e.click());
    await page.evaluate(()=>YMusicCustomizer.open());
    await page.locator('[data-tab="plugins"]').click();
    if(!(await button('check').isVisible())) await click('settings');
    await page.locator('[data-exceptions] button').click();
    assert.match(await song(10),/^blob:/);
    await page.evaluate(async src=>{
      navigator.mediaSession.metadata=new MediaMetadata({title:'Версия',artist:'Тест'});
      const model={position:0,duration:5,entityMeta:{id:10,title:'Версия',durationMs:5000,isSyncLyricsAvailable:true}};
      const lyrics={currentTrackId:'10',isResolved:true,lines:[{fromSec:1.75,toSec:4,text:'Другая строка'}]};
      document.querySelector('.PlayerBarDesktop_root__demo').__reactFiber$test={memoizedProps:{value:{
        isRootModel:true,sonataState:model, fullscreenPlayer:{syncLyrics:lyrics}
      }}};
      const hero=document.createElement('section');
      hero.dataset.testId='VIBE_PAGE';
      hero.style.cssText='position:fixed;inset:30px 10px 100px 100px';
      hero.innerHTML='<div class="VibePlayerControls_root__fixture"><button data-test-id="NEXT_TRACK_BUTTON">Далее</button></div>';
      hero.insertAdjacentHTML('beforeend','<span data-test-id="VIBE_PLAYERBAR_TRACK_NAME">Версия</span>');
      document.body.append(hero);
      const media=window.testAudio=new Audio(src+"#t=0");
      media.muted=true;
      document.body.append(media);
      await media.play();
      media.pause();
      window.switchTrack=async(id,url)=>{
        model.entityMeta.id=id;
        model.duration=id===11 ? 9 : 5;
        lyrics.currentTrackId=String(id);
        media.src=url;
        await media.play();
        media.pause();
        YMusicCustomizer.update({lyricAttribution:true});
      };
      YMusicCustomizer.update({lyricAttribution:true});
    },normal);
    await assertTitle(true,waveTitle);
    await page.locator('[data-ymc-wave-lyrics-button]').evaluate(el=>el.click());
    await page.waitForSelector('[data-ymc-wave-lyrics] [data-ymc-start="0.2"]',{state:'attached'});
    await assertTitle(true,waveTitle);
    await click('check');
    assert.match(await page.locator('[data-check]').textContent(),/Оригинал из базы/);
    await page.screenshot({path:dir+'/'+platform+'.png'});
    await page.evaluate(()=>YMusicCustomizer.update({lyricSources:'yandex,replacement'}));
    await page.waitForSelector('[data-ymc-wave-lyrics] [data-ymc-start="0.2"]',{state:'attached'});
    // Same title, different recording. Plain native lyrics must not stop
    // the search, and a line-only result must yield to real word cues.
    const headers={'access-control-allow-origin':'*'};
    await page.route('https://lrclib.net/api/get?**',route=>route.fulfill({
      headers,json:{syncedLyrics:'[00:00.35]Построчный текст'}
    }));
    let releaseWords;
    const wordsReady=new Promise(resolve=>{releaseWords=resolve;});
    const plusEndpoint='https://lyricsplus.prjktla.my.id/v1/ttml/get?**';
    await page.route(plusEndpoint,async route=>{
      await wordsReady;
      await route.fulfill({
        headers,contentType:'application/ttml+xml',
        body:'<tt><body><p begin="0.1" end="4"><span begin="0.1" end="1">Первое</span> <span begin="1" end="4">второе</span></p></body></tt>'
      });
    });
    await page.evaluate(()=>YMusicCustomizer.update({lyricSources:'replacement,yandex,lrclib,plus'}));
    try {
      const request=page.waitForRequest(plusEndpoint);
      await page.evaluate(src=>window.switchTrack(11,src),restored);
      assert.equal(new URL((await request).url()).searchParams.get('duration'),'5');
      await page.waitForSelector('[data-ymc-wave-lyrics] [data-ymc-start="0.35"]',{state:'attached'});
    } finally {releaseWords();}
    await page.waitForSelector('[data-ymc-wave-lyrics] [data-ymc-start="0.1"]',{state:'attached'});
    await page.evaluate(()=>{window.testAudio.currentTime=1.5;});
    await page.locator('[data-ymc-wave-lyrics] [data-timing="word"] [data-current]')
      .filter({hasText:'второе'}).waitFor({state:'attached'});
    await page.unroute('https://lrclib.net/api/get?**');
    await page.unroute(plusEndpoint);
    await page.evaluate(()=>window.switchTrack(10,'https://test.invalid/song'));
    await page.waitForSelector('[data-ymc-wave-lyrics] [data-ymc-start="1.75"]',{state:'attached'});
    await assertTitle(false,waveTitle);
    await click('check');
    assert.match(await page.locator('[data-check]').textContent(),/Штатная запись/);
    await toggle('enabled');
    assert.equal(await song(10),'stock');
    assert.equal((await releases()).length,0);
    await toggle('enabled');
    assert.match(await song(10),/^blob:/);
    if (fs.existsSync(dir+'/catalog/list_v2.json')) {
      fs.copyFileSync(dir+'/catalog/list_v2.json',catalog+'/list_v2.json');
      await click('update');
      await status.filter({hasText:/\d{3,} замен/}).waitFor();
      const albums=await page.evaluate(async()=>(await api('artists/453589/direct-albums')).albums);
      assert(albums.some(album=>album.id===2000000001));
      const album=await page.evaluate(()=>api('albums/2000000001/with-tracks'));
      assert.equal(album.volumes[0][0].title,'Отель Кооператор');
      assert.equal(album.volumes[0][0].available,true);
      assert((await search('Отель Кооператор','track')).some(x=>x.track?.title==='Отель Кооператор'));
      assert((await search(album.title,'album')).some(x=>x.album?.id===2000000001));
      const face=(await search('СПАСАТЕЛЬНЫЙ КРУГ','track')).find(x=>x.track?.id===600000001000049);
      assert.equal(face.track.artists[0].name,'FACE');
      await page.route('https://raw.githubusercontent.com/**',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'application/octet-stream',body:wav()}));
      assert.match(await page.evaluate(async ()=>(await localPlayer.getFileInfo({trackId:'600000001000049'})).fileInfo.url),/^blob:/);
      console.log(platform,album.title,album.trackCount);
    }
    await page.evaluate(()=>{
      const native=document.createElement('span');
      native.id='test-native-line';
      native.setAttribute('data-ymc-replaced','');
      document.body.append(native);
    });
    await click('remove');
    await button('install').waitFor();
    await assertTitle(false);
    assert.equal(await song(10),'stock');
    assert(await page.evaluate(()=>document.querySelector('#test-native-line').hasAttribute('data-ymc-replaced')));
    assert.equal(fs.existsSync(tmp+'/ymc-plugins'+packageName),false);
    assert.equal(await page.evaluate(()=>localStorage.getItem('ymc:plugins:fckcensor')),null);
    assert.equal(await page.evaluate(()=>localStorage.getItem('ymc:plugins:fckcensor:wave')),null);
    assert.deepEqual(errors,[]);
    console.log(platform,'OK');
  } catch(e) {
    console.error(platform,await status.textContent({timeout:300}).catch(()=>''));throw e;
  } finally {await page.close();}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.YMC_CHROMIUM});
  try {
    for(const platform of ['darwin','win32']) {
      const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ymc-plugin-test-'));
      try {await check(browser,platform,tmp);} finally {fs.rmSync(tmp,{recursive:true,force:true});}
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
