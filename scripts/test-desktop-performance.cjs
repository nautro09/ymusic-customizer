// Local benchmark with 350 rows, a synthetic test signal, four skips and dock resizes.
// Timings vary with hardware. Assert stylesheet reuse rather than specific FPS.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.YMC_CHROMIUM});
 try {
 const source=fs.readFileSync('windows/mod/ymusic-customizer.js','utf8');
 const version=source.match(/const version = '([^']+)'/)[1];
 const page=await browser.newPage({viewport:{width:1600,height:940}});
 await page.addInitScript(version=>{
    Object.defineProperty(navigator,'platform',{value:'Win32'});
    localStorage.setItem('ymc:last-version',version);localStorage.setItem('ymc:guide:seen',version);
    window.cycles=0;window.fast=0;
 },version);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route(/^https?:/,r=>r.abort());
 await page.route('**/ymusic-customizer.js',route=>route.fulfill({contentType:'text/javascript',body:source.replace(/function makeStyles\([^)]*\) \{/,m=>m+'window.cycles++;').replace('paintValues=plan.values.slice();','window.fast++;paintValues=plan.values.slice();')}));
 await page.goto(pathToFileURL(path.resolve('windows/demo.html')).href);
 await page.evaluate(()=>{
   const root=document.createElement('div');root.style.height='180px';root.style.overflow='auto';
   root.innerHTML=Array.from({length:350},(_,i)=>'<div class="CommonTrack_root__bench"><span>Track '+i+'</span><button>Play</button></div>').join('');
   document.querySelector('main').append(root);
   YMusicCustomizer.update({barSpectrum:true,spectrumPlacement:'page',smartTheme:true,smartTransition:820,smartPaletteStyle:'dark',patternEnabled:true});
   const c=document.createElement('canvas');c.width=c.height=64;
   const ctx=c.getContext('2d');
   window.skip=(color)=>{
     document.querySelector('[data-test-id=NEXT_TRACK_BUTTON]').click();
     ctx.fillStyle=color;ctx.fillRect(0,0,64,64);
     navigator.mediaSession.metadata=new MediaMetadata({title:color,artwork:[{src:c.toDataURL()}]});
     document.querySelector('audio').dispatchEvent(new Event('loadeddata'));
   };
   skip('#632fa3');
 });
 await page.locator('#test-audio').click();
 await page.waitForTimeout(1400);
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Performance.enable');
 const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({name,value})=>[name,value]));
 const start=await metrics();
 const result=await page.evaluate(async()=>{
    cycles=fast=0;
    const times=[],clicks=[];
    for(const color of ['#ad2431','#2c629a','#883278','#067575']){
      const start=performance.now();let last=start;
      document.querySelector('[data-ymc-launcher]').click();skip(color);
      clicks.push(Math.round(performance.now()-start));
      while(last-start<1320){
        await new Promise(requestAnimationFrame);
        const t=performance.now();times.push(t-last);last=t;
      }
    }
    times.sort((a,b)=>a-b);
    return {cycles,fast,clicks,p95:Math.round(times[Math.floor(times.length*.95)]),over33:times.filter(t=>t>33).length,max:Math.round(times.at(-1)),frames:times.length};
 });
 console.log(version,result);
 const end=await metrics();
 console.log(Object.fromEntries(['LayoutCount','RecalcStyleCount','LayoutDuration','RecalcStyleDuration','ScriptDuration','TaskDuration'].map(k=>[k,Math.round((end[k]-start[k])*(k.endsWith('Count')?1:1000))])));
 assert.deepEqual(errors,[]);
 assert(result.cycles>0 && result.fast>result.cycles,'expected reuse of compiled palette during smart transitions');
 } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
