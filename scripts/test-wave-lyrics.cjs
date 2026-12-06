const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.YMC_CHROMIUM});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('https://lrc.red/search.json?**',route=>route.fulfill({json:{hits:[]}}));
    const platform=process.argv.includes('--windows') ? 'windows' : 'macos';
    await page.goto(pathToFileURL(path.resolve(__dirname,'..',platform,'demo.html')).href);
    await page.locator('[data-ymc-launcher]').waitFor();
    await page.evaluate(() => {
      navigator.mediaSession.metadata=new MediaMetadata({title:'Маршрута',artist:'Артист'});
      navigator.mediaSession.playbackState='paused';
      const lines=[{fromSec:0,toSec:4,text:'На маршрутке домой'},{fromSec:4,toSec:8,text:'На моей остановке'}];
      for (let second=8; second<20; second++) {
        lines.push({fromSec:second,toSec:second+1,text:'Строка '+second});
      }
      const lyrics={async getData(id){
        this.currentTrackId=String(id);
        this.lines=lines;
        this.isResolved=true;
      }};
      window.lyricModel=lyrics;
      document.querySelector('.PlayerBarDesktop_root__demo').__reactFiber$test={memoizedProps:{value:{
        isRootModel:true,sonataState:{position:0,duration:20,entityMeta:{id:123,title:'Маршрута',durationMs:20000,isSyncLyricsAvailable:true}},
        fullscreenPlayer:{syncLyrics:lyrics}
      }}};
      const hero=document.createElement('section');
      hero.dataset.testId='VIBE_PAGE';
      hero.style.cssText='position:fixed;inset:30px 10px 100px 100px;background:#181818';
      hero.innerHTML='<div class="VibePlayerControls_root__fixture" style="position:absolute;left:6px;bottom:110px"><button type="button">Следующая песня</button></div>';
      const heading=document.createElement('span');
      heading.dataset.testId='RESET_VIBE_CONTEXT_STATIC_TEXT';
      heading.textContent='Моя волна';
      hero.append(heading);
      hero.querySelector('button').onclick=()=>{window.transportClicks=(window.transportClicks||0)+1;};
      document.body.append(hero);
      YMusicCustomizer.update({lyricEffect:'glide',lyricPredict:true,lyricAttribution:true});
      const timeline=document.createElement('label');
      timeline.dataset.testId='VIBE_PLAYERBAR_TIMECODE_SLIDER';
      const range=document.createElement('input');
      range.type='range';
      range.__reactFiber$test={memoizedProps:{mode:'deferred',maxValue:20,onChange:(time,committed)=>{
        if (committed) window.startupSeekTarget=time;
      }}};
      timeline.append(range);
      hero.append(timeline);
      navigator.mediaSession.setPositionState({position:0,duration:20});
    });
    const button=page.locator('[data-ymc-wave-lyrics-button]');
    assert.equal(await button.getAttribute('aria-label'),'Текст трека');
    assert.equal(await button.locator('svg').count(),1);
    await button.click();
    const pane=page.locator('[data-ymc-wave-lyrics][data-visible]');
    await pane.locator('[data-timing=estimated]').waitFor();
    assert.equal(await page.locator('[data-test-id=RESET_VIBE_CONTEXT_STATIC_TEXT]').evaluate(el=>getComputedStyle(el).visibility),'hidden');
    assert(await button.evaluate(el=>el.nextElementSibling?.matches('.ymc-lyrics-tools')));
    assert.equal(await page.locator('[data-ymc-lyrics-credit]').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
    const keyword=pane.locator('[data-keyword]');
    assert.equal(await keyword.textContent(),'маршрутке');
    assert.equal(await keyword.evaluate(el=>getComputedStyle(el).textDecorationLine),'none');
    assert.equal(await keyword.getAttribute('data-sung'),null);
    const idleInk=await keyword.evaluate(el=>getComputedStyle(el).color);
    await page.evaluate(()=>navigator.mediaSession.setPositionState({position:1,duration:20}));
    await page.locator('.ymc-lyric-word[data-keyword][data-sung]').waitFor();
    assert.notEqual(await keyword.evaluate(el=>getComputedStyle(el).color),idleInk);
    await page.getByRole('button',{name:'Следующая песня'}).click();
    assert.equal(await page.evaluate(()=>window.transportClicks),1);
    const offset=page.locator('.ymc-lyrics-offset');
    assert.equal(await offset.locator('summary svg').count(),1);
    await offset.locator('summary').click();
    await offset.getByRole('button',{name:'Сбросить'}).waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await offset.getAttribute('open'),null);
    await page.evaluate(()=>YMusicCustomizer.update({lyricOffsetButton:false}));
    await offset.waitFor({state:'hidden'});
    await page.evaluate(()=>YMusicCustomizer.update({waveOffsetButtonSame:false,waveLyricOffsetButton:true}));
    await offset.waitFor();
    await page.evaluate(()=>YMusicCustomizer.update({waveLyricOffsetButton:false}));
    await offset.waitFor({state:'hidden'});
    await pane.getByRole('button',{name:'На моей остановке'}).click();
    await page.waitForFunction(()=>window.startupSeekTarget===4.01);
    await page.evaluate(()=>navigator.mediaSession.setActionHandler('seekto',event=>{
      window.lastSeek=event.seekTime;
      navigator.mediaSession.setPositionState({position:event.seekTime,duration:20});
    }));
    await page.waitForFunction(()=>window.lastSeek===4.01);
    await pane.locator('[data-ymc-past] [data-keyword]').waitFor();
    assert.match(await page.locator('[data-ymc-lyrics-credit]').innerText(),/таймингам строк/);
    await page.evaluate(()=>YMusicCustomizer.update({waveLyricsSame:false,waveLyricFont:'mono',waveLyricSide:'left',lyricPredict:false}));
    await pane.locator('[data-ymc-lyric]').waitFor({state:'detached'});
    assert.match(await pane.locator('.SyncLyricsLine_root__ymc').last().evaluate(el=>getComputedStyle(el).fontFamily),/mono/);
    assert.equal(await pane.getAttribute('data-side'),'left');
    await page.getByRole('button',{name:'Следующая песня'}).click();
    assert.equal(await page.evaluate(()=>window.transportClicks),2);
    assert.equal(await pane.evaluate(el=>getComputedStyle(el).scrollbarWidth),'none');
    await pane.hover();
    const previousScroll=await pane.evaluate(el=>el.scrollTop);
    await page.mouse.wheel(0,240);
    await page.waitForFunction(previous=>document.querySelector('[data-ymc-wave-lyrics]').scrollTop>previous,previousScroll);
    await button.click();
    await pane.waitFor({state:'detached'});
    await page.waitForFunction(()=>!document.querySelector('[data-ymc-wave-tools]'));
    await page.evaluate(()=>{window.lyricModel.lines=[];});
    await button.click();
    await page.waitForFunction(()=>document.querySelector('[data-ymc-wave-lyrics-button]').disabled);
    assert.equal(await pane.count(),0);
    assert.equal(await page.getByText('Синхронизированный текст недоступен').count(),0);
    if (process.env.YMC_TEST_FONT) {
      const file=page.locator('#ymc-lyric-font-file');
      await file.setInputFiles(process.env.YMC_TEST_FONT);
      await page.waitForFunction(()=>document.fonts.check('16px YMC-Lyrics') && YMusicCustomizer.getTheme().lyricFont==='custom');
      await page.reload();
      await page.waitForFunction(()=>[...document.fonts].some(face=>face.family==='YMC-Lyrics' && face.status==='loaded'));
    }
    assert.deepEqual(errors,[]);
    console.log('PASS: Wave lyrics, native fetch, seek, persistent accent, source, independent appearance and closing');
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
