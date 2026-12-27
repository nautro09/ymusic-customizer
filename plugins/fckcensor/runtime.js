    let database, loading, lastUpdate = 0, message = '', active = true;
    const lifetime = new AbortController();
    const undo = [];
    const key = 'ymc:plugins:fckcensor';
    const settings = { enabled: true, replace: true, restore: true, downloads: false, search: true, wave: true, exceptions: {} };
    try { Object.assign(settings, JSON.parse(localStorage.getItem(key))); } catch {}
    function wrap(target, name, factory) {
        const original = target[name];
        if (typeof original !== 'function') return;
        const wrapped = factory(original);
        const own = Object.hasOwn(target, name);
        target[name] = wrapped;
        undo.push(() => {
            if (target[name] !== wrapped) return;
            if (own) target[name] = original;
            else delete target[name];
        });
    }

    function parse(raw) {
        const json = JSON.parse(raw, (name, value) =>
            ['__proto__', 'constructor', 'prototype'].includes(name) ? undefined : value);
        const parsed = parseListV2(json);
        for (const [id, entry] of Object.entries(parsed.replacements)) {
            if (!isNum(id) || !entry.url.startsWith('https://')) delete parsed.replacements[id];
        }
        if (!Object.keys(parsed.replacements).length) throw Error('База не содержит записей');
        return parsed;
    }

    function update() {
        if (loading) return loading;
        loading = (async () => {
            message = 'Обновление базы…';
            host.changed();
            const raw = await host.database();
            if (!active) return;
            const next = parse(raw);
            database = next;
            lastUpdate = Date.now();
            failures.clear();
            syncQueue();
            message = '';
            await host.cache('write', { raw, lastUpdate }).catch(() => { message = 'Не удалось сохранить кэш'; });
        })().catch(() => { message = 'Не удалось обновить базу замен'; }).finally(() => {
            loading = null;
            if (active) changed();
        });
        return loading;
    }

    // Keep sparse catalog metadata across restarts without rewriting the
    // entire replacement database on each API response.
    let saveTimer;
    function flushMetadata() {
        clearTimeout(saveTimer);
        saveTimer=null;
        if (!active || !database) return;
        const tracks=[...learned].filter(([id])=>database.replacements[id]);
        const albums=[...knownAlbums].filter(([id])=>database.meta.albums[id]);
        host.cache('write',{tracks,albums},'metadata').catch(()=>{});
    }
    metadataChanged=()=>{
        if (active && !saveTimer) saveTimer=setTimeout(flushMetadata,700);
    };
    window.addEventListener('pagehide',()=>{if(saveTimer)flushMetadata()},{signal:lifetime.signal});
    function artwork(id) {
        if (!active || !settings.enabled || !database) return '';
        const media=host.media();
        const file=files.get((media?.currentSrc || media?.src || '').split(/[?#]/,1)[0]);
        return coverUrl(file?.id || id);
    }
    function coverUrl(id) {
        if (!database?.replacements[id] || settings.exceptions[id]) return '';
        const meta=database.meta;
        const albumId=meta.trackAlbums[id];
        const uri=coverOf(meta.tracks[id]) || coverOf(meta.albums[albumId]) ||
            learned.get(id)?.coverUri || knownAlbums.get(albumId)?.coverUri;
        if (typeof uri!=='string') return '';
        const url=httpsify(uri.replace(/^\/\//,'').replace('%%','300x300'));
        if (/^https:\/\/t2\.genius\.com\/unsafe\/300x300\/https%3A%2F%2Fimages\.genius\.com%2F[\w.-]+$/i.test(url)) return url;
        return /^(?:https:\/\/raw\.githubusercontent\.com\/fcensor-data\/FkCensorData(?:_\d+)?\/(?:refs\/heads\/)?main\/covers\/[\w.-]+(?:\?v=[\w.-]+)?|https:\/\/[\w.-]+\.yandex\.(?:net|ru)\/[\w./%-]+)$/.test(url) ? url : '';
    }

    let badgeTimer, allRows=true, menuDirty=true;
    const dirtyTitles=new Set();
    function queueBadges() {
        if (active && !document.hidden && !badgeTimer) badgeTimer=setTimeout(renderBadges,90);
    }
    function scheduleBadges(scope) {
        if (scope==='catalog') {
            if (!document.querySelector(menus)) return;
        } else if (scope==='player') {
            const scopeSelector='section[class*="PlayerBarDesktop"],[data-test-id="PLAYERBAR_DESKTOP"],[class*="FullscreenPlayer"],[data-ymc-wave-track-title],[data-test-id="VIBE_PLAYERBAR_TRACK_NAME"]';
            for (const root of document.querySelectorAll(scopeSelector)) {
                if (root.matches(titles)) dirtyTitles.add(root);
                if (!root.parentElement?.closest(scopeSelector))
                    for (const el of root.querySelectorAll(titles)) dirtyTitles.add(el);
            }
        } else allRows=true;
        menuDirty=true;
        queueBadges();
    }
    function changed() {
        host.changed();
        scheduleBadges();
    }
    function save() {
        if (!settings.enabled) trimFiles();
        syncQueue();
        localStorage.setItem(key, JSON.stringify(settings));
        changed();
    }
    function toggleException(id, label) {
        if (settings.exceptions[id]) delete settings.exceptions[id];
        else settings.exceptions[id] = label || database.meta.tracks[id]?.title || id;
        save();
    }
    const marker = document.createElement('style');
    marker.textContent = '[data-ymc-fckcensor-track]::after{content:" *";font:inherit;color:currentColor}';
    marker.textContent+='[data-ymc-fallback-cover]{background:var(--ymc-restored-image) center/cover!important}'+
        '[data-ymc-fallback-cover]>svg{visibility:hidden}img[data-ymc-fallback-cover]{content:var(--ymc-restored-image)}';
    document.head.append(marker);
    function showArtwork(node,url) {
        if (!node) return;
        if (url) {
            node.style.setProperty('--ymc-restored-image','url("'+url+'")');
            node.toggleAttribute('data-ymc-fallback-cover',true);
        } else if (node.hasAttribute('data-ymc-fallback-cover')) {
            node.removeAttribute('data-ymc-fallback-cover');
            node.style.removeProperty('--ymc-restored-image');
        }
    }
    function rowCover(row,id) {
        if (!row) return;
        const el=row.querySelector('[class*="PlayButtonWithCover_coverImage"],[data-ymc-fallback-cover]');
        if (!el) return;
        const empty=el.tagName!=='IMG' || el.complete && !el.naturalWidth;
        showArtwork(el,empty && id ? coverUrl(id) : '');
    }
    function linkId(el) {
        const link = el?.matches('a') ? el : el?.querySelector('a[href*="trackId="],a[href*="/track/"]');
        if (!link?.href) return '';
        const url = new URL(link.href);
        return url.searchParams.get('trackId')?.split(':')[0] || url.pathname.match(/\/track\/(\d+)/)?.[1];
    }
    const menus = '[data-test-id="TRACK_CONTEXT_MENU"],[data-test-id="VIBE_CONTEXT_MENU"]';
    const titles = '[data-test-id="TRACK_TITLE"],[class*="Meta_titleContainer__"],[data-ymc-wave-track-title],[data-test-id="VIBE_PLAYERBAR_TRACK_NAME"],[class*="FullscreenPlayerDesktopContent_title__"]';
    function renderBadges() {
        badgeTimer = null;
        if (!active || document.hidden) return;
        const current = allRows || menuDirty ? host.track() : {};
        const actual = current.trackId && recording(current.trackId);
        const src = current.trackId && host.media()?.currentSrc;
        const elements=allRows ? document.querySelectorAll(titles) : dirtyTitles;
        allRows=false;
        for (const el of elements) {
            if (!el.isConnected) continue;
            if (el.matches('[class*="Meta_titleContainer__"]') && el.querySelector('[data-test-id="TRACK_TITLE"]')) continue;
            const row=el.closest(rowSelector);
            const id = linkId(el) || row?.getAttribute('data-track-id') || linkId(row) || trackIdFromFiber(el) ||
                (!row && el.closest('[data-ymc-wave-track-title],[data-test-id="VIBE_PLAYERBAR_TRACK_NAME"],[class*="PlayerBar"],[class*="FullscreenPlayer"]') && (current.trackId || host.track().trackId));
            if (row && (database?.replacements[id] || row.querySelector('[data-ymc-fallback-cover]')))
                rowCover(row,settings.enabled && settings.restore && id);
            const playing = id && id === current.trackId && src;
            const marked = id && (playing && actual || (!playing && !reason(id) && !failures.has(id)));
            el.toggleAttribute('data-ymc-fckcensor-track', Boolean(active && settings.enabled && marked));
        }
        dirtyTitles.clear();
        if (!menuDirty) return;
        menuDirty=false;
        for (const menu of document.querySelectorAll(menus)) {
            const button = document.getElementById(menu.closest('[aria-labelledby]')?.getAttribute('aria-labelledby'));
            const row = button?.closest('[class*="CommonTrack_root__"]');
            const id = trackIdForMenu(menu) || linkId(row) || (!row && current.trackId);
            let item = menu.querySelector('[data-ymc-version]');
            if (!active || !settings.enabled || !database?.replacements[id] || !available.has(id) || unavailable.has(id)) {
                item?.remove();
                continue;
            }
            if (!item) {
                const first = menu.querySelector('[role=menuitem]');
                if (!first) continue;
                item = document.createElement('button');
                item.type = 'button';
                item.className = first.className;
                item.setAttribute('role', 'menuitem');
                item.addEventListener('click', event => {
                    event.preventDefault();
                    event.stopPropagation();
                    toggleException(item.dataset.ymcVersion, item.dataset.name);
                    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
                });
                first.after(item);
            }
            item.dataset.ymcVersion = id;
            item.dataset.name = row?.querySelector(titles)?.textContent || (current.trackId === id ? current.title : '');
            const label = settings.exceptions[id] ? 'Вернуть автоматический выбор' : 'Играть штатную версию';
            if (item.textContent !== label) item.textContent = label;
        }
    }

    function diagnose() {
        const track = host.track();
        const id = track.trackId;
        if (!id) return 'Нет текущего трека';
        const found = Boolean(database?.replacements[id]);
        const actual = recording(id);
        const version = actual ? 'Оригинал из базы' : host.media() ? 'Штатная запись' : 'Запись не определена';
        const status = reason(id) || failures.get(id) || (!connected ? 'Плеер ещё не подключён' :
            !actual ? 'Замена при следующей загрузке трека' : '');
        return [track.title, version, found ? 'Замена есть' : 'Замены нет', status].filter(Boolean).join(' · ');
    }

    observeCatalog();
    const rowSelector='[class*="CommonTrack_root__"],[data-test-id="TRACK_CONTAINER"]';
    const observer = new MutationObserver(records=>{
        if (!active || !settings.enabled || !database || document.hidden || allRows) return;
        for (const {target,addedNodes,type} of records) {
            // A virtual list normally only recycles a few rows per frame.
            const title=target.closest?.(titles);
            if (title?.matches('[data-test-id="TRACK_TITLE"]')) {dirtyTitles.add(title);continue}
            if (title) dirtyTitles.add(title);
            const row=target.closest?.(rowSelector);
            if (row) {
                for (const node of row.querySelectorAll(titles)) dirtyTitles.add(node);
                continue;
            }
            if (target.closest?.(menus)) menuDirty=true;
            if (type==='attributes') continue;
            for (const node of addedNodes) {
                if (node.nodeType!==1) continue;
                if (node.matches(titles)) dirtyTitles.add(node);
                for (const el of node.querySelectorAll(titles)) dirtyTitles.add(el);
                if (node.matches(menus) || node.querySelector(menus)) menuDirty=true;
            }
        }
        if (dirtyTitles.size || menuDirty) queueBadges();
    });
    document.addEventListener('visibilitychange',scheduleBadges,{signal:lifetime.signal});
    function imageChanged(event) {
        if (!event.target.matches?.('[class*="PlayButtonWithCover_coverImage"]')) return;
        const row=event.target.closest(rowSelector);
        if (!row) return;
        for (const title of row.querySelectorAll(titles)) dirtyTitles.add(title);
        queueBadges();
    }
    for (const event of ['load','error']) document.addEventListener(event,imageChanged,{capture:true,signal:lifetime.signal});
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['href','aria-labelledby','data-track-id'] });
    for (const event of ['playing','loadedmetadata','emptied']) {
        document.addEventListener(event, () => scheduleBadges("player"), { capture: true, signal: lifetime.signal });
    }
    let attempts = 0;
    function tryConnect() {
        if (!active || connected && radioConnected) return;
        connect();
        if ((!connected || !radioConnected) && ++attempts < 90) setTimeout(tryConnect, connected ? 2500 : 500);
    }
    tryConnect();
    const startup = Promise.all([host.cache('read'),host.cache('read',null,'metadata').catch(()=>null)]).then(([saved,tags]) => {
        if (!active) return;
        for (const [id,item] of tags?.tracks || []) if (!learned.has(id)) learned.set(id,item);
        for (const [id,item] of tags?.albums || []) if (!knownAlbums.has(id)) knownAlbums.set(id,item);
        index=null;
        if (active && saved && !database) {
            database = parse(saved.raw);
            lastUpdate = saved.lastUpdate;
            changed();
        }
    }).catch(() => {}).finally(() => {
        if (active && settings.enabled && Date.now() - lastUpdate > 600000) return update();
    });
    // Never block native playback on a slow first database request.
    const ready = Promise.race([startup, new Promise(resolve => setTimeout(resolve, 1250))]);
    const timer = setInterval(() => { if (settings.enabled) update(); }, 600000);
    return {
        settings, recording, artwork, diagnose, update,
        status() {
            const time = lastUpdate && new Date(lastUpdate).toLocaleString('ru-RU');
            return [message, database && Object.keys(database.replacements).length + ' замен', time ? 'База обновлена ' + time : 'База ещё не загружена'].filter(Boolean).join(' · ');
        },
        set(name, value) {
            if (typeof settings[name] !== 'boolean') return;
            settings[name] = value;
            save();
            if (settings.enabled && !database) update();
        },
        reset(id) { if (settings.exceptions[id]) toggleException(id); },
        async dispose() {
            active = false;
            syncQueue();
            queued.clear();
            lifetime.abort();
            clearInterval(timer);
            clearTimeout(badgeTimer);
            clearTimeout(saveTimer);
            dirtyTitles.clear();
            observer.disconnect();
            for (const restoreMethod of undo.reverse()) restoreMethod();
            marker.remove();
            document.querySelectorAll('[data-ymc-fallback-cover]').forEach(node=>showArtwork(node,''));
            document.querySelectorAll('[data-ymc-version]').forEach(item => item.remove());
            document.querySelectorAll('[data-ymc-fckcensor-track]').forEach(el => el.removeAttribute('data-ymc-fckcensor-track'));
            for (const url of files.keys()) URL.revokeObjectURL(url);
            files.clear();
            localStorage.removeItem(key);
            localStorage.removeItem(tasteKey);
            localStorage.removeItem(listsKey);
            await Promise.all([host.cache('delete'),host.cache('delete',null,'metadata')]);
        }
    };
