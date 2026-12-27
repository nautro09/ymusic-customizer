// Local, repeatable load test. CDP process CPU seconds include all threads,
// so 100% is one logical core. Absolute timings depend on the machine.
// Optional argument: path to the baseline renderer for before/after runs.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const source=fs.readFileSync(process.argv[2] || 'windows/mod/ymusic-customizer.js','utf8');
const version=source.match(/const version = '([^']+)'/)[1];
const cores=require('node:os').cpus().length;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.YMC_CHROMIUM});
 try {
   const page=await browser.newPage({viewport:{width:1600,height:940},deviceScaleFactor:2});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route(/^https?:/,r=>r.abort());
   await page.route('**/ymusic-customizer.js',r=>r.fulfill({contentType:'text/javascript',body:source}));
   await page.addInitScript(version=>{
     Object.defineProperty(navigator,'platform',{value:'Win32'});
     localStorage.setItem('ymc:last-version',version);
     localStorage.setItem('ymc:guide:seen',version);
     window.stats={scans:0,paints:0,tokens:0};
     const set=CSSStyleDeclaration.prototype.setProperty;
     CSSStyleDeclaration.prototype.setProperty=function(name,...args) {
       if (name.startsWith('--ymc-paint-')) stats.tokens++;
       return set.call(this,name,...args);
     };
     for(const key of ['querySelectorAll','querySelector']) {
       const query=document[key];
       document[key]=function(...args){stats.scans++;return query.apply(this,args)};
     }
     const clear=CanvasRenderingContext2D.prototype.clearRect;
     CanvasRenderingContext2D.prototype.clearRect=function(...args){stats.paints++;return clear.apply(this,args)};
   },version);
   const main=await browser.newBrowserCDPSession();
   const cdp=await page.context().newCDPSession(page);
   await cdp.send('Performance.enable');
   function rssMiB(info) {
     const ids=info.filter(p=>p.type==='renderer'||p.type==='GPU').map(p=>p.id);
     if (!ids.length) return;
     if (process.platform==='win32') {
       const bytes=require('node:child_process').execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',
         '(Get-Process -Id '+ids.join(',')+' -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum).Sum'],
         {encoding:'utf8'});
       return Math.round(Number(bytes.trim())/1048576);
     }
     if (!['darwin','linux'].includes(process.platform)) return undefined;
     const rss=require('node:child_process').execFileSync('ps',['-o','rss=','-p',ids.join(',')],{encoding:'utf8'});
     return Math.round(rss.trim().split(/\s+/).reduce((a,b)=>a+Number(b),0)/1024);
   }
   // The final working set alone misses peaks in the middle of a fade.
   function monitorWindows(info,duration) {
     if (process.platform!=='win32') return;
     const ids=info.filter(p=>p.type==='renderer'||p.type==='GPU').map(p=>p.id);
     const command='$end=[datetime]::UtcNow.AddMilliseconds('+duration+');do { '+
       '(Get-Process -Id '+ids.join(',')+' -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum).Sum; '+
       'Start-Sleep -Milliseconds 150 } while ([datetime]::UtcNow -lt $end)';
     return new Promise((resolve,reject)=>{
       require('node:child_process').execFile('powershell.exe',['-NoProfile','-NonInteractive','-Command',command],
         (err,out)=>err ? reject(err) : resolve(Math.round(Math.max(...out.trim().split(/\s+/).map(Number))/1048576)));
     });
   }
   await page.goto(pathToFileURL(path.resolve('windows/demo.html')).href);
   await page.evaluate(()=>{
     const list=document.createElement('div');
     list.id='list';list.style.cssText='height:260px;overflow:auto';
     list.innerHTML=Array.from({length:500},(_,i)=>'<div class="CommonTrack_root__bench" style="height:44px"><a data-test-id="TRACK_TITLE" href="/track/'+i+'">Track '+i+'</a><span>Artist</span><button>Play</button></div>').join('');
     document.querySelector('main').append(list);
     document.querySelector('audio').loop=true;
     window.hero=document.createElement('section');
     hero.className='VibePage_root__bench';
     hero.style.cssText='position:fixed;inset:30px 20px 85px 245px;pointer-events:none';
     hero.innerHTML='<div class="VibeWidgetAnimation_root__bench VibePage_vibeAnimation__bench"></div>';
     window.originalTheme=YMusicCustomizer.getTheme();
     window.benchUpdate=data=>YMusicCustomizer.update(data);
   });
   const sample=async()=>{
     const {processInfo}=await main.send('SystemInfo.getProcessInfo');
     const cpu=type=>processInfo.filter(p=>p.type===type).reduce((sum,p)=>sum+p.cpuTime,0);
     const metrics=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({name,value})=>[name,value]));
     return {...metrics,processInfo,cpu:cpu('renderer'),gpu:cpu('GPU'),...await page.evaluate(()=>window.stats)};
   };
   const mb=bytes=>+(bytes/1048576).toFixed(1);
   console.log('version',version,'platform',process.platform,'logical CPUs',cores,'browser',browser.version());
   async function run(label,duration=3600,begin) {
     await sleep(900);
     await cdp.send('HeapProfiler.collectGarbage');
     const start=await sample();
     const memory=begin && monitorWindows(start.processInfo,duration);
     let peak=0,end=start;
     if (begin) await begin();
     while ((end.Timestamp-start.Timestamp)*1000 < duration) {
       await sleep(250);
       const {processInfo}=await main.send('SystemInfo.getProcessInfo');
       const cpu=type=>processInfo.filter(p=>p.type===type).reduce((sum,p)=>sum+p.cpuTime,0);
       const {metrics}=await cdp.send('Performance.getMetrics');
       const next={cpu:cpu('renderer'),gpu:cpu('GPU'),Timestamp:metrics.find(m=>m.name==='Timestamp').value};
       peak=Math.max(peak,100*(next.cpu+next.gpu-end.cpu-end.gpu)/(next.Timestamp-end.Timestamp)/cores);
       end=next;
     }
     end=await sample();
     const elapsed=end.Timestamp-start.Timestamp;
     const diff=key=>end[key]-start[key];
     const report={peakRSSMiB:await memory,peak250ms:+peak.toFixed(2),tokens:diff('tokens'),machineCPU:+(100*(diff('cpu')+diff('gpu'))/elapsed/cores).toFixed(2),rendererCPU:+(100*diff('cpu')/elapsed).toFixed(1),gpuProcessCPU:+(100*diff('gpu')/elapsed).toFixed(1),
       taskMsSec:Math.round(1000*diff('TaskDuration')/elapsed),scans:diff('scans'),paints:diff('paints'),styles:diff('RecalcStyleCount'),
       rendererAndGpuRSSMiB:rssMiB(end.processInfo)};
     const canvases=await page.evaluate(()=>[...document.querySelectorAll('canvas')].reduce((n,c)=>n+c.width*c.height,0));
     await cdp.send('HeapProfiler.collectGarbage');
     const heap=await cdp.send('Runtime.getHeapUsage');
     const {nodes}=await cdp.send('Memory.getDOMCounters');
     console.log(label,JSON.stringify({...report,canvasMiB:mb(canvases*4),heapMiB:mb(heap.usedSize),nodes}));
     return report;
   }
   if (!process.env.YMC_ONLY_TRANSITIONS) await run('idle');
   await page.locator('#test-audio').click();
   // Include a portrait aura and high contrast switches. MediaSession events
   // use generated colour swatches, not network resources or user tracks.
   await page.evaluate(()=>{
     hero.insertAdjacentHTML('beforeend','<div data-test-id="VIBE_ARTIST_COVER"><img width="260" height="320"/></div>');
     const art=hero.querySelector('img');
     art.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="260" height="320"><circle cx="130" cy="145" r="115" fill="#ddd"/></svg>');
     document.querySelector('main').append(hero);
     const swatches=['#872d46','#168acf','#e6e5e3','#132049'].map(color=>{
       const c=document.createElement('canvas');c.width=c.height=480;
       const ctx=c.getContext('2d');
       ctx.fillStyle=color;ctx.fillRect(0,0,480,480);
       ctx.fillStyle='#fe9922';ctx.fillRect(160,160,160,160);
       return new MediaMetadata({title:color,artwork:[{src:c.toDataURL()}]});
     });
     window.coverChange=i=>{
       navigator.mediaSession.metadata=swatches[i];
       document.querySelector('audio').dispatchEvent(new Event('loadeddata'));
     };
     benchUpdate({smartTheme:true,smartTransition:1450,portraitEffect:'both',portraitSpread:26,smartPortrait:true});
     coverChange(0);
   });
   await sleep(1750);
   await run('smart',6200,()=>page.evaluate(()=>{
     coverChange(1);
     setTimeout(()=>coverChange(2),2000);
     setTimeout(()=>coverChange(3),4000);
   }));
   await page.waitForFunction(()=>!document.querySelector('[data-ymc-gradient]') &&
     document.querySelector('#ymusic-customizer-root').shadowRoot.getElementById('ymc-smart-status').textContent.includes('#132049'));
   // Fast skips while the expensive effects are active. A palette-only
   // change must not reallocate the animated background for each cover.
   await page.evaluate(()=>benchUpdate({barSpectrum:true,patternEnabled:true,patternMotion:'both',
     patternBeatEffect:'mixed',patternDensity:66}));
   if (!process.argv[2]) {
     await page.waitForSelector('[data-ymc-pattern][data-batched=ready] > canvas');
     await page.evaluate(()=>window.firstSurface=document.querySelector('[data-ymc-pattern] > canvas'));
   }
   await run('combined',6400,()=>page.evaluate(()=>{
     coverChange(0);
     [2,3,1,2,0].forEach((index,i)=>setTimeout(()=>coverChange(index),[500,950,1270,2400,4300][i]));
   }));
   await page.waitForFunction(()=>!document.querySelector('[data-ymc-gradient]') &&
     document.querySelector('#ymusic-customizer-root').shadowRoot.getElementById('ymc-smart-status').textContent.includes('#872d46'));
   if (!process.argv[2]) {
     assert.ok(await page.evaluate(()=>firstSurface.isConnected && document.querySelectorAll('[data-ymc-pattern] > canvas').length===1));
   }
   await page.evaluate(()=>{
     benchUpdate({barSpectrum:false,patternEnabled:false,patternMotion:'still',patternBeatEffect:'off'});
     hero.remove();
     YMusicCustomizer.open();
     const ui=document.querySelector('#ymusic-customizer-root').shadowRoot;
     ui.getElementById('ymc-open-store').click();
     ui.querySelector('[data-store-group=presets]').click();
   });
   await run('manual',4200,()=>page.evaluate(()=>{
     const ui=document.querySelector('#ymusic-customizer-root').shadowRoot;
     window.applied=0;
     const apply=i=>{
       const btn=ui.querySelectorAll('.store-card [data-store-apply]')[i];
       if (!btn.disabled) {btn.click();applied++;}
     };
     apply(1);
     [2,0,1,2,0].forEach((i,j)=>setTimeout(()=>apply(i),(j+1)*700));
   }));
   assert.equal(await page.evaluate(()=>applied),6);
   await page.evaluate(()=>{
     document.querySelector('#ymusic-customizer-root').shadowRoot.getElementById('ymc-close').click();
     navigator.mediaSession.metadata=null;
     benchUpdate(window.originalTheme);
     hero.querySelector('[data-test-id=VIBE_ARTIST_COVER]').remove();
   });
   if (process.env.YMC_ONLY_TRANSITIONS) {assert.deepEqual(errors,[]);return;}
   await page.evaluate(()=>benchUpdate({smartTheme:true,barSpectrum:true,spectrumPlacement:'page'}));
   await page.waitForFunction(()=>YMusicCustomizer.diagnostics().spectrumState==='live');
   await run('spectrum');
   await page.evaluate(()=>benchUpdate({patternEnabled:true,patternMotion:'both',patternBeatEffect:'mixed',patternDensity:66}));
   await run('animated');
   if (!process.argv[2]) {
     const canvas=page.locator('[data-ymc-pattern][data-batched=ready] > canvas');
     await canvas.waitFor();
     assert.ok(await canvas.evaluate(c=>{
       const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
       return pixels.some((v,i)=>i%4===3 && v>30);
     }),'motifs must remain visible');
     await canvas.evaluate(c=>window.oldPattern=c);
   }
   await page.evaluate(()=>{document.querySelector('main').append(hero);benchUpdate({waveStyle:'rings',patternEnabled:false});});
   await page.waitForSelector('[data-ymc-fluid-wave]');
   await run('rings');
   await page.evaluate(()=>{
     hero.remove();benchUpdate({waveStyle:'native',barSpectrum:false,patternEnabled:false});
     window.stress=setInterval(()=>{
       const list=document.getElementById('list');
       list.scrollTop=(list.scrollTop+60)%20000;
       list.append(list.firstChild);
       document.querySelector('audio').dispatchEvent(new Event('volumechange'));
     },40);
   });
   await run('playlist');
   await page.evaluate(()=>{clearInterval(stress);document.querySelector('audio').pause();});
   const stopped=await run('stopped');
   if (!process.argv[2]) {
     assert.equal(stopped.paints,0);
     assert.equal(await page.evaluate(()=>!oldPattern.isConnected && !oldPattern.width && !oldPattern.height),true);
   }
   assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
