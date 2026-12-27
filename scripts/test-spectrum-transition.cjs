// Browser timing of the actual spectrum paint path. Only local artwork and a synthetic signal.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function measure(browser,platform,file) {
  const page=await browser.newPage({viewport:{width:1440,height:850}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const source=fs.readFileSync(file || platform+'/mod/ymusic-customizer.js','utf8');
  const version=source.match(/const version = '([^']+)'/)[1];
  await page.addInitScript(({version,platform})=>{
    Object.defineProperty(navigator,'platform',{value:platform==='windows'?'Win32':'MacIntel'});
    localStorage.setItem('ymc:last-version',version);
    localStorage.setItem('ymc:guide:seen',version);
    window.samples=[];
    window.steps=[];
  },{version,platform});
  await page.route(/^https?:/,r=>r.abort());
  await page.route('**/ymusic-customizer.js',r=>r.fulfill({contentType:'text/javascript',body:source
    .replace('lastStep=now;',m=>m+'window.steps.push({now,rate:theme.smartTransitionFps,progress});')
    .replace('paintSpectrum(barCanvas, spectrumTheme, spectrumLevels, spectrumPeaks, fading);',m=>m+
      'window.samples.push({now,signal:fading,fade:!!paletteSurface,color:t.spectrumMid,fill:t.background});')}));
  await page.goto(pathToFileURL(path.resolve(platform,'demo.html')).href);
  await page.locator('#test-audio').click();
  await page.evaluate(()=>{
    const list=document.createElement('div');
    list.innerHTML='<div class="CommonTrack_root__bench"><span>Track</span><button>Play</button></div>'.repeat(350);
    document.querySelector('main').append(list);
    YMusicCustomizer.update({barSpectrum:true,spectrumPlacement:'page',smartTheme:true,smartTransition:1600,smartPaletteStyle:'dark'});
    window.cover=color=>{
      const c=document.createElement('canvas'),ctx=c.getContext('2d');
      c.width=c.height=72;
      ctx.fillStyle=color;
      ctx.fillRect(0,0,72,72);
      navigator.mediaSession.metadata=new MediaMetadata({title:color,artwork:[{src:c.toDataURL()}]});
      document.querySelector('audio').dispatchEvent(new Event('loadeddata'));
    };
    document.querySelector('audio').loop=true;
    cover('#3578FA');
  });
  await page.waitForFunction(()=>samples.some(s=>s.fade));
  await page.waitForFunction(()=>samples.at(-1)?.fade===false);
  await page.evaluate(()=>samples.length=0);
  await page.waitForTimeout(1250);
  await page.evaluate(()=>cover('#F9953E'));
  await page.waitForFunction(()=>samples.some(s=>s.fade));
  await page.waitForFunction(()=>samples.at(-1)?.fade===false);
  const frames=await page.evaluate(()=>samples);
  const summarize=rows=>{
    assert(rows.filter(r=>r.signal).length>rows.length*.8);
    assert(rows.length>8);
    const gaps=rows.slice(1).map((s,i)=>s.now-rows[i].now).sort((a,b)=>a-b);
    return {fps:+(1000*gaps.length/(rows.at(-1).now-rows[0].now)).toFixed(1),p95:Math.round(gaps[Math.floor(gaps.length*.95)]),
      colors:new Set(rows.map(s=>s.color)).size};
  };
  const still=summarize(frames.slice(0,frames.findIndex(s=>s.fade))),fade=summarize(frames.filter(s=>s.fade));
  console.log(platform,file || 'workspace',{still,fade});
  if (!file) {
    assert.ok(fade.colors>8);
    assert.ok(fade.fps>=still.fps*.82,'spectrum cadence should not drop during colour changes');
    await checkRate(page,platform);
  }
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.YMC_CHROMIUM});
  try {
    for(const platform of ['macos','windows']) {
      if(process.argv[2]) await measure(browser,platform,process.argv[2]);
      await measure(browser,platform);
    }
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

async function checkRate(page,platform) {
  const ui=page.locator('#ymusic-customizer-root');
  const rate=ui.locator('#p-smartTransitionFps'),exact=ui.locator('[data-number=smartTransitionFps]');
  const current=()=>page.evaluate(()=>YMusicCustomizer.getTheme().smartTransitionFps);
  assert.equal(await current(),30);
  await page.evaluate(()=>YMusicCustomizer.open());
  await ui.locator('#ymc-settings-search').fill('fps');
  await ui.locator('#ymc-settings-results button').filter({hasText:'Частота кадров перехода'}).click();
  await rate.waitFor({state:'visible'});
  assert.deepEqual(await rate.evaluate(el=>[el.type,el.min,el.max,el.value]),['range','15','500','30']);
  if(process.env.YMC_RATE_PREVIEW) {
    await page.waitForTimeout(500);
    await rate.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await ui.locator('#ymc-editor').screenshot({path:process.env.YMC_RATE_PREVIEW+platform+'.png'});
  }
  await rate.fill('144');
  assert.equal(await exact.inputValue(),'144');
  assert.equal(await current(),144);
  await ui.locator('#ymc-undo').click();
  await page.waitForFunction(()=>YMusicCustomizer.getTheme().smartTransitionFps===30);
  await ui.locator('#ymc-redo').click();
  await page.waitForFunction(()=>YMusicCustomizer.getTheme().smartTransitionFps===144);
  for(const [input,expected] of [['900',500],['5',15]]) {
    await exact.fill(input);
    await exact.press('Enter');
    assert.equal(await current(),expected);
    assert.equal(await rate.inputValue(),String(expected));
  }
  await page.evaluate(()=>{steps.length=0;samples.length=0;cover('#3578FA');});
  await page.waitForFunction(()=>steps.some(s=>s.progress>.42));
  await rate.fill('500');
  await page.waitForFunction(()=>steps.some(s=>s.rate===500) && !document.querySelector('[data-ymc-gradient]'));
  const {frames,paints}=await page.evaluate(()=>({frames:samples.filter(s=>s.fade),paints:steps}));
  assert(paints.every((s,i)=>!i || s.progress>paints[i-1].progress),'FPS edits must not restart the fade');
  const elapsed=paints.at(-1).now-paints[0].now;
  assert(elapsed>1450 && elapsed<1670,'duration '+elapsed);
  const fps=rows=>Math.round((rows.length-1)*1000/(rows.at(-1).now-rows[0].now));
  const slow=fps(paints.filter(s=>s.rate===15)),fast=fps(paints.filter(s=>s.rate===500));
  console.log(platform,{slow,fast,equalizer:fps(frames),elapsed:Math.round(elapsed)});
  assert(Math.abs(slow-15)<=2 && fast>slow*1.6 && fps(frames)>23);
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('ymc:theme:v2')).smartTransitionFps===500);
  await page.reload();
  await page.waitForFunction(()=>window.YMusicCustomizer);
  assert.equal(await current(),500);
  await page.evaluate(()=>YMusicCustomizer.update({smartTheme:false}));
  assert(await rate.isDisabled() && await exact.isDisabled());
}
