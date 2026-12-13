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

    let badgeTimer;
    function scheduleBadges() {
        if (active && !badgeTimer) badgeTimer = setTimeout(renderBadges, 160);
    }
    function changed() {
        host.changed();
        scheduleBadges();
    }
    function save() {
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
    document.head.append(marker);
    function linkId(el) {
        const link = el?.matches('a') ? el : el?.querySelector('a[href*="trackId="],a[href*="/track/"]');
        if (!link?.href) return '';
        const url = new URL(link.href);
        return url.searchParams.get('trackId') || url.pathname.match(/\/track\/(\d+)/)?.[1];
    }
    const menus = '[data-test-id="TRACK_CONTEXT_MENU"],[data-test-id="VIBE_CONTEXT_MENU"]';
    const titles = '[data-test-id="TRACK_TITLE"],[class*="Meta_titleContainer__"],[data-ymc-wave-track-title],[data-test-id="VIBE_PLAYERBAR_TRACK_NAME"],[class*="FullscreenPlayerDesktopContent_title__"]';
    function renderBadges() {
        badgeTimer = null;
        const current = host.track();
        const actual = current.trackId && recording(current.trackId);
        const src = host.media()?.currentSrc;
        for (const el of document.querySelectorAll(titles)) {
            if (el.matches('[class*="Meta_titleContainer__"]') && el.querySelector('[data-test-id="TRACK_TITLE"]')) continue;
            const id = linkId(el) || trackIdFromFiber(el) || (el.closest('[data-ymc-wave-track-title],[data-test-id="VIBE_PLAYERBAR_TRACK_NAME"],[class*="PlayerBar"],[class*="FullscreenPlayer"]') && current.trackId);
            const playing = id && id === current.trackId && src;
            const marked = id && (playing && actual || (!playing && !reason(id) && !failures.has(id)));
            el.toggleAttribute('data-ymc-fckcensor-track', Boolean(active && settings.enabled && marked));
        }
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
    const observer = new MutationObserver(scheduleBadges);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['href','aria-labelledby'] });
    for (const event of ['playing','loadedmetadata','emptied']) {
        document.addEventListener(event, scheduleBadges, { capture: true, signal: lifetime.signal });
    }
    let attempts = 0;
    function tryConnect() {
        if (!active || connected && radioConnected) return;
        connect();
        if ((!connected || !radioConnected) && ++attempts < 90) setTimeout(tryConnect, connected ? 2500 : 500);
    }
    tryConnect();
    const startup = host.cache('read').then(saved => {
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
        settings, recording, diagnose, update,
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
            observer.disconnect();
            for (const restoreMethod of undo.reverse()) restoreMethod();
            marker.remove();
            document.querySelectorAll('[data-ymc-version]').forEach(item => item.remove());
            document.querySelectorAll('[data-ymc-fckcensor-track]').forEach(el => el.removeAttribute('data-ymc-fckcensor-track'));
            for (const url of files.keys()) URL.revokeObjectURL(url);
            localStorage.removeItem(key);
            localStorage.removeItem(tasteKey);
            localStorage.removeItem(listsKey);
            await host.cache('delete');
        }
    };
