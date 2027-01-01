'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

async function check(browser, platform) {
  const page = await browser.newPage({viewport:{width:1280,height:840}});
  page.setDefaultTimeout(6000);
  const errors = [], lookups = [];
  page.on('pageerror', error => errors.push(error.message));
  // No online lookups. Simulate plain lyrics from the last HTTP provider.
  await page.route(/^https?:/, async route => {
    const url = new URL(route.request().url());
    const title = url.searchParams.get('track_name');
    if (url.hostname === 'lrclib.net') {
      lookups.push(title);
      if (title === 'Без меток') return route.fulfill({json:{plainLyrics:'Обычная строка'}});
      return route.fulfill({json:{instrumental:true}});
    }
    if (url.hostname === 'lrc.red') return route.fulfill({json:{hits:[]}});
    return route.fulfill({status:404});
  });
  await page.addInitScript(()=>{
    if (!localStorage.getItem('ymc:last-version')) localStorage.setItem('ymc:last-version','0.15.6');
  });
  await page.goto(pathToFileURL(path.resolve(__dirname,'..',platform,'demo.html')).href);
  const ui = page.locator('#ymusic-customizer-root');
  const notes = ui.locator('#ymc-whats-new');
  await notes.waitFor();
  assert.match(await notes.innerText(),/скрывать кнопку текста/);
  await ui.locator('#ymc-release-later').click();
  await page.evaluate(()=>{
    const hero=document.createElement('section');
    hero.dataset.testId='VIBE_PAGE';
    hero.style.cssText='position:fixed;inset:30px 10px 100px 100px;z-index:10;background:#181818';
    hero.innerHTML='<div class="VibePlayerControls_root__fixture" style="position:absolute;left:6px;bottom:110px"><button>Play</button></div>';
    document.body.append(hero);
    window.nativeCalls=[];
    const lyrics={async getData(id){
      nativeCalls.push(id);
      this.currentTrackId=String(id);
      this.isResolved=true;
      this.lines=[{text:id===2 ? '♪' : 'Строка '+id,fromSec:1,toSec:3}];
    }};
    const entity={};
    const model={isRootModel:true,sonataState:{entityMeta:entity,position:0,duration:20},fullscreenPlayer:{syncLyrics:lyrics}};
    document.querySelector('.PlayerBarDesktop_root__demo').__reactFiber$test={memoizedProps:{value:model}};
    window.pick=([id,title,available=false])=>{
      Object.assign(entity,{id,title,isSyncLyricsAvailable:available});
      navigator.mediaSession.metadata=new MediaMetadata({title,artist:'Исполнитель'});
      YMusicCustomizer.update({});
    };
    window.ymMods={lookupMornye:async ({title})=>{
      if (title==='Ожидание') return new Promise(resolve=>window.finishCurrent=()=>resolve({lyrics:'Обычный текст'}));
      if (title==='Задержка') return new Promise(resolve=>window.finishOld=()=>resolve({lyrics:'Прошлая песня'}));
      return {};
    }};
    pick([1,'Первый',true]);
    YMusicCustomizer.open();
  });
  const button = page.locator('[data-ymc-wave-lyrics-button]');
  const pane = page.locator('[data-ymc-wave-lyrics][data-visible]');
  const toggle = ui.locator('#p-hideWaveLyricsWithoutText');
  const pick = (...args) => page.evaluate(args=>window.pick(args),args);
  const update = data => page.evaluate(data=>YMusicCustomizer.update(data),data);
  await ui.locator('[data-tab=layout]').click();
  if (!await toggle.isVisible()) await ui.locator('#ymc-home-visibility .section-toggle').click();
  assert.equal(await toggle.isChecked(),false);
  assert.deepEqual(await page.evaluate(()=>nativeCalls),[]);
  await toggle.check();
  await ui.locator('#ymc-close').click();
  await page.waitForFunction(()=>nativeCalls.includes(1));
  assert.equal(await button.isVisible(),true);
  assert.deepEqual(lookups,[]);
  await pick(10,'Ожидание');
  await page.waitForFunction(()=>!!window.finishCurrent);
  assert.equal(await button.isVisible(),true);
  assert.equal(await button.getAttribute('aria-busy'),'true');
  await page.evaluate(()=>finishCurrent());
  await page.locator('[data-ymc-wave-lyrics-button][aria-busy=false]').waitFor();
  await pick(2,'Пустой ответ',true);
  await button.waitFor({state:'hidden'});
  await page.waitForFunction(()=>nativeCalls.includes(2));
  await update({hideVibeControls:true});
  await page.locator('[data-ymc-wave-floating]').waitFor({state:'hidden'});
  await pick(3,'Без меток');
  await button.waitFor();
  assert.ok(lookups.includes('Без меток'));
  await button.click();
  await pane.getByText('Обычная строка').waitFor();
  await update({lyricNotice:true,hideVibeControls:false});
  await pick(4,'Инструментал');
  await button.waitFor({state:'hidden'});
  await page.waitForFunction(()=>!document.querySelector('[data-ymc-wave-lyrics-open]'));
  await pick(5,'Снова слова',true);
  await pane.getByText('Строка 5').waitFor();
  await button.click();
  await page.evaluate(()=>{
    pick([6,'Пропуск',true]);
    pick([7,'Задержка']);
  });
  await page.waitForFunction(()=>!!window.finishOld);
  await pick(8,'Без слов');
  await page.evaluate(()=>finishOld());
  await page.locator('[data-ymc-wave-lyrics-button][aria-busy=false]').waitFor({state:'attached'});
  assert.equal(await button.isVisible(),false);
  assert.ok(lookups.includes('Без слов'));
  assert.ok(!(await page.evaluate(()=>nativeCalls)).includes(6));
  await update({hideWaveLyricsWithoutText:false});
  await button.click();
  await pane.getByText('Текст песни не найден.',{exact:true}).waitFor();
  await pane.locator('input[type=file]').setInputFiles({
    name:'import.lrc',mimeType:'text/plain',buffer:Buffer.from('[00:01.00]Из файла')
  });
  await pane.getByText('Из файла',{exact:true}).waitFor();
  await button.click();
  await update({hideWaveLyricsWithoutText:true});
  await pick(9,'Другой');
  await pick(8,'Без слов');
  await button.waitFor();
  await button.click();
  await pane.getByText('Из файла',{exact:true}).waitFor();
  await update({waveLyricsButton:false});
  assert.equal(await button.count(),0);
  assert.equal(await toggle.isDisabled(),true);
  await update({waveLyricsButton:true});
  await page.reload();
  await page.waitForFunction(()=>window.YMusicCustomizer?.getTheme().hideWaveLyricsWithoutText);
  assert.equal(await notes.isVisible(),false);
  await page.evaluate(()=>YMusicCustomizer.open());
  await ui.locator('#ymc-release-open').click();
  await notes.waitFor();
  assert.match(await notes.innerText(),/локальную статистику прослушиваний/);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS',platform,'home toggle, native, empty, external, stale response, file, persistence and update notes');
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.YMC_CHROMIUM});
  try { for (const platform of ['windows','macos']) await check(browser,platform); }
  finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
