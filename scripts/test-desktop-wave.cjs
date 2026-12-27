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
      window.stock=document.querySelector('main canvas');
      const ctx=stock.getContext('2d');
      ctx.fillStyle='#fe1289';ctx.fillRect(0,0,256,128);
      YMusicCustomizer.update({enabled:true,waveStyle:'rings',wavePalette:'custom',waveTint:'#a892ff',waveOpacity:95,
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
    await page.evaluate(()=>{
      const title=document.createElement('div');
      title.className='TitleBar_root__demo';
      title.innerHTML='<button class="TitleBar_button__demo"><svg class="TitleBar_icon__demo"></svg></button>';
      document.body.append(title);
    });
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
    assert(await widget.evaluate(el=>getComputedStyle(el).opacity==='0' && getComputedStyle(el.firstChild).filter==='none'));
    await widget.evaluate(el=>el.style.opacity='.8');
    for (const style of ['custom','native','custom','rings','native','rings']) {
      await page.evaluate(waveStyle=>YMusicCustomizer.update({waveStyle,wavePalette:'auto'}),style);
      assert.equal(await wave.count(),Number(style==='rings'));
      const info=await page.evaluate(()=>{
        const header=getComputedStyle(document.querySelector('.TitleBar_root__demo'));
        const ui=document.querySelector('#ymusic-customizer-root').shadowRoot;
        return [getComputedStyle(stock).filter,stock===document.querySelector('.VibeWidgetAnimation_root__demo canvas'),
          header.backgroundImage,getComputedStyle(ui.querySelector('#ymc-panel')).backgroundColor,
          getComputedStyle(document.querySelector('.TitleBar_icon__demo')).color];
      });
      assert.equal(info[1],true);
      assert.equal(info[0].includes('ymc-native-wave-tint'),style==='custom');
      assert(info[2].includes(info[3]),JSON.stringify(info));
      assert.notEqual(info[4],info[3]);
    }
    for (const style of ['native','custom','rings']) for (const side of ['left','right']) {
      const result=await page.evaluate(([waveStyle,waveLyricSide])=>{
        YMusicCustomizer.update({waveStyle,waveLyricSide});
        const root=document.querySelector('.VibePage_root__demo');
        root.toggleAttribute('data-ymc-wave-lyrics-open',true);
        const area=root.getBoundingClientRect();
        const layer=root.querySelector('[data-ymc-fluid-wave]') || stock.parentElement;
        const rect=layer.getBoundingClientRect();
        const fraction=(rect.x+rect.width/2-area.x)/area.width;
        const fit=getComputedStyle(layer===stock.parentElement?stock:layer).objectFit;
        root.toggleAttribute('data-ymc-wave-lyrics-open',false);
        return {fraction,fit};
      },[style,side]);
      assert(Math.abs(result.fraction-(side==='right'?.25:.75))<.01,JSON.stringify({style,side,result}));
      assert.equal(result.fit,'contain');
    }
    await page.setViewportSize({width:980,height:740});
    await page.waitForTimeout(140);
    assert.equal(await wave.evaluate(c=>c.width/c.height),1.25);
    await page.evaluate(()=>YMusicCustomizer.update({waveStyle:'native'}));
    await widget.evaluate(el=>{el.innerHTML='<div class="VibeWidgetAnimation_fallback__win"></div>'});
    await page.waitForTimeout(820);
    assert.equal(await wave.count(),0);
    await page.evaluate(()=>YMusicCustomizer.update({waveStyle:'rings'}));
    await wave.waitFor();
    await page.evaluate(()=>document.querySelector('main').replaceChildren());
    await wave.waitFor({state:'detached'});
    assert.deepEqual(errors,[]);
    console.log('PASS: Win32 wave frames, native identity, Windows title bar, skip burst and dock resize');
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
