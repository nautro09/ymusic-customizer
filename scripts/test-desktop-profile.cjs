// Export the real store archive and restore it into an independent profile.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.YMC_CHROMIUM});
  const errors=[];
  try {
    async function open(platform) {
      const page=await browser.newPage({viewport:{width:1440,height:840}});
      page.setDefaultTimeout(7500);
      page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
      await page.route(/^https?:/,r=>r.abort());
      await page.addInitScript(platform=>{
        Object.defineProperty(navigator,'platform',{value:platform==='windows'?'Win32':'MacIntel'});
        const first=platform==='windows';
        const bridge={
          getState:async()=>({ok:true,config:window.testConfig}),
          setConfig:async cfg=>{window.testConfig=cfg;return {ok:true}}
        };
        window.testConfig={discordClientId:first?'123456789012345678':'',discordRpc:false,discordShowAlbum:first};
        window[first?'ymMods':'ymcMac']=bridge;
        if(first) {
          localStorage.setItem('ymc:editor:width','713');
          localStorage.setItem('ymc-widget-width','410');
          localStorage.setItem('ymc:lyric-offset-by-track:v1','{"id:234":420}');
          localStorage.setItem('ymc:plugins:fckcensor','{"enabled":true,"search":false,"exceptions":{"21":"Name"}}');
          localStorage.setItem('unrelated','UNRELATED_STORAGE');
        }
      },platform);
      await page.goto(pathToFileURL(path.resolve(platform,'demo.html')).href);
      await page.evaluate(()=>YMusicCustomizer.open());
      const ui=page.locator('#ymusic-customizer-root');
      await ui.locator('[data-tab=library]').click();
      return {page,ui};
    }
    const save=async(ui,name)=>{
      await ui.locator('#ymc-library-name').fill(name);
      await ui.locator('#ymc-library-save').click();
      await ui.locator('[data-store-card]',{hasText:name}).waitFor();
    };
    const {page,ui}=await open('windows');
    const png=await page.evaluate(()=>{
      const el=document.createElement('canvas');
      const ctx=el.getContext('2d');ctx.fillStyle='#774456';ctx.fillRect(0,0,320,180);
      return el.toDataURL().split(',')[1];
    });
    await ui.locator('#ymc-vibe-file').setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
    await page.locator('[data-ymc-app-media]').waitFor();
    await page.evaluate(()=>YMusicCustomizer.update({name:'Полная тема',waveStyle:'rings',customCss:'body {--test-profile:1}',spectrumBands:42,background:'#252137'}));
    await save(ui,'Кольца');
    await page.evaluate(()=>YMusicCustomizer.update({waveStyle:'custom',accent:'#7722BE'}));
    await save(ui,'Переливы');
    const expected=await page.evaluate(()=>YMusicCustomizer.getTheme());
    if (process.env.YMC_PROFILE_PREVIEW) await ui.locator('.store-backup').screenshot({path:process.env.YMC_PROFILE_PREVIEW});
    const pending=page.waitForEvent('download');
    await ui.locator('#ymc-library-backup').click();
    const download=await pending;
    const buffer=await fs.readFile(await download.path());
    assert.match(download.suggestedFilename(),/\.ymcbackup$/);
    assert(!buffer.includes('UNRELATED_STORAGE'));
    const target=await open('macos');
    const send=bytes=>target.ui.locator('#ymc-library-restore-file').setInputFiles({
      name:'transfer.ymcbackup',mimeType:'application/octet-stream',buffer:bytes
    });
    const check=txt=>target.ui.locator('#ymc-notice').filter({hasText:txt}).waitFor();
    await save(target.ui,'Старая тема');
    const original=await target.page.evaluate(()=>YMusicCustomizer.getTheme());
    const broken=Buffer.from(buffer);
    broken[broken.length-1]^=1;
    await send(broken);
    await check('повреждён');
    assert.deepEqual(await target.page.evaluate(()=>YMusicCustomizer.getTheme()),original);
    target.page.once('dialog',d=>d.dismiss());
    await send(buffer);
    await check('отменён');
    assert.deepEqual(await target.page.evaluate(()=>YMusicCustomizer.getTheme()),original);
    for(let i=0;i<2;i++) {
      target.page.once('dialog',d=>{assert(d.message().includes('CSS'));d.accept()});
      await send(buffer);
      await check('Настройки восстановлены');
      assert.deepEqual(await target.page.evaluate(()=>YMusicCustomizer.getTheme()),expected);
      assert.equal(await target.ui.locator('[data-store-card]').count(),3);
      await target.ui.locator('[data-store-card]',{hasText:'Старая тема'}).waitFor();
      await target.ui.locator('[data-store-group=files]').click();
      assert.equal(await target.ui.locator('[data-store-card]').count(),1);
      await target.page.locator('[data-ymc-app-media]').waitFor();
    }
    assert.deepEqual(await target.page.evaluate(()=>[
      localStorage.getItem('ymc:editor:width'),localStorage.getItem('ymc-widget-width'),
      JSON.parse(localStorage.getItem('ymc:lyric-offset-by-track:v1'))['id:234'],
      JSON.parse(localStorage.getItem('ymc:plugins:fckcensor')).search,testConfig.discordClientId
    ]),['713','410',420,false,'123456789012345678']);
    await target.page.reload();
    await target.page.locator('[data-ymc-app-media]').waitFor();
    assert.deepEqual(await target.page.evaluate(()=>YMusicCustomizer.getTheme()),expected);
    assert.deepEqual(errors,[]);
    console.log('PASS Windows -> macOS: archive, settings, CSS, themes, media, merge, duplicate, corrupt file, cancel, reload');
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
