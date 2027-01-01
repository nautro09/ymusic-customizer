'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {test}=require('node:test');
const {randomUUID}=require('node:crypto');
const {recapStorage,recapReport,runRecapJob,attachRecap}=require('../shared/recap.cjs');
const renderer=fs.readFileSync(path.resolve(__dirname,'../windows/mod/ymusic-customizer.js'),'utf8');
const makeTracker=require('node:vm').runInNewContext('('+renderer.slice(renderer.indexOf('function recapTracker('),renderer.indexOf('  const recapEvents='))+')');
const start=Date.UTC(2027,0,1);
const meta={title:'Test',artist:'Name',album:'Album',trackId:'1',albumId:'8',artists:[{id:'3',name:'Name',listeners:20,country:'RU'}],genre:'pop',year:2022};
const track={key:'1',source:'native',meta,liked:false};
const device=randomUUID();
const entry=patch=>({kind:'music',at:start+3600000,ms:30000,id:randomUUID(),play:randomUUID(),device,platform:'win32',offset:0,
  ...meta,like:false,end:'',repeat:false,lyrics:1000,duration:90000,source:'native',theme:'Night',color:'#123456',...patch});
function fixture() {
  const rows=new Map();
  let flushes=0;
  const tracker=makeTracker(randomUUID,r=>rows.set(r.id,{...r}),()=>flushes++);
  function send(t,pos,event='timeupdate',extra={}) {
    tracker.sample({now:start+t,tick:t,offset:0,pos,rate:1,media:1,track,duration:120000,theme:'Night',color:'',event,...extra});
  }
  return {send,rows:()=>[...rows.values()],flushes:()=>flushes,ms:()=>[...rows.values()].reduce((s,r)=>s+r.ms,0)};
}
test('2027 cutoff is local, including a track spanning midnight',()=>{
  for (const offset of [-420,0,180,840]) {
    const f=fixture(),t=-offset*60000;
    f.send(t-1300,0,'playing',{offset});f.send(t-300,1000,'timeupdate',{offset});
    assert.equal(f.ms(),0);
    f.send(t+700,2000,'pause',{offset});
    assert.equal(f.ms(),700);assert.equal(f.rows()[0].at,start+t);
  }
});
test('seeks, stalls, pauses, clock jumps, rate changes, overlap and resume',()=>{
  const f=fixture(),s=f.send;
  s(0,0,'playing');s(1000,1000);
  s(1100,70000,'seeking',{seeking:true});s(1400,70000,'seeked');s(2400,71000,'pause',{paused:true});
  s(62400,71000,'playing');s(63400,72000,'waiting');s(65000,72000,'playing');
  s(66000,73000,'ratechange',{rate:2});s(67000,75000,'timeupdate',{rate:2});
  s(67010,90000,'timeupdate',{media:2});
  assert.equal(f.ms(),5000);
  s(367010,75000);s(368010,76000,'pause');
  assert.equal(f.ms(),6000);
  assert.equal(new Set(f.rows().map(r=>r.play)).size,1);
});
test('skip, repeat, lyrics and first like',()=>{
  const f=fixture(),s=f.send;
  s(0,0,'playing');s(5000,5000,'timeupdate',{lyrics:true,track:{...track,liked:true}});
  const second={key:'2',meta:{...meta,trackId:'2'},source:'restored',liked:false};
  const extra={media:2,track:second,duration:4000};
  s(5400,0,'playing',extra);s(9300,3900,'timeupdate',extra);s(9400,0,'timeupdate',extra);s(13400,4000,'ended',extra);
  const report=recapReport(f.rows(),'2027-01-01','2027-01-01');
  assert.equal(report.total.skips,1);assert.equal(report.total.repeats,1);
  assert.equal(report.total.ended,2);assert.equal(report.total.plays,3);
  assert.equal(report.total.lyricsMs,5000);assert.equal(report.firstLikes.length,1);
  assert.equal(report.sources.restored.plays,2);
});
test('no per-frame I/O: one hour at 4 events/sec yields at most 120 checkpoints',()=>{
  const f=fixture();
  for(let i=0;i<=14400;i++) f.send(i*250,i*250);
  assert.equal(f.flushes(),120);assert.equal(f.ms(),3600000);assert.equal(f.rows().length,1);
});
test('calendar, month, cross-device overlap, streaks, favorites, discoveries and report bounds',()=>{
  const other=randomUUID();
  const records=[entry({at:start+3600000-10000,ms:20000,like:true}),entry({at:start+3600000-10000,platform:'darwin',device:other,ms:20000}),
    entry({at:start+86400000-5000,ms:10000}),entry({at:start+86400000+8000,ms:15000,platform:'darwin',source:'replacement'}),
    entry({at:Date.UTC(2027,1,1),source:'restored'}),entry({at:Date.UTC(2028,0,1)})];
  const r=recapReport(records,'2027-01-01','2027-12-31');
  assert.equal(r.total.ms,75000);assert.equal(r.total.overlapMs,20000);assert.equal(r.total.plays,4);
  assert.equal(r.hours[0],60000);assert.equal(r.hours[1],10000);assert.equal(r.hours[23],5000);
  assert.equal(r.total.longestSessionMs,30000);assert.equal(r.total.sessions,3);
  assert.equal(r.longestStreak,2);assert.equal(r.favoriteTrack.id,'1');assert.equal(r.favoriteArtist.name,'Name');
  assert.equal(r.newArtists,1);assert.equal(r.months.length,2);assert.equal(r.topAlbums[0].plays,4);
  assert.equal(r.playlists.removed.length,1);assert.equal(r.firstLikes.length,1);assert.equal(r.sources.replacement.ms,15000);
  const jan2=recapReport(records,'2027-01-02','2027-01-02');
  assert.equal(jan2.total.ms,20000);assert.equal(jan2.newArtists,0);assert.equal(jan2.firstLikes.length,0);
  assert.throws(()=>recapReport([],'2027-02-29','2027-03-01'));
});
test('real SQLite, worker export/merge, atomic bad import, checkpoint recovery, disabled gate and erase',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ymc-recap-'));
  const file=path.join(dir,'data.sqlite'),target=path.join(dir,'backup.jsonl');
  const store=recapStorage().open(file);
  t.after(()=>{store.db.close();fs.rmSync(dir,{force:true,recursive:true});});
  const token=store.prefs().token;
  // No wall-clock dependence in CI. Valid at the first instant of 2027 UTC+14.
  const row=entry({at:start-840*60000,offset:840});
  if (Date.now()<row.at+row.ms) return t.skip('Before collection epoch');
  assert(store.append([row],'win32',token));
  assert.throws(()=>store.append([entry({at:row.at,offset:840}),{...row,ms:-1}],'win32',token));
  assert.equal([...store.entries()].length,1);
  await runRecapJob({action:'export',file,target});
  assert(store.append([{...row,ms:40000,end:'ended'}],'win32',token));
  assert.equal((await runRecapJob({action:'import',file,target})).added,0);
  const dest=path.join(dir,'other.sqlite');
  assert.equal((await runRecapJob({action:'import',file:dest,target})).added,1);
  assert.equal((await runRecapJob({action:'import',file:dest,target})).added,0);
  fs.appendFileSync(target,JSON.stringify({...row,id:randomUUID()})+'\ninvalid\n');
  await assert.rejects(runRecapJob({action:'import',file,target}));
  assert.equal([...store.entries()].length,1);
  await runRecapJob({action:'report',file,target,from:'2027-01-01',to:'2027-01-01'});
  const result=JSON.parse(fs.readFileSync(target,'utf8'));
  assert.equal(result.total.ms,40000);assert.equal(result.total.ended,1);
  store.toggle(false);
  assert.equal(store.append([row],'win32',token),false);
  store.toggle(true);
  assert.equal(store.append([row],'win32',token),false);
  await runRecapJob({action:'clear',file});
  assert.equal([...store.entries()].length,0);
});
test('untrusted frames cannot access history',async()=>{
  let handle;
  attachRecap({once(){}},{handle:(name,f)=>{handle=f;}},()=>false);
  for(const action of ['status','append','import','toggle','clear','report','export','story','story-assets']) assert.ok((await handle({},action)).error);
});

test('smart changes count once per new cover palette, separately from edits and plays',()=>{
  const events=[];
  const body=renderer.slice(renderer.indexOf('function animateSmartTheme('),renderer.indexOf('    syncSmartPreview(target);',renderer.indexOf('function animateSmartTheme(')));
  const update=require('node:vm').runInNewContext('let smartDestination;'+body+'} animateSmartTheme',{
    COLORS:['accent'],stopPaletteTransition(){},isStyled:()=>true,
    recap:{smartChange:()=>events.push(entry({kind:'smart',ms:0}))}
  });
  for(const [accent,automatic] of [['red',true],['blue',true],['blue',true],['pink',false],['red',true]]) update({accent},automatic);
  assert.equal(events.length,2);
  events.push(entry({kind:'edit',ms:0}),entry({kind:'smart',ms:0,at:start+86400000}));
  const {total}=recapReport(events,'2027-01-01','2027-01-01');
  assert.equal(total.smartChanges,2);
  assert.equal(total.edits,1);
  assert.equal(total.plays,0);
  assert.equal(total.ms,0);
});

test('story worker limits output to the selected dates, three leaders and safe artwork',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ymc-story-'));
  const file=path.join(dir,'data.sqlite');
  const store=recapStorage().open(file);
  t.after(()=>{store.db.close();fs.rmSync(dir,{force:true,recursive:true});});
  const at=start-840*60000;
  if(Date.now()<at+120000) return t.skip('Before collection epoch');
  const art='get-music-content/5023/ab-cd',photo='get-music-artist/102/abc';
  const readArt=require('node:vm').runInNewContext('('+renderer.slice(renderer.indexOf('function recapArt('),renderer.indexOf('  function recapExample('))+')');
  assert.equal(readArt('avatars.yandex.net/'+art+'/%%'),art);
  assert.equal(readArt('https://avatars.yandex.net/'+photo+'/600x600'),photo);
  assert.equal(readArt('https://example.com/'+art+'/600x600'),undefined);
  const rows=Array.from({length:4},(_,i)=>entry({at:at+i*30000,offset:840,trackId:String(i+1),
    title:'Трек '+i,art,albumArt:art,artists:[{...meta.artists[0],art:photo}]}));
  assert(!recapStorage().valid({...rows[0],art:'https://example.com/other'}));
  const smart={at,offset:840,kind:'smart',ms:0,id:randomUUID()};
  assert(store.append([...rows,smart],'win32',store.prefs().token));
  const story=async day=>(await runRecapJob({file,action:'story',from:day,to:day})).story;
  const r=await story('2027-01-01');
  assert.equal(r.ms,120000);assert.equal(r.smartChanges,1);assert.equal(r.days,1);
  assert.equal(r.tracks.length,3);assert.equal(r.tracks[0].art,art);
  assert.equal(r.albums[0].art,art);assert.equal(r.artists[0].art,photo);
  assert.equal(r.artists[0].ms,120000);
  assert.equal(r.tracks[0].id,undefined);
  assert.equal((await story('2027-01-02')).ms,0);
});

test('card art resolves older histories from catalogue IDs and only reads the expected image hosts',async()=>{
  const calls=[];
  const media='avatars.yandex.net/get-music-content/123/';
  const images=require('../shared/recap.cjs').recapArtwork([
    {id:'1'},{id:'https://untrusted.example/'},{art:'get-music-content/123/a.1'},
    {id:'2'},{id:'3',fallback:'get-music-content/123/a.1'},{id:'4'},{id:'5'}
  ],async(url,options)=>{
    calls.push(url);
    assert.equal(options.redirect,'error');assert.equal(options.credentials,'omit');
    if(url.startsWith('https://avatars.yandex.net/get-music-content/123/'))
      return new Response('photo',{headers:{'Content-Type':'image/png'}});
    const results={
      '/artists/2':{artist:{id:2,cover:{uri:media+'p.2/%%'}}},
      '/tracks/1':[{id:1,coverUri:media+'a.1/%%'}],
      '/artists/3':{artist:{id:3,cover:{uri:'https://example.com/get-music-content/123/fake/%%'}}},
      '/artists/4':{artist:{id:777,cover:{uri:media+'other/%%'}}},
      '/albums/5':{id:5,coverUri:media+'a.5-1/%%'}
    };
    return Response.json({result:results[new URL(url).pathname]});
  });
  for(const i of [0,2,3,4,6])assert.match(await images.read(i),/^data:image\/png;base64,/);
  for(const i of [1,5,7,-1,0.5,'4'])assert.equal(await images.read(i),null);
  assert.equal(calls.filter(s=>s.includes('/a.1/600x600')).length,1);
  assert(calls.every(s=>/^https:\/\/(api\.music|avatars)\.yandex\.net\//.test(s)));
  assert(!calls.some(s=>s.includes('fake') || s.includes('other')));
  images.close();assert.equal(await images.read(0),null);
});
