const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.YMC_CHROMIUM});
  try {
    const page = await browser.newPage();
    const fallback=process.argv.includes('--no-worklet');
    const silent=process.argv.includes('--silent-worklet');
    if (silent) await page.addInitScript(()=>{
      // Simulate a worklet which successfully loads and never reports an
      // exception, but returns silent buffers to the rest of the player.
      window.AudioWorkletNode=class extends AudioWorkletNode {
        connect(dest) {
          const gate=window.testGate=this.context.createGain();
          gate.gain.value=window.blockDSP ? 0 : 1;
          super.connect(gate);
          return gate.connect(dest);
        }
      };
    });
    if (fallback) await page.addInitScript(()=>{
      Worklet.prototype.addModule=()=>Promise.reject(new Error('Worklets blocked'));
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(5000);
    await page.addInitScript(() => {
      localStorage.setItem('ymc:last-version','0.15.11');
      localStorage.setItem('ymc:theme:v2',JSON.stringify({version:2,enabled:true}));
    });
    const platform = process.argv.includes('--windows') ? 'windows' : 'macos';
    await page.goto(pathToFileURL(path.resolve(__dirname,'..',platform,'demo.html')).href);
    await page.locator('[data-ymc-launcher]').waitFor();
    const mountPlayer = () => page.evaluate(() => {
      navigator.mediaSession.metadata = new MediaMetadata({title:'Тест',artist:'Артист'});
      const trigger = document.createElement('button');
      trigger.id = 'track-more';
      trigger.textContent = '⋯';
      const bar = document.querySelector('.PlayerBarDesktop_root__demo');
      window.testEntity={id:123,title:'Тест'};
      bar.__reactFiber$playback={memoizedProps:{value:{isRootModel:true,sonataState:{entityMeta:window.testEntity}}}};
      bar.querySelector('.Meta_root__demo').append(trigger);
      YMusicCustomizer.update({});
      trigger.onclick = () => {
        const menu = document.createElement('div');
        menu.id = 'desktop-track-menu';
        // Simulate menu focus management and type-ahead navigation.
        menu.onmousedown = menu.onkeydown = event => event.preventDefault();
        menu.addEventListener('click',event=>event.preventDefault(),true);
        menu.style.cssText = 'position:fixed;top:48px;left:48px;z-index:100;width:280px;padding:10px 12px;color:#ff5287;background:#1a191e;border-radius:20px;font:500 15px/1.3 Arial';
        for (const label of ['Показать текст песни','Играть следующим','Добавить в конец очереди','О треке']) {
          const button = document.createElement('button');
          button.style.cssText = 'display:flex;align-items:center;width:100%;height:40px;gap:12px;padding:0 8px;border:0;color:inherit;background:none;font:inherit';
          button.innerHTML = '<svg width="20" height="20"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor"/></svg><span>'+label+'</span>';
          if (label==='Показать текст песни') button.onclick=()=>{
            menu.remove();
            const back=document.createElement('button');
            back.id='lyrics-back';
            back.textContent='Назад';
            back.onclick=()=>back.remove();
            document.body.append(back);
          };
          menu.append(button);
        }
        document.body.append(menu);
      };
    });
    await mountPlayer();
    await page.getByRole('button',{name:'⋯',exact:true}).click();
    const menu = page.locator('#desktop-track-menu');
    const playback = menu.locator('.ymc-playback');
    await playback.locator('summary').waitFor();
    const rows = await menu.evaluate(root => [...root.querySelectorAll('summary,:scope > button')].map(row =>
      ['svg','span'].map(selector=>row.querySelector(selector).getBoundingClientRect().left)));
    assert.equal(rows.length,6);
    for (const row of rows.slice(0,2)) row.forEach((x,i)=>assert.ok(Math.abs(x-rows[2][i])<1,JSON.stringify(rows)));
    // Reopen before the next refresh. The old menu is gone but the trigger is reused.
    await page.evaluate(()=>{
      document.querySelector('#desktop-track-menu > button').click();
      document.querySelector('#lyrics-back').click();
      document.querySelector('#track-more').click();
    });
    await playback.locator('summary').waitFor({timeout:1500});
    assert.equal(await menu.locator('[data-ymc-native-lyrics-tools]').count(),1);
    const lyrics = menu.locator('.ymc-lyrics-offset');
    const header = lyrics.locator('summary');
    const exact = lyrics.getByRole('spinbutton');
    const slider = lyrics.getByRole('slider');
    await header.click();
    await exact.click();
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+a' : 'Control+a');
    await page.keyboard.type('-');
    await page.evaluate(()=>YMusicCustomizer.update({}));
    await page.keyboard.type('275',{delay:30});
    await page.keyboard.press('Enter');
    assert.equal(await slider.inputValue(),'-275');
    assert.equal(await exact.inputValue(),'-275');
    assert.equal(await slider.getAttribute('aria-valuetext'),'-275 мс');
    if (process.env.YMC_OFFSET_SCREENSHOT) await menu.screenshot({path:process.env.YMC_OFFSET_SCREENSHOT});
    const arrow = await header.boundingBox();
    await page.mouse.click(arrow.x+arrow.width-16,arrow.y+arrow.height/2);
    await exact.waitFor({state:'hidden'});
    await header.click();
    assert.equal(await exact.inputValue(),'-275');
    await exact.click();
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+a' : 'Control+a');
    await page.keyboard.type('156');
    await page.keyboard.press('Tab');
    assert.equal(await slider.inputValue(),'156');
    await lyrics.locator('[data-step="50"]').click();
    assert.equal(await exact.inputValue(),'206');
    for (const limit of [-10000,10000]) {
      await exact.fill(String(limit*2));
      await exact.press('Enter');
      assert.equal(await exact.inputValue(),String(limit));
      assert.equal(await slider.inputValue(),String(limit));
      const step=limit<0 ? -50 : 50;
      assert.ok(await lyrics.locator('[data-step="'+step+'"]').isDisabled());
      assert.ok(await page.evaluate(ms=>Object.values(JSON.parse(localStorage.getItem('ymc:lyric-offset-by-track:v1'))).includes(ms),limit));
    }
    await slider.press('Home');
    assert.equal(await exact.inputValue(),'-10000');
    await slider.press('End');
    assert.equal(await exact.inputValue(),'10000');
    await lyrics.locator('[data-step="0"]').click();
    assert.equal(await exact.inputValue(),'0');
    await exact.click();
    await page.keyboard.type('9');
    await page.keyboard.press('Escape');
    await exact.waitFor({state:'hidden'});
    await header.click();
    assert.equal(await exact.inputValue(),'0');
    await playback.locator('summary').click();
    await menu.locator('.ymc-lyrics-offset[open]').waitFor({state:'detached'});

    // Measure a real media element through the host's audio graph, with silent output.
    const startTone = (initialRate=1) => page.evaluate(async initialRate => {
      const rate = 48000, samples = rate*4;
      const wav = new DataView(new ArrayBuffer(44+samples*2));
      const text = (offset,s)=>[...s].forEach((ch,i)=>wav.setUint8(offset+i,ch.charCodeAt(0)));
      text(0,'RIFF'); wav.setUint32(4,wav.byteLength-8,true); text(8,'WAVEfmt ');
      wav.setUint32(16,16,true); wav.setUint16(20,1,true); wav.setUint16(22,1,true);
      wav.setUint32(24,rate,true); wav.setUint32(28,rate*2,true);
      wav.setUint16(32,2,true); wav.setUint16(34,16,true);
      text(36,'data'); wav.setUint32(40,samples*2,true);
      for (let i=0;i<samples;i++) wav.setInt16(44+2*i,16000*Math.sin(2*Math.PI*400*i/rate),true);
      const url = URL.createObjectURL(new Blob([wav],{type:'audio/wav'}));
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 8192;
      analyser.smoothingTimeConstant = 0;
      const mute = ctx.createGain();
      mute.gain.value = 0;
      analyser.connect(mute).connect(ctx.destination);
      window.nextTone = async (restoredRate=1) => {
        window.tone?.pause();
        const media = window.tone = new Audio(url);
        media.loop = true;
        if (restoredRate!==1) {
          media.defaultPlaybackRate=media.playbackRate=restoredRate;
          media.preservesPitch=false;
        }
        const playing = media.play();
        ctx.createMediaElementSource(media).connect(analyser);
        await playing;
      };
      const bins = new Float32Array(analyser.frequencyBinCount);
      window.readShortTone = () => {
        const samples=new Float32Array(analyser.fftSize);
        analyser.getFloatTimeDomainData(samples);
        let cycles=0;
        const size=1024;
        for (let i=samples.length-size;i<samples.length;i++) {
          if (samples[i-1]<0 && samples[i]>=0) cycles++;
        }
        return cycles*ctx.sampleRate/size;
      };
      window.signalHz = () => {
        analyser.getFloatFrequencyData(bins);
        if (Math.max(...bins)<-60) return 0;
        return bins.indexOf(Math.max(...bins))*ctx.sampleRate/analyser.fftSize;
      };
      await ctx.resume();
      await window.nextTone(initialRate);
    },initialRate);
    await startTone();
    async function check(hz,speed) {
      await page.waitForFunction(target=>Math.abs(window.signalHz()-target)<12,hz);
      assert.equal(await page.evaluate(()=>window.tone.playbackRate),speed);
      console.log(speed+'x',await page.evaluate(()=>window.signalHz().toFixed(1)),'Hz');
    }
    await check(400,1);
    if (silent) {
      const speed=playback.locator('#ymc-track-speed');
      const setSpeed=()=>speed.evaluate(input=>{
        input.value=75;
        input.dispatchEvent(new Event('input',{bubbles:true}));
      });
      await page.evaluate(()=>{window.blockDSP=true;});
      await setSpeed();
      await page.waitForFunction(()=>window.testGate);
      await page.waitForTimeout(240);
      assert.ok(await page.evaluate(()=>Math.abs(signalHz()-400)<12),'dry path muted before worklet output');
      await page.waitForTimeout(550);
      await check(400,.75);
      assert.equal(await page.evaluate(()=>tone.preservesPitch),true);
      await playback.locator('#ymc-track-pitch').press('End');
      await check(800,.75);
      await playback.locator('[data-reset-playback]').click();
      await check(400,1);
      // A fresh player context starts normally, then loses the processed signal.
      await page.evaluate(()=>{tone.pause();window.blockDSP=false;});
      await startTone();
      await setSpeed();
      await page.waitForFunction(()=>!tone.preservesPitch);
      await check(400,.75);
      await page.evaluate(()=>{testGate.gain.value=0;});
      await page.waitForFunction(()=>tone.preservesPitch);
      await check(400,.75);
      assert.deepEqual(errors,[]);
      return;
    }
    await playback.locator('#ymc-track-pitch').press('End');
    await check(800,1);
    await playback.locator('[data-control=speed] [data-adjust="1"]').click();
    await check(800,1.05);
    await playback.locator('#ymc-track-speed').press('End');
    const measureSpeed = () => page.evaluate(async () => {
      window.tone.currentTime = 0;
      await new Promise(resolve=>window.tone.addEventListener('playing',resolve,{once:true}));
      const start = performance.now(), position = window.tone.currentTime;
      await new Promise(resolve=>setTimeout(resolve,450));
      return (window.tone.currentTime-position)*1000/(performance.now()-start);
    });
    const measuredSpeed = await measureSpeed();
    assert.ok(Math.abs(measuredSpeed-2)<.25,'Measured speed '+measuredSpeed);
    await check(800,2);
    await playback.locator('#ymc-track-pitch').press('Home');
    await check(200,2);
    if (process.env.YMC_MENU_SCREENSHOT) await menu.screenshot({path:process.env.YMC_MENU_SCREENSHOT});
    await page.evaluate(()=>window.nextTone());
    await page.waitForTimeout(350);
    await check(200,2);
    await playback.locator('#ymc-track-speed').press('Home');
    await page.waitForTimeout(350);
    await check(200,.5);
    const keepPitch = playback.getByRole('switch',{name:'Сохранять тон'});
    assert.equal(await keepPitch.getAttribute('aria-checked'),'true');
    await keepPitch.click();
    await check(100,.5);
    await playback.locator('#ymc-track-pitch').evaluate(input=>{
      input.value=0;
      input.dispatchEvent(new Event('input',{bubbles:true}));
    });
    await check(200,.5);
    await playback.locator('#ymc-track-speed').evaluate(input=>{
      input.value=75;
      input.dispatchEvent(new Event('input',{bubbles:true}));
    });
    await check(300,.75);
    await page.evaluate(()=>window.nextTone());
    await page.waitForTimeout(350);
    await check(300,.75);
    await keepPitch.click();
    await check(400,.75);
    const adjust = (key,value)=>playback.locator('#ymc-track-'+key).evaluate((input,v)=>{
      input.value=v;
      input.dispatchEvent(new Event('input',{bubbles:true}));
    },value);
    await adjust('speed',70);
    await page.waitForTimeout(400);
    await check(400,.7);
    // The worklet must receive the resampled signal, never a second
    // time-stretched copy. On restricted origins keep native correction.
    assert.equal(await page.evaluate(()=>tone.preservesPitch),fallback);
    await adjust('pitch',3);
    await page.waitForTimeout(400);
    await check(400*2**(3/12),.7);
    await page.evaluate(()=>{tone.currentTime=1;});
    await page.waitForTimeout(400);
    await check(400*2**(3/12),.7);
    await adjust('pitch',-3);
    await page.waitForTimeout(400);
    await check(400*2**(-3/12),.7);
    // Drag both controls back and forth through bypass, then release them.
    await playback.evaluate(async panel=>{
      const pitch=panel.querySelector('#ymc-track-pitch');
      const speed=panel.querySelector('#ymc-track-speed');
      for (let i=0;i<20;i++) {
        pitch.value=[0,-4,2,0][i%4];
        pitch.dispatchEvent(new Event('input',{bubbles:true}));
        speed.value=[100,85,110,80][i%4];
        speed.dispatchEvent(new Event('input',{bubbles:true}));
        await new Promise(resolve=>requestAnimationFrame(resolve));
      }
    });
    await page.waitForTimeout(600);
    await check(400,.8);
    assert.equal(await page.evaluate(()=>tone.preservesPitch),fallback);
    // Sample *inside* the route change. Waiting for ratechange would hide
    // the speed spike while the player is still mounting the next section.
    const rates=await page.evaluate(()=>{
      const observed=[];
      for (const section of ['collection','search','wave']) {
        history.replaceState(null,'','#'+section);
        tone.defaultPlaybackRate=1;
        tone.playbackRate=1;
        observed.push(tone.playbackRate);
        YMusicCustomizer.update({});
      }
      return observed;
    });
    assert.deepEqual(rates,[.8,.8,.8]);
    await check(400,.8);
    await adjust('speed',100);
    await adjust('pitch',-8);
    await page.waitForTimeout(500);
    await check(400*2**(-8/12),1);
    const transient=await page.evaluate(async ()=>{
      const pitches=[];
      for (let i=0;i<5;i++) {
        // A position sync of the same stream must not bypass pitch correction.
        history.replaceState(null,'','#section-'+i);
        YMusicCustomizer.update({});
        tone.dispatchEvent(new Event('seeking'));
        await new Promise(resolve=>setTimeout(resolve,29));
        pitches.push(readShortTone());
      }
      return pitches;
    });
    assert.ok(transient.every(hz=>hz>170 && hz<330),'Pitch during position sync '+transient);
    await page.evaluate(async ()=>{
      tone.pause();
      await new Promise(resolve=>setTimeout(resolve,80));
      await tone.play();
    });
    await page.waitForTimeout(350);
    await check(400*2**(-8/12),1);
    await adjust('pitch',0);
    await adjust('speed',75);
    await keepPitch.click();
    await check(300,.75);
    await playback.locator('[data-reset-playback]').click();
    await check(400,1);
    assert.equal(await keepPitch.getAttribute('aria-checked'),'true');
    assert.equal(await page.evaluate(()=>window.tone.preservesPitch),true);
    assert.equal(await page.evaluate(()=>Object.hasOwn(tone,'playbackRate')),false);
    await playback.locator('summary').press('Escape');
    assert.equal(await playback.evaluate(node=>node.open),false);

    // Leave both effects enabled, hide/show the same document, then start a new one.
    await playback.locator('summary').click();
    await playback.locator('#ymc-track-speed').press('Home');
    await playback.locator('#ymc-track-pitch').press('Home');
    await keepPitch.click();
    await check(100,.5);
    await page.evaluate(()=>{
      for (const hidden of [true,false]) {
        Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
        document.dispatchEvent(new Event('visibilitychange'));
      }
      delete document.hidden;
    });
    await check(100,.5);
    await page.evaluate(()=>{
      window.addEventListener('pagehide',()=>{
        sessionStorage.setItem('test:exitRate',String(window.tone.playbackRate));
      },{once:true});
    });
    await page.reload();
    await page.locator('[data-ymc-launcher]').waitFor();
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('test:exitRate')),'1');
    await mountPlayer();
    await page.locator('#track-more').click();
    await playback.locator('summary').click();
    assert.equal(await playback.locator('#ymc-track-pitch').inputValue(),'0');
    assert.equal(await playback.locator('#ymc-track-speed').inputValue(),'100');
    assert.equal(await keepPitch.getAttribute('aria-checked'),'true');
    // A synchronized player can restore both rate properties before play or later.
    await startTone(.5);
    async function checkDefaults() {
      await page.waitForTimeout(300);
      assert.deepEqual(await page.evaluate(()=>[tone.playbackRate,tone.defaultPlaybackRate,tone.preservesPitch]),[1,1,true]);
      await check(400,1);
      const rate=await measureSpeed();
      assert.ok(Math.abs(rate-1)<.12,'Restored speed '+rate);
    }
    await checkDefaults();
    await page.evaluate(()=>{tone.defaultPlaybackRate=tone.playbackRate=.75;});
    await checkDefaults();
    await page.evaluate(()=>window.nextTone());
    await checkDefaults();
    await page.evaluate(()=>{
      window.testEntity.isTrackPodcast=true;
      YMusicCustomizer.update({});
      tone.defaultPlaybackRate=tone.playbackRate=1.25;
    });
    await page.waitForTimeout(250);
    assert.deepEqual(await page.evaluate(()=>[tone.playbackRate,tone.defaultPlaybackRate]),[1.25,1.25]);
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
