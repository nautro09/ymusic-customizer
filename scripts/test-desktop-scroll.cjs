// Recycle playlist rows like the desktop client. No live API or user profile.
const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.YMC_CHROMIUM});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:850}});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<body><main class="PlaylistPage_root__demo" style="overflow:auto;height:660px"></main></body>'}));
  await page.goto('https://test.invalid/');
  await page.evaluate(version=>{
   localStorage.setItem('ymc:last-version',version);
   localStorage.setItem('ymc:theme:v2',JSON.stringify({version:2,enabled:true,smartTheme:true,patternEnabled:true,patternMotion:'drift',smartTransition:1600}));
   const list=document.querySelector('main');
   list.innerHTML=Array.from({length:350},(_,i)=>'<div class="CommonTrack_root__demo" style="height:50px"><a data-test-id="TRACK_TITLE" href="/track/'+(i+1)+'">Test</a><span>Artist</span><button>Play</button></div>').join('');
   window.scans=window.writes=0;
   const query=document.querySelectorAll.bind(document);
   document.querySelectorAll=sel=>{if(sel.includes('Meta_titleContainer'))scans++;return query(sel)};
   const set=CSSStyleDeclaration.prototype.setProperty;
   CSSStyleDeclaration.prototype.setProperty=function(k,...args){if(k==='--ymc-paint-0')writes++;return set.call(this,k,...args)};
  },require('../shared/update.cjs').VERSION || fs.readFileSync('shared/update.cjs','utf8').match(/const VERSION = '([^']+)/)[1]);
  await page.addScriptTag({path:'macos/mod/ymusic-customizer.js'});
  const src=['catalog','restore','player','discovery','playlists','runtime'].map(n=>fs.readFileSync('plugins/fckcensor/'+n+'.js','utf8')).join('\n');
  await page.addScriptTag({content:'window.testPlugin=function(host){'+src+'\n}'});
  await page.evaluate(()=>{
    const raw=JSON.stringify({sources:[{tracksStorages:[{tracks:{10:'https://test.invalid/mock'}}]}]});
    window.plugin=testPlugin({changed(){},track:()=>({}),media:()=>null,cache:async()=>({raw,lastUpdate:Date.now()})});
    const c=document.createElement('canvas');c.width=c.height=64;
    const ctx=c.getContext('2d');ctx.fillStyle='#ab2359';ctx.fillRect(0,0,64,64);
    navigator.mediaSession.metadata=new MediaMetadata({title:'Mock',artwork:[{src:c.toDataURL()}]});
    YMusicCustomizer.update({smartTheme:true});
  });
  await page.waitForTimeout(330);
  const stats=await page.evaluate(async()=>{
    const list=document.querySelector('main'), times=[];
    let prev=performance.now();scans=writes=0;
    for(let i=0;i<90;i++){
      await new Promise(resolve=>requestAnimationFrame(resolve));
      const now=performance.now();times.push(now-prev);prev=now;
      list.scrollTop=i*50;
      const link=list.children[i].firstChild;
      link.href='/track/'+(i===89?10:500+i);
      link.textContent='Updated '+i;
    }
    const duringScroll=writes;
    await new Promise(r=>setTimeout(r,450));
    times.sort((a,b)=>a-b);
    return {scans,duringScroll,writes,p95:Math.round(times[85]),slow:times.filter(t=>t>25).length,
      marked:list.children[89].firstChild.hasAttribute('data-ymc-fckcensor-track'),
      unmarked:!list.children[9].firstChild.hasAttribute('data-ymc-fckcensor-track')};
  });
  console.log(stats,errors);
  assert.deepEqual(errors,[]);
  assert(stats.marked&&stats.unmarked);
  assert(stats.scans<=1);
  assert(stats.duringScroll<=2,'scrolling should suspend root palette writes');
  assert(stats.writes>stats.duringScroll,'palette should resume after scrolling');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
