    const files = new Map();
    const failures = new Map();
    const downloaded = new Set();
    const requests = new Map();
    const resources = new WeakSet();
    const providers = new WeakSet();
    let connected = false;

    // Limit both the number of open decoders and the amount of blob data
    // retained after a queue change. At most two 64 MiB records must fit
    // together (the active file and its successor).
    const maxFileBytes = 64 * 1024 * 1024;
    const maxCacheBytes = 2 * maxFileBytes;
    const pendingFiles = [];
    let preparing = 0;
    async function prepareLimited(id,entry) {
        if (preparing >= 2) await new Promise(resolve => pendingFiles.push(resolve));
        else preparing++;
        try {
            if (reason(id) || database.replacements[id] !== entry) return;
            return await prepare(id, entry);
        } finally {
            // Transfer the slot directly to the next waiter.
            if (pendingFiles.length) pendingFiles.shift()();
            else preparing--;
        }
    }

    function trimFiles(keep) {
        const media = host.media();
        const current = (media?.currentSrc || media?.src || '').split(/[?#]/,1)[0];
        let bytes = 0;
        for (const record of files.values()) bytes += record.bytes;
        for (const [url,record] of files) {
            if (settings.enabled && bytes <= maxCacheBytes && files.size <= 8) break;
            if (url === current || record === keep) continue;
            files.delete(url);
            bytes -= record.bytes;
            URL.revokeObjectURL(url);
        }
    }

    function reason(id) {
        if (!active || !settings.enabled) return 'Плагин выключен';
        if (!database) return 'База ещё не загружена';
        if (!database.replacements[id]) return 'Замены в базе нет';
        if (settings.exceptions[id]) return 'Выбрана штатная версия';
        if (isCustomId(id) || unavailable.has(id)) {
            if (!settings.restore) return 'Восстановление релизов выключено';
        } else if (!settings.replace) return 'Замена звука выключена';
        if (!navigator.onLine) return 'Нет сети';
        if (downloaded.has(id) && !settings.downloads) return 'Используется скачанный трек';
        return '';
    }

    function recording(id) {
        const media = host.media();
        const src = media?.currentSrc || media?.src;
        // The desktop player appends a media fragment even to a local blob.
        const file = files.get(src?.split(/[?#]/, 1)[0]);
        return file && (id==='' || file.id===String(id)) ? file : null;
    }

    // The player retains file-info objects in its preloaded queue. Restore the original
    // fields there too when a preference changes between preloading and playback.
    const queued = new Set();
    function syncQueue() {
        for (const item of queued) {
            const info = item.ref.deref();
            if (!info) { queued.delete(item); continue; }
            const { id, file, stock, replacement } = item;
            const use = !reason(id) && files.has(file.url) && database.replacements[id].url === file.key;
            const next = use ? replacement : stock;
            for (const key of Object.keys(info)) if (!Object.hasOwn(next, key)) delete info[key];
            Object.assign(info, next);
            if (!files.has(file.url)) queued.delete(item);
        }
    }

    async function prepare(id, entry) {
        const response = await fetch(entry.url, {
            signal: AbortSignal.any([lifetime.signal, AbortSignal.timeout(12000)]),
            credentials: 'omit', referrerPolicy: 'no-referrer'
        });
        if (!response.ok || Number(response.headers.get('content-length')) > maxFileBytes) throw Error();
        // Keep the size check for chunked responses. Let the browser own
        // the stream instead of also holding a JS array of every chunk.
        let size = 0;
        const checked = response.body.pipeThrough(new TransformStream({
            transform(chunk, controller) {
                size += chunk.byteLength;
                if (size > maxFileBytes) throw Error();
                controller.enqueue(chunk);
            }
        }));
        const blob = await new Response(checked, {headers:{'Content-Type':'audio/mpeg'}}).blob();
        if (!blob.size || blob.size > maxFileBytes) throw Error();
        const url = URL.createObjectURL(blob);
        try {
            await new Promise((resolve, reject) => {
                const probe = new Audio();
                const timer = setTimeout(() => finish(false), 3500);
                function finish(ok) {
                    clearTimeout(timer);
                    probe.onloadedmetadata = probe.onerror = null;
                    probe.removeAttribute('src');
                    probe.load();
                    ok ? resolve() : reject(Error());
                }
                probe.onloadedmetadata = () => finish(true);
                probe.onerror = () => finish(false);
                probe.preload = 'metadata';
                probe.src = url;
            });
            if (reason(id) || database.replacements[id] !== entry) throw Error();
            const file = { id, url, restored:isCustomId(id) || unavailable.has(id), bytes:blob.size, key: entry.url, lyrics: lyricsOf(id) };
            files.set(url, file);
            failures.delete(id);
            trimFiles(file);
            syncQueue();
            return file;
        } catch (error) {
            URL.revokeObjectURL(url);
            throw error;
        }
    }

    async function choose(id, base, quality) {
        if (base && !base.error && (base.url || base.urls?.length) && !isCustomId(id)) {
            available.add(id);
            unavailable.delete(id);
        }
        if (reason(id)) return null;
        const entry = database.replacements[id];
        let file = [...files.values()].find(item => item.id === id && item.key === entry.url);
        if (!file) {
            if (!requests.has(id)) {
                requests.set(id, prepareLimited(id, entry).catch(() => {
                    if (!reason(id)) failures.set(id, 'Аудиофайл замены недоступен');
                }).finally(() => requests.delete(id)));
            }
            file = await requests.get(id);
        }
        scheduleBadges();
        if (!file || !files.has(file.url) || reason(id) || database.replacements[id] !== entry) return null;
        files.delete(file.url);
        files.set(file.url, file);
        const info = { ...base, trackId: id, realId: id, quality: base?.quality || quality || 'nq',
            codec: 'mp3', bitrate: 320, transport: 'raw', gain: false, urls: [file.url], url: file.url };
        delete info.key;
        delete info.error;
        if (base && !base.error && (base.url || base.urls?.length)) {
            queued.add({ ref: new WeakRef(info), id, file, stock: { ...base }, replacement: { ...info } });
        }
        return info;
    }

    async function withStockFallback(id,stock,quality) {
        if (stock?.urls?.length && failures.has(id)) return null;
        const ready=choose(id,stock,quality);
        if (!stock?.urls?.length || stock.error) return ready;
        return Promise.race([ready,new Promise(resolve=>setTimeout(resolve,2400))]);
    }

    // Adapted from F_ckCensor's single and queue file-info handlers.
    function patchResource(proto) {
        if (resources.has(proto)) return;
        resources.add(proto);
        wrap(proto, 'getFileInfo', original => async function(params, ...rest) {
            const id = idOf(params?.trackId);
            if (settings.enabled && !database) await ready;
            if (reason(id)) return original.call(this, params, ...rest);
            let result, failure;
            try { if (!isCustomId(id) && !unavailable.has(id)) result = await original.call(this, params, ...rest); }
            catch (error) { failure = error; }
            const stock=result?.fileInfo || result?.downloadInfo;
            const info=await withStockFallback(id,stock,params.quality);
            if (!info) {
                if (failure) throw failure;
                if (!result) throw Error('Запись недоступна');
                return result;
            }
            return { responseTime: 0, url: '', ...result, fileInfo: info, downloadInfo: info };
        });
        wrap(proto, 'getFileInfoBatch', original => async function(params, ...rest) {
            if (settings.enabled && !database) await ready;
            const raw = params?.trackIds;
            const ids = (Array.isArray(raw) ? raw : String(raw || '').split(',')).map(idOf);
            const hits = ids.filter(id => !reason(id));
            if (!hits.length) return original.call(this, params, ...rest);
            const real = ids.filter(id => !isCustomId(id));
            let result, failure;
            try {
                // Keep the original batch intact. The client's request signature covers the ID list.
                if (real.length) result = await original.call(this, params, ...rest);
            } catch (error) { failure = error; }
            const list = [...(result?.fileInfos || result?.downloadInfos || [])];
            await Promise.all(hits.map(async id => {
                const index = list.findIndex(item => idOf(item.trackId) === id);
                const info = await withStockFallback(id, list[index], params.quality);
                if (info && !reason(id)) {
                    if (index < 0) list.push(info);
                    else list[index] = info;
                }
            }));
            if (failure && !list.length) throw failure;
            // An error entry in a batch makes Sonata reject every following track.
            for (let i=list.length-1;i>=0;i--) if (list[i]?.error || !list[i]?.urls?.[0]) list.splice(i,1);
            return { ...result, fileInfos: list, downloadInfos: list };
        });
        connected = true;
    }

    function patchLocalFirst(proto) {
        for (const method of ['getFileInfo', 'getFileInfoBatch']) {
            wrap(proto, method, original => async function(...args) {
                const [params,...rest]=args;
                if (!database && settings.enabled) await ready;
                const provider = this.localFileInfoProvider;
                if (provider && !providers.has(provider)) {
                    providers.add(provider);
                    wrap(provider, 'isTrackDownloaded', check => async function(trackId, ...args) {
                        const local = await check.call(this, trackId, ...args);
                        const id = idOf(trackId);
                        if (local) downloaded.add(id);
                        else downloaded.delete(id);
                        if (!local || !settings.downloads || reason(id)) return local;
                        // Keep the downloaded file when the remote source fails.
                        return !(await choose(id));
                    });
                }
                if (restore() && method==='getFileInfoBatch') {
                    const ids=String(params.trackIds).split(',');
                    const local=ids.filter(id=>isCustomId(idOf(id)) || unavailable.has(idOf(id)));
                    if (local.length) {
                        // Split before the desktop provider prepares the native batch.
                        const native=ids.filter(id=>!local.includes(id));
                        const result=native.length ? await original.call(this,{...params,trackIds:native.join(',')},...rest) : {};
                        const list=(result.fileInfos || result.downloadInfos || []).filter(item=>!item?.error && item?.urls?.length);
                        // Avoid delaying Next for an uncached recording. Single-track requests
                        // use the same in-flight promise if playback starts before it is ready.
                        for (const raw of local) {
                            const id=idOf(raw);
                            if (reason(id) || failures.has(id)) continue;
                            if (![...files.values()].some(file=>file.id===id && file.key===database.replacements[id].url)) {
                                if (raw===local[0] && !requests.has(id)) void choose(id).catch(()=>{});
                                continue;
                            }
                            const info=await choose(id,null,params.quality);
                            if (info) list.push({...info,trackId:raw});
                        }
                        const positions=new Map(ids.map((id,i)=>[idOf(id),i]));
                        list.sort((a,b)=>positions.get(idOf(a.trackId))-positions.get(idOf(b.trackId)));
                        return {...result,downloadInfos:list,fileInfos:list};
                    }
                }
                const id=idOf(params.trackId);
                if (restore() && method==='getFileInfo' && (isCustomId(id) || unavailable.has(id))) {
                    const info=await choose(id,null,params.quality);
                    if (info) return {fileInfo:info,downloadInfo:info,responseTime:0,url:info.url};
                    if (isCustomId(id)) throw Error(reason(id) || failures.get(id) || 'Запись недоступна');
                }
                return original.apply(this, args);
            });
        }
    }

    let radioConnected = false;
    function connect() {
        const chunks = window.webpackChunk_N_E;
        if (!chunks || chunks.push === Array.prototype.push) return;
        let runtime;
        const marker = [[Symbol('ymc-fkc')], {}, require => { runtime = require; }];
        chunks.push(marker);
        if (chunks.at(-1) === marker) chunks.pop();
        if (!runtime?.m) return;
        for (const [id, factory] of Object.entries(runtime.m)) {
            const code = String(factory);
            const local = code.includes('localFileInfoProvider');
            const base = code.includes('get-file-info') || code.includes('resources/v2/file-info');
            const radio = code.includes('rotor/session/new');
            const playlist = code.includes('change-relative');
            if (!base && !local && !radio && !playlist) continue;
            try {
                for (const item of Object.values(runtime(id))) {
                    const proto = item?.prototype;
                    if (playlist && typeof proto?.changePlaylistRelative==='function') patchPlaylists(proto);
                    if (radio && typeof proto?.sessionNew==='function' && typeof proto.sessionTracks==='function') {
                        patchRadio(proto);
                        radioConnected = true;
                    }
                    if (typeof proto?.getFileInfo !== 'function') continue;
                    if (base) patchResource(proto);
                    if (local) patchLocalFirst(proto);
                }
            } catch { /* Lazy chunks may not have finished registering. */ }
        }
    }
