const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.YMC_CHROMIUM,headless:true});
 try {
 const errors=[];
 for(const width of [320,390,430]){
 const page=await browser.newPage({viewport:{width,height:810},hasTouch:true});
 page.on('pageerror',e=>{if(!errors.length)console.error(e);errors.push(e.message)});
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addInitScript(()=>{window.messages=[];window.YMCNative={postMessage:s=>messages.push(JSON.parse(s))}});
 await page.goto('file://'+path.resolve('build/Customizer.html'));
 await page.evaluate(()=>Customizer.mount({mode:'settings',prefs:{}}));
 assert.equal(await page.locator('#accent').isDisabled(),true);
 await page.waitForFunction(()=>document.querySelector('#sleeve').naturalWidth>0);
 const oldArt=await page.locator('#sleeve').getAttribute('src');
 const oldInk=await page.locator('#scene').evaluate(s=>s.style.backgroundImage);
 await page.locator('#switchCover').click();
 await page.waitForFunction(src=>document.querySelector('#sleeve').src!==src,oldArt);
 assert.notEqual(await page.locator('#scene').evaluate(s=>s.style.backgroundImage),oldInk);
 assert.equal(await page.evaluate(()=>messages.some(m=>m.type==='save')),false);
 await page.locator('#smartTheme').click({timeout:2000});
 assert.equal(await page.locator('#accent').isDisabled(),false);
 const saved=await page.evaluate(()=>messages.at(-1).data);
 assert.equal(saved.smartTheme,false);
 for(const tab of await page.locator('nav button').all()){
   await tab.click({timeout:2000});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
 }
 await page.getByText('Главная',{exact:true}).click();
 for(const [key,selector] of Object.entries({portrait:'#portraitArt',show_cover:'#sleeve',show_title:'#song',
    show_artist:'#singer',show_previous:'#deck [data-icon=previous]',show_like:'#deck [data-icon=heart]',
    show_next:'#deck [data-icon=next]',show_dislike:'#deck [data-icon=dislike]',show_more:'#deck [data-icon=more]'})){
   await page.locator('#'+key).click({timeout:2000});
   assert.equal(await page.locator(selector).isVisible(),false,key);
   assert.ok((await page.locator('#preview').boundingBox()).y>=0);
   await page.locator('#'+key).click({timeout:2000});
   assert.ok(await page.locator(selector).isVisible(),key);
 }
 assert.equal(await page.locator('#dock i').count(),6);
 for (const [key,selector] of Object.entries({waveAnimation:'#waveGlow',aiCards:'#aiCard',waveWheel:'#wheelDemo',yearReview:'#yearBadge',dock_concerts:'#dock i[data-icon=concerts]'})){
   await page.locator('#'+key).click({timeout:2000});
   assert.equal(await page.locator(selector).isVisible(),false,key);
   await page.locator('#'+key).click({timeout:2000});
   assert.ok(await page.locator(selector).isVisible(),key);
 }
 await page.getByRole('button',{name:'Поднять Моя волна'}).click();
 assert.equal(await page.locator('#dock [data-icon=wave]').evaluate(e=>e.style.order),'0');
 if(width===390)await page.screenshot({path:'build/home-demo.png'});
 await page.getByText('Плейлисты',{exact:true}).click();
 await page.locator('#search').click({timeout:2000});
 assert.equal(await page.locator('#tools [data-icon=search]').isVisible(),false);
 await page.getByText('Узоры',{exact:true}).click();
 const patterns=await page.locator('#patternStyle option').evaluateAll(nodes=>nodes.map(n=>n.value));
 assert.equal(patterns.length,23);
 for(const style of patterns){
   await page.selectOption('#patternStyle',style);
   assert.ok(await page.locator('#pattern svg').count(),style);
 }
 await page.selectOption('#patternBeatEffect','mixed');
 await page.getByText('Текст трека',{exact:true}).click();
 await page.waitForTimeout(100);
 if(width===390)await page.screenshot({path:'build/editor.png'});
 await page.evaluate(prefs=>Customizer.mount({mode:'home',prefs,track:{id:'a',format:'lrc',lyrics:'[00:00.00]Текст'}}),saved);
 assert.equal(await page.locator('#lyrics').isVisible(),false);
 await page.evaluate(()=>{
   Customizer.mount({mode:'lyrics',prefs:{size:99,addonSheets:'bad'},track:{id:'b',title:'Ритм',format:'lrc',lyrics:'[00:00.00]<00:00.00>Лови <00:01.00>ритм<00:03.00>\n[00:08.00]И снова'}});
   Customizer.position('b',1.5,false);
   Customizer.position('a',9,false);
 });
 await page.waitForTimeout(100);
 assert.equal(await page.locator('.active.special').textContent({timeout:2000}),'ритм');
 await page.locator('.line').last().click({timeout:2000});
 assert.equal(await page.evaluate(()=>messages.at(-1).data.seconds),8);
 assert.equal(await page.evaluate(()=>Customizer.snapshot().size),48);
 assert.equal(await page.evaluate(()=>Customizer.snapshot().addonSheets),undefined);
 await page.evaluate(()=>{Customizer.settings({pauseDots:true});Customizer.position('b',5,false)});
 await page.waitForTimeout(100);
 assert.match(await page.locator('#lines').textContent(),/• • •/);
 await page.evaluate(()=>{
  let c=document.createElement('canvas'),ctx=c.getContext('2d');
  ctx.fillStyle='#cc3311';ctx.fillRect(0,0,c.width,c.height);
  Customizer.track({id:'c',cover:c.toDataURL(),lyrics:'<tt><body><p begin="0s" end="3s"><span begin="0s" end="3s">Привет</span></p></body></tt>',format:'ttml'});
  Customizer.position('c',1,false);
 });
 await page.waitForTimeout(150);
 assert.equal(await page.locator('.active.held').textContent({timeout:2000}),'Привет');
 assert.notEqual(await page.evaluate(()=>messages.at(-1).data.background),'#14151F');
 assert.deepEqual(errors.slice(0,3),[]);
 console.log(width,'OK');
 await page.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
