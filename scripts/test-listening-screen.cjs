const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.YMC_CHROMIUM});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:760}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('https://lrclib.net/**',route=>route.fulfill({status:404}));
    await page.route('https://lyricsplus.prjktla.my.id/**',route=>route.fulfill({status:404}));
    await page.route('https://lrc.red/search.json?**',route=>{
      const query=new URL(route.request().url()).searchParams.get('q');
      const hits=query==='artist' ? [{title:'Проверка',artist:'Artist',isrc:'XXABC1234567'}] : [];
      return route.fulfill({json:{hits}});
    });
    await page.route('https://lrc.red/s/XXABC1234567.ttml',route=>route.fulfill({
      body:'<tt><body><p begin="0" end="4">Первая строка</p><p begin="4" end="9">Вторая строка</p></body></tt>'
    }));
    await page.goto(pathToFileURL(path.resolve(__dirname,process.argv.includes('--windows') ? '../windows/demo.html' : '../macos/demo.html')).href);
    await page.locator('[data-ymc-launcher]').waitFor();
    await page.evaluate(() => {
      const open = document.createElement('button');
      open.dataset.testId = 'FULLSCREEN_PLAYER_BUTTON';
      open.textContent = 'Развернуть';
      document.querySelector('.PlayerBarDesktop_root__demo').append(open);
      open.onclick = () => {
        const modal = document.createElement('div');
        modal.dataset.testId = 'FULLSCREEN_PLAYER_MODAL';
        modal.style.cssText = 'position:fixed;inset:0;z-index:2000';
        modal.innerHTML = `
          <div class="FullscreenPlayerDesktopContent_root__test" style="height:100%">
            <div data-test-id="FULLSCREEN_PLAYER_FULLSCREEN_CONTENT" class="FullscreenPlayerDesktopContent_fullscreenContent__test">
              <div data-test-id="FULLSCREEN_PLAYER_POSTER_CONTENT">
                <div class="FullscreenPlayerDesktopPoster_cover__test" style="background:#854982"></div>
                <div class="FullscreenPlayerDesktopControls_root__test">
                  <button class="FullscreenPlayerDesktopControls_playQueueButton__test">Очередь</button>
                  <div class="FullscreenPlayerDesktopControls_sonataControls__test">
                    <button>Назад</button><button data-test-id="PAUSE_BUTTON">Пауза</button><button>Вперёд</button><button>Повтор</button>
                  </div>
                  <div><button class="FullscreenPlayerDesktopControls_menuButton__test">Меню</button></div>
                  <button class="FullscreenPlayerDesktopControls_syncLyricsButton__test" data-test-id="PLAYERBAR_DESKTOP_SYNC_LYRICS_BUTTON">Текст</button>
                  <div class="FullscreenPlayerDesktopControls_bottomRightButtonsWrapper__test"><button class="FullscreenPlayerDesktopControls_likeButton__test">Лайк</button></div>
                </div>
              </div>
              <div class="FullscreenPlayerDesktopContent_info__test">
                <div class="FullscreenPlayerDesktopContent_meta__test"><b>Трек</b><div>Исполнитель</div></div>
                <div class="FullscreenPlayerDesktopContent_sliderContainer__test"><input type="range"></div>
              </div>
            </div>
          </div>`;
        const content = modal.firstElementChild;
        const lyrics = modal.querySelector('[data-test-id=PLAYERBAR_DESKTOP_SYNC_LYRICS_BUTTON]');
        lyrics.onclick = () => {
          const side = content.querySelector('.FullscreenPlayerDesktopContent_additionalContent__test');
          if (side) side.remove();
          else content.insertAdjacentHTML('beforeend','<div class="FullscreenPlayerDesktopContent_additionalContent__test"><div data-test-id="SYNC_LYRICS_LINE">Выше</div><div data-test-id="SYNC_LYRICS_LINE" class="SyncLyricsScroller_line_active__test">Сейчас</div><div data-test-id="SYNC_LYRICS_LINE"><span class="SyncLyricsLine_root__test">Строка для проверки</span></div></div>');
          lyrics.setAttribute('aria-pressed',String(!side));
        };
        document.body.append(modal);
      };
    });
    await page.locator('#test-audio').click();
    const ui = page.locator('#ymusic-customizer-root');
    await page.locator('[data-ymc-launcher]').click();
    await ui.locator('#ymc-player-open').click();
    const stage = page.locator('[data-ymc-scene]');
    const deck = stage.locator('[data-test-id=FULLSCREEN_PLAYER_FULLSCREEN_CONTENT]');
    const side = stage.locator('[class*=additionalContent__]');
    const cover = deck.locator('[class*=Poster_cover__]');
    const controls = deck.locator('[class*=Controls_root__]');
    const info = deck.locator('[class*=Content_info__]');
    await side.waitFor();
    assert.equal(await stage.getAttribute('data-ymc-scene'),'cards');
    assert((await cover.boundingBox()).width > 1.8*(await cover.boundingBox()).height);
    assert((await controls.boundingBox()).y >= (await info.boundingBox()).y + (await info.boundingBox()).height-1);
    assert((await side.boundingBox()).x >= (await deck.boundingBox()).x + (await deck.boundingBox()).width);
    const verifyButtons = async () => {
      const centres = await controls.locator('button:visible').evaluateAll(buttons=>buttons.map(el=>{
        const {y,height} = el.getBoundingClientRect();
        return Math.round(y+height/2);
      }));
      assert.equal(new Set(centres.slice(1,5)).size,1,'transport should form one centred row');
      assert.equal(new Set([centres[0],...centres.slice(5)]).size,1,'secondary actions should share a row');
      const anchor=controls.getByRole('button',{name:'Текст'});
      const offset=controls.locator('.ymc-lyrics-offset summary');
      assert(await anchor.evaluate(el=>el.nextElementSibling?.matches('.ymc-lyrics-tools')));
      assert(await offset.isHidden(),'a native menu hosts the lyrics tools instead of an extra button');
      const wide = (await deck.boundingBox()).width >= 410;
      assert(wide ? centres[0] === centres[1] : centres[0] > centres[1],JSON.stringify(centres));
      const outer=await controls.boundingBox();
      const bounds=await controls.locator('button:visible, summary:visible').evaluateAll(nodes=>{
        const boxes=nodes.map(node=>node.getBoundingClientRect());
        const last=Math.max(...boxes.map(box=>Math.round(box.y+box.height/2)));
        return boxes.filter(box=>Math.round(box.y+box.height/2)===last).map(({left,right})=>({left,right}));
      });
      const center=(Math.min(...bounds.map(box=>box.left))+Math.max(...bounds.map(box=>box.right)))/2;
      assert(Math.abs(center-outer.x-outer.width/2)<3,'the control group is centered under the progress bar');
    };
    await verifyButtons();
    await page.evaluate(()=>YMusicCustomizer.update({fullscreenParticles:'mix',lyricDepth:true}));
    const sky = stage.locator('.ymc-sky');
    await sky.waitFor();
    assert.equal(await sky.locator('i').count(),20);
    assert.equal(await sky.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
    await page.evaluate(()=>YMusicCustomizer.update({particleDensity:175,particleBrightness:60,particleBeat:80,lyricTilt:16}));
    await page.waitForFunction(()=>document.querySelector('.ymc-sky')?.childElementCount===35);
    assert.equal(await sky.evaluate(el=>getComputedStyle(el).opacity),'0.6');
    await page.waitForFunction(()=>Number(document.querySelector('.ymc-sky').style.getPropertyValue('--sky-beat'))>.06);
    const lines = side.locator('[data-test-id=SYNC_LYRICS_LINE]');
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-test-id=SYNC_LYRICS_LINE]')).filter === 'blur(2px)');
    assert.equal(await lines.nth(1).evaluate(el=>getComputedStyle(el).filter),'none');
    assert.match(await lines.nth(2).evaluate(el=>getComputedStyle(el).filter),/blur/);
    await page.setViewportSize({width:390,height:720});
    assert((await side.boundingBox()).y >= (await deck.boundingBox()).y + (await deck.boundingBox()).height-1);
    await verifyButtons();
    await page.setViewportSize({width:1280,height:760});
    await page.evaluate(() => YMusicCustomizer.update({fullscreenDesign:'disc'}));
    await page.locator('[data-ymc-scene=disc]').waitFor();
    const square = await cover.boundingBox();
    assert(Math.abs(square.width-square.height)<2,JSON.stringify([square, await cover.evaluate(el => [getComputedStyle(el).aspectRatio,getComputedStyle(el).width,getComputedStyle(el).height,getComputedStyle(el.parentElement).display]) ]));
    assert.equal(await deck.evaluate(el=>getComputedStyle(el,'::before').animationPlayState),'running');
    await verifyButtons();
    for (const mode of ['snow','comets','stars','hearts','rain']) {
      await page.evaluate(mode=>YMusicCustomizer.update({fullscreenParticles:mode}),mode);
      await sky.locator('[data-kind='+mode+']').first().waitFor({state:'attached'});
      assert.equal(await sky.count(),1);
    }
    await page.emulateMedia({reducedMotion:'reduce'});
    assert(await sky.isHidden());
    assert.equal(await deck.evaluate(el=>getComputedStyle(el,'::before').animationName),'none');
    await stage.getByRole('button',{name:'Текст'}).click();
    await side.waitFor({state:'detached'});
    await page.evaluate(()=>{
      navigator.mediaSession.metadata=new MediaMetadata({title:'Проверка',artist:'Артист'});
      navigator.mediaSession.playbackState='paused';
    });
    await stage.getByRole('button',{name:'Текст',exact:true}).click();
    await side.waitFor();
    await page.evaluate(()=>{
      const stage=document.querySelector('[data-ymc-scene]');
      const side=stage.querySelector('[class*=additionalContent__]');
      side.innerHTML='<div data-test-id="SYNC_LYRICS_LINE"><span class="SyncLyricsLine_root__test">...</span></div>';
      YMusicCustomizer.update({lyricAttribution:true});
    });
    const fallback=stage.locator('[data-ymc-fallback-lyrics]');
    await fallback.getByRole('button',{name:'Первая строка'}).waitFor({timeout:5000});
    await stage.getByText('Текст lrc.red · тайминг строк',{exact:true}).waitFor({timeout:5000});
    const nativeText=stage.locator('[data-ymc-hidden-native-lyrics] .SyncLyricsLine_root__test');
    await nativeText.evaluate(el=>{el.textContent='Строка Яндекс Музыки';});
    await fallback.getByRole('button',{name:'Первая строка'}).waitFor();
    assert(await nativeText.isHidden());
    const offsetTools=stage.locator('.ymc-lyrics-tools');
    await controls.getByRole('button',{name:'Меню'}).click();
    await offsetTools.waitFor({timeout:3000});
    const offset=offsetTools.locator('input[type=range]');
    await offset.waitFor();
    await page.evaluate(()=>YMusicCustomizer.update({lyricOffsetButton:false}));
    await offset.waitFor({state:'hidden'});
    assert(await offsetTools.locator('[data-lyric-pick=yandex]').isVisible());
    await controls.getByRole('button',{name:'Меню'}).click();
    await fallback.getByRole('button',{name:'Вторая строка'}).waitFor();
    await page.evaluate(()=>{navigator.mediaSession.metadata=new MediaMetadata({title:'Другой трек',artist:'Артист'});});
    await fallback.waitFor({state:'detached'});
    await side.getByText('Строка Яндекс Музыки',{exact:true}).waitFor();
    await stage.getByRole('button',{name:'Текст',exact:true}).click();
    await fallback.waitFor({state:'detached'});
    await side.waitFor({state:'detached'});
    await page.evaluate(() => YMusicCustomizer.update({fullscreenDesign:'cards'}));
    await page.locator('[data-ymc-scene=cards]').waitFor();
    assert.equal(await side.count(),0,'closing the lyrics must survive refresh');
    await page.evaluate(() => YMusicCustomizer.update({fullscreenDesign:'classic'}));
    await stage.waitFor({state:'detached'});
    assert.equal(await page.locator('[data-test-id=FULLSCREEN_PLAYER_MODAL]').count(),1);
    await page.evaluate(()=>YMusicCustomizer.update({fullscreenParticles:'none'}));
    await page.locator('.ymc-sky').waitFor({state:'detached'});
    assert.deepEqual(errors,[]);
    console.log('PASS: native player entry, controls, two designs, portrait viewport, motion preference and classic restore');
  } finally { await browser.close(); }
})().catch(err=>{console.error(err); process.exitCode=1;});
