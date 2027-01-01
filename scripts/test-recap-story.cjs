'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');

async function check(browser,win) {
  const page=await browser.newPage({hasTouch:true,viewport:win?{width:1010,height:702}:{width:1380,height:924}});
  page.setDefaultTimeout(6500);
  const errors=[];
  page.on('pageerror',err=>{errors.push(err.message);console.log(err.message);});
  await page.route(/^https?:/,route=>route.abort());
  const audio=fs.readFileSync('shared/recap.webm').toString('base64');
  const images=process.env.YMC_RECAP_DEMO_ART && ['face','sal','dep','faceP','salP','depP'].map(n=>
    fs.readFileSync(path.join(process.env.YMC_RECAP_DEMO_ART,n+'.jpg')).toString('base64'));
  await page.exposeFunction('assets',()=>({images,audio}));
  await page.addInitScript(win=>{
    localStorage.setItem('ymc:last-version','0.15.11');
    localStorage.setItem('ymc:guide:seen','0.15.11');
    Object.defineProperty(navigator,'platform',{value:win?'Win32':'MacIntel'});
    window.count=0;
    window.drawn=[];
    const paint=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(...args){
      if(this.canvas.id==='ymc-story-card'){
        if(args.length>3 || args[0].includes('…')) throw Error('Compressed or clipped text');
        if(window.drawn.length<4000)window.drawn.push([args[0],args[1],this.textAlign,this.measureText(args[0]).width]);
      }
      return paint.apply(this,args);
    };
    window[win?'ymMods':'ymcMac']={recap:async(action,data)=>{
      if(action==='story-assets')return assets();
      if(action==='story')return {story:count++?{...data,ms:5880000,plays:1,days:1,unique:1,newArtists:1,
        longest:1,lyricsMs:0,nightMs:2000,plugin:0,calendar:[data.from],smartChanges:3,edits:0,
        artists:[{name:'GONE.Fludd',ms:900000}],albums:[{title:'Любовь и Ракеты, Ч.1',artist:'GONE.Fludd',ms:720000}],tracks:[{title:'Проверка',artist:'Тест',plays:1,ms:55000}]}:{ms:0}};
      if(action==='append')throw Error('Unexpected playback event');
      return {enabled:true,token:'demo'};
    }};
  },win);
  const platform=win?'windows':'macos';
  await page.goto(pathToFileURL(path.resolve(platform,'demo.html')).href);
  await page.waitForFunction(()=>window.YMusicCustomizer);
  await page.evaluate(()=>YMusicCustomizer.open());
  const ui=page.locator('#ymusic-customizer-root'),dialog=ui.locator('#ymc-story'),canvas=ui.locator('#ymc-story-card');
  await ui.locator('#ymc-settings-search').fill('статистика прослушиваний');
  await ui.locator('#ymc-settings-results button').first().click();
  const steps=dialog.locator('#ymc-story-nav button');
  const checkCard=async n=>{
    assert.equal(await steps.nth(n-1).getAttribute('aria-current'),'true');
    assert.equal(await dialog.locator('nav [aria-current=true]').count(),1);
    assert((await ui.locator('#ymc-story-info').textContent()).endsWith('  '+n+' / 12'));
  };
  const jump=async n=>{await steps.nth(n-1).click();await checkCard(n);};
  await ui.locator('#ymc-story-demo').click();
  await dialog.waitFor();
  assert.equal(await steps.count(),12);
  assert.equal(await ui.locator('#ymc-story-timeline,#ymc-story-play').count(),0);
  await checkCard(1);
  await page.waitForTimeout(5250);
  await checkCard(1);
  const r=await canvas.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
  const swipe=async dx=>{
    await page.mouse.move(x,y);await page.mouse.down();
    await page.mouse.move(x+dx,y,{steps:6});await page.mouse.up();
  };
  await swipe(-.42*r.width);await checkCard(2);
  await swipe(14);await checkCard(2);
  await swipe(.29*r.width);await checkCard(1);
  await page.mouse.move(x,y);
  await page.mouse.wheel(120,0);await page.mouse.wheel(80,0);
  await page.waitForTimeout(180);await checkCard(2);
  await page.keyboard.press('ArrowRight');await checkCard(3);
  await page.keyboard.press('ArrowLeft');await checkCard(2);
  await page.touchscreen.tap(r.x+.9*r.width,y);await checkCard(3);
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-r.width*.4,y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await checkCard(4);
  await ui.locator('#ymc-story-next').click();await checkCard(5);
  await page.waitForTimeout(960);
  if(process.env.YMC_RECAP_PREVIEW)await dialog.screenshot({path:process.env.YMC_RECAP_PREVIEW+'view-'+platform+'.png'});
  await ui.locator('#ymc-story-back').click();await checkCard(4);
  await ui.locator('#ymc-story-mix summary').click();
  await ui.locator('#ymc-story-slots input').first().setInputFiles('shared/recap.webm');
  await ui.locator('#ymc-story-mix summary').click();
  await ui.locator('#ymc-story-sound').click();
  for(let i=1;i<=12;i++)await jump(i);
  assert(await ui.locator('#ymc-story-next').isDisabled());
  const download=page.waitForEvent('download');
  await ui.locator('#ymc-story-save').click();
  assert(fs.statSync(await (await download).path()).size>10000);
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  const personal=ui.locator('[data-recap=story]');
  await personal.click();
  await ui.getByText(/В этом периоде пока нет/).waitFor();
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>{drawn.length=0;});
  await personal.click();
  await dialog.waitFor();
  for(let i=1;i<=12;i++)await jump(i);
  const texts=await page.evaluate(()=>drawn);
  for(const word of ['98','минут'])assert(texts.some(([s,x,align])=>s===word && x===640 && align==='center'));
  assert(texts.some(([s,x,,width])=>s==='GONE.Fludd' && x===52 && width<=626));
  const full=texts.map(t=>t[0]).join(' ');
  assert(full.includes('Любовь и Ракеты, Ч.1'));
  assert.doesNotMatch(await ui.locator('#ymc-story-info').textContent(),/Демо/);
  await ui.locator('#ymc-story-close').click();
  await dialog.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  console.log('PASS',platform,'12 manual cards, swipe, keyboard, wheel, reduced motion, typography, local audio and PNG');
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.YMC_CHROMIUM});
  try{await Promise.all([check(browser,true),check(browser,false)]);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
