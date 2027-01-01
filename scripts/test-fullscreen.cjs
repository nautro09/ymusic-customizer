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
      localStorage.setItem('ymc:last-version','0.15.11');
      localStorage.setItem('ymc:theme:v2',JSON.stringify({version:2,enabled:true, wordSync:true, fullscreenGlass:true, lyricPauseDots:true,
        fullscreenLayout:'wide', patternEnabled:true, hideCornerPromo:true, hideNavAvatar:true}));
    });
    await page.route('https://lrc.red/search.json?**', r => r.fulfill({json:{hits:[{title:'One',artist:'Artist',isrc:'XXABC1234567',duration:207}]}}));
    await page.route('https://lrc.red/s/XXABC1234567.ttml', r => r.fulfill({body:'<tt><body><p><span begin="1000ms" end="4.5">One</span> <span begin="10">two</span></p><p><span begin="20" end="24">Deep blue</span></p><p><span begin="50" end="54">Deep blue</span></p></body></tt>'}));
    await page.goto(pathToFileURL(path.resolve(__dirname,process.argv.includes('--windows') ? '../windows/demo.html' : '../macos/demo.html')).href);
    await page.locator('[data-ymc-launcher]').waitFor();
    await page.evaluate(() => {
      navigator.mediaSession.metadata = new MediaMetadata({title:'One',artist:'Artist'});
      const promo = document.createElement('button');
      promo.dataset.testId = 'MAIN_PAGE_ENTRY_POINT_BUTTON';
      document.body.append(promo);
      const modal = document.createElement('div');
      modal.dataset.testId = 'FULLSCREEN_PLAYER_MODAL';
      modal.innerHTML = '<div class="FullscreenPlayerDesktopContent_root__test"><div data-test-id="SYNC_LYRICS_LINE" class="SyncLyricsScroller_line_active__test"><span class="SyncLyricsLine_root__test">One two</span></div></div><div class="SyncLyricsScroller_root__test" style="height:16px;overflow:auto"><div style="height:40px"></div></div>';
      document.body.append(modal);
      const close = document.createElement('button');
      close.className = 'FullscreenPlayerDesktop_closeButton__test';
      close.textContent = '×';
      modal.append(close);
      modal.querySelector('[data-test-id=SYNC_LYRICS_LINE]').__reactFiber$test = {key:'2:12'};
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
    await page.locator('[data-timing=word]').waitFor();
    const scroller=page.locator('.SyncLyricsScroller_root__test');
    assert.equal(await scroller.evaluate(el=>getComputedStyle(el).scrollbarWidth),'none');
    assert.equal(await scroller.evaluate(el=>getComputedStyle(el,'::-webkit-scrollbar').display),'none');
    const edgeProtection=await words.first().evaluate(el=>{
      const style=getComputedStyle(el);
      return [parseFloat(style.paddingInlineStart),parseFloat(style.marginInlineStart),
        parseFloat(getComputedStyle(el.closest('[data-test-id=SYNC_LYRICS_LINE]')).paddingInlineStart)];
    });
    assert(edgeProtection[0]>0 && edgeProtection[1]===-edgeProtection[0] && edgeProtection[2]>=8);
    assert(await words.first().evaluate(el=>el.hasAttribute('data-keyword') && el.hasAttribute('data-hold')));
    await page.waitForFunction(()=>parseFloat(document.querySelector('[data-hold]').style.getPropertyValue('--halo'))>0);
    assert.match(await words.first().getAttribute('style'),/--ymc-flow-lift/);
    assert.match(await words.first().locator('span').first().getAttribute('style'),/--ymc-glyph-lift/);
    assert(await words.first().evaluate(el=>getComputedStyle(el).textShadow==='none' &&
      [...el.children].every(glyph=>getComputedStyle(glyph).textShadow==='none')),'no shadow over the unfinished word');
    const pause=page.locator('[data-ymc-lyric-pause]');
    await page.evaluate(()=>{document.querySelector('input[class*=ProgressBar_slider]').value=7;});
    assert.equal(await page.evaluate(()=>YMusicCustomizer.getTheme().lyricPauseDots),false);
    await page.waitForTimeout(400);
    assert(await pause.isHidden());
    await page.evaluate(()=>YMusicCustomizer.update({lyricPauseDots:true}));
    await pause.waitFor();
    assert.equal(await pause.locator(':scope > span').count(),3);
    await page.evaluate(()=>YMusicCustomizer.update({lyricPauseDots:false}));
    await pause.waitFor({state:'hidden',timeout:3000});
    await page.evaluate(()=>YMusicCustomizer.update({lyricPauseDots:true}));
    await pause.waitFor({timeout:3000});
    await page.evaluate(()=>{document.querySelector('input[class*=ProgressBar_slider]').value=4;});
    await pause.waitFor({state:'hidden'});
    const glass = page.locator('button.FullscreenPlayerDesktop_closeButton__test');
    await glass.hover({force:true});
    assert.match(await glass.evaluate(el => getComputedStyle(el).backdropFilter), /blur/);
    await glass.dispatchEvent('pointermove',{clientX:12,clientY:20});
    assert.match(await glass.evaluate(el => el.style.getPropertyValue('--ymc-light-x')), /%/);
    assert.equal(await words.count(),1);
    await page.evaluate(() => {document.querySelector('input[class*=ProgressBar_slider]').value=13;});
    await words.nth(1).waitFor();
    await page.evaluate(() => {document.querySelector('input[class*=ProgressBar_slider]').value=4;});
    await words.nth(1).waitFor({state:'detached'});
    assert(await page.locator('[data-test-id=MAIN_PAGE_ENTRY_POINT_BUTTON]').isHidden());
    assert(await page.locator('[data-test-id=FULLSCREEN_PLAYER_MODAL] [data-ymc-pattern]').count());
    await page.evaluate(() => {
      navigator.mediaSession.playbackState = 'paused';
      const slider = document.querySelector('input[class*=ProgressBar_slider]');
      slider.step = '.01';
      slider.value = 9.94;
      YMusicCustomizer.update({lyricMotion:'tremble'});
    });
    const layer = page.locator('[data-ymc-motion=tremble]');
    await layer.waitFor();
    assert.equal(await words.count(),1);
    const tools=page.locator('.ymc-lyrics-offset');
    await tools.locator('summary').click();
    await tools.getByRole('slider').fill('180');
    await words.nth(1).waitFor();
    assert(Number(await words.nth(1).evaluate(el=>el.style.getPropertyValue('--word-scale'))) > 1);
    await tools.getByRole('button',{name:'Сбросить'}).click();
    await tools.locator('summary').click();
    await page.evaluate(() => {
      document.querySelector('input[class*=ProgressBar_slider]').value=9.35;
      navigator.mediaSession.playbackState='playing';
    });
    await words.nth(1).waitFor({state:'detached'});
    await words.nth(1).waitFor({timeout:1800});
    await page.evaluate(() => { navigator.mediaSession.playbackState='paused'; });
    await page.evaluate(() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const fill = () => words.nth(1).evaluate(el=>el.style.getPropertyValue('--fill'));
    const pausedFill = await fill();
    await page.waitForTimeout(140);
    assert.equal(await fill(),pausedFill);
    await page.evaluate(() => {document.querySelector('input[class*=ProgressBar_slider]').value=4;});
    await words.nth(1).waitFor({state:'detached'});
    await page.evaluate(() => {
      const row=document.querySelector('[data-test-id=SYNC_LYRICS_LINE]');
      row.__reactFiber$test.key='30:35';
      row.querySelector('[data-ymc-replaced]').textContent='Deep blue';
      document.querySelector('input[class*=ProgressBar_slider]').value=31;
    });
    const first = page.locator('.ymc-lyric-word[data-current]');
    await page.waitForFunction(()=>document.querySelector('.ymc-lyric-word[data-current]')?.textContent==='Deep');
    assert.equal(await words.count(),1,'split a shared timestamp between the displayed words');
    await page.evaluate(()=>document.querySelector('input[class*=ProgressBar_slider]').value=33);
    await page.waitForFunction(()=>document.querySelector('.ymc-lyric-word[data-current]')?.textContent==='blue');
    assert(await first.evaluate(el=>el.hasAttribute('data-keyword')),'repeated phrase highlights one word');
    await page.evaluate(()=>{
      const row=document.querySelector('[data-test-id=SYNC_LYRICS_LINE]');
      row.__reactFiber$test.key='2:12';
      row.querySelector('[data-ymc-replaced]').textContent='One two';
      document.querySelector('input[class*=ProgressBar_slider]').value=4;
      navigator.mediaSession.metadata = new MediaMetadata({title:'Other',artist:'Artist'});
    });
    await page.locator('[data-timing=estimated]').waitFor();
    await words.nth(1).waitFor({timeout:3000});
    assert.equal(await words.count(),2,'a long instrumental gap should not stretch two words across ten seconds');
    for (const effect of ['drop','glide','type']) {
      await page.evaluate(effect => YMusicCustomizer.update({lyricEffect:effect}),effect);
      await page.locator('[data-ymc-lyric='+effect+']').waitFor();
      await page.evaluate(() => {document.querySelector('input[class*=ProgressBar_slider]').value=11;});
      await words.nth(1).waitFor();
      await page.evaluate(() => {document.querySelector('input[class*=ProgressBar_slider]').value=2.1;});
      await words.nth(1).waitFor({state:'detached'});
    }
    await page.evaluate(() => {
      const row=document.querySelector('[data-test-id=SYNC_LYRICS_LINE]');
      const next=row.cloneNode(false);
      next.className='';
      next.__reactFiber$test={key:'12:16'};
      next.innerHTML='<span class="SyncLyricsLine_root__test">Next line sings</span>';
      row.after(next);
      navigator.mediaSession.playbackState='playing';
      navigator.mediaSession.setPositionState({position:12.03,duration:207});
    });
    const nextLine=page.locator('[data-ymc-current-line] [data-ymc-lyric]');
    await nextLine.getByText('sings').waitFor();
    assert.equal(await nextLine.evaluate(el=>getComputedStyle(el.parentElement).opacity),'1');
    const glyph=nextLine.locator('.ymc-lyric-word[data-current] > span').first();
    await glyph.waitFor();
    assert.match(await glyph.evaluate(el=>getComputedStyle(el).backgroundImage),/linear-gradient/);
    await page.evaluate(() => {
      navigator.mediaSession.setPositionState({position:11.92,duration:207});
    });
    const stable=await page.evaluate(() => new Promise(resolve=>requestAnimationFrame(()=>{
      resolve(document.querySelector('[data-ymc-current-line] [data-ymc-lyric]')?.textContent);
    })));
    assert.match(stable,/Next line/,'a minor clock correction keeps the active phrase');
    await page.evaluate(() => {
      const row=[...document.querySelectorAll('[data-test-id=SYNC_LYRICS_LINE]')].find(row=>row.__reactFiber$test?.key==='12:16');
      row.remove();
      navigator.mediaSession.playbackState='paused';
      navigator.mediaSession.setPositionState({position:2.1,duration:207});
    });
    await page.evaluate(() => {
      YMusicCustomizer.update({lyricPredict:false,lyricAttribution:true});
      navigator.mediaSession.setActionHandler('seekto',event=>{window.lyricSeekTarget=event.seekTime;});
    });
    await page.locator('[data-timing=estimated]').waitFor({state:'detached'});
    const credit=page.locator('[data-ymc-lyrics-credit]');
    await credit.getByText('Текст Яндекс Музыки · тайминг строк',{exact:true}).waitFor();
    await page.locator('[data-test-id=SYNC_LYRICS_LINE]').click();
    assert.equal(await page.evaluate(()=>window.lyricSeekTarget),2.01);
    await tools.locator('summary').click();
    await tools.getByRole('button',{name:'На 50 миллисекунд раньше'}).click();
    const offsetValue=tools.locator('input[type=number]');
    assert.equal(await offsetValue.inputValue(),'50');
    await page.evaluate(()=>{navigator.mediaSession.metadata=new MediaMetadata({title:'Different track',artist:'Artist'});});
    await page.waitForFunction(()=>document.querySelector('.ymc-lyrics-offset input[type=number]').value==='0');
    await page.evaluate(()=>{navigator.mediaSession.metadata=new MediaMetadata({title:'Other',artist:'Artist'});});
    await page.waitForFunction(()=>document.querySelector('.ymc-lyrics-offset input[type=number]').value==='50');
    await tools.locator('summary').click();
    await tools.getByRole('button',{name:'Сбросить'}).click();
    assert.equal(await offsetValue.inputValue(),'0');
    await page.evaluate(() => document.querySelector('[data-test-id=FULLSCREEN_PLAYER_MODAL]').remove());
    await page.locator('[data-ymc-launcher]').click();
    const ui = page.locator('#ymusic-customizer-root');
    await ui.locator('#ymc-pick-setting').click();
    const bar = await page.locator('.PlayerBarDesktop_root__demo').boundingBox();
    await page.mouse.move(bar.x+8,bar.y+bar.height/2);
    await ui.locator('#ymc-pick-outline').waitFor();
    await page.mouse.click(bar.x+8,bar.y+bar.height/2);
    assert(await ui.locator('#ymc-player-layout').isVisible());
    assert(await ui.locator('#ymc-theme-status').isHidden());
    await ui.locator('#ymc-clear-pick').click();
    assert(await ui.locator('#ymc-theme-status').isVisible());
    await ui.locator('#ymc-pick-setting').click();
    await page.keyboard.press('Escape');
    assert(await ui.locator('#ymc-pick-surface').isHidden());
    await ui.locator('[data-tab=layout]').click();
    await ui.locator('#ymc-home-sidebar .section-toggle').click();
    const avatar = ui.locator('#ymc-sidebar-items li').last();
    await avatar.getByRole('button',{name:'Показать: Иконка профиля'}).click();
    assert.equal(await page.evaluate(() => YMusicCustomizer.getTheme().hideNavAvatar),false);
    assert.equal(await ui.locator('#ymc-home-badges #p-hideCornerPromo').count(),1);
    await ui.locator('#ymc-close').click();
    await page.evaluate(()=>{
      const bar=document.querySelector('.PlayerBarDesktop_root__demo');
      const menuButton=document.createElement('button');
      menuButton.textContent='⋯';
      bar.querySelector('.Meta_root__demo').append(menuButton);
      menuButton.onclick=()=>{
        const menu=document.createElement('div');
        menu.id='desktop-track-menu';
        menu.style.cssText='position:fixed;top:48px;left:48px;z-index:100';
        menu.innerHTML='<div><span>Играть следующим</span></div><div><span>Добавить в конец очереди</span></div><div><span>О треке</span></div>';
        document.body.append(menu);
      };
      bar.querySelector('.PlayerBarDesktop_controls__demo').insertAdjacentHTML('beforeend',
        '<button data-test-id="PLAYERBAR_DESKTOP_SYNC_LYRICS_BUTTON" disabled>Текст</button><button data-test-id="FULLSCREEN_PLAYER_BUTTON">Экран</button>');
      document.querySelector('[data-test-id=FULLSCREEN_PLAYER_BUTTON]').onclick=()=>{
        const modal=document.createElement('div');
        modal.dataset.testId='FULLSCREEN_PLAYER_MODAL';
        modal.style.cssText='position:fixed;inset:0 0 0 245px';
        modal.innerHTML='<div class="FullscreenPlayerDesktopContent_root__test" style="height:100%"><div data-test-id="FULLSCREEN_PLAYER_FULLSCREEN_CONTENT"><div data-test-id="FULLSCREEN_PLAYER_POSTER_CONTENT"><div class="FullscreenPlayerDesktopControls_root__test"><span aria-disabled="true"><button data-test-id="PLAYERBAR_DESKTOP_SYNC_LYRICS_BUTTON">Текст</button></span></div></div></div></div>';
        document.body.append(modal);
      };
    });
    await page.getByRole('button',{name:'⋯',exact:true}).click();
    const desktopMenu=page.locator('#desktop-track-menu');
    await desktopMenu.getByText('Текст трека',{exact:true}).click();
    assert(await desktopMenu.getByRole('button',{name:'По приоритету'}).isVisible());
    await desktopMenu.evaluate(el=>el.remove());
    await page.locator('[data-ymc-bar-lyrics-toggle]').click();
    const stageToggle=page.locator('[data-ymc-full-lyrics-toggle]');
    await stageToggle.waitFor();
    assert.equal(await stageToggle.getAttribute('aria-pressed'),'true');
    assert.equal(await ui.locator('#ymc-pick-setting').isDisabled(),true);
    const collection=page.getByText('Коллекция',{exact:true}).first();
    await collection.evaluate(node=>node.addEventListener('click',()=>node.dataset.clicked='true',{once:true}));
    await collection.click();
    assert.equal(await collection.getAttribute('data-clicked'),'true');
    const externalPane=page.locator('[data-ymc-fallback-lyrics]');
    assert.equal(await externalPane.count(),0);
    await page.evaluate(()=>YMusicCustomizer.update({lyricNotice:true}));
    await externalPane.waitFor({state:'attached'});
    await page.locator('[data-test-id=FULLSCREEN_PLAYER_FULLSCREEN_CONTENT]').evaluate(deck=>
      Promise.allSettled(deck.getAnimations().filter(a=>a.effect.getKeyframes().some(k=>k.translate)).map(a=>a.finished)));
    const closeGeometry=await stageToggle.evaluate(async button=>{
      const deck=document.querySelector('[data-test-id="FULLSCREEN_PLAYER_FULLSCREEN_CONTENT"]');
      const old=deck.getBoundingClientRect();
      button.click();
      await Promise.resolve();
      const movement=deck.getAnimations().find(animation=>animation.effect.getKeyframes().some(frame=>frame.translate));
      if (!movement) return null;
      movement.pause();
      movement.currentTime=0;
      const start=deck.getBoundingClientRect();
      movement.currentTime=movement.effect.getTiming().duration;
      const end=deck.getBoundingClientRect();
      movement.finish();
      return {jump:Math.abs(start.left-old.left),distance:Math.abs(end.left-start.left)};
    });
    assert.equal(await stageToggle.getAttribute('aria-pressed'),'false');
    assert.equal(await externalPane.evaluate(pane=>pane.inert && pane.hasAttribute('data-ymc-lyrics-exiting')),true);
    assert(closeGeometry && closeGeometry.jump<2 && closeGeometry.distance>10,JSON.stringify(closeGeometry));
    await externalPane.waitFor({state:'detached'});
    assert.deepEqual(errors,[]);
    console.log('PASS: word timing, seeking, track change, pattern, promo and module filter');
  } finally { await browser.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
