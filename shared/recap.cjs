'use strict';

// The installer inlines this module into both loaders. Only fixed application
// code goes to the maintenance worker. Paths and options travel as workerData.
function recapStorage() {
  const {DatabaseSync}=require('node:sqlite');
  const {randomUUID}=require('node:crypto');
  const epoch=Date.UTC(2027,0,1);
  const uuid=s=>typeof s==='string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(s);
  const integer=(v,min,max)=>Number.isSafeInteger(v) && v>=min && v<=max;
  const text=(s,n=240)=>typeof s==='string' && s.length<=n && !/[\x00-\x1f]/.test(s);
  const image=key=>key===undefined || text(key,180) && /^get-(?:music-(?:content|artist|user-playlist)|ymusic-content)\/[\w-]+\/[\w.-]+$/.test(key);
  function valid(r) {
    if (!r || !uuid(r.id) || !uuid(r.device) || !['win32','darwin'].includes(r.platform) ||
        !integer(r.offset,-720,840) || !integer(r.at,epoch-r.offset*60000,Date.now()+60000) ||
        !integer(r.ms,0,3600000) || r.at+r.ms>Date.now()+60000) return false;
    if (r.kind==='edit' || r.kind==='smart') return !r.ms;
    if (r.kind==='addition') return !r.ms && integer(r.count,1,10000);
    return r.kind==='music' && image(r.art) && image(r.albumArt) && uuid(r.play) && r.ms>0 && integer(r.lyrics,0,r.ms) &&
      integer(r.duration,0,86400000) && integer(r.year,0,9999) &&
      ['native','local','restored','replacement'].includes(r.source) &&
      ['','skip','ended'].includes(r.end) && typeof r.like==='boolean' && typeof r.repeat==='boolean' &&
      text(r.title) && !!r.title && text(r.artist) && text(r.album) && text(r.theme,100) &&
      text(r.trackId,40) && text(r.albumId,40) && text(r.genre,80) && text(r.color,7) &&
      (!r.color || /^#[a-f0-9]{6}$/i.test(r.color)) &&
      Array.isArray(r.artists) && r.artists.length<=20 && r.artists.every(a=>a && text(a.name,120) &&
        !!a.name && image(a.art) && text(a.id,40) && text(a.country,80) && integer(a.listeners,-1,1e10));
  }
  function open(file) {
    const db=new DatabaseSync(file);
    db.exec('PRAGMA busy_timeout=100; PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA secure_delete=ON;');
    db.exec("CREATE TABLE IF NOT EXISTS prefs (id INTEGER PRIMARY KEY, device TEXT, enabled INTEGER, token TEXT);" +
      "CREATE TABLE IF NOT EXISTS entries(device TEXT,id TEXT,at INTEGER,ms INTEGER,finished INTEGER,body TEXT,PRIMARY KEY(device,id)) WITHOUT ROWID;" +
      "CREATE INDEX IF NOT EXISTS timeline ON entries(at);");
    db.prepare('INSERT OR IGNORE INTO prefs VALUES(1,?,1,?)').run(randomUUID(),randomUUID());
    const prefs=()=>db.prepare('SELECT device,enabled,token FROM prefs WHERE id=1').get();
    const toggle=enabled=>db.prepare('UPDATE prefs SET enabled=?,token=? WHERE id=1').run(+enabled,randomUUID());
    // A checkpoint replaces the same interval. A stale backup cannot undo a
    // later checkpoint or a final completion/skip marker.
    const put=db.prepare('INSERT INTO entries VALUES(?,?,?,?,?,?) ON CONFLICT(device,id) DO UPDATE SET '+
      'ms=excluded.ms,finished=excluded.finished,body=excluded.body WHERE entries.at=excluded.at AND '+
      '(excluded.ms>entries.ms OR (excluded.ms=entries.ms AND excluded.finished>entries.finished))');
    function save(row) {
      if (!valid(row)) throw Error('Invalid recap entry');
      const body=JSON.stringify(row);
      if (body.length>16384) throw Error('Oversized recap entry');
      return put.run(row.device,row.id,row.at,row.ms,Number(!!row.end),body).changes;
    }
    function append(rows,platform,token) {
      const p=prefs();
      if (!p.enabled || token!==p.token || !Array.isArray(rows) || rows.length>32) return false;
      db.exec('BEGIN IMMEDIATE');
      try {
        for (const item of rows) save({...item,platform,device:p.device});
        db.exec('COMMIT');
        return true;
      } catch (error) { db.exec('ROLLBACK'); throw error; }
    }
    function* entries(until=Number.MAX_SAFE_INTEGER) {
      for (const row of db.prepare('SELECT body FROM entries WHERE at<? ORDER BY at,device,id').iterate(until))
        yield JSON.parse(row.body);
    }
    return {db,prefs,toggle,save,append,entries};
  }
  return {open,valid};
}

// Calendar calculations use the offset recorded at playback, even after
// travelling or moving a backup between time zones.
function recapReport(records,from,to) {
  const date=s=>typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0,10)===s;
  if (!date(from) || !date(to) || from<'2027-01-01' || to<from) throw Error('Invalid recap dates');
  const start=Date.parse(from), stop=Date.parse(to)+86400000;
  const tracks=new Map(),artists=new Map(),albums=new Map(),genres=new Map(),countries=new Map();
  const days=new Map(),months=new Map(),seasons=new Map(),byYear=new Map(),themes=new Map(),colors=new Map();
  const hours=Array(24).fill(0),weekdays=Array(7).fill(0),platforms={darwin:0,win32:0};
  const sources=Object.fromEntries(['native','replacement','restored','local'].map(k=>[k,{ms:0,plays:0}]));
  const firstSeen=new Set(),firstTracks=new Set(),newArtists=new Set(),played=new Set();
  const total={ms:0,plays:0,skips:0,ended:0,repeats:0,likes:0,lyricsMs:0,edits:0,smartChanges:0,playlistAdditions:0,sessions:0,longestSessionMs:0,overlapMs:0};
  const lower=s=>s.normalize('NFKC').toLowerCase().trim();
  const rank=(map,n=10,field='ms')=>[...map.values()].sort((a,b)=>b[field]-a[field] || b.ms-a.ms).slice(0,n);
  const bucket=(map,key,data={})=>{
    if (!map.has(key)) map.set(key,{key,ms:0,plays:0,...data});
    return map.get(key);
  };
  const add=(entry,ms,count)=>{entry.ms+=ms;entry.plays+=count;return entry;};
  let covered=0,session=0,lastTime=0,first=null,last=null,previous='',streak=0,longestStreak=0,prevDay=-Infinity;
  const dailyCounts=new Map(),dailyBest={plays:0};
  const firstLikes=new Set(),removed=new Map(),night=new Map(),discoveries=new Map();
  for (const r of records) {
    const shift=r.offset*60000;
    const local=r.at+shift;
    if (local>=stop) continue;
    if (r.kind==='smart') {if(local>=start) total.smartChanges++;continue;}
    if (r.kind==='edit') {if(local>=start) total.edits++;continue;}
    if (r.kind==='addition') {if(local>=start) total.playlistAdditions+=r.count;continue;}
    const key=r.trackId || JSON.stringify([lower(r.artist),lower(r.title),lower(r.album)]);
    const people=r.artists.length ? r.artists : r.artist ? [{name:r.artist,id:'',country:'',listeners:-1}] : [];
    const names=new Map(people.map(a=>[a.id || lower(a.name),a]));
    const play=r.device+'/'+r.play;
    if (local+r.ms<=start) {
      for(const id of names.keys()) firstSeen.add(id);
      firstTracks.add(key);
      continue;
    }
    // First audible interval wins if two devices play simultaneously.
    const begin=Math.max(r.at,start-shift), end=Math.min(r.at+r.ms,stop-shift);
    let at=Math.max(begin,covered);
    total.overlapMs+=Math.max(0,Math.min(end,covered)-begin);
    if (at>=end) continue;
    const intervalStart=at,ms=end-at,count=+(!played.has(play) && !(begin<covered && previous===key));
    covered=end;
    played.add(play);
    const t=add(bucket(tracks,key,{id:r.trackId,title:r.title,artist:r.artist,album:r.album,year:r.year,
      first:at,last:end,returns:0,repeats:0,skips:0,ended:0,likes:0,firstPlay:firstTracks.has(key)?null:play}),ms,count);
    t.last=end;
    if(r.art) t.art=r.art;
    if (count && t.plays>1 && previous!==key) t.returns++;
    previous=key;
    if (!first) first={key,title:r.title,artist:r.artist,at};
    last={key,title:r.title,artist:r.artist,at:end};
    if (!lastTime || at-lastTime>300000) {total.sessions++;session=0;}
    lastTime=end;
    session+=ms;
    total.longestSessionMs=Math.max(total.longestSessionMs,session);
    total.ms+=ms;
    total.plays+=count;
    if (r.repeat && count) {total.repeats++;t.repeats++;}
    if (end===r.at+r.ms && r.end) {
      if (r.end==='skip') {total.skips++;t.skips++;} else {total.ended++;t.ended++;}
    }
    if (r.like) {
      total.likes++;t.likes++;
      if(t.firstPlay===play) firstLikes.add(key);
    }
    total.lyricsMs+=Math.round(ms*r.lyrics/r.ms);
    platforms[r.platform]+=ms;
    add(sources[r.source],ms,count);
    if(r.source==='restored') add(bucket(removed,key),ms,count);
    for (const [id,a] of names) {
      const artist=add(bucket(artists,id,{name:a.name,first:at,last:end,listeners:a.listeners}),ms,count);
      artist.last=end;
      if(a.art) artist.art=a.art;
      if(r.art && !artist.fallback) artist.fallback=r.art;
      if (a.listeners>=0) artist.listeners=a.listeners;
      if (!firstSeen.has(id)) newArtists.add(id);
      if (a.country) add(bucket(countries,a.country),ms,count);
    }
    if (!firstTracks.has(key)) add(bucket(discoveries,key),ms,count);
    if (r.albumId || r.album) {
      const album=add(bucket(albums,r.albumId || JSON.stringify([lower(r.artist),lower(r.album)]),
        {title:r.album,artist:r.artist}),ms,count);
      if(r.albumArt || !album.art) album.art=r.albumArt || r.art;
    }
    if (r.genre) add(bucket(genres,r.genre),ms,count);
    add(bucket(themes,r.theme),ms,count);
    if (r.color) add(bucket(colors,r.color),ms,count);
    while(at<end) {
      const stamp=at+shift,d=new Date(stamp),day=d.toISOString().slice(0,10),mon=day.slice(0,7),year=day.slice(0,4);
      const hour=d.getUTCHours(),month=d.getUTCMonth();
      const season=['winter','spring','summer','autumn'][Math.floor((month+1)%12/3)];
      const n=Math.min(end-at,3600000-stamp%3600000);
      const daily=bucket(days,day);
      daily.ms+=n;
      const annual=bucket(byYear,year);
      annual.ms+=n;
      if(count && at===intervalStart) {
        daily.plays++;annual.plays++;
        const k=day+':'+key,v=(dailyCounts.get(k)||0)+1;
        dailyCounts.set(k,v);
        if(v>dailyBest.plays) Object.assign(dailyBest,{key,day,plays:v});
      }
      const monthly=bucket(months,mon,{artists:new Map()});
      monthly.ms+=n;
      for(const id of names.keys()) bucket(monthly.artists,id).ms+=n;
      const seasonal=bucket(seasons,year+'-'+season,{tracks:new Map()});
      seasonal.ms+=n;
      bucket(seasonal.tracks,key).ms+=n;
      hours[hour]+=n;
      weekdays[d.getUTCDay()]+=n;
      if(hour<6) bucket(night,key).ms+=n;
      at+=n;
    }
  }
  for(const day of [...days.keys()].sort()) {
    const today=Date.parse(day);
    streak=today-prevDay===86400000 ? streak+1 : 1;
    longestStreak=Math.max(streak,longestStreak);
    prevDay=today;
  }
  for(const t of tracks.values()) delete t.firstPlay;
  const list=map=>rank(map,100).map(t=>tracks.get(t.key));
  const topTracks=rank(tracks),topArtists=rank(artists);
  const forgotten=[...tracks.values()].filter(t=>t.plays>=3 && t.last<Math.min(Date.now(),stop)-60*86400000)
    .sort((a,b)=>b.ms-a.ms).slice(0,100);
  const nightMs=hours.slice(0,6).reduce((a,b)=>a+b,0);
  const traits=[];
  if (total.ms) {
    if (nightMs>=.35*total.ms) traits.push('Полуночник');
    if (topArtists[0]?.ms>=.4*total.ms) traits.push('Однолюб');
    if (newArtists.size>=20 && newArtists.size>=.5*artists.size) traits.push('Исследователь');
    if (genres.size>=10) traits.push('Меломан');
    if (total.playlistAdditions>=50) traits.push('Коллекционер');
    if (total.repeats>=.15*total.plays) traits.push('На репите');
    if (sources.restored.ms>=.1*total.ms) traits.push('Музыкальный бунтарь');
  }
  return {version:1,from,to,total,platforms,sources,first,last,traits,days:days.size,longestStreak,
    averageActiveDayMs:Math.round(total.ms/(days.size||1)),unique:{tracks:tracks.size,artists:artists.size,albums:albums.size},
    calendar:Object.fromEntries([...days].map(([key,x])=>[key,x.ms])),hours,weekdays,nightMs,
    busiestDay:rank(days,1)[0],busiestMonth:rank(months,1)[0]?.key,dailyBest,years:[...byYear.values()],
    months:[...months].map(([month,m])=>({month,ms:m.ms,artist:artists.get(rank(m.artists,1)[0]?.key)?.name})),
    seasons:[...seasons].map(([season,s])=>({season,ms:s.ms,track:tracks.get(rank(s.tracks,1)[0]?.key)})),
    topTracks,topArtists,topAlbums:rank(albums),topByPlays:rank(tracks,10,'plays'),
    favoriteArtist:topArtists[0],favoriteTrack:topTracks[0],genres:rank(genres,5),countries:rank(countries,100),
    themes:rank(themes),colors:rank(colors),newArtists:newArtists.size,
    previousFavorite:[...artists.values()].filter(a=>a.plays>=3 && a.last<Math.min(Date.now(),stop)-60*86400000)
      .sort((a,b)=>b.ms-a.ms)[0],
    favoriteShare:total.ms?(topArtists[0]?.ms||0)/total.ms:0,
    discoveries:rank(new Map([...artists].filter(([id])=>newArtists.has(id)))),
    oldest:[...tracks.values()].filter(t=>t.year).sort((a,b)=>a.year-b.year)[0],
    rare:[...artists.values()].filter(a=>a.listeners>=0).sort((a,b)=>a.listeners-b.listeners)[0],
    mostReturns:rank(tracks,1,'returns').find(t=>t.returns),mostRepeats:rank(tracks,1,'repeats').find(t=>t.repeats),
    firstLikes:[...firstLikes].map(id=>tracks.get(id)),playlists:{favorites:rank(tracks,100),discoveries:list(discoveries),night:list(night),removed:list(removed),forgotten}};
}

// The player never scans history. Bulk I/O, imports and reports run only
// on request, in a short-lived worker with a separate SQLite connection.
async function recapJob({file,action,target,from,to}) {
  const fs=require('node:fs');
  const {randomUUID}=require('node:crypto');
  const store=recapStorage().open(file);
  const {db}=store;
  const header='{"format":"ymc-listening","version":1}';
  try {
    if (action==='clear') {
      db.exec('DELETE FROM entries; PRAGMA wal_checkpoint(TRUNCATE)');
      return {ok:true};
    }
    if (action==='import') {
      const stat=fs.statSync(target);
      if (!stat.isFile() || stat.size>512*1024*1024) throw Error('Invalid file');
      const input=fs.createReadStream(target);
      const {valid}=recapStorage();
      let index=0,added=0;
      try {
        db.exec('CREATE TEMP TABLE incoming(body TEXT);');
        const insert=db.prepare('INSERT INTO incoming VALUES (?)');
        const lines=require('node:readline').createInterface({input,crlfDelay:Infinity});
        for await(const line of lines) {
          if (++index===1) {if(line!==header) throw Error('Not a listening backup');continue;}
          if(line.length>16384 || !valid(JSON.parse(line))) throw Error('Invalid row');
          insert.run(line);
        }
        if (!index) throw Error('Empty file');
        // Validate the whole backup before acquiring the writer lock.
        db.exec('BEGIN IMMEDIATE');
        for (const {body} of db.prepare('SELECT body FROM incoming').iterate()) added+=store.save(JSON.parse(body));
        db.exec('COMMIT');
        return {ok:true,added};
      } finally { input.destroy(); }
    }
    if (action==='story') {
      const r=recapReport(store.entries(Date.parse(to)+2*86400000),from,to);
      // Send only the fields shown in the viewer, never the history or raw rows.
      const {ms,plays,lyricsMs,smartChanges,edits}=r.total;
      const artwork=[0,1,2].map(i=>r.topTracks[i]).concat([0,1,2].map(i=>r.topArtists[i]),r.topAlbums[0])
        .map(item=>item && {id:item.id || item.key,art:item.art,fallback:item.fallback});
      return {artwork,story:{from,to,ms,plays,lyricsMs,smartChanges,edits,days:r.days,
        calendar:Object.keys(r.calendar),longest:r.longestStreak,unique:r.unique.artists,
        newArtists:r.newArtists,nightMs:r.nightMs,plugin:r.sources.restored.ms+r.sources.replacement.ms,
        tracks:r.topTracks.slice(0,3).map(({title,artist,art,plays,ms})=>({title,artist,art,plays,ms})),
        artists:r.topArtists.slice(0,3).map(({name,art,fallback,ms})=>({name,art,fallback,ms})),
        albums:r.topAlbums.slice(0,1).map(({title,artist,art,ms})=>({title,artist,art,ms}))}};
    }
    if (!['export','report'].includes(action)) throw Error('Unknown action');
    const temp=target+'.'+randomUUID()+'.tmp';
    try {
      const fd=fs.openSync(temp,'wx',0o600);
      try {
        if (action==='export') {
          fs.writeFileSync(fd,header+'\n');
          for(const r of store.entries()) fs.writeFileSync(fd,JSON.stringify(r)+'\n');
        } else {
          const report=recapReport(store.entries(Date.parse(to)+2*86400000),from,to);
          fs.writeFileSync(fd,JSON.stringify(report,null,2));
        }
      } finally { fs.closeSync(fd); }
      fs.renameSync(temp,target);
      return {ok:true};
    } finally { if (fs.existsSync(temp)) fs.unlinkSync(temp); }
  } finally {db.close();}
}

function runRecapJob(options) {
  const {Worker}=require('node:worker_threads');
  const code="'use strict';\n"+[recapStorage,recapReport,recapJob].map(fn=>fn.toString()).join('\n')+
    "\nconst {workerData,parentPort}=require('node:worker_threads');recapJob(workerData).then(result=>parentPort.postMessage(result));";
  return new Promise((resolve,reject)=>{
    const worker=new Worker(code,{eval:true,workerData:options});
    worker.once('message',resolve);
    worker.once('error',reject);
    worker.once('exit',()=>reject(Error('Recap worker exited')));
  });
}

// Only the seven slots in a confirmed report may resolve metadata. Never accept
// a network address, search term or arbitrary catalogue ID from the renderer.
function recapArtwork(refs,request=(...args)=>fetch(...args)) {
  const abort=new AbortController(),pending=new Map();
  async function get(url,image) {
    const res=await request(url,{redirect:'error',credentials:'omit',
      signal:AbortSignal.any([abort.signal,AbortSignal.timeout(6500)])});
    const type=res.headers.get('content-type')?.split(';')[0];
    const max=image?2*1024*1024:1024*1024;
    if(!res.ok || image && !['image/png','image/jpeg','image/webp'].includes(type) ||
       Number(res.headers.get('content-length'))>max){
      await res.body?.cancel();
      return;
    }
    const chunks=[];
    let size=0;
    for await(const chunk of res.body){
      size+=chunk.length;
      if(size>max) return;
      chunks.push(chunk);
    }
    const bytes=Buffer.concat(chunks);
    if(image) return 'data:'+type+';base64,'+bytes.toString('base64');
    return JSON.parse(bytes.toString()).result;
  }
  function cover(key) {
    if(typeof key!=='string' || !/^get-(?:music-(?:content|artist|user-playlist)|ymusic-content)\/[\w-]+\/[\w-][\w.-]*$/.test(key)) return;
    if(!pending.has(key)) pending.set(key,get('https://avatars.yandex.net/'+key+'/600x600',true).catch(()=>null));
    return pending.get(key);
  }
  async function resolve(slot) {
    const ref=refs[slot];
    if(!ref) return null;
    const cached=await cover(ref.art);
    if(cached) return cached;
    if(typeof ref.id==='string' && /^[1-9]\d{0,19}$/.test(ref.id)){
      const kind=slot<3?'tracks':slot<6?'artists':'albums';
      const result=await get('https://api.music.yandex.net/'+kind+'/'+ref.id,false).catch(()=>null);
      const item=Array.isArray(result)?result[0]:(kind==='artists'?result?.artist || result:result);
      if(item && String(item.id)===ref.id) {
        const uri=item.cover?.uri || item.coverUri || item.ogImage || item.albums?.[0]?.coverUri;
        const key=typeof uri==='string' && uri.match(/^(?:https?:\/\/|\/\/)?avatars\.(?:mds\.)?yandex\.(?:net|ru)\/(get-[\w-]+\/[\w-]+\/[\w.-]+)(?:\/|$)/)?.[1];
        const fresh=await cover(key);
        if(fresh) return fresh;
      }
    }
    return await cover(ref.fallback) || null;
  }
  return {
    read(slot) {
      if(!Number.isInteger(slot) || slot<0 || slot>6 || abort.signal.aborted) return null;
      if(!pending.has(slot)) pending.set(slot,resolve(slot).catch(()=>null));
      return pending.get(slot);
    },
    close(){abort.abort();pending.clear();}
  };
}

function attachRecap(app,ipcMain,trusted) {
  let viewer;
  function endViewer(){viewer?.images.close();viewer=undefined;}
  const path=require('node:path');
  let store,busy=false;
  app.once('will-quit',()=>{endViewer();store?.db.close();});
  ipcMain.handle('ymc:recap',async(event,action,data)=>{
    if (!trusted(event)) return {error:'Нет доступа.'};
    const file=path.join(app.getPath('userData'),'ymc-listening.sqlite');
    try {
      store??=recapStorage().open(file);
      const state=()=>{
        const {enabled,token}=store.prefs();
        return {enabled:!!enabled,token};
      };
      if(action==='story-art' || action==='story-close'){
        if(!viewer || event.sender!==viewer.sender || data?.ticket!==viewer.ticket) return null;
        if(action==='story-close'){endViewer();return null;}
        return viewer.images.read(data.slot);
      }
      if(action==='story-assets') {
        const assets=/* YMC_STORY_ASSETS */ {};
        return data===true ? assets : {audio:assets.audio};
      }
      if(action==='status') return state();
      if(action==='append') return store.append(data?.rows,process.platform,data?.token) ? {ok:true} : state();
      if (busy) return {error:'Дождитесь окончания операции.'};
      if(action==='toggle' && typeof data==='boolean') {store.toggle(data);return state();}
      if(!['report','clear','export','import','story'].includes(action)) return {error:'Неизвестная операция.'};
      busy=true;
      try {
        const {dialog}=require('electron');
        if(action==='story') {
          const {from,to}=data || {};
          recapReport([],from,to); // validate before showing dates in the native prompt
          const answer=await dialog.showMessageBox({type:'question',title:'YMusic Customizer',
            message:'Показать итоги за период '+from+' — '+to+'?',
            detail:'Для фото и обложек запрашиваются изображения у Яндекса, при необходимости по ID артистов, треков и альбома. Время прослушивания и рейтинги остаются на устройстве.',
            buttons:['Отмена','Показать'],defaultId:1,cancelId:0});
          if(answer.response!==1) return {cancelled:true};
          const {story,artwork}=await runRecapJob({file,action,from,to});
          endViewer();
          if(story.ms){
            story.ticket=require('node:crypto').randomUUID();
            viewer={sender:event.sender,ticket:story.ticket,images:recapArtwork(artwork)};
          }
          return {story};
        }
        if(action==='clear') {
          const answer=await dialog.showMessageBox({type:'warning',title:'YMusic Customizer',
            message:'Удалить всю историю Customizer на этом устройстве и выключить сбор?',
            detail:'Сохранённые отдельно копии останутся. Отменить удаление нельзя.',
            buttons:['Отмена','Удалить историю'],defaultId:0,cancelId:0});
          if(answer.response!==1) return {cancelled:true};
          endViewer();
          store.toggle(false);
          await runRecapJob({file,action});
          return state();
        }
        const report=action==='report';
        const filters=[{name:report?'Отчёт Customizer':'История Customizer',extensions:[report?'json':'jsonl']}];
        const choice=action==='import' ? await dialog.showOpenDialog({filters,properties:['openFile']}) :
          await dialog.showSaveDialog({filters,defaultPath:report?'YMusic-Recap.json':'YMusic-History.jsonl'});
        if(choice.canceled) return {cancelled:true};
        const target=choice.filePath || choice.filePaths[0];
        if (!target.toLowerCase().endsWith('.'+filters[0].extensions[0])) return {error:'Проверьте расширение файла.'};
        return await runRecapJob({file,action,target,from:data?.from,to:data?.to});
      } finally { busy=false; }
    } catch {
      return {error:action==='import'?'Не удалось объединить историю. Проверьте файл и повторите попытку.':
        'Не удалось выполнить операцию с локальной статистикой. Проверьте версию приложения и место на диске.'};
    }
  });
}
module.exports={attachRecap,recapArtwork,recapStorage,recapReport,runRecapJob};
