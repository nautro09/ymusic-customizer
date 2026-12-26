    // Search and radio share the catalog but never change its titles or IDs.
    const normalized = value => String(value || '').normalize('NFKC').toLowerCase()
        .replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const compact = value => normalized(value).replaceAll(' ', '');
    const artistIds = track => (track.artists || []).map(idOf).filter(isNum);
    const learned = new Map();
    let index;
    const validTitle = text => typeof text==='string' && text.trim() && !/^(?:бе[зс]|баз) названия\s*\*?$/i.test(text.trim());
    const coverOf = item => item?.coverUri || item?.cover?.uri || item?.ogImage;
    const knownAlbums = new Map();
    let metadataChanged = () => {};
    function rememberMetadata(track) {
        const id = idOf(track);
        if (!database.replacements[id]) return;
        const album = track.albums?.[0] || track.album;
        const prev = learned.get(id) || {};
        const item = {
            title:validTitle(track.title) ? track.title : prev.title,
            durationMs:track.durationMs || prev.durationMs,
            coverUri:coverOf(track) || coverOf(album) || prev.coverUri,
            artists:track.artists?.length ? track.artists.map(({id,name})=>({id,name})) : prev.artists,
            albumId:album?.id ?? track.albumId ?? prev.albumId,
            albumTitle:validTitle(album?.title) ? album.title : prev.albumTitle,
            genre:album?.genre || prev.genre
        };
        if (!item.title && !item.coverUri && !item.albumId) return;
        if (JSON.stringify(prev)===JSON.stringify(item)) return;
        learned.set(id,item);
        index = null;
        metadataChanged();
    }
    function rememberAlbum(album) {
        const id=idOf(album);
        if (!database.meta.albums[id] || !coverOf(album)) return;
        const prev=knownAlbums.get(id);
        if (prev?.coverUri===coverOf(album) && prev.title===album.title) return;
        knownAlbums.set(id,{title:album.title,coverUri:coverOf(album)});
        metadataChanged();
    }
    function discoveryIndex() {
        if (index?.source === database) return index;
        const meta = getMeta();
        const artists = new Map(), rows = [], songs = new Map();
        function add(type,id,name,people=[],album='') {
            if (!isNum(id) || !name) return;
            const title = normalized(name);
            const text = normalized([name, ...people.map(a=>a.name), album].join(' '));
            rows.push({type,id,title,text,short:compact(name),full:text.replaceAll(" ","")});
        }
        function collect(people,coverUri) {
            for (const artist of people || []) {
                const id = idOf(artist);
                if (!artist.name || !isNum(id) || artists.has(id)) continue;
                artists.set(id,{ available:true, genres:[], various:false, composer:false,
                    ...artist, id:Number(id), cover:artist.cover || (coverUri ? {type:'from-album-cover',uri:coverUri} : undefined) });
            }
        }
        for (const [id,album] of Object.entries(meta.albums)) {
            const people = album.artists?.length ? album.artists : album.__fckCensor?.trackArtists || [];
            collect(people,album.coverUri);
            add('album',id,album.title,people);
        }
        for (const id of new Set([...Object.keys(meta.tracks),...learned.keys()])) {
            const known = learned.get(id);
            const raw = meta.tracks[id] || {};
            const album = meta.albums[meta.trackAlbums[id]];
            const people = raw.artists || known?.artists || album?.artists || album?.__fckCensor?.trackArtists || [];
            const title = validTitle(raw.title) ? raw.title : known?.title;
            collect(people,raw.coverUri || known?.coverUri || album?.coverUri);
            if (!title || (!meta.tracks[id] && !database.replacements[id])) continue;
            const track = { ...known, ...raw, artists:people, title, id };
            songs.set(id,track);
            add('track',id,title,people,album?.title || known?.albumTitle);
        }
        collect(Object.entries(meta.artists).map(([id,a])=>({id,...withoutMeta(a)})));
        for (const [id,artist] of artists) add('artist',id,artist.name);
        return index = {source:database,rows,artists,songs};
    }
    function indexedTrack(id) {
        const song = discoveryIndex().songs.get(id);
        const albums = song?.albumId ? [{...ALBUM_DEFAULTS,id:song.albumId,title:song.albumTitle,artists:song.artists,genre:song.genre}] : [];
        return customTrackDto(id,{...withoutMeta(song),albums},false);
    }
    function searchCatalog(url,body) {
        const params = url.searchParams;
        const query = normalized(params.get('text'));
        const filter = params.get('filter') || 'top';
        if (!settings.search || !query || Number(params.get('page'))>0 || params.get('onlyCounters')==='true' ||
            !['top','track','artist','album'].includes(filter)) return;
        const mixed = url.pathname.endsWith('/instant/mixed');
        const types = params.getAll('type').flatMap(s=>s.split(',')).filter(s=>s && s!=='all');
        const {rows,artists} = discoveryIndex();
        const tokens = query.split(' ');
        const short = compact(query);
        const matches = [];
        for (const row of rows) {
            if ((filter!=='top' && row.type!==filter) || (types.length && !types.includes(row.type))) continue;
            const score = row.short===short ? 5 : row.title.startsWith(query) ? 4 :
                short.length<2 ? 0 : row.short.includes(short) ? 3 :
                tokens.every(word=>row.text.includes(word)) ? 2 : row.full.includes(short) ? 1 : 0;
            if (score) matches.push({...row,score});
        }
        if (!matches.length) return;
        const seen = new Set();
        function remember(type,item) {
            if (!item) return;
            seen.add(type+':'+idOf(item));
            const name = compact(item.title || item.name);
            if (name && type!=='artist' && item.artists?.length) seen.add(type+':'+name+':'+artistIds(item).sort().join(','));
        }
        for (const item of [...(body.results || []),...(body.bestResults || [])]) {
            const type = item.type?.replace(/^best_result_/,'');
            const best = item['best_result_'+type];
            remember(type,item[type] || best?.[type] || best);
        }
        const extra = [];
        for (const {type,id,score} of matches.sort((a,b)=>b.score-a.score)) {
            if (seen.has(type+':'+id)) continue;
            const item = type==='artist' ? artists.get(id) : type==='album' ? albumRecord(id) : indexedTrack(id);
            const fingerprint = type+':'+compact(item.title)+':'+artistIds(item).sort().join(',');
            if (seen.has(fingerprint)) continue;
            remember(type,item);
            if (mixed) extra.push({type,[type]:item});
            else {
                const group=body[type+'s'] ||= {results:[],total:0};
                if (!Array.isArray(group.results) || group.results.some(x=>idOf(x)===id)) continue;
                group.results.push(item);
                group.total=(group.total || 0)+1;
            }
        }
        if (!mixed || !extra.length) return;
        // Keep native ranks. A dedicated filter can display the entire local result set.
        const results=body.results ||= [];
        const top=filter==='top' && types.length!==1;
        const add=top ? extra.slice(0,6) : extra;
        results.splice(Math.min(2,results.length),0,...add);
        if (Array.isArray(body.filters)) {
            for (const [id,displayName] of Object.entries({artist:'Исполнители',album:'Альбомы',track:'Треки'})) {
                if (extra.some(row=>row.type===id) && !body.filters.some(f=>f.id===id)) body.filters.push({id,displayName});
            }
        }
    }

    // Only the personal station is extended. Scores and feedback stay on this device.
    const stations = new Map(), recent = new Set();
    const waveResources = new WeakSet();
    const tasteKey='ymc:plugins:fckcensor:wave';
    let taste={artists:{},blocked:[]};
    try {
        const saved=JSON.parse(localStorage.getItem(tasteKey));
        if (saved?.artists && Array.isArray(saved.blocked)) taste=saved;
    } catch {}
    function feedbackId(feedback) {
        return idOf(feedback?.event?.trackId ?? feedback?.trackId);
    }
    const handledEvents = new WeakSet();
    function handleFeedback(feedback,station) {
        const id=feedbackId(feedback);
        const event=feedback?.event || feedback;
        const track=station?.history.get(id);
        if (restore() && settings.wave && track && !handledEvents.has(event)) {
            handledEvents.add(event);
            const weight={like:5,dislike:-5,trackFinished:1,skip:-2,unlike:-2,undislike:1}[event.type];
            if (weight) {
                for (const artist of artistIds(track)) {
                    const value=(taste.artists[artist] || 0)+weight;
                    taste.artists[artist]=Math.min(12,Math.max(-12,value));
                }
                if (event.type==='dislike' && !taste.blocked.includes(id)) taste.blocked.push(id);
                if (event.type==='undislike' || event.type==='like') taste.blocked=taste.blocked.filter(x=>x!==id);
                try { localStorage.setItem(tasteKey,JSON.stringify(taste)); } catch {}
            }
        }
        return !isCustomId(id) && !station?.inserted.has(id);
    }
    function radioParams(params) {
        const next={...params};
        const station=stations.get(params.radioSessionId);
        if (!stations.size && !settings.enabled) return next;
        if (Array.isArray(params.queue)) next.queue=params.queue.filter(x=>!isCustomId(idOf(x)) && !station?.inserted.has(idOf(x)));
        if (Array.isArray(params.feedbacks)) next.feedbacks=params.feedbacks.filter(f=>handleFeedback(f,station));
        if (Array.isArray(params.sessions)) next.sessions=params.sessions.map(radioParams).filter((s,i)=>!params.sessions[i].feedbacks?.length || s.feedbacks.length);
        return next;
    }
    const similarArtists=new Map();
    function rememberSimilar(id,list) {
        if (!Array.isArray(list)) return;
        similarArtists.set(id,new Set(list.map(idOf).filter(isNum).slice(0,100)));
        if (similarArtists.size>200) similarArtists.delete(similarArtists.keys().next().value);
    }
    function waveCandidate(station,sequence,queue) {
        const ignored=new Set([...(Array.isArray(queue)?queue:[]).map(idOf),...recent,...taste.blocked]);
        for (const {track} of sequence) {
            if (!track) continue;
            const id=idOf(track);
            ignored.add(id);
            station.history.set(id,track);
            for (const artist of artistIds(track)) {
                if (station.artists.has(artist)) station.artists.delete(artist);
                station.artists.add(artist);
                if (station.artists.size>24) station.artists.delete(station.artists.values().next().value);
            }
        }
        while (station.history.size>150) station.history.delete(station.history.keys().next().value);
        if (station.count<6 || station.busy) return;
        const {songs}=discoveryIndex();
        const related=new Set();
        for (const [id,others] of similarArtists) {
            if (station.artists.has(id)) others.forEach(a=>related.add(a));
            else if ([...others].some(a=>station.artists.has(a))) related.add(id);
        }
        for (const song of songs.values()) {
            const ids=artistIds(song);
            if (ids.some(a=>station.artists.has(a))) ids.forEach(a=>related.add(a));
        }
        let best, highest=0;
        for (const [id,song] of songs) {
            if ((!isCustomId(id) && !unavailable.has(id)) || ignored.has(id) || failures.has(id) || reason(id)) continue;
            const ids=artistIds(song);
            if (!ids.length || ids.some(a=>taste.artists[a]<=-4)) continue;
            const title=compact(song.title);
            if (sequence.some(({track})=>track && compact(track.title)===title && artistIds(track).some(a=>ids.includes(a)))) continue;
            const score=Math.max(...ids.map(a=>(station.artists.has(a)?6:related.has(a)?2:0)+(taste.artists[a] || 0)));
            if (score<=0) continue;
            if (station.pending===id) return id;
            const draw=Math.random()**(1/score);
            if (draw>highest) { best=id; highest=draw; }
        }
        return best;
    }
    async function mixSequence(params,result,method) {
        const body=resultOf(result);
        const sid=body?.radioSessionId || params.radioSessionId;
        if (!sid || !restore() || !settings.wave) return;
        if (method!=='sessionTracks' || !stations.has(sid) && body.wave?.seeds) {
            const seeds=params.seeds || body.wave?.seeds || [];
            const personal=Array.isArray(seeds) && seeds.length===1 && seeds[0]==='user:onyourwave';
            stations.delete(sid);
            if (!personal || params.child || params.incognito || params.allowExplicit===false) return;
            stations.set(sid,{artists:new Set(),history:new Map(),inserted:new Set(),count:0,batches:new Set()});
            if (stations.size>8) stations.delete(stations.keys().next().value);
        }
        const station=stations.get(sid);
        const sequence=body.sequence;
        if (params.child || params.incognito || params.allowExplicit===false) return;
        if (!station || !Array.isArray(sequence) || !sequence.length || body.terminated || !navigator.onLine) return;
        if (body.batchId && station.batches.has(body.batchId)) return;
        if (body.batchId) station.batches.add(body.batchId);
        if (station.batches.size>100) station.batches.delete(station.batches.values().next().value);
        station.count+=sequence.length;
        const id=waveCandidate(station,sequence,params.queue);
        if (!id) return;
        station.pending=id;
        station.busy=true;
        // Load in the background. A slow or broken source must never stall the station.
        let info;
        try {
            info=await Promise.race([choose(id),new Promise(resolve=>setTimeout(resolve,100))]);
        } finally { station.busy=false; }
        if (!info || !restore() || !settings.wave || reason(id) || recent.has(id) || stations.get(sid)!==station) return;
        station.pending=null;
        const track=indexedTrack(id);
        const mixed=[...sequence];
        mixed.splice(Math.max(1,sequence.length-1),0,{track,liked:false});
        body.sequence=mixed;
        station.inserted.add(id);
        station.history.set(id,track);
        recent.add(id);
        if (recent.size>40) recent.delete(recent.values().next().value);
        station.count=0;
    }
    function patchRadio(proto) {
        if (waveResources.has(proto)) return;
        waveResources.add(proto);
        for (const method of ['sessionNew','sessionClone','sessionTracks','sessionFeedback','sessionFeedbacks','sessionsFeedbacks']) {
            wrap(proto,method,original=>async function(params,...args) {
                const next=radioParams(params);
                if (params.feedback && !handleFeedback(params.feedback,stations.get(params.radioSessionId))) return {};
                if (method==='sessionFeedbacks' && !next.feedbacks?.length) return {};
                if (method==='sessionsFeedbacks' && !next.sessions?.length) return {};
                const result=await original.call(this,next,...args);
                if (['sessionNew','sessionClone','sessionTracks'].includes(method)) {
                    try {
                        if (!database && settings.enabled) await ready;
                        await mixSequence(params,result,method);
                    } catch (error) { console.warn('F_ckCensor: рекомендации',error); }
                }
                return result;
            });
        }
    }
