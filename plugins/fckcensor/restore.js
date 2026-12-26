    const unavailable = new Set();
    const available = new Set();
    const getMeta = () => database.meta;
    const albumMeta = id => getMeta().albums[id];
    const restore = () => active && settings.enabled && settings.restore && database;

    function albumRecord(id, original = {}) {
        const raw = albumMeta(id);
        if (!raw) return original;
        const album = { ...ALBUM_DEFAULTS, ...original, ...albumSpoof(id), id: Number(id), available: true,
            availableForPremiumUsers: true, availablePartially: false };
        delete album.error;
        const known=knownAlbums.get(String(id));
        if (!validTitle(album.title) && known?.title) album.title=known.title;
        album.coverUri ||= coverOf(original) || known?.coverUri;
        if (album.coverUri && !album.cover?.uri) album.cover={uri:album.coverUri};
        if (!album.artists?.length) album.artists = raw.__fckCensor?.trackArtists || [];
        if (!raw.title && original.customWave?.title) album.title = original.customWave.title;
        return album;
    }

    function customTrackDto(id, original = {}, markUnavailable = true) {
        const meta = getMeta();
        const raw = meta.tracks[id];
        const entry = database.replacements[id];
        if (!raw && !entry) return original;
        const known = learned.get(id);
        const albumId = meta.trackAlbums[id] || known?.albumId;
        const album = albumId && (albumMeta(albumId) ? albumRecord(albumId) :
            {...ALBUM_DEFAULTS,id:albumId,title:known?.albumTitle,coverUri:known?.coverUri,artists:known?.artists || []});
        const track = {
            type: 'music', trackSource: 'OWN', storageDir: '', disclaimers: [],
            availableForPremiumUsers: true, availableForOptions: [], fileSize: 0,
            artists: album?.artists || [], albums: album ? [album] : [],
            ...original, ...withoutMeta(raw), id: Number(id), realId: String(id),
            available: Boolean(entry)
        };
        if (entry) {
            delete track.error;
            track.availableForPremiumUsers = true;
        }
        if (!validTitle(track.title)) track.title = validTitle(original.title) ? original.title : known?.title || 'Без названия';
        if (!track.artists?.length) track.artists=known?.artists || album?.artists || [];
        track.durationMs ||= known?.durationMs;
        track.coverUri = coverOf(raw) || coverOf(original) || coverOf(original.albums?.[0] || original.album) ||
            known?.coverUri || coverOf(album);
        if (track.coverUri) {
            track.cover={...track.cover,uri:track.coverUri};
            track.ogImage=track.coverUri;
        }
        if (!track.albums?.length && album) track.albums = [album];
        else if (track.albums?.length && track.coverUri && !coverOf(track.albums[0]))
            track.albums=[{...track.albums[0],coverUri:track.coverUri,cover:{uri:track.coverUri}},...track.albums.slice(1)];
        if (lyricsOf(id)) track.lyricsAvailable = true;
        if (markUnavailable && !available.has(id)) unavailable.add(id);
        return track;
    }

    // The v2 album loader consumes a singular album and playable, unlike search.
    function v2Track(track) {
        const album=track.albums?.[0] || track.album;
        const withCover=item=>item.cover || (item.coverUri ? {uri:item.coverUri} : undefined);
        return {...track,id:String(track.id),playable:track.available,cover:withCover(track),
            album:album && {...album,cover:withCover(album)},
            versionTitle:track.versionTitle || track.version,
            lyricsAvailability:track.lyricsAvailability || (track.lyricsAvailable ? 'TEXT' : 'NONE')};
    }

    async function fetchAlbums(ids) {
        return ids.filter(id => isNum(id) && albumMeta(id)).map(id => albumRecord(id));
    }

    async function fetchTracks(ids) {
        if (!ids.length) return [];
        const missing = ids.filter(id => isNum(id) && !isCustomId(id));
        let remote = [];
        if (missing.length) {
            try {
                const response = await originalFetch(API_PREFIX + 'tracks?track-ids=' + missing.join(','),
                    { signal: AbortSignal.timeout(3500) });
                const data = resultOf(await originalJson.call(response));
                if (Array.isArray(data)) remote = data;
            } catch { /* The local catalog may still have the audio and album. */ }
        }
        const byId=new Map(remote.map(track=>[idOf(track),track]));
        return ids.map(id => {
            const found = byId.get(id);
            if (found) rememberMetadata(found);
            if (found && !found.error && found.available !== false) {
                available.add(id);
                unavailable.delete(id);
                return found;
            }
            return customTrackDto(id, found);
        });
    }

    function inspectTracks(value, depth = 0) {
        if (!value || typeof value !== 'object' || depth > 14) return;
        const id = value.id!=null ? idOf(value) : '';
        if (id && database.meta.albums[id] && isAlbumDto(value)) rememberAlbum(value);
        if (id && database.replacements[id] && (isTrackDto(value) || value.error ||
            value.playable===false || value.available===false && ('albums' in value || 'artists' in value))) {
            rememberMetadata(value);
            if (value.error || value.available === false || value.playable === false || !validTitle(value.title) || isCustomId(id)) {
                unavailable.add(id);
                available.delete(id);
                if (restore()) {
                    const track = customTrackDto(id, value);
                    delete value.error;
                    Object.assign(value, 'playable' in value ? v2Track(track) : track);
                }
            } else if (value.available === true) {
                available.add(id);
                unavailable.delete(id);
            }
        }
        for (const child of Object.values(value)) {
            if (child && typeof child==='object') inspectTracks(child, depth + 1);
        }
    }

    async function processApi(url, data, postedIds) {
        const [root, id, sub, block] = url.pathname.split('/').filter(Boolean);
        const body = resultOf(data);
        if (!body || typeof body !== 'object') return;
        inspectTracks(data);
        // A sparse mixed /v2 batch may omit a removed song entirely. Resolve
        // missing labels once via the metadata endpoint, never the audio URL.
        if (restore() && root==='tracks' && id==='v2' && postedIds?.length) {
            const missing=[...new Set(postedIds)].filter(key=>database.replacements[key] &&
                !isCustomId(key) && !validTitle(database.meta.tracks[key]?.title) &&
                !learned.get(key)?.title && !(metadataRetry.get(key)>Date.now())).slice(0,40);
            if (missing.length) {
                for (const key of missing) metadataRetry.set(key,Date.now()+60000);
                try {
                    const response=await originalFetch(url.origin+'/tracks?track-ids='+missing.join(','),
                        {signal:AbortSignal.timeout(850)});
                    const rows=resultOf(await originalJson.call(response));
                    if (Array.isArray(rows)) {
                        for (const row of rows) if (row?.id!=null) rememberMetadata(row);
                        for (const track of body.tracks || []) {
                            const key=idOf(track);
                            if (missing.includes(key) && learned.get(key)?.title && !validTitle(track.title))
                                Object.assign(track,v2Track(customTrackDto(key,track)));
                        }
                    }
                } catch { /* Continue with the cached catalog even if metadata is offline. */ }
            }
        }
        if (!restore()) {
            if (root==='playlist' || root==='users' && sub==='playlists') prefixes.delete(playlistKey(body.uid ?? body.owner?.uid ?? id,body.kind ?? block));
            return;
        }
        if (root==='playlist' || root==='users' && sub==='playlists') mergePlaylist(body,url);
        if (root === 'search' && (id == null || id === 'instant' && sub === 'mixed')) {
            searchCatalog(url,body);
        } else if (root === 'albums') {
            for (const album of Array.isArray(body) ? body : [body]) {
                const key = String(album?.id ?? id);
                if (!album || !isNum(key) || !albumMeta(key)) continue;
                if (album.error || album.available === false || !album.title) {
                    const revived = albumRecord(key, album);
                    delete album.error;
        const known=knownAlbums.get(String(id));
        if (!validTitle(album.title) && known?.title) album.title=known.title;
        album.coverUri ||= coverOf(original) || known?.coverUri;
        if (album.coverUri && !album.cover?.uri) album.cover={uri:album.coverUri};
                    Object.assign(album, revived);
                }
            }
            if (isNum(id) && sub === 'with-tracks') {
                await applyAlbumVolumes(id, body, url.searchParams.get('richTracks') !== 'false');
            }
        } else if (root === 'artists' && isNum(id)) {
            if (sub === 'similar' && settings.wave) rememberSimilar(id,body.similarArtists);
            if (sub === 'tracks') await insertArtistTracks(id, body);
            if (sub === 'track-ids') insertArtistTrackIds(id, body);
            if (['direct-albums','safe-direct-albums','discography-albums'].includes(sub)) await insertArtistAlbums(id, body, url.href);
            if (sub === 'blocks' && block === 'artist-albums') await artistAlbumBlock(id, body);
            if (sub === 'skeletons') {
                ensureTracksBlock(id, body);
                ensureAlbumsBlock(id, body);
            }
        } else if (root === 'tracks' && id==='v2' && isNum(idOf(block)) && database.replacements[idOf(block)]) {
            const key=idOf(block);
            if (isCustomId(key) || body.error || body.playable===false || !body.title) {
                Object.assign(body,v2Track(customTrackDto(key,body)));
                delete body.error;
            }
        } else if (root === 'tracks' && (Array.isArray(body) || Array.isArray(body.tracks) ||
            id==='v2' && Array.isArray(body.errors))) {
            const list=Array.isArray(body) ? body : (body.tracks ||= []);
            const present=new Set(list.map(idOf));
            for (const key of [...url.searchParams.getAll('track-ids'), ...(postedIds || [])].flatMap(v => v.split(',')).map(idOf)) {
                if (isNum(key) && database.replacements[key] && !present.has(key)) {
                    present.add(key);
                    const track=customTrackDto(key);
                    list.push(id==='v2' ? v2Track(track) : track);
                }
            }
            if (postedIds?.some(key=>isCustomId(key) || unavailable.has(key))) {
                const rank=new Map(postedIds.map((key,i)=>[key,i]));
                list.sort((a,b)=>(rank.get(idOf(a))??Infinity)-(rank.get(idOf(b))??Infinity));
            }
            if (id==='v2' && Array.isArray(body.errors)) {
                const restored=new Set(list.filter(t=>t.playable && database.replacements[idOf(t)]).map(idOf));
                body.errors=body.errors.filter(e=>!restored.has(idOf(e)));
            }
        }
    }

    const originalFetch = window.fetch.bind(window);
    const originalJson = Response.prototype.json;
    const metadataRetry=new Map();
    const posted = new WeakMap();
    const apiUrl = href => /^https:\/\/api[.]music[.]yandex[.](?:net|ru)\//.test(href);
    function observeCatalog() {
        wrap(Response.prototype, 'json', original => async function(...args) {
            const data = await original.apply(this, args);
            if (!active || !apiUrl(this.url)) return data;
            if (!settings.enabled) {
                if (prefixes.size && /\/(playlist|playlists)\//.test(this.url)) {
                    const list=resultOf(data);
                    if (Array.isArray(list?.tracks)) prefixes.delete(playlistKey(list.uid ?? list.owner?.uid,list.kind));
                }
                return data;
            }
            if (!database) await ready;
            if (!active || !database || !settings.enabled) return data;
            try {
                await processApi(new URL(this.url), data, posted.get(this));
                scheduleBadges('catalog');
            } catch (error) { console.warn('F_ckCensor: каталог', error); }
            return data;
        });
        wrap(window, 'fetch', original => async function(input, init) {
            const href = input?.url || String(input);
            if (!settings.enabled || !active || !apiUrl(href)) return original.apply(this, arguments);
            // The desktop queue also resolves IDs by POST, including custom tracks.
            const endpoint = new URL(href).pathname.slice(1);
            const tracks = endpoint === 'tracks' || endpoint === 'tracks/v2/tracks/get-batch';
            let body;
            if (tracks && ['POST','PUT'].includes((init?.method || input?.method)?.toUpperCase())) {
                if (init?.body) body=init.body;
                else if (input instanceof Request && !input.bodyUsed) {
                    const clone=input.clone();
                    body=(clone.headers.get('content-type')?.includes('multipart/form-data') ? clone.formData() : clone.text()).catch(()=>'');
                }
            }
            let ids=[];
            if (body) {
                const raw=await body;
                if (typeof raw==='string' && raw.startsWith('{')) {
                    try { ids=JSON.parse(raw).trackIds.map(String); } catch {}
                } else {
                    const params=new URLSearchParams(raw);
                    ids=[...params.getAll('track-ids'),...params.getAll('trackIds')];
                }
            } else if (tracks) ids=new URL(href).searchParams.getAll('track-ids');
            const requested=ids.flatMap(v=>v.split(','));
            ids=requested.map(idOf);
            const headers=new Headers(init?.headers || input?.headers);
            const plain=headers.get('x-yandex-music-without-invocation-info')==='1';
            const reply=result=>Response.json(plain ? result : {result});
            if (!database && (ids.length || endpoint.startsWith('tracks/'))) await ready;
            // An audio URL alone is not a track description. Keep asking the
            // normal metadata endpoint until a usable title has been seen.
            const local=id=>restore() && database.replacements[id] && (isCustomId(id) ||
                unavailable.has(id) && (validTitle(database.meta.tracks[id]?.title) || learned.get(id)?.title));
            const one=endpoint.match(/^tracks\/v2\/tracks\/(\d+)(?::\d+)?\/?$/);
            if (one && local(one[1])) return reply(v2Track(indexedTrack(one[1])));
            if (ids.length && ids.every(local)) {
                const list=ids.map(indexedTrack);
                return reply(endpoint==='tracks' ? list : {tracks:list.map(v2Track),errors:[]});
            }
            let response;
            if (ids.some(local)) {
                // Leave native album qualifiers intact. Restore local rows in request order.
                const remote=requested.filter(x=>!local(idOf(x)));
                if (body) {
                    const raw=await body;
                    const options={...init,headers};
                    if (typeof raw==='string' && raw.startsWith('{')) {
                        options.body=JSON.stringify({...JSON.parse(raw),trackIds:remote});
                    } else {
                        const form=raw instanceof FormData ? raw : new URLSearchParams(raw);
                        const field=form.has('trackIds') ? 'trackIds' : 'track-ids';
                        form.delete(field);
                        for (const id of remote) form.append(field,id);
                        if (form instanceof FormData) headers.delete('content-type');
                        options.body=form;
                    }
                    response=await original.call(this,input,options);
                } else {
                    const url=new URL(href);
                    url.searchParams.set('track-ids',remote.join(','));
                    response=await original.call(this,input instanceof Request ? new Request(url,input) : url,init);
                }
            } else response=await original.apply(this,arguments);
            if (!database && response.status===404) await ready;
            if (!restore()) return response;
            if (ids.length) posted.set(response,ids);
            if (response.status !== 404 || !apiUrl(response.url)) return response;
            // Client resources request plain JSON. Other callers expect the API envelope.
            const url = new URL(response.url);
            if (tracks && posted.has(response)) {
                const ids=posted.get(response).flatMap(v=>v.split(',')).map(idOf);
                if (ids.length && ids.every(id=>discoveryIndex().songs.has(id))) {
                    const list=ids.map(indexedTrack);
                    return reply(endpoint==='tracks' ? list : {tracks:list.map(v2Track),errors:[]});
                }
            }
            const single=url.pathname.match(/^\/tracks\/v2\/tracks\/(\d+)(?::\d+)?\/?$/);
            if (single && discoveryIndex().songs.has(single[1])) return reply(v2Track(indexedTrack(single[1])));
            const artistPage=url.pathname.match(/^\/artists\/(\d+)\/(tracks|track-ids|about-artist|brief-info|direct-albums|safe-direct-albums|discography-albums|skeletons\/[^/]+)\/?$/);
            if (artistPage && discoveryIndex().artists.has(artistPage[1])) {
                const [,artistId,part]=artistPage;
                const artist=discoveryIndex().artists.get(artistId);
                const page=Number(url.searchParams.get('page')) || 0;
                if (part==='track-ids') {
                    const ids=[];
                    insertArtistTrackIds(artistId,ids);
                    if (ids.length) return reply(ids);
                } else if (part==='about-artist' || part==='brief-info') {
                    return reply({artist,artistType:'artist',popularTracks:[],albums:[],similarArtists:[]});
                } else if (part.startsWith('skeletons')) {
                    const data={id:artistId,title:artist.name,artist,blocks:[]};
                    ensureTracksBlock(artistId,data);
                    ensureAlbumsBlock(artistId,data);
                    if (data.blocks.length) return reply(data);
                } else {
                    const field=part==='tracks' ? 'tracks' : 'albums';
                    const data={artist,[field]:[]};
                    if (field==='tracks') await insertArtistTracks(artistId,data);
                    else await insertArtistAlbums(artistId,data,url.href);
                    const total=data[field].length;
                    if (total) {
                        if (page>0) data[field]=[];
                        data.pager={page,total,perPage:total};
                        return reply(data);
                    }
                }
            }
            const block = url.pathname.match(/^\/artists\/(\d+)\/blocks\/artist-albums\/?$/);
            if (block && insertionsFor(block[1], 'albums').length) {
                const data = { items: [] };
                await artistAlbumBlock(block[1], data);
                return reply(data);
            }
            const match = url.pathname.match(/^\/albums\/(\d+)(?:\/with-tracks)?\/?$/);
            if (!match || !albumMeta(match[1])) return response;
            const album = albumRecord(match[1]);
            if (url.pathname.includes('with-tracks')) {
                await applyAlbumVolumes(match[1], album, url.searchParams.get('richTracks') !== 'false');
            }
            return reply(album);
        });
    }
