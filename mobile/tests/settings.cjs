// Exercise every field through the editor, including conditionally mounted fields.
// A successful save does not by itself prove a site selector still matches.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.YMC_CHROMIUM,headless:true});
 try {
  const page=await browser.newPage({viewport:{width:360,height:740},hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.YMCNative={postMessage:s=>{
    const msg=JSON.parse(s);if(msg.type==='save')window.saved=msg.data;
  }}});
  await page.goto('file://'+path.resolve('build/Customizer.html'));
  const mint=require('../themes/mint.json');
  await page.evaluate(()=>Customizer.mount({mode:'settings',prefs:{
    enabled:false,smartTheme:true,font:'monospace',motion:125,patternStyle:'stars',dock_music:false
  }}));
  assert.equal(await page.evaluate(raw=>Customizer.importTheme(raw),JSON.stringify(mint)),true);
  const themed=await page.evaluate(()=>Customizer.snapshot());
  assert.equal(themed.enabled,true);
  assert.equal(themed.smartTheme,false);
  assert.equal(themed.motion,125);
  assert.equal(themed.dock_music,false);
  assert.equal(themed.font,'monospace');
  for(const [key,value] of Object.entries(mint.theme))assert.equal(themed[key],value);
  assert.equal(await page.locator('#deck').evaluate(el=>getComputedStyle(el).borderRadius),'8px');
  assert.equal(await page.locator('#sample').evaluate(el=>getComputedStyle(el).fontFamily),'serif');
  const exported=await page.evaluate(()=>Customizer.exportTheme());
  assert.equal(exported.version,1);
  assert.equal(exported.theme.dock_music,undefined);
  assert.equal(exported.theme.motion,undefined);
  await page.evaluate(()=>{window.saved=null});
  for(const invalid of ['{','null','[]',JSON.stringify({...mint,version:2}),
    ...[{accent:'bad'},{radius:37},{radius:1.5},{text:null},{uiFont:'url(a)'},{motion:250},{smartTheme:0}]
      .map(fields=>JSON.stringify({...mint,theme:{...mint.theme,...fields}}))]){
    assert.equal(await page.evaluate(raw=>Customizer.importTheme(raw),invalid),false);
  }
  assert.equal(await page.evaluate(()=>window.saved),null);
  assert.deepEqual(await page.evaluate(()=>Customizer.snapshot()),themed);
  await page.getByRole('button',{name:'Лава',exact:true}).click();
  assert.notEqual(await page.evaluate(()=>Customizer.snapshot().accent),themed.accent);
  assert.equal(await page.evaluate(raw=>Customizer.importTheme(raw),JSON.stringify(exported)),true);
  assert.deepEqual(await page.evaluate(()=>Customizer.snapshot()),themed);
  await page.evaluate(()=>Customizer.mount({mode:'settings',prefs:{smartTheme:false}}));
  const result=await page.evaluate(()=>{
    const defaults=Customizer.snapshot(),seen=new Set(),problems=[];
    for(const tab of document.querySelectorAll('nav button')){
      tab.click();
      for(const context of [{},{patternStyle:'symbols',patternPalette:'custom',patternMotion:'drift'},
          {patternStyle:'squareGrid',particles:'snow',smartTheme:true},{particles:'snow',patternBeatEffect:'pulse'}]){
        const base={...defaults,...context};
        Customizer.settings(base);
        const ids=[...document.querySelectorAll('#fields input,#fields select')].map(n=>n.id);
        for(const key of ids){
          if(seen.has(key))continue;
          Customizer.settings(base);
          const input=document.getElementById(key);
          if(!input||input.disabled)continue;
          const before=Customizer.snapshot()[key];
          window.saved=null;
          if(!input.getClientRects().length)problems.push('hidden '+key);
          if(input.type==='checkbox')input.click();
          else{
            if(input.tagName==='SELECT')input.selectedIndex=(input.selectedIndex+1)%input.options.length;
            else if(input.type==='range')input.value=Number(input.value)===Number(input.max)?input.min:input.max;
            else input.value=input.type==='color'?'#831627':'♪';
            input.dispatchEvent(new Event('input',{bubbles:true}));
          }
          const after=Customizer.snapshot()[key];
          if(before===after||window.saved?.[key]!==after)problems.push('save '+key);
          Customizer.settings(window.saved||base);
          if(Customizer.snapshot()[key]!==after)problems.push('reload '+key);
          seen.add(key);
        }
        const move=document.querySelector('.dockRow button:not(:disabled)');
        if(move){
          Customizer.settings(base);
          document.querySelector('.dockRow button:not(:disabled)').click();
          if(window.saved.dockOrder===base.dockOrder)problems.push('order');
          seen.add('dockOrder');
        }
      }
    }
    return {checked:seen.size,missing:Object.keys(defaults).filter(key=>!seen.has(key)),problems};
  });
  console.log(result);
  assert.deepEqual(result.problems,[]);assert.deepEqual(result.missing,[]);assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
