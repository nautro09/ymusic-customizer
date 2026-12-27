// Synthetic client adapter, no network, music files or client code.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const version=fs.readFileSync('shared/update.cjs','utf8').match(/const VERSION = '([^']+)/)[1];
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.YMC_CHROMIUM});
  try {
    for (const platform of ['Win32','MacIntel']) {
      const page=await browser.newPage();
      const errors=[];
      page.setDefaultTimeout(7500);
      page.on('pageerror',err=>errors.push(err.message));
      await page.route(/^https?:/,r=>r.abort());
      await page.addInitScript(({platform,version})=>{
        Object.defineProperty(navigator,'platform',{value:platform});
        localStorage.setItem('ymc:last-version',version);
        localStorage.setItem('ymc:guide:seen',version);
        window.calls={created:0,disposed:0,playing:0,idle:0,chunks:0,audio:0};
        class Engine {
          constructor(opts) {
            calls.created++;
            window.failActive=opts.onError;
            if(window.failWorker){queueMicrotask(opts.onError);return;}
            const ctx=opts.offscreenCanvas.getContext('2d');
            let step=0;
            this.timer=setInterval(()=>{
              ctx.clearRect(0,0,650,650);
              ctx.fillStyle='#ff257a';
              ctx.fillRect(100,100,100+(step++%9)*50,450);
            },52);
          }
          enable(){} disable(){} applySettings(){} updateLayout(){}
          playAnimation(){calls.playing++}
          idleAnimation(){calls.idle++}
          updateAudioFrequencies(data){if(data.middle>0 || data.low>0) calls.audio++}
          destroy(){clearInterval(this.timer);calls.disposed++}
        }
        const runtime=id=>({wave:runtime.m[id]});
        runtime.m={};
        runtime.u=id=>id+'-test.js';
        runtime.e=async id=>{if(id===4683){calls.chunks++;runtime.m[54683]=Engine}};
        window.webpackChunk_N_E=[];
        window.webpackChunk_N_E.push=([,modules,init])=>init(runtime);
      },{platform,version});
      await page.goto(pathToFileURL(path.resolve(platform==='Win32'?'windows/demo.html':'macos/demo.html')).href);
      await page.locator('#test-audio').click();
      await page.evaluate(()=>{
        const section=document.createElement('section');
        section.className='VibePage_root__test';
        section.innerHTML='<div class="VibeWidgetAnimation_root__demo VibePage_vibeAnimation__test"><div class="VibeWidgetAnimation_fallback__image">Still</div></div>';
        document.querySelector('main').append(section);
        window.widget=section.firstChild;
        YMusicCustomizer.update({enabled:true,waveStyle:'native',vibeAnimation:true});
      });
      const recovered=page.locator('[data-ymc-wave-recovered] > canvas[data-ymc-win-wave]');
      if(platform==='MacIntel'){
        await page.waitForTimeout(1000);
        assert.equal(await page.evaluate(()=>calls.created),0);
        assert.equal(await page.evaluate(()=>calls.chunks),0);
      }else{
        await recovered.waitFor();
        await page.waitForFunction(()=>calls.audio>0);
        assert.equal(await page.evaluate(()=>calls.created),1);
        assert.equal(await page.evaluate(()=>calls.playing),1);
        assert.equal(await recovered.evaluate(n=>getComputedStyle(n).filter),'none');
        await page.evaluate(()=>YMusicCustomizer.update({waveStyle:'custom'}));
        assert.match(await recovered.evaluate(n=>getComputedStyle(n).filter),/ymc-native-wave-tint/);
        assert.equal(await page.evaluate(()=>calls.created),1);
        await page.evaluate(()=>document.querySelector('audio').pause());
        await page.waitForFunction(()=>calls.idle>0);
        await page.evaluate(()=>YMusicCustomizer.update({waveStyle:'rings'}));
        await recovered.waitFor({state:'detached'});
        assert.equal(await page.evaluate(()=>calls.disposed),1);
        await page.evaluate(async()=>{
          await document.querySelector('audio').play();
          window.original=document.createElement('canvas');
          widget.replaceChildren(original);
          window.paint=()=>{const ctx=original.getContext('2d');ctx.fillStyle='#ff4444';ctx.fillRect(0,0,300,150)};
          paint();
          YMusicCustomizer.update({waveStyle:'native'});
        });
        await recovered.waitFor();
        assert.equal(await page.evaluate(()=>calls.created),2);
        assert.equal(await page.evaluate(()=>original.getClientRects().length>0 && getComputedStyle(original).opacity==='0'),true);
        await page.evaluate(()=>original.getContext('2d').clearRect(0,0,150,150));
        await recovered.waitFor({state:'detached'});
        assert.equal(await page.evaluate(()=>calls.disposed),2);
        await page.evaluate(()=>{
          window.live=setInterval(()=>{paint();original.getContext('2d').clearRect(0,0,performance.now()%280,150)},52);
        });
        await page.waitForTimeout(2900);
        assert.equal(await page.evaluate(()=>calls.created),2);
        await page.evaluate(()=>{
          clearInterval(live);
          window.failWorker=true;
          widget.innerHTML='<div class="VibeWidgetAnimation_fallback__image">Still</div>';
        });
        await page.waitForFunction(()=>YMusicCustomizer.diagnostics().waveRenderer==='native-unavailable');
        assert.equal(await page.locator('[data-ymc-win-wave]').count(),0);
        assert.equal(await page.locator('.VibeWidgetAnimation_fallback__image').isVisible(),true);
        assert.equal(await page.evaluate(()=>calls.disposed),3);
        await page.evaluate(()=>{
          window.failWorker=false;
          widget.innerHTML='<div class="VibeWidgetAnimation_fallback__image">Still</div>';
        });
        await recovered.waitFor();
        await page.evaluate(()=>failActive());
        assert.equal(await page.evaluate(()=>YMusicCustomizer.diagnostics().waveRenderer),'native-unavailable');
        assert.equal(await page.locator('[data-ymc-win-wave]').count(),0);
        await page.emulateMedia({reducedMotion:'reduce'});
        await page.waitForTimeout(850);
        assert.equal(await page.evaluate(()=>calls.created),4);
      }
      assert.deepEqual(errors,[]);
      console.log(platform,await page.evaluate(()=>calls));
      await page.close();
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
