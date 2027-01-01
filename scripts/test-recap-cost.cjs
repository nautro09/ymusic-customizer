// Local 32-second wall-clock benchmark. Silent PCM and a disposable SQLite database.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {recapStorage}=require('../shared/recap.cjs');
const assert=require('node:assert/strict');
(async()=>{
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'recap-bench-')),file=path.join(dir,'bench.sqlite');
const store=recapStorage().open(file);
const browser=await chromium.launch({executablePath:process.env.YMC_CHROMIUM});
try{
const page=await browser.newPage();
let writes=0,writeMs=0;
const token=store.prefs().token;
await page.exposeFunction('saveTestRows',rows=>{
 const t=performance.now();
 assert(store.append(rows,'darwin',token));writeMs+=performance.now()-t;writes++;
 return {ok:true};
});
await page.route(/^https?:/,r=>r.abort());
await page.addInitScript(token=>{
 localStorage.setItem('ymc:last-version','0.15.11');
 window.ymcMac={recap:(action,data)=>action==='append'?saveTestRows(data.rows):Promise.resolve({enabled:true,token})};
 window.bench={calls:0,sum:0,max:0};
},token);
const source=fs.readFileSync('macos/mod/ymusic-customizer.js','utf8').replace('function onAudio({type:event,target:media}) {',
 'function onAudio(e){const t=performance.now();try {measured(e)}finally{const n=performance.now()-t;bench.sum+=n;bench.max=Math.max(n,bench.max);bench.calls++;}} function measured({type:event,target:media}) {');
await page.route('**/ymusic-customizer.js',r=>r.fulfill({contentType:'text/javascript',body:source}));
await page.goto(pathToFileURL(path.resolve('macos/demo.html')).href);
await page.waitForFunction(()=>window.YMusicCustomizer);
await page.evaluate(async ()=>{
 const audio=document.querySelector('#demo-audio');
 navigator.mediaSession.metadata=new MediaMetadata({title:'Synthetic test',artist:'Test'});
 const wav=new ArrayBuffer(44+8000*2*40);
 const v=new DataView(wav);
 for(const [i,s] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']]) for(let n=0;n<s.length;n++) v.setUint8(i+n,s.charCodeAt(n));
 for(const [i,n] of [[4,wav.byteLength-8],[16,16],[24,8000],[28,16000],[40,wav.byteLength-44]]) v.setUint32(i,n,true);
 for(const [i,n] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(i,n,true);
 audio.src=URL.createObjectURL(new Blob([wav],{type:'audio/wav'}));audio.muted=true;
 await audio.play();
});
await page.waitForTimeout(32100);
await page.evaluate(()=>document.querySelector('#demo-audio').pause());
await page.waitForTimeout(350);
const rows=[...store.entries()];
console.log(await page.evaluate(()=>bench),{writes,writeMs,rows:rows.length,ms:rows[0]?.ms});
assert.equal(rows.length,1);assert(rows[0].ms>=31000 && rows[0].ms<33000);assert.equal(writes,2);
}finally{await browser.close();store.db.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1});
