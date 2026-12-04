const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({executablePath: process.env.YMC_CHROMIUM});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      localStorage.setItem('ymc:last-version','0.12.0');
      localStorage.setItem('ymc:theme:v2',JSON.stringify({version:2,enabled:true, wordSync:true, fullscreenGlass:true,
        fullscreenLayout:'wide', patternEnabled:true, hideCornerPromo:true, hideNavAvatar:true}));
    });
    await page.route('https://lrc.red/search.json?**', r => r.fulfill({json:{hits:[{title:'Test',artist:'Artist',isrc:'XXABC1234567',duration:207}]}}));
    await page.route('https://lrc.red/s/XXABC1234567.ttml', r => r.fulfill({body:'<tt><body><p><span begin="1">One</span> <span begin="10">two</span></p></body></tt>'}));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../macos/demo.html')).href);
    await page.locator('[data-ymc-launcher]').waitFor();
    await page.evaluate(() => {
      navigator.mediaSession.metadata = new MediaMetadata({title:'Test',artist:'Artist'});
      const promo = document.createElement('button');
      promo.dataset.testId = 'MAIN_PAGE_ENTRY_POINT_BUTTON';
      document.body.append(promo);
      const modal = document.createElement('div');
      modal.dataset.testId = 'FULLSCREEN_PLAYER_MODAL';
      modal.innerHTML = '<div class="FullscreenPlayerDesktopContent_root__test"><div data-test-id="SYNC_LYRICS_LINE" class="SyncLyricsScroller_line_active__test"><span class="SyncLyricsLine_root__test">One two</span></div></div>';
      document.body.append(modal);
      document.querySelector('input[class*=ProgressBar_slider]').value = 4;
    });
    const words = page.locator('[data-ymc-lyric] [data-sung]');
    try { await words.first().waitFor({timeout:5000}); }
    catch (error) {
      console.error(errors, await page.evaluate(() => ({
        theme:YMusicCustomizer.getTheme().wordSync,modal:document.querySelector('[data-test-id=FULLSCREEN_PLAYER_MODAL]').outerHTML.slice(0,600),
        title:navigator.mediaSession.metadata?.title, audio:document.querySelector('audio').duration,
        slider:document.querySelector('input[class*=ProgressBar_slider]').value,
        resources:performance.getEntriesByType('resource').filter(r=>r.name.includes('lrc.red')).map(r=>r.name)
      })));
      throw error;
    }
    assert.equal(await words.count(),1);
    await page.evaluate(() => {document.querySelector('input[class*=ProgressBar_slider]').value=13;});
    await words.nth(1).waitFor();
    await page.evaluate(() => {document.querySelector('input[class*=ProgressBar_slider]').value=4;});
    await words.nth(1).waitFor({state:'detached'});
    assert(await page.locator('[data-test-id=MAIN_PAGE_ENTRY_POINT_BUTTON]').isHidden());
    assert(await page.locator('[data-test-id=FULLSCREEN_PLAYER_MODAL] [data-ymc-pattern]').count());
    await page.evaluate(() => {navigator.mediaSession.metadata = new MediaMetadata({title:'Other',artist:'Artist'});});
    await page.locator('[data-ymc-lyric]').waitFor({state:'detached'});
    await page.evaluate(() => document.querySelector('[data-test-id=FULLSCREEN_PLAYER_MODAL]').remove());
    await page.locator('[data-ymc-launcher]').click();
    const ui = page.locator('#ymusic-customizer-root');
    await ui.locator('#ymc-pick-setting').click();
    await page.locator('.PlayerBarDesktop_root__demo').dispatchEvent('click');
    assert(await ui.locator('#ymc-player-layout').isVisible());
    assert(await ui.locator('#ymc-theme-status').isHidden());
    await ui.locator('#ymc-clear-pick').click();
    assert(await ui.locator('#ymc-theme-status').isVisible());
    assert.deepEqual(errors,[]);
    console.log('PASS: word timing, seeking, track change, pattern, promo and module filter');
  } finally { await browser.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
