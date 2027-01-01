'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {recapStorage}=require('../shared/recap.cjs');
const {randomUUID}=require('node:crypto');

async function smoke(browser,platform) {
  const page=await browser.newPage({viewport:{width:1320,height:880}});
  page.setDefaultTimeout(9500);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route(/^https?:/,r=>r.abort());
  await page.route('https://api.music.yandex.net/users/0/playlists/1/change-relative',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},body:'{}'}));
  await page.addInitScript(platform=>{
    localStorage.setItem('ymc:last-version','0.15.11');
    localStorage.setItem('ymc:guide:seen','0.15.11');
    Object.defineProperty(navigator,'platform',{value:platform==='win32'?'Win32':'MacIntel'});
    const RealDate=Date,shift=Math.max(0,RealDate.UTC(2027,0,1,15)-RealDate.now());
    window.Date=class extends RealDate {
      constructor(...args){super(...(args.length?args:[RealDate.now()+shift]));}
      static now(){return RealDate.now()+shift;}
    };
    window.writes=[];window.queries=0;
    let enabled=true,token=1;
    window[platform==='win32'?'ymMods':'ymcMac']={
      adminNotice:async()=>{queries++;return {id:'demo',title:'Статистика прослушиваний',body:platform==='win32'?'В разделе «Плеер» теперь можно сохранить отчёт за любой период и объединить историю с другого устройства.':'<b>Без HTML</b>',expires:Date.now()+60000};},
      recap:async(action,data)=>{
        if(action==='toggle'){enabled=data;token++;}
        if(action==='append'){
          if(!enabled || data.token!==token) throw Error('Invalid token');
          writes.push(structuredClone(data.rows));return {ok:true};
        }
        return {enabled,token};
      }
    };
  },platform);
  await page.goto(pathToFileURL(path.resolve(platform==='win32'?'windows':'macos','demo.html')).href);
  const ui=page.locator('#ymusic-customizer-root');
  await page.waitForFunction(()=>window.YMusicCustomizer);
  await page.evaluate(()=>navigator.mediaSession.metadata=new MediaMetadata({title:'Track',artist:'Artist',album:'Album'}));
  await page.locator('#test-audio').click();
  const dialog=ui.locator('#ymc-admin-notice'),button=ui.locator('#ymc-admin-close');
  await dialog.waitFor();
  const start=Date.now();
  if(platform==='darwin') assert.equal(await ui.locator('#ymc-admin-body').innerText(),'<b>Без HTML</b>');
  assert.equal(await dialog.locator('b').count(),0);
  assert(await button.isDisabled());
  if(process.env.YMC_RECAP_PREVIEW) await dialog.screenshot({path:process.env.YMC_RECAP_PREVIEW+'notice-'+platform+'.png'});
  await page.keyboard.press('Escape');
  assert(await dialog.isVisible());
  await page.evaluate(async()=>{
    const body=new URLSearchParams({diff:JSON.stringify([{op:'insert',tracks:[{id:'10'},{id:'11'}]}])});
    await fetch('https://api.music.yandex.net/users/0/playlists/1/change-relative',{method:'POST',body});
    document.querySelector('#demo-audio').pause();
  });
  await page.waitForFunction(()=>writes.length>0);
  const rows=await page.evaluate(()=>writes.flat());
  assert.equal(rows.find(r=>r.kind==='addition')?.count,2);
  const latest=new Map(rows.filter(r=>r.kind==='music').map(r=>[r.id,r]));
  for(const r of latest.values()) {
    assert.equal(r.title,'Track');assert.equal(r.artist,'Artist');assert.equal(r.album,'Album');
    assert(recapStorage().valid({...r,at:Date.UTC(2027,0,1,12),device:randomUUID(),platform}));
  }
  assert([...latest.values()].some(row=>row.repeat),'automatic loop should count as a new play');
  const duration=[...latest.values()].reduce((t,r)=>t+r.ms,0);
  assert(duration>=1200 && duration<4000,'played '+duration);
  await page.waitForTimeout(Math.max(0,start+4050-Date.now()));
  await page.keyboard.press('Escape');
  assert(await button.isDisabled());
  assert(await dialog.isVisible());
  await button.click();
  assert(Date.now()-start>=4700);
  assert(await dialog.isHidden());
  await page.evaluate(()=>YMusicCustomizer.open());
  await ui.locator('#ymc-settings-search').fill('статистика прослушиваний');
  await ui.locator('#ymc-settings-results button').first().click();
  const enabled=ui.locator('#ymc-recap-enabled');
  await enabled.waitFor();
  assert(await enabled.isChecked());
  if(process.env.YMC_RECAP_PREVIEW) {
    await enabled.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await ui.locator('#ymc-editor').screenshot({path:process.env.YMC_RECAP_PREVIEW+platform+'.png'});
  }
  await enabled.uncheck();
  const before=await page.evaluate(()=>writes.length);
  await page.evaluate(()=>document.querySelector('audio').play());
  await page.waitForTimeout(700);
  await page.evaluate(()=>document.querySelector('audio').pause());
  assert.equal(await page.evaluate(()=>writes.length),before);
  await page.reload();
  await page.waitForFunction(()=>queries>0);
  assert(await dialog.isHidden());
  assert.deepEqual(errors,[]);
  console.log('PASS',platform,{duration,rows:latest.size},'opt out, text-only notice, 5s gate and dismissal persisted');
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.YMC_CHROMIUM});
  try {await Promise.all(['win32','darwin'].map(platform=>smoke(browser,platform)));}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
