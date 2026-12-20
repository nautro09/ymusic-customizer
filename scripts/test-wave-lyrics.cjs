const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.YMC_CHROMIUM,ignoreDefaultArgs:['--hide-scrollbars']});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('https://lrc.red/search.json?**',route=>route.fulfill({json:{hits:
      new URL(route.request().url()).searchParams.get('q')==='Без текста Артист' ?
        [{title:'Без текста',artist:'Артист',duration:20,isrc:'XXABC1234567'}] : []}}));
    await page.route('https://lrc.red/s/XXABC1234567.ttml',route=>route.fulfill({
      contentType:'application/ttml+xml',body:'<tt><body><p begin="1" end="4"><span begin="1" end="4">Только построчный текст</span></p></body></tt>'
    }));
    await page.route('https://lyricsplus.prjktla.my.id/v1/ttml/get?**',route=>new URL(route.request().url()).searchParams.get('title')==='Без текста' ?
      route.fulfill({contentType:'application/ttml+xml',body:'<tt><body><p begin="1" end="4"><span begin="1" end="2">Внешний</span> <span begin="2" end="4">текст</span></p></body></tt>'}) :
      route.fulfill({status:404}));
    await page.route('https://lrclib.net/api/get?**',route=>new URL(route.request().url()).searchParams.get('track_name')==='Без текста' ?
      route.fulfill({json:{syncedLyrics:'[00:01.00]Только строки LRCLIB'}}) : route.fulfill({status:404}));
    const platform=process.argv.includes('--windows') ? 'windows' : 'macos';
    await page.goto(pathToFileURL(path.resolve(__dirname,'..',platform,'demo.html')).href);
    await page.locator('[data-ymc-launcher]').waitFor();
    await page.evaluate(() => {
      navigator.mediaSession.metadata=new MediaMetadata({title:'Маршрута',artist:'Артист'});
      navigator.mediaSession.playbackState='paused';
      const lines=[{fromSec:1.5,toSec:4,text:'На маршрутке домой'},{fromSec:4,toSec:8,text:'На моей остановке'}];
      for (let second=13; second<20; second++) {
        lines.push({fromSec:second,toSec:second+1,text:'Строка '+second});
      }
      const lyrics={async getData(id){
        this.currentTrackId=String(id);
        this.lines=lines;
        this.isResolved=true;
      }};
      window.lyricModel=lyrics;
      window.waveEntity={id:123,title:'Маршрута',durationMs:20000,isSyncLyricsAvailable:true};
      window.waveSonata={position:0,duration:20,entityMeta:window.waveEntity};
      document.querySelector('.PlayerBarDesktop_root__demo').__reactFiber$test={memoizedProps:{value:{
        isRootModel:true,sonataState:window.waveSonata,
        fullscreenPlayer:{syncLyrics:lyrics}
      }}};
      const hero=document.createElement('section');
      hero.dataset.testId='VIBE_PAGE';
      hero.style.cssText='position:fixed;inset:30px 10px 100px 100px;background:#181818';
      hero.innerHTML=`<div class="VibePlayerControls_root__fixture" style="position:absolute;left:6px;bottom:110px">
        <button type="button" class="VibePlayerControls_skipButton__fixture" data-test-id="PREVIOUS_TRACK_BUTTON">Предыдущая песня</button>
        <button type="button" class="VibePlayerControls_skipButton__fixture" data-test-id="NEXT_TRACK_BUTTON">Следующая песня</button>
        <button type="button" data-ymmods="repeat" aria-label="Тректі қайталау">↻</button>
      </div>`;
      const clientStyles=document.createElement('style');
      clientStyles.textContent=`
        .VibePlayerControls_skipButton__fixture { background-color: #222; }
        section[data-ymc-wave-lyrics] { scrollbar-width: auto !important; }
        section[data-ymc-wave-lyrics]::-webkit-scrollbar { display: block !important; width: 10px !important; }
      `;
      document.head.append(clientStyles);
      const heading=document.createElement('span');
      heading.dataset.testId='RESET_VIBE_CONTEXT_STATIC_TEXT';
      heading.textContent='Моя волна';
      hero.append(heading);
      hero.insertAdjacentHTML('beforeend',`<div data-test-id="VIBE_DYNAMIC_ARTISTS" style="position:absolute;left:8%;top:12%;width:200px">Артист</div>
        <div data-test-id="VIBE_ARTIST_COVER" style="position:absolute;left:50%;transform:translateX(-50%);bottom:32%;width:120px;height:100px"></div>`);
      hero.insertAdjacentHTML('beforeend','<div data-test-id="WORDS_CARD_FULLSCREEN_MESSAGE">AI-факт о треке</div>');
      hero.querySelector('[data-test-id=NEXT_TRACK_BUTTON]').onclick=()=>{window.transportClicks=(window.transportClicks||0)+1;};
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
    const previous=page.locator('[data-test-id=VIBE_PAGE] [data-test-id=PREVIOUS_TRACK_BUTTON]');
    const next=page.locator('[data-test-id=VIBE_PAGE] [data-test-id=NEXT_TRACK_BUTTON]');
    const fill=target=>target.evaluate(el=>getComputedStyle(el).backgroundColor);
    const transparent=/^rgba\(.+, 0\)$/;
    await page.evaluate(()=>YMusicCustomizer.update({
      smartTheme:false,customVibeButtons:false,vibeControlsOpacity:0,mode:'gradient',
      background:'#191919',gradientEnd:'#B42219',accent:'#FFFFFF',text:'#FFFFFF'
    }));
    const aiFact=page.locator('[data-test-id="WORDS_CARD_FULLSCREEN_MESSAGE"]');
    await aiFact.waitFor();
    await page.evaluate(()=>YMusicCustomizer.update({aiTrackCards:false}));
    await aiFact.waitFor({state:'hidden'});
    assert.match(await fill(previous),transparent);
    assert.match(await fill(next),transparent);
    assert.match(await fill(button),transparent);
    await page.evaluate(()=>YMusicCustomizer.update({
      customVibeButtons:true,vibeControlsOpacity:20,wavePreviousCustom:true,wavePreviousOpacity:60,wavePreviousFill:'#102030',
      waveLyricsCustom:true,waveLyricsOpacity:0
    }));
    assert.equal(await fill(previous),'rgba(16, 32, 48, 0.6)');
    assert.match(await fill(next),/, 0\.2\)$/);
    assert.match(await fill(button),transparent);
    await button.hover();
    assert.match(await fill(button),transparent);
    await page.evaluate(()=>YMusicCustomizer.update({hideVibeControls:true}));
    await page.waitForFunction(()=>document.querySelector('[data-ymc-wave-floating] [data-ymc-wave-lyrics-button]'));
    assert.match(await fill(button),transparent);
    await page.evaluate(()=>YMusicCustomizer.update({hideVibeControls:false}));
    const portrait=page.locator('[data-test-id=VIBE_ARTIST_COVER]');
    assert.equal(await portrait.evaluate(el=>el.getBoundingClientRect().width),120);
    await button.click();
    assert.match(await fill(button),transparent);
    const repeat=page.locator('[data-ymmods="repeat"]');
    await page.evaluate(()=>YMusicCustomizer.update({hideVibeRepeat:true}));
    await repeat.waitFor({state:'hidden'});
    await page.evaluate(()=>YMusicCustomizer.update({hideVibeRepeat:false}));
    await repeat.waitFor();
    const collection=page.getByText('Коллекция',{exact:true}).first();
    await collection.evaluate(node=>{
      navigator.mediaSession.playbackState='playing';
      node.onclick=()=>node.dataset.clicked='true';
      document.querySelector('[data-test-id="VIBE_PAGE"]').insertAdjacentHTML('beforeend',
        '<div class="VibePage_vibeAnimation__test"><canvas style="position:fixed;inset:0;width:100%;height:100%;z-index:40"></canvas></div>');
    });
    await collection.click();
    assert.equal(await collection.getAttribute('data-clicked'),'true');
    await page.evaluate(()=>{
      navigator.mediaSession.playbackState='paused';
      document.querySelector('.VibePage_vibeAnimation__test').remove();
      navigator.mediaSession.setPositionState({position:0,duration:20});
    });
    const pane=page.locator('[data-ymc-wave-lyrics][data-visible]');
    const credit=page.locator('[data-ymc-wave-lyrics-host] > [data-ymc-lyrics-credit]');
    await credit.waitFor();
    assert.equal(await credit.innerText(),'Текст Яндекс Музыки · тайминг строк');
    assert.equal(await pane.locator('[data-ymc-current-line]').count(),0);
    const pause=page.locator('[data-ymc-lyric-pause]');
    await pause.locator('strong').getByText('2',{exact:true}).waitFor();
    assert.match(await credit.evaluate(el=>getComputedStyle(el).color),/^rgb\((\d+), \1, \1\)$/);
    const lyricsClearOfControls=side=>page.waitForFunction(side=>{
      const column=document.querySelector('[data-ymc-wave-lyrics-column]');
      const player=document.querySelector('[data-ymc-wave-controls]');
      if (!column || !player) return false;
      const lyrics=column.getBoundingClientRect(), controls=player.getBoundingClientRect();
      return side==='left' ? lyrics.right <= controls.left : lyrics.left >= controls.right;
    },side);
    await lyricsClearOfControls('right');
    await page.waitForFunction(()=>{
      const center=el=>{const box=el.getBoundingClientRect();return (box.left+box.right)/2;};
      const artist=document.querySelector('[data-test-id=VIBE_DYNAMIC_ARTISTS]');
      const portrait=document.querySelector('[data-test-id=VIBE_ARTIST_COVER]');
      const name=document.createRange();
      name.selectNodeContents(artist);
      const art=portrait.getBoundingClientRect();
      return Math.abs(center(name)-center(portrait))<1 &&
        art.width>240 && art.top>=name.getBoundingClientRect().bottom &&
        art.bottom<=document.querySelector('[data-ymc-wave-controls]').getBoundingClientRect().top;
    });
    // The artist wrapper can be much larger than the visible image.
    await page.evaluate(async()=>{
      const artist=document.querySelector('[data-test-id=VIBE_ARTIST_COVER]');
      const img=new Image();
      img.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="60" height="80"><rect width="60" height="80"/></svg>');
      img.style.cssText='position:absolute;bottom:0;left:30px;width:60px;height:80px';
      artist.append(img);
      await img.decode();
      YMusicCustomizer.update({});
    });
    await page.waitForFunction(()=>{
      const photo=document.querySelector('[data-test-id=VIBE_ARTIST_COVER] img').getBoundingClientRect();
      return photo.height>200 && photo.bottom<=document.querySelector('[data-ymc-wave-controls]').getBoundingClientRect().top;
    },null,{timeout:3500});
    await page.evaluate(()=>{
      document.querySelector('[data-test-id=VIBE_ARTIST_COVER] img').remove();
      YMusicCustomizer.update({});
    });
    // A native cover can protrude above its parent bar.
    await page.evaluate(()=>{
      const album=document.createElement('div');
      album.className='VibePage_albumCover__fixture';
      album.style.cssText='position:absolute;width:60px;height:60px;bottom:100%;left:40%';
      document.querySelector('.VibePlayerControls_root__fixture').append(album);
      YMusicCustomizer.update({});
    });
    await page.waitForFunction(()=>{
      const album=document.querySelector('.VibePage_albumCover__fixture').getBoundingClientRect();
      const art=document.querySelector('[data-test-id=VIBE_ARTIST_COVER]').getBoundingClientRect();
      const gap=album.top-art.bottom;
      return gap>19 && gap<21 && art.width>200;
    },null,{timeout:3000});
    await page.evaluate(()=>{
      document.querySelector('.VibePage_albumCover__fixture').remove();
      YMusicCustomizer.update({});
    });
    const widthRatio=await pane.evaluate(el=>el.clientWidth/el.closest('[data-ymc-wave-lyrics-host]').clientWidth);
    assert(widthRatio>.44);
    assert(await credit.evaluate(el=>{
      const bounds=el.getBoundingClientRect(), host=el.parentElement.getBoundingClientRect();
      return bounds.bottom>=host.bottom-12 && Math.abs((bounds.left+bounds.right-host.left-host.right)/2)<1;
    }));
    assert(Number(await credit.evaluate(el=>getComputedStyle(el).opacity))<.7);
    assert.notEqual(await pane.evaluate(el=>getComputedStyle(el).getPropertyValue('--ymc-lyric-accent').trim().toUpperCase()),'#FFFFFF');
    await page.evaluate(()=>navigator.mediaSession.setPositionState({position:1.5,duration:20}));
    await pane.locator('[data-timing=estimated]').waitFor();
    await pause.waitFor({state:'hidden'});
    assert.equal(await page.locator('[data-test-id=RESET_VIBE_CONTEXT_STATIC_TEXT]').evaluate(el=>getComputedStyle(el).visibility),'hidden');
    assert(await button.evaluate(el=>el.nextElementSibling?.matches('.ymc-lyrics-tools')));
    assert.equal(await page.locator('[data-ymc-lyrics-credit]').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
    const keyword=pane.locator('[data-keyword]');
    assert.equal(await keyword.textContent(),'маршрутке');
    assert.equal(await keyword.evaluate(el=>getComputedStyle(el).textDecorationLine),'none');
    assert.equal(await keyword.getAttribute('data-sung'),null);
    const idleInk=await keyword.evaluate(el=>getComputedStyle(el).color);
    await page.evaluate(()=>{
      window.waveSonata.position=3;
      navigator.mediaSession.setPositionState({position:3,duration:20});
    });
    await page.locator('.ymc-lyric-word[data-keyword][data-sung]').waitFor();
    assert.notEqual(await keyword.evaluate(el=>getComputedStyle(el).color),idleInk);
    const accentInk=await keyword.evaluate(el=>getComputedStyle(el).color);
    assert.notEqual(accentInk,'rgb(255, 255, 255)');
    assert(await keyword.evaluate(el=>el.hasAttribute('data-current') && getComputedStyle(el).textShadow==='none'));
    await page.evaluate(()=>{
      window.waveSonata.position=3.9;
      navigator.mediaSession.setPositionState({position:3.9,duration:20});
    });
    await pane.locator('[data-keyword][data-sung]:not([data-current])').waitFor({timeout:3000});
    assert.equal(await keyword.evaluate(el=>getComputedStyle(el).color),accentInk);
    assert.notEqual(await keyword.evaluate(el=>getComputedStyle(el).textShadow),'none');
    await page.evaluate(()=>{
      // Keep the following startup-seek test more than a second from its target.
      window.waveSonata.position=3;
      navigator.mediaSession.setPositionState({position:3,duration:20});
      YMusicCustomizer.update({lyricAccentOutline:false});
    });
    assert.equal(await keyword.evaluate(el=>getComputedStyle(el).textShadow),'none');
    await page.getByRole('button',{name:'Следующая песня'}).click();
    assert.equal(await page.evaluate(()=>window.transportClicks),1);
    const offset=page.locator('.ymc-lyrics-offset');
    assert.equal(await offset.locator('summary svg circle').count(),3);
    await offset.locator('summary').click();
    const precise=offset.getByRole('spinbutton',{name:'Точное смещение текста в миллисекундах'});
    await precise.fill('127');
    await precise.press('Enter');
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('ymc:lyric-offset-by-track:v1'))?.['id:123']===127);
    const selectTrack=(id,title)=>page.evaluate(({id,title})=>{
      Object.assign(window.waveEntity,{id,title});
      navigator.mediaSession.metadata=new MediaMetadata({title,artist:'Артист'});
      YMusicCustomizer.update({});
    },{id,title});
    await selectTrack(124,'Другая песня');
    await offset.locator('summary').click();
    assert.equal(await precise.inputValue(),'0');
    await selectTrack(123,'Маршрута');
    await offset.locator('summary').click();
    assert.equal(await precise.inputValue(),'127');
    await offset.getByRole('button',{name:'Сбросить'}).click();
    await page.keyboard.press('Escape');
    assert.equal(await offset.getAttribute('open'),null);
    await page.evaluate(()=>YMusicCustomizer.update({lyricOffsetButton:false}));
    await offset.locator('[data-offset-control]').first().waitFor({state:'hidden'});
    await page.evaluate(()=>YMusicCustomizer.update({waveOffsetButtonSame:false,waveLyricOffsetButton:true}));
    await offset.waitFor();
    await page.evaluate(()=>YMusicCustomizer.update({waveLyricOffsetButton:false}));
    await offset.locator('[data-offset-control]').first().waitFor({state:'hidden'});
    await pane.getByRole('button',{name:'На моей остановке'}).click();
    await page.waitForFunction(()=>window.startupSeekTarget===4.01);
    await page.evaluate(()=>navigator.mediaSession.setActionHandler('seekto',event=>{
      window.lastSeek=event.seekTime;
      window.waveSonata.position=event.seekTime;
      navigator.mediaSession.setPositionState({position:event.seekTime,duration:20});
    }));
    await page.waitForFunction(()=>window.lastSeek===4.01);
    const pastAccent=pane.locator('[data-ymc-past] [data-keyword]');
    await pastAccent.waitFor();
    assert.equal(await pastAccent.evaluate(el=>getComputedStyle(el).color),accentInk);
    assert.equal(await credit.innerText(),'Текст Яндекс Музыки · тайминг строк');
    await page.evaluate(()=>{
      window.waveSonata.position=10;
      navigator.mediaSession.setPositionState({position:10,duration:20});
    });
    assert.equal(await page.evaluate(()=>YMusicCustomizer.getTheme().lyricPauseDots),false);
    await page.waitForTimeout(380);
    assert(await pause.isHidden());
    await page.evaluate(()=>YMusicCustomizer.update({lyricPauseDots:true}));
    await pause.waitFor();
    assert.equal(await pause.locator(':scope > span').count(),3);
    assert(await pause.locator(':scope > span').first().evaluate(dot=>parseFloat(getComputedStyle(dot).width)>=12));
    assert(await pause.evaluate(el=>el.previousElementSibling?.textContent.includes('остановке') &&
      el.nextElementSibling?.textContent.includes('Строка 13')));
    await page.evaluate(()=>YMusicCustomizer.update({waveLyricsSame:false,waveLyricFont:'mono',waveLyricSide:'left',lyricPredict:false}));
    await pane.locator('[data-ymc-lyric]').waitFor({state:'detached'});
    assert.match(await pane.locator('.SyncLyricsLine_root__ymc').last().evaluate(el=>getComputedStyle(el).fontFamily),/mono/);
    assert.equal(await pane.getAttribute('data-side'),'left');
    await lyricsClearOfControls('left');
    await page.setViewportSize({width:720,height:540});
    await lyricsClearOfControls('left');
    await page.waitForFunction(()=>{
      const art=document.querySelector('[data-test-id=VIBE_ARTIST_COVER]').getBoundingClientRect();
      const lyrics=document.querySelector('[data-ymc-wave-lyrics-column]').getBoundingClientRect();
      return art.width>100 && art.left>=lyrics.right &&
        art.top>=document.querySelector('[data-test-id=VIBE_DYNAMIC_ARTISTS]').getBoundingClientRect().bottom-4 &&
        art.bottom<=document.querySelector('[data-ymc-wave-controls]').getBoundingClientRect().top;
    },null,{timeout:3000});
    await page.setViewportSize({width:1280,height:720});
    await page.getByRole('button',{name:'Следующая песня'}).click();
    assert.equal(await page.evaluate(()=>window.transportClicks),2);
    assert.equal(await pane.evaluate(el=>getComputedStyle(el).scrollbarWidth),'none');
    assert.equal(await pane.evaluate(el=>getComputedStyle(el,'::-webkit-scrollbar').display),'none');
    assert.equal(await pane.evaluate(el=>el.offsetWidth-el.clientWidth),0);
    await pane.hover();
    const previousScroll=await pane.evaluate(el=>el.scrollTop);
    await page.mouse.wheel(0,240);
    await page.waitForFunction(previous=>document.querySelector('[data-ymc-wave-lyrics]').scrollTop>previous,previousScroll);
    await button.click();
    await pane.waitFor({state:'detached'});
    assert(await page.locator('#ymc-wave-song-text [data-test-id=SYNC_LYRICS_LINE]').count(),'rows remain mounted for the exit transition');
    await page.locator('[data-ymc-wave-lyrics-column]').waitFor({state:'hidden'});
    await page.waitForFunction(()=>{
      const portrait=document.querySelector('[data-test-id=VIBE_ARTIST_COVER]');
      return !portrait.hasAttribute('data-ymc-wave-art') && Math.abs(portrait.getBoundingClientRect().width-120)<1;
    },null,{timeout:3000});
    await page.waitForFunction(()=>!document.querySelector('[data-ymc-wave-tools]'));
    await page.evaluate(()=>{window.lyricModel.lines=[];});
    await button.click();
    assert.equal(await page.evaluate(()=>YMusicCustomizer.getTheme().lyricNotice),false);
    assert.equal(await page.locator('[data-ymc-wave-lyrics-open]').count(),0);
    await page.evaluate(()=>YMusicCustomizer.update({lyricNotice:true}));
    await pane.getByText('Текст песни не найден.',{exact:true}).waitFor();
    await page.evaluate(()=>{
      document.querySelector('[data-test-id=VIBE_PAGE]').insertAdjacentHTML('beforeend',
        '<div data-test-id="VIBE_PLAYERBAR"><button type="button" class="VibePlayerBar_button_backward__fixture">Назад</button></div>');
      YMusicCustomizer.open();
    });
    const cardPrevious=page.locator('.VibePlayerBar_button_backward__fixture');
    assert.equal(await fill(cardPrevious),'rgba(16, 32, 48, 0.6)');
    await page.locator('[data-tab=layout]').click();
    const settings=page.locator('#ymc-home-buttons');
    const opacity=settings.locator('#p-waveLyricsOpacity');
    if (!await settings.locator('#p-vibeControlsOpacity').isVisible()) {
      await settings.locator('.section-toggle').click();
    }
    await settings.getByText('Текст',{exact:true}).click();
    await opacity.fill('42');
    assert.match(await fill(button),/, 0\.42\)$/);
    await page.locator('#ymc-close').click();
    await selectTrack(125,'Без текста');
    await page.evaluate(()=>{
      window.waveEntity.isSyncLyricsAvailable=false;
      const hero=document.querySelector('[data-test-id=VIBE_PAGE]');
      const trigger=document.createElement('button');
      trigger.dataset.testId='VIBE_PLAYERBAR_MORE';
      trigger.textContent='Меню трека';
      hero.querySelector('.VibePlayerControls_root__fixture').append(trigger);
      let returned=false;
      window.fullscreenCalls=0;
      const model=document.querySelector('.PlayerBarDesktop_root__demo').__reactFiber$test.memoizedProps.value;
      model.fullscreenPlayer.showSyncLyrics=()=>{
        window.fullscreenCalls++;
        const modal=document.createElement('div');
        modal.dataset.testId='FULLSCREEN_PLAYER_MODAL';
        modal.style.cssText='position:fixed;inset:0;z-index:2000';
        modal.innerHTML='<button>Вернуться к волне</button><div class="FullscreenPlayerDesktopControls_root__fixture"><button disabled data-test-id="PLAYERBAR_DESKTOP_SYNC_LYRICS_BUTTON">Текст</button></div>';
        modal.querySelector('button').onclick=()=>{returned=true;modal.remove();};
        document.body.append(modal);
      };
      trigger.onclick=()=>{
        const old=document.querySelector('#fixture-context');
        if (old) {old.remove();trigger.removeAttribute('data-open');return;}
        trigger.dataset.open='';
        const menu=document.createElement('div');
        menu.id='fixture-context';
        menu.style.cssText='position:fixed;top:80px;right:80px;z-index:100';
        menu.innerHTML='<div>Моя волна по треку</div><hr><button data-test-id="VIBE_CONTEXT_MENU_PLAY_QUEUE_ITEM" class="native-row" aria-label="Открыть очередь"><svg><use href="#playQueue_xxs"/></svg><span>Открыть очередь</span></button><div>Скачать</div>';
        if (!returned) {
          const stock=document.createElement('button');
          stock.dataset.testId='VIBE_CONTEXT_MENU_SYNC_LYRICS_ITEM';
          stock.textContent='Показать текст песни';
          stock.onclick=()=>{trigger.click();model.fullscreenPlayer.showSyncLyrics();};
          menu.querySelector('button').before(stock);
        }
        document.body.append(menu);
      };
      YMusicCustomizer.update({wordSync:false});
    });
    await pane.getByText('Внешний текст',{exact:true}).first().waitFor();
    await page.getByRole('button',{name:'Меню трека'}).click();
    const nativeSettings=page.locator('#fixture-context [data-ymc-native-lyrics-tools]');
    await nativeSettings.getByText('Тон и скорость',{exact:true}).waitFor();
    assert.equal(await page.locator('#fixture-context [data-ymc-wave-lyrics-item]').count(),0,'keep the native action when provided');
    await page.getByRole('button',{name:'Показать текст песни',exact:true}).click();
    await page.locator('[data-ymc-wave-lyrics-host]').waitFor({state:'detached',timeout:3000});
    await page.getByRole('button',{name:'Вернуться к волне'}).click();
    await page.locator('[data-ymc-wave-lyrics-host]').waitFor({timeout:3000});
    await page.getByRole('button',{name:'Меню трека'}).click();
    await nativeSettings.getByText('Тон и скорость',{exact:true}).waitFor({timeout:1500});
    assert.equal(await nativeSettings.count(),1);
    const menu=page.locator('#fixture-context');
    const showText=menu.getByRole('button',{name:'Показать текст песни',exact:true});
    const fullscreen=page.locator('[data-test-id=FULLSCREEN_PLAYER_MODAL]');
    for (const inline of [true,false]) {
      if (!inline) {
        await button.click();
        await selectTrack(126,'Без текста');
        await page.getByRole('button',{name:'Меню трека'}).click();
      }
      await showText.waitFor({timeout:2000});
      assert.equal(await nativeSettings.getByText('Показать текст песни',{exact:true}).count(),0);
      assert.equal(await showText.evaluate(el=>el.nextElementSibling?.dataset.testId),'VIBE_CONTEXT_MENU_PLAY_QUEUE_ITEM');
      assert.equal(await showText.getAttribute('class'),'native-row');
      assert.equal(await showText.locator('use').getAttribute('href'),'/icons/sprite.svg#syncLyrics_xxs');
      await showText.click({timeout:2500});
      await menu.waitFor({state:'detached',timeout:1500});
      await fullscreen.locator('[data-ymc-fallback-lyrics]').getByText('Внешний текст',{exact:true}).first().waitFor({timeout:3000});
      assert.equal(await fullscreen.locator('[data-ymc-full-lyrics-toggle]').getAttribute('aria-pressed'),'true');
      assert.equal(await page.locator('[data-ymc-lyrics-dialog]').count(),0);
      assert.equal(await page.evaluate(()=>window.fullscreenCalls),inline ? 2 : 3);
      await page.getByRole('button',{name:'Вернуться к волне'}).click();
      await page.locator('[data-ymc-wave-lyrics-host]').waitFor({timeout:3000});
      if (inline) await pane.getByText('Внешний текст',{exact:true}).first().waitFor({timeout:3000});
    }
    await selectTrack(125,'Без текста');
    await button.click();
    await pane.getByText('Внешний текст',{exact:true}).first().waitFor({timeout:3000});
    await page.getByRole('button',{name:'Меню трека'}).click();
    await nativeSettings.getByText('Текст трека',{exact:true}).click();
    await nativeSettings.getByRole('button',{name:'LRCLIB',exact:true}).click();
    await pane.getByText('Только строки LRCLIB',{exact:true}).first().waitFor();
    await nativeSettings.getByRole('button',{name:'Mornye',exact:true}).click();
    await nativeSettings.locator('input[type=file]').setInputFiles({
      name:'lyrics.ttml',mimeType:'application/ttml+xml',
      buffer:Buffer.from('<tt><body><p begin="4.5" end="11"><span begin="4.5" end="5">Локальные</span> <span begin="10" end="11">строки</span></p>'+
        '<p begin="12" end="15">Строка без меток слов</p><p begin="15" end="19"><span begin="15" end="19">И до-о-олго, иду</span></p></body></tt>')
    });
    await pane.getByText('Локальные строки',{exact:true}).first().waitFor();
    await page.evaluate(()=>YMusicCustomizer.update({wordSync:true}));
    const seekTo=position=>page.evaluate(position=>{
      window.waveSonata.position=position;
      navigator.mediaSession.setPositionState({position,duration:20});
      YMusicCustomizer.update({});
    },position);
    await seekTo(.5);
    const dots=pause.locator(':scope > span:visible');
    await pause.and(page.locator('[data-intro]:not([data-countdown])')).waitFor();
    assert.equal(new Set(await dots.evaluateAll(nodes=>nodes.map(dot=>getComputedStyle(dot).translate))).size,3);
    await seekTo(4.7);
    await pane.locator('[data-ymc-current-line] [data-timing=word]').waitFor({state:'attached',timeout:6000});
    assert.equal(await credit.innerText(),'Текст из файла · метки слов');
    await seekTo(7);
    await pause.waitFor();
    assert.equal(await pause.locator(':scope > span:visible').count(),3);
    assert.deepEqual(await dots.evaluateAll(nodes=>nodes.map(dot=>getComputedStyle(dot).translate)),['none','none','none']);
    const dotSwitch=page.locator('#p-lyricPauseDots');
    assert.ok(await dotSwitch.isChecked());
    await dotSwitch.evaluate(control=>control.click());
    await pause.waitFor({state:'hidden',timeout:3000});
    assert.equal(await page.evaluate(()=>YMusicCustomizer.getTheme().lyricPauseDots),false);
    await seekTo(.5);
    await pause.and(page.locator('[data-intro]:not([data-countdown])')).waitFor({timeout:3000});
    await seekTo(2.6);
    await pause.locator('strong').getByText('2',{exact:true}).waitFor({timeout:3000});
    await seekTo(7);
    await pause.waitFor({state:'hidden',timeout:3000});
    await dotSwitch.evaluate(control=>control.click());
    await pause.waitFor({timeout:3000});
    await seekTo(12.5);
    await pane.locator('[data-ymc-current-line]').filter({hasText:'Строка без меток слов'}).waitFor({state:'attached',timeout:6000});
    assert.equal(await credit.innerText(),'Текст из файла · метки слов');
    await page.evaluate(()=>YMusicCustomizer.update({lyricPredict:true}));
    const predicted=pane.locator('[data-ymc-current-line] [data-timing=estimated]');
    await predicted.waitFor({state:'attached'});
    await seekTo(15.75);
    await predicted.locator('[data-current][data-hold]').filter({hasText:'до-о-олго,'}).waitFor({timeout:3000});
    const firstFill=await predicted.locator('[data-current]').evaluate(word=>parseFloat(word.style.getPropertyValue('--fill')));
    await seekTo(17);
    assert.equal(await predicted.locator('[data-current]').textContent(),'до-о-олго,');
    await seekTo(18.9);
    assert.equal(await predicted.locator('[data-current]').textContent(),'иду');
    await seekTo(15.75);
    assert.equal(await predicted.locator('[data-current]').evaluate(word=>parseFloat(word.style.getPropertyValue('--fill'))),firstFill);
    // Similar line lengths, no punctuation or word cues at the phrase break.
    await nativeSettings.locator('input[type=file]').setInputFiles({
      name:'rest.lrc',mimeType:'text/plain',
      buffer:Buffer.from('[00:01.00]All my letters are flying so far that I lose them now\n'+
        '[00:06.75]All the birds in the garden are flying out over the town\n'+
        '[00:12.22]So I’m always walking down a quiet street after the rain stops\n'+
        '[00:18.01]Lights go out')
    });
    await seekTo(3.35);
    const phrase=predicted.locator('.ymc-lyric-word');
    await predicted.locator('[data-current]').filter({hasText:/^so$/}).waitFor({timeout:3000});
    await seekTo(4.05);
    assert.equal(await phrase.nth(5).evaluate(word=>word.style.getPropertyValue('--fill')),'100%');
    assert.equal(await phrase.nth(6).evaluate(word=>word.hasAttribute('data-sung')),false);
    await seekTo(4.45);
    assert.equal(await predicted.locator('[data-current]').textContent(),'far');
    await seekTo(6.88);
    assert.equal(await predicted.locator('[data-current]').textContent(),'All');
    await seekTo(13.6);
    assert.equal(await phrase.nth(0).textContent(),'So');
    assert.equal(await phrase.nth(1).evaluate(word=>word.hasAttribute('data-sung')),false);
    await seekTo(14.05);
    assert.equal(await predicted.locator('[data-current]').textContent(),'I’m');
    await seekTo(13.6);
    assert.equal(await phrase.nth(1).evaluate(word=>word.hasAttribute('data-sung')),false);
    // A cached provider has two real cues and the selected local line
    // has one extra word. Keep the provider's second onset at 2 s.
    await nativeSettings.locator('input[type=file]').setInputFiles({
      name:'mixed.lrc',mimeType:'text/plain',
      buffer:Buffer.from('[00:01.00]Внешний текст encore\n[00:06.75]Другая строка')
    });
    await seekTo(2.1);
    const mixed=pane.locator('[data-ymc-current-line] [data-timing=aligned]');
    await mixed.waitFor({state:'attached',timeout:3500});
    assert.equal(await mixed.locator('[data-current]').textContent(),'текст');
    await seekTo(4.1);
    assert.equal(await mixed.locator('[data-current]').textContent(),'encore');
    const lookahead=page.locator('#p-lyricLookahead');
    assert.equal(await lookahead.isChecked(),false);
    await lookahead.evaluate(control=>control.click());
    assert.equal(await page.evaluate(()=>YMusicCustomizer.getTheme().lyricLookahead),true);
    assert.equal(await page.evaluate(()=>localStorage.getItem('ymc:lyric-rhythm:v1')),null);
    await page.reload();
    assert.equal(await page.locator('[data-tab=lyrics]').textContent(),'Текст трека');
    if (process.env.YMC_TEST_FONT) {
      const file=page.locator('#ymc-lyric-font-file');
      await file.setInputFiles(process.env.YMC_TEST_FONT);
      await page.waitForFunction(()=>document.fonts.check('16px YMC-Lyrics') && YMusicCustomizer.getTheme().lyricFont==='custom');
      await page.reload();
      await page.waitForFunction(()=>[...document.fonts].some(face=>face.family==='YMC-Lyrics' && face.status==='loaded'));
    }
    assert.deepEqual(errors,[]);
    const contrast=await page.evaluate(()=>{
      const tip=document.createElement('span');
      tip.setAttribute('role','tooltip');
      tip.style.cssText='color:#222;background:#252525';
      document.body.append(tip);
      YMusicCustomizer.update({panel:'#222222',text:'#222222',contrastGuard:true});
      const style=getComputedStyle(tip);
      return [style.color,style.backgroundColor];
    });
    assert.notEqual(contrast[0],contrast[1]);
    assert.notEqual(contrast[0],'rgb(34, 34, 34)');
    console.log('PASS: Wave lyrics, native fetch, seek, persistent accent, source, independent appearance and closing');
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
