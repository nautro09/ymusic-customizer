const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

async function check(browser, platform) {
  const page = await browser.newPage({viewport:{width:1480,height:840}});
  page.setDefaultTimeout(5000);
  await page.addInitScript(platform=>Object.defineProperty(navigator,'platform',{value:platform==='windows'?'Win32':'MacIntel'}),platform);
  const errors = [];
  page.on('pageerror', error=>errors.push(error.message));
  await page.goto(pathToFileURL(path.resolve(__dirname,'..',platform,'demo.html')).href);
  await page.waitForFunction(()=>window.YMusicCustomizer);
  await page.evaluate(()=>{
    const hero=document.createElement('section');
    hero.dataset.testId='VIBE_PAGE';
    hero.style.cssText='position:fixed;left:120px;top:80px;width:720px;height:520px;z-index:10';
    hero.innerHTML=`
      <div data-test-id="VIBE_PLAYERBAR">
        <div class="ChangeVolume_root__fixture" style="display:inline-block"><button id="Volume">Звук</button></div>
        <button id="Dislike" data-test-id="DISLIKE_BUTTON">Дизлайк</button>
        <div data-test-id="VIBE_PLAYERBAR_TIMECODE_SLIDER">
          <span data-test-id="VIBE_PLAYERBAR_TRACK_NAME"><span id="Artist" class="VibePlayerbarMeta_artists__fixture">Артист</span> Трек</span>
          <span id="Time" data-test-id="VIBE_PLAYERBAR_TIMECODE">1:23</span>
        </div>
        <button id="Like" data-test-id="LIKE_BUTTON"><svg width="20" height="20"><circle cx="10" cy="10" r="8"/></svg></button>
        <button id="Menu" data-test-id="VIBE_PLAYERBAR_MORE">Меню</button>
        <button id="Repeat" data-ymmods="repeat">Повтор</button>
      </div>
      <div class="VibePlayerControls_root__fixture">
        <button id="Previous" class="VibePlayerControls_skipButton__fixture" data-test-id="PREVIOUS_TRACK_BUTTON">Назад</button>
        <button id="Play" data-test-id="PAUSE_BUTTON">Пауза</button>
        <button id="Next" class="VibePlayerControls_skipButton__fixture" data-test-id="NEXT_TRACK_BUTTON">Вперёд</button>
      </div>`;
    document.body.append(hero);
    YMusicCustomizer.update({wavePreviousCustom:true,waveLyricsButton:true,hideVibeRepeat:false});
    YMusicCustomizer.open();
  });
  const ui=page.locator('#ymusic-customizer-root');
  const pick=async selector=>{
    await ui.locator('#ymc-pick-setting').click();
    const box=await page.locator('[data-test-id=VIBE_PAGE] '+selector).boundingBox();
    assert(box,selector);
    const x=box.x+box.width/2,y=box.y+box.height/2;
    await page.mouse.move(x,y);
    const outline=await ui.locator('#ymc-pick-outline').boundingBox();
    assert(outline && Math.abs(outline.width-box.width)<1,selector+' outline');
    await page.mouse.click(x,y);
  };
  for (const key of ['Previous','Next','Play','Volume','Dislike','Menu','Like','Repeat','Lyrics']) {
    await pick(key==='Lyrics' ? '[data-ymc-wave-lyrics-button]' : '#'+key);
    const visible=await ui.locator('#ymc-home-buttons details:visible [data-prop$=Custom]').evaluateAll(nodes=>nodes.map(el=>el.dataset.prop));
    assert.deepEqual(visible,['wave'+key+'Custom']);
    const focus=ui.locator('[data-pick-focus]');
    assert.equal(await focus.count(),1);
    assert(await focus.locator('#p-wave'+key+'Custom').isVisible());
    assert(await ui.locator('#p-vibeControlsOpacity').isHidden());
    assert(await ui.locator('#ymc-home-builder').isHidden());
    assert(await ui.locator('#p-hideVibeControls').isHidden());
    assert.equal(await focus.evaluate(el=>getComputedStyle(el,'::after').pointerEvents),'none');
    assert.equal(await focus.evaluate(el=>getComputedStyle(el,'::after').maskComposite.split(',')[0]),'exclude');
    if(key==='Lyrics') assert(await ui.locator('#p-hideWaveLyricsWithoutText').isVisible());
    if (key==='Previous' && process.env.YMC_PICK_PREVIEW) {
      await page.waitForTimeout(380);
      await ui.locator('#ymc-editor').screenshot({path:process.env.YMC_PICK_PREVIEW+platform+'.png'});
    }
    await ui.locator('#ymc-pick-related').click();
    assert(await focus.locator('#p-wave'+key+'Custom').isVisible());
    assert(await ui.locator('#p-vibeControlsOpacity').isVisible());
    assert(await ui.locator(key==='Lyrics' ? '#p-waveLyricsButton' : '#p-hideVibe'+key).isVisible(),key);
    assert.equal(await ui.locator('#ymc-theme-heart').isVisible(),key==='Like');
    assert.equal(await ui.locator('#p-glowIntensity').isVisible(),key==='Play');
    assert(await ui.locator('#ymc-home-track').isHidden());
    if (key==='Previous') {
      await ui.locator('[data-number=wavePreviousOpacity]').fill('37');
      await ui.locator('[data-number=wavePreviousOpacity]').press('Enter');
      assert.equal(await page.evaluate(()=>YMusicCustomizer.getTheme().wavePreviousOpacity),37);
    }
    if (key==='Lyrics') assert(await ui.locator('#p-lyricPauseDots').isVisible());
  }
  await page.evaluate(()=>{
    document.querySelector('[data-test-id=VIBE_PAGE]').insertAdjacentHTML('beforeend',
      '<details class="ymc-lyrics-offset"><summary>Сдвиг</summary></details>');
  });
  await pick('.ymc-lyrics-offset summary');
  assert(await ui.locator('#p-waveOffsetButtonSame').isVisible());
  assert(await ui.locator('#p-lyricOffsetButton').isVisible());
  assert(await ui.locator('#p-waveLyricsButton').isHidden());
  assert(await ui.locator('#p-lyricPauseDots').isHidden());
  await pick('#Artist');
  assert(await ui.locator('#p-showWaveTrackArtist').isVisible());
  assert(await ui.locator('#p-showWaveTime').isHidden());
  await pick('#Time');
  assert(await ui.locator('#p-showWaveTrackArtist').isHidden());
  assert(await ui.locator('#p-showWaveTime').isVisible());
  assert(await ui.locator('[data-pick-focus] #p-showWaveTime').isVisible());
  await page.evaluate(()=>document.querySelector('[data-test-id=VIBE_PAGE]').remove());
  await page.emulateMedia({reducedMotion:'reduce'});
  const queue=page.locator('[data-test-id=PLAYERBAR_DESKTOP_PLAY_QUEUE_BUTTON]');
  const box=await queue.boundingBox();
  await ui.locator('#ymc-pick-setting').click();
  await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
  assert(await ui.locator('[data-pick-focus] #p-hideBarQueue').isVisible());
  assert(await ui.locator('#p-hideBarArtist').isHidden());
  assert.equal(await ui.locator('[data-pick-focus]').evaluate(el=>getComputedStyle(el,'::after').animationName),'none');
  await page.keyboard.press('Escape');
  assert.equal(await ui.locator('[data-pick-omit],[data-picked],[data-pick-focus]').count(),0);
  await page.evaluate(()=>YMusicCustomizer.update({lyricPauseDots:true}));
  await page.reload();
  await page.waitForFunction(()=>window.YMusicCustomizer);
  assert.equal(await page.evaluate(()=>YMusicCustomizer.getTheme().lyricPauseDots),true);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS: '+platform+' Wave picker, two bars, nested controls, settings and reset');
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.YMC_CHROMIUM});
  try {
    for (const platform of ['macos','windows']) await check(browser,platform);
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
