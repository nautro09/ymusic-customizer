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
    await page.goto(pathToFileURL(path.resolve(__dirname,'../macos/demo.html')).href);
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
                  <div class="FullscreenPlayerDesktopControls_sonataControls__test"><button data-test-id="PAUSE_BUTTON">Пауза</button></div>
                  <button data-test-id="PLAYERBAR_DESKTOP_SYNC_LYRICS_BUTTON">Текст</button>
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
          else content.insertAdjacentHTML('beforeend','<div class="FullscreenPlayerDesktopContent_additionalContent__test"><div data-test-id="SYNC_LYRICS_LINE"><span class="SyncLyricsLine_root__test">Строка для проверки</span></div></div>');
          lyrics.setAttribute('aria-pressed',String(!side));
        };
        document.body.append(modal);
      };
    });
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
    await page.setViewportSize({width:390,height:720});
    assert((await side.boundingBox()).y >= (await deck.boundingBox()).y + (await deck.boundingBox()).height-1);
    await page.setViewportSize({width:1280,height:760});
    await page.evaluate(() => YMusicCustomizer.update({fullscreenDesign:'disc'}));
    await page.locator('[data-ymc-scene=disc]').waitFor();
    const square = await cover.boundingBox();
    assert(Math.abs(square.width-square.height)<2,JSON.stringify([square, await cover.evaluate(el => [getComputedStyle(el).aspectRatio,getComputedStyle(el).width,getComputedStyle(el).height,getComputedStyle(el.parentElement).display]) ]));
    assert.equal(await deck.evaluate(el=>getComputedStyle(el,'::before').animationPlayState),'running');
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await deck.evaluate(el=>getComputedStyle(el,'::before').animationName),'none');
    await stage.getByRole('button',{name:'Текст'}).click();
    await side.waitFor({state:'detached'});
    await page.evaluate(() => YMusicCustomizer.update({fullscreenDesign:'cards'}));
    await page.locator('[data-ymc-scene=cards]').waitFor();
    assert.equal(await side.count(),0,'closing the lyrics must survive refresh');
    await page.evaluate(() => YMusicCustomizer.update({fullscreenDesign:'classic'}));
    await stage.waitFor({state:'detached'});
    assert.equal(await page.locator('[data-test-id=FULLSCREEN_PLAYER_MODAL]').count(),1);
    assert.deepEqual(errors,[]);
    console.log('PASS: native player entry, controls, two designs, portrait viewport, motion preference and classic restore');
  } finally { await browser.close(); }
})().catch(err=>{console.error(err); process.exitCode=1;});
