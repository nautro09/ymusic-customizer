// Frozen Windows widget and simultaneous track/Customizer interactions. No network.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.YMC_CHROMIUM});
  try {
    const page=await browser.newPage({viewport:{width:1440,height:870}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(/^https?:/,r=>r.abort());
    await page.addInitScript(version=>{
      Object.defineProperty(navigator,'platform',{value:'Win32'});
      localStorage.setItem('ymc:last-version',version);
      localStorage.setItem('ymc:guide:seen',version);
    },fs.readFileSync('shared/update.cjs','utf8').match(/const VERSION = '([^']+)/)[1]);
    await page.goto(pathToFileURL(path.resolve('windows/demo.html')).href);
    await page.evaluate(()=>{
      document.querySelector('main').innerHTML='<section class="VibePage_root__demo" style="position:relative;height:540px">'+
        '<div class="VibePage_meta__demo" style="position:relative;height:100%">'+
        '<div class="VibeWidgetAnimation_root__demo VibePage_vibeAnimation__demo" style="position:absolute;opacity:0;width:220%;left:50%;transform:translateX(-50%)">'+
        '<canvas width="256" height="128" style="width:100%"></canvas></div></div></section>';
      const ctx=document.querySelector('main canvas').getContext('2d');
      ctx.fillStyle='#fe1289';ctx.fillRect(0,0,256,128);
      YMusicCustomizer.update({enabled:true,waveStyle:'custom',wavePalette:'custom',waveTint:'#a892ff',waveOpacity:95,
        vibeAnimation:true,smartTheme:true,smartTransition:500});
    });
    const wave=page.locator('[data-ymc-fluid-wave]');
    await wave.waitFor();
    const snap=()=>wave.evaluate(el=>el.toDataURL());
    const pixels=await snap(),rect=await wave.boundingBox();
    await page.waitForTimeout(330);
    assert.notEqual(await snap(),pixels);
    assert.deepEqual(await wave.boundingBox(),rect);
    if(process.env.YMC_WAVE_PREVIEW) await page.locator('.VibePage_root__demo').screenshot({path:process.env.YMC_WAVE_PREVIEW});
    const result=await page.evaluate(async()=>{
      const title=document.querySelector('.Meta_title__demo'), start=title.textContent;
      const art=document.createElement('canvas');
      art.width=art.height=48;
      const ctx=art.getContext('2d');
      const set=CSSStyleDeclaration.prototype.setProperty;
      const writes=[];
      CSSStyleDeclaration.prototype.setProperty=function(prop,...args){
        if(prop==='--ymc-paint-0') writes.push(performance.now()-before);
        return set.call(this,prop,...args);
      };
      const before=performance.now();
      document.querySelector('[data-ymc-launcher]').click();
      const opened=performance.now()-before;
      for (const color of ['#ee4422','#1188ef','#be48dc']) {
        document.querySelector('[data-test-id=NEXT_TRACK_BUTTON]').click();
        ctx.fillStyle=color;ctx.fillRect(0,0,48,48);
        navigator.mediaSession.metadata=new MediaMetadata({title:title.textContent,artwork:[{src:art.toDataURL()}]});
        document.querySelector('audio').dispatchEvent(new Event('loadeddata'));
      }
      const skipped=performance.now()-before;
      const frames=[];
      let last=performance.now();
      while (last-before<1250){
        await new Promise(requestAnimationFrame);
        const now=performance.now();frames.push(now-last);last=now;
      }
      CSSStyleDeclaration.prototype.setProperty=set;
      return {start,final:title.textContent,opened,skipped,firstPaintWrite:writes[0],
        maxFrame:Math.round(Math.max(...frames)),frames:frames.length,
        status:document.querySelector('#ymusic-customizer-root').shadowRoot.querySelector('#ymc-smart-status').textContent};
    });
    console.log(result);
    assert.notEqual(result.start,result.final);
    assert(result.firstPaintWrite>=200);
    assert(result.status.includes(result.final));
    await page.evaluate(()=>YMusicCustomizer.update({waveStyle:'native',waveNativeOpacity:100}));
    assert.equal(await wave.count(),0);
    const widget=page.locator('.VibeWidgetAnimation_root__demo');
    assert(await widget.evaluate(el=>Number(getComputedStyle(el).opacity)>0 && getComputedStyle(el.firstChild).filter==='none'));
    await widget.evaluate(el=>{el.innerHTML='<div class="VibeWidgetAnimation_fallback__win"></div>'});
    await page.locator('[data-ymc-fluid-wave=fallback]').waitFor();
    await widget.evaluate(el=>{el.innerHTML='<canvas></canvas>'});
    await wave.waitFor({state:'detached'});
    await page.locator('[data-ymc-fluid-wave=fallback]').waitFor({timeout:6000});
    await widget.evaluate(el=>el.firstChild.getContext('2d').fillRect(0,0,300,150));
    await wave.waitFor({state:'detached',timeout:8500});
    await page.evaluate(()=>YMusicCustomizer.update({waveStyle:'custom'}));
    await wave.waitFor();
    await page.evaluate(()=>document.querySelector('main').replaceChildren());
    await wave.waitFor({state:'detached'});
    assert.deepEqual(errors,[]);
    console.log('PASS: Win32 wave frames, stock widget, fallback, skip burst and dock resize');
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
