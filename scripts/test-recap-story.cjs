'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');

async function check(browser,win) {
  const page=await browser.newPage({viewport:win?{width:1010,height:702}:{width:1380,height:924}});
  page.setDefaultTimeout(6500);
  const errors=[];
  page.on('pageerror',err=>{errors.push(err.message);console.log(err.message);});
  await page.route(/^https?:/,route=>route.abort());
  const audio=fs.readFileSync('shared/recap.webm').toString('base64');
  const images=process.env.YMC_RECAP_DEMO_ART && ['face','sal','dep','faceP','salP','depP'].map(n=>
    fs.readFileSync(path.join(process.env.YMC_RECAP_DEMO_ART,n+'.jpg')).toString('base64'));
  await page.exposeFunction('assets',()=>({images,audio}));
  await page.addInitScript(win=>{
    localStorage.setItem('ymc:last-version','0.15.10');
    localStorage.setItem('ymc:guide:seen','0.15.10');
    Object.defineProperty(navigator,'platform',{value:win?'Win32':'MacIntel'});
    window.count=0;
    window[win?'ymMods':'ymcMac']={recap:async(action,data)=>{
      if(action==='story-assets')return assets();
      if(action==='story')return {story:count++?{...data,ms:55000,plays:1,days:1,unique:1,newArtists:1,
        longest:1,lyricsMs:0,nightMs:2000,plugin:0,calendar:[data.from],smartChanges:3,edits:0,
        artists:[{name:'<img onerror=1>',ms:55000}],albums:[],tracks:[{title:'Проверка',artist:'Тест',plays:1,ms:55000}]}:{ms:0}};
      if(action==='append')throw Error('Unexpected playback event');
      return {enabled:true,token:'demo'};
    }};
  },win);
  const platform=win?'windows':'macos';
  await page.goto(pathToFileURL(path.resolve(platform,'demo.html')).href);
  await page.waitForFunction(()=>window.YMusicCustomizer);
  await page.evaluate(()=>YMusicCustomizer.open());
  const ui=page.locator('#ymusic-customizer-root'),dialog=ui.locator('#ymc-story'),slider=ui.locator('#ymc-story-timeline');
  await ui.locator('#ymc-settings-search').fill('статистика прослушиваний');
  await ui.locator('#ymc-settings-results button').first().click();
  const jump=t=>slider.evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event('input'));},t);
  await ui.locator('#ymc-story-demo').click();
  await dialog.waitFor();
  await page.waitForFunction(()=>document.querySelector('#ymusic-customizer-root').shadowRoot.getElementById('ymc-story-timeline').valueAsNumber>0.1);
  await ui.locator('#ymc-story-play').click();
  await jump(23);
  if(process.env.YMC_RECAP_PREVIEW)await dialog.screenshot({path:process.env.YMC_RECAP_PREVIEW+'view-'+platform+'.png'});
  assert.match(await ui.locator('#ymc-story-info').textContent(),/Демо.+5 \/ 12/);
  await ui.locator('#ymc-story-next').click();
  assert.match(await ui.locator('#ymc-story-info').textContent(),/6 \/ 12/);
  await ui.locator('#ymc-story-back').click();
  assert.match(await ui.locator('#ymc-story-info').textContent(),/5 \/ 12/);
  await ui.locator('#ymc-story-mix summary').click();
  await ui.locator('#ymc-story-slots input').first().setInputFiles('shared/recap.webm');
  await ui.locator('#ymc-story-mix summary').click();
  await jump(18.9);
  await ui.locator('#ymc-story-play').click();
  await page.waitForTimeout(420);
  await ui.locator('#ymc-story-play').click();
  for(let i=0;i<12;i++)await jump(5*i+3);
  const download=page.waitForEvent('download');
  await ui.locator('#ymc-story-save').click();
  assert(fs.statSync(await (await download).path()).size>10000);
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  const personal=ui.locator('[data-recap=story]');
  await personal.click();
  await ui.getByText(/В этом периоде пока нет/).waitFor();
  await personal.click();
  await dialog.waitFor();
  for(let i=0;i<12;i++)await jump(5*i+3);
  assert.doesNotMatch(await ui.locator('#ymc-story-info').textContent(),/Демо/);
  await ui.locator('#ymc-story-close').click();
  await dialog.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  console.log('PASS',platform,'12 chapters, demo and sparse story, controls, file selection and PNG');
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.YMC_CHROMIUM});
  try{await Promise.all([check(browser,true),check(browser,false)]);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
