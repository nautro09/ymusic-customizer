// Adapted from S4YN3X/F_ckCensor v2.4.0, assets/inject.js (MIT, see LICENSE).
    const COMPAT_VERSION = '2.0.0';
    function compareVersions(a, b) {
        const pa = a.split('.').map(Number);
        const pb = b.split('.').map(Number);
        for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
            const na = pa[i] || 0;
            const nb = pb[i] || 0;
            if (na !== nb) return na < nb ? -1 : 1;
        }
        return 0;
    }

    // Та же семантика, что у version-utils.ts в аддоне FckCensor
    function versionSatisfies(actual, constraint) {
        const m = String(constraint).trim().match(/^(>=|<=|!=|[><=^~])?\s*(\d+(?:\.\d+)*)$/);
        const op = m ? (m[1] || '>=') : '>=';
        const version = m ? m[2] : '0.0.0';
        const cmp = compareVersions(actual, version);

        switch (op) {
            case '>':  return cmp > 0;
            case '>=': return cmp >= 0;
            case '<':  return cmp < 0;
            case '<=': return cmp <= 0;
            case '=':  return cmp === 0;
            case '!=': return cmp !== 0;
            case '^':
            case '~': {
                if (cmp < 0) return false;
                const parts = version.split('.').map(Number);
                const [major = 0, minor = 0, patch = 0] = parts;
                let upper;
                if (op === '^') {
                    if (major > 0 || parts.length === 1) upper = `${major + 1}.0.0`;
                    else if (minor > 0 || parts.length === 2) upper = `0.${minor + 1}.0`;
                    else upper = `0.0.${patch + 1}`;
                } else {
                    upper = parts.length === 1 ? `${major + 1}.0.0` : `${major}.${minor + 1}.0`;
                }
                return compareVersions(actual, upper) < 0;
            }
            default: return false;
        }
    }

    function sourceSupported(source) {
        const sv = source.supportedVersions;
        if (!sv) return true;
        const constraints = Array.isArray(sv) ? sv : String(sv).split('&');
        return constraints.every((c) => versionSatisfies(COMPAT_VERSION, c));
    }

    function httpsify(url) {
        return url.includes('://') ? url : 'https://' + url;
    }

    // версия файла: при замене звука админка её меняет — адрес новый, старый файл из кэша не придёт
    function withV(url, v) {
        return v !== undefined && v !== null && v !== '' ? url + (url.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(String(v)) : url;
    }
    // Разбор list_v2.json в плоскую карту trackId -> { url, durationMs }.
    // Приоритет как в аддоне: хранилища более поздних источников проверяются первыми,
    // внутри хранилища явная запись в tracks важнее trackIds.
    // Как MinifiedRemoteSource в аддоне: при совпадении id побеждает более ранний источник
    function mergeFirst(target, src) {
        for (const [k, v] of Object.entries(src || {})) if (!(k in target)) target[k] = v;
    }

    function parseListV2(json) {
        let storages = [];
        const m = { tracks: {}, albums: {}, artists: {}, insertions: {}, trackAlbums: {} };
        for (const source of json.sources || []) {
            if (!sourceSupported(source)) continue;
            mergeFirst(m.tracks, source.tracks);
            mergeFirst(m.albums, source.albums);
            mergeFirst(m.artists, source.artists);
            mergeFirst(m.insertions, source.artistsInsertions);
            if (Array.isArray(source.tracksStorages)) {
                storages = [...source.tracksStorages, ...storages];
            }
        }
        const setDuration = (trackId, durationMs) => {
            if (typeof durationMs === 'number') m.tracks[trackId] = Object.assign({}, m.tracks[trackId], { durationMs });
        };

        const result = {};
        for (const storage of storages) {
            const template = storage.urlTemplate;
            const fromTemplate = (raw) => {
                if (typeof raw === 'number' || (typeof raw === 'string' && !raw.includes('://'))) {
                    return template ? template.replace('%%', String(raw)) : null;
                }
                return raw;
            };

            for (const [trackId, value] of Object.entries(storage.tracks || {})) {
                if (trackId in result) continue;
                const isObj = typeof value === 'object' && value !== null;
                const raw = fromTemplate(isObj ? value.url : value);
                const url = typeof raw === 'string' && raw && isObj ? withV(raw, value.v) : raw;
                if (typeof url === 'string' && url) {
                    result[trackId] = { url: httpsify(url), durationMs: isObj ? value.durationMs : undefined };
                    setDuration(trackId, isObj ? value.durationMs : undefined);
                }
            }

            if (!template) continue;
            for (const item of storage.trackIds || []) {
                const trackId = String(typeof item === 'number' ? item : item.id);
                if (trackId in result) continue;
                result[trackId] = {
                    url: httpsify(withV(template.replace('%%', trackId), typeof item === 'object' ? item.v : undefined)),
                    durationMs: typeof item === 'object' ? item.durationMs : undefined,
                };
                setDuration(trackId, typeof item === 'object' ? item.durationMs : undefined);
            }
        }
        postProcessMeta(m);
        return { replacements: result, meta: m };
    }

    const volumeId = (x) => String(x && typeof x === 'object' ? x.id : x);

    // То же, что postProcess в аддоне: треки и альбомы с подменой исполнителей попадают
    // в профили этих исполнителей, треки восстановленных альбомов наследуют обложку альбома
    function postProcessMeta(m) {
        // У альбома в записи нет исполнителей: берём самых частых среди подмен его треков.
        // Нужны, когда альбом удалён: показать исполнителя и вставить альбом в профиль
        for (const album of Object.values(m.albums)) {
            if ((Array.isArray(album.artists) && album.artists.length) || !Array.isArray(album.volumes)) continue;
            const count = {};
            const byKey = {};
            for (const vol of album.volumes) {
                for (const x of vol) {
                    const t = m.tracks[volumeId(x)];
                    if (!t || !Array.isArray(t.artists) || !t.artists.length) continue;
                    const key = t.artists.map((a) => a && a.id).join(',');
                    count[key] = (count[key] || 0) + 1;
                    byKey[key] = t.artists;
                }
            }
            const best = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
            if (best) album.__fckCensor = Object.assign({}, album.__fckCensor, { trackArtists: byKey[best] });
        }
        for (const [type, map] of [['tracks', m.tracks], ['albums', m.albums]]) {
            for (const [id, e] of Object.entries(map)) {
                const fc = e.__fckCensor || {};
                const artists = Array.isArray(e.artists) && e.artists.length ? e.artists : fc.trackArtists;
                if (!Array.isArray(artists) || !artists.length || fc.insertionIndex === null) continue;
                for (const a of artists) {
                    if (!a || !a.id) continue;
                    const ins = m.insertions[a.id] = Object.assign({ tracks: [], albums: [] }, m.insertions[a.id]);
                    ins[type] = [...(ins[type] || []), { releaseId: id, index: fc.insertionIndex }];
                }
            }
        }
        for (const [albumId, album] of Object.entries(m.albums)) {
            if (!Array.isArray(album.volumes)) continue;
            for (const vol of album.volumes) {
                for (const x of vol) {
                    const id = volumeId(x);
                    if (!(id in m.trackAlbums)) m.trackAlbums[id] = albumId;
                    const t = m.tracks[id];
                    if (album.coverUri && t && Object.keys(t).length && !('coverUri' in t)) t.coverUri = album.coverUri;
                }
            }
        }
    }
    const API_PREFIX = 'https://api.music.yandex.net/';
    // Ответ API бывает в обёртке { invocationInfo, result } (свои запросы) и без неё (запросы клиента)
    const resultOf = (data) => (data && typeof data === 'object' && !Array.isArray(data) && data.result !== undefined ? data.result : data);
    const isEmpty = (o) => !o || Object.keys(o).length === 0;
    const idOf = (x) => String(x && typeof x === 'object' ? x.id : x).split(':')[0];
    const isNum = (x) => typeof x === 'string' && /^[0-9]+$/.test(x);
    const withoutMeta = (o) => { const r = Object.assign({}, o); delete r.__fckCensor; return r; };

    function insertAt(list, item, index) {
        let i = typeof index === 'number' ? index : -1;
        i = i < 0 ? list.length + i + 1 : i;
        list.splice(Math.max(0, Math.min(list.length, i)), 0, item);
    }

    const isTrackDto = (o) => 'title' in o && (Array.isArray(o.albums) || 'durationMs' in o || 'trackSource' in o || 'storageDir' in o);
    const isAlbumDto = (o) => 'title' in o && ('trackCount' in o || 'volumes' in o || 'albumType' in o || 'metaType' in o);
    const isArtistDto = (o) => 'name' in o && !('title' in o) && ('various' in o || 'composer' in o || 'cover' in o || 'genres' in o || 'counts' in o);

    function albumSpoof(id) {
        const raw = albumMeta(id);
        if (!raw) return null;
        const a = withoutMeta(raw);
        // трек-лист меняем только в ответе альбома (applyAlbumVolumes), здесь — счётчики
        if (Array.isArray(a.volumes)) {
            a.trackCount = a.volumes.reduce((n, v) => n + v.length, 0);
            a.type = a.trackCount > 1 ? 'album' : 'single';
        }
        delete a.volumes;
        if (a.coverUri) {
            if (!a.ogImage) a.ogImage = a.coverUri;
            if (!a.cover) a.cover = { uri: a.coverUri };
        }
        if (a.year === undefined && a.releaseDate) a.year = new Date(a.releaseDate).getFullYear();
        else if (a.releaseDate === undefined && a.year) a.releaseDate = new Date(a.year, 0, 1, 11).toJSON();
        return isEmpty(a) ? null : a;
    }

    const ALBUM_DEFAULTS = {
        title: 'Без названия', type: 'album', metaType: 'music', availableForPremiumUsers: true, availableForMobile: true,
        availablePartially: false, labels: [], genre: '', artists: [], trackCount: 0, likesCount: 0, recent: false,
        veryImportant: false, bests: [], disclaimers: [], sortOrder: 'asc',
    };
    function insertionsFor(artistId, type) {
        const seen = new Set();
        return ((getMeta().insertions[artistId] || {})[type] || []).filter((x) => {
            const id = String(x.releaseId);
            if (seen.has(id)) return false;
            seen.add(id);
            return true;
        });
    }
    const CUSTOM_BASE = 600000000000000;
    const CUSTOM_LIMIT = 1000000;
    const BASE_CUSTOM_BASE = CUSTOM_BASE + CUSTOM_LIMIT;
    function isCustomId(id) {
        const n = Number(String(id).split(':')[0]);
        return n >= CUSTOM_BASE && n < BASE_CUSTOM_BASE + CUSTOM_LIMIT;
    }
    function lyricsOf(id) {
        const raw = getMeta().tracks[String(id)];
        const url = raw && raw.__fckCensor && raw.__fckCensor.lyrics;
        if (typeof url !== 'string' || !url) return null;
        const full = url.includes('://') ? url : 'https://' + url;
        return { url: full, sync: full.split('?')[0].toLowerCase().endsWith('.lrc') };
    }
    async function applyAlbumVolumes(albumId, data, richHint) {
        const raw = albumMeta(albumId);
        if (!raw || !Array.isArray(raw.volumes) || !data || typeof data !== 'object') return;
        const ids = raw.volumes.map((v) => v.map(idOf));
        const all = ids.flat();
        const rich = typeof richHint === 'boolean' ? richHint
            : (data.volumes || []).some((v) => v.some((x) => x && typeof x === 'object' && 'title' in x));
        if (rich) {
            const have = new Map();
            (data.volumes || []).flat().forEach((t) => have.set(idOf(t), t));
            const missing = all.filter((i) => !have.has(i));
            for (const t of await fetchTracks(missing)) have.set(idOf(t), t);
            if (all.some((i) => !have.has(i))) return;
            data.volumes = ids.map((v) => v.map((i) => have.get(i)));
        } else {
            data.volumes = ids.map((v) => v.map((i) => ({ id: isNum(i) ? Number(i) : i })));
        }
        data.trackCount = all.length;
        if (data.pager) data.pager = Object.assign({}, data.pager, { page: 0, perPage: Math.max(data.pager.perPage || 0, all.length), total: all.length });
    }

    // Порядок популярности треков исполнителя из базы (админка берёт его с Deezer):
    // artists[id].__fckCensor.popular — id треков, самые популярные первыми
    function popularOrder(artistId) {
        const a = getMeta().artists[artistId];
        const list = a && a.__fckCensor && a.__fckCensor.popular;
        return Array.isArray(list) ? list.map(String) : [];
    }
    // вставки треков исполнителя: сначала по популярности, остальные — как в базе
    function artistTrackInsertions(artistId) {
        const ins = insertionsFor(artistId, 'tracks');
        const order = popularOrder(artistId);
        if (!order.length) return ins;
        const rank = (x) => { const i = order.indexOf(String(x.releaseId)); return i < 0 ? order.length : i; };
        return ins.map((x, i) => ({ x, i })).sort((a, b) => rank(a.x) - rank(b.x) || a.i - b.i).map((e) => e.x);
    }

    async function insertArtistTracks(artistId, data) {
        const body = Array.isArray(data) ? data : resultOf(data);
        if (!body || typeof body !== 'object' || (body.pager && body.pager.page > 0)) return;
        // у исполнителя, чьи треки удалили, Яндекс отдаёт только pager — без списка tracks
        if (!Array.isArray(body) && !Array.isArray(body.tracks)) {
            if (!body.pager) return;
            body.tracks = [];
        }
        const list = Array.isArray(body) ? body : body.tracks;
        const ins = artistTrackInsertions(artistId).filter((x) => !list.some((t) => idOf(t) === String(x.releaseId)));
        if (!ins.length) return;
        // свои треки (созданные в базе) Яндекс не знает — берём из записи
        const real = ins.map((x) => String(x.releaseId)).filter((id) => !isCustomId(id));
        const fetched = real.length ? await fetchTracks(real) : [];
        let added = 0;
        for (const x of ins) {
            const id = String(x.releaseId);
            const t = isCustomId(id) ? customTrackDto(id) : fetched.find((f) => idOf(f) === id);
            if (t) { insertAt(list, t, x.index); added++; }
        }
        const pager = !Array.isArray(body) && body.pager;
        if (pager && typeof pager.total === 'number') {
            pager.total += added;
            // perPage 0 — клиент решит, что на странице нет ни одного трека
            if (typeof pager.perPage === 'number' && pager.perPage < list.length) pager.perPage = list.length;
        }
    }

    function insertArtistTrackIds(artistId, data) {
        const list = Array.isArray(data) ? data : data && (data.trackIds || data.ids);
        if (!Array.isArray(list)) return;
        const asNumber = typeof list[0] === 'number';
        for (const x of artistTrackInsertions(artistId)) {
            const id = String(x.releaseId);
            if (list.some((y) => String(y) === id)) continue;
            insertAt(list, asNumber && isNum(id) ? Number(id) : id, x.index);
        }
    }

    // Место альбома в профиле исполнителя: число — позиция (как в FckCensor), без числа — по дате
    // выхода, среди остальных релизов; null — не добавлять (такие в список вставок не попадают)
    const albumDate = (a) => {
        const d = a && (a.releaseDate || (a.year ? String(a.year) + '-01-01' : ''));
        const t = d ? Date.parse(d) : NaN;
        return isNaN(t) ? null : t;
    };
    // список отсортирован от новых к старым: ставим перед первым, который старше
    function insertByDate(list, item, d, dateOf) {
        let i = d == null ? -1 : list.findIndex((x) => { const xd = dateOf(x); return xd != null && xd < d; });
        if (i < 0) i = list.length;
        list.splice(i, 0, item);
    }

    // Все альбомы исполнителя приходят страницами по дате (?page=N&sort-by=year). Альбом «по дате»
    // попадает на страницу, в чей промежуток дат он входит: от конца прошлой страницы до конца этой
    const albumPages = {}; // artistId → { page, last } — дата последнего альбома прошлой страницы
    async function insertArtistAlbums(artistId, data, url) {
        const list = Array.isArray(data) ? data : data && data.albums;
        if (!Array.isArray(list)) return;
        const pager = data && !Array.isArray(data) ? data.pager : null;
        const page = pager ? pager.page || 0 : 0;
        const size = pager ? pager.perPage || list.length : list.length;
        const isLast = !pager || list.length < size || (page + 1) * size >= (pager.total || 0);
        const byYear = !url || url.includes('sort-by=year');
        const seen = albumPages[artistId];
        const prev = page === 0 ? Infinity : seen && seen.page === page - 1 ? seen.last : null;
        const dates = list.map(albumDate).filter((x) => x != null);
        const last = dates.length ? dates[dates.length - 1] : null;
        albumPages[artistId] = { page, last };

        const all = insertionsFor(artistId, 'albums').filter((x) => !list.some((a) => idOf(a) === String(x.releaseId)));
        if (!all.length) return;
        const fixed = page === 0 ? all.filter((x) => typeof x.index === 'number') : [];
        const byDate = all.filter((x) => typeof x.index !== 'number');
        const fetched = await fetchAlbums(fixed.concat(byDate).map((x) => String(x.releaseId)));
        const get = (x) => fetched.find((f) => idOf(f) === String(x.releaseId) && !f.error);
        for (const x of fixed) { const a = get(x); if (a) insertAt(list, a, x.index); }
        for (const x of byDate) {
            const a = get(x);
            if (!a) continue;
            const d = albumDate(a);
            if (!byYear) { if (page === 0) list.push(a); continue; }
            const fits = prev != null && (d == null ? isLast : d < prev && (last == null || d >= last || isLast));
            if (fits) insertByDate(list, a, d, albumDate);
        }
        // в общем числе — все вставки, чтобы клиент правильно считал страницы
        if (pager && typeof pager.total === 'number') pager.total += all.length;
    }

    // Блок «Популярные альбомы» в профиле исполнителя (/artists/{id}/blocks/artist-albums):
    // { items: [{ type: 'album_item', data: { album: { id, title, cover: { uri } }, artists, releaseDate } }] }.
    // Здесь альбомы урезанные, общий обход их не узнаёт — подменяем отдельно и добавляем свои
    function albumItemSpoof(it) {
        const al = it && it.data && it.data.album;
        if (!al || al.id == null) return;
        const sp = albumSpoof(idOf(al));
        if (!sp) return;
        if (sp.title) al.title = sp.title;
        if (sp.coverUri) al.cover = Object.assign({}, al.cover, { uri: sp.coverUri });
        if (Array.isArray(sp.artists) && sp.artists.length) it.data.artists = sp.artists;
        if (sp.releaseDate) it.data.releaseDate = sp.releaseDate;
    }

    function albumItemFrom(a) {
        const date = a.releaseDate || (a.year ? new Date(a.year, 0, 1, 12).toJSON() : undefined);
        return {
            type: 'album_item',
            data: {
                album: {
                    id: a.id,
                    title: a.title || '',
                    cover: { uri: a.coverUri || (a.cover && a.cover.uri) || '' },
                    contentRestrictions: { available: true, disclaimers: [] },
                },
                artists: (a.artists || []).map((ar) => ({ id: ar.id, name: ar.name, cover: ar.cover, various: !!ar.various })),
                releaseDate: date,
            },
        };
    }

    async function artistAlbumBlock(artistId, data) {
        const body = resultOf(data);
        const items = body && Array.isArray(body.items) ? body.items : null;
        if (!items) return;
        items.forEach(albumItemSpoof);
        const has = (rid) => items.some((it) => it && it.data && it.data.album && idOf(it.data.album) === String(rid));
        const ins = insertionsFor(artistId, 'albums').filter((x) => !has(x.releaseId));
        if (!ins.length) return;
        // альбомы целиком — через тот же API: удалённые оживут из записи
        const fetched = await fetchAlbums(ins.map((x) => String(x.releaseId)));
        const itemDate = (it) => albumDate(it && it.data);
        for (const x of ins) {
            const a = fetched.find((f) => idOf(f) === String(x.releaseId));
            if (!a || a.error) continue;
            if (typeof x.index === 'number') insertAt(items, albumItemFrom(a), x.index);
            else insertByDate(items, albumItemFrom(a), albumDate(a), itemDate);
        }
    }

    // Страница исполнителя собирается по скелету (/artists/{id}/skeletons/...): список блоков,
    // которые клиент потом загружает. У исполнителя без своих альбомов блока альбомов в нём нет —
    // и альбомам из базы негде показаться. Ставим блок туда же, где он у остальных исполнителей
    // То же для «Популярных треков»: у исполнителя, чьи треки в Яндексе удалили, этого блока нет.
    // Блок берёт треки из /artists/{id}/tracks — туда треки из базы уже вставляются
    function ensureTracksBlock(artistId, data) {
        if (!insertionsFor(artistId, 'tracks').length) return;
        const body = resultOf(data);
        if (!body || !Array.isArray(body.blocks)) return;
        let found = false, wrapper = null;
        const lists = [];
        const scan = (blocks) => {
            if (!Array.isArray(blocks)) return;
            lists.push(blocks);
            for (const b of blocks) {
                if (!b || typeof b !== 'object') continue;
                if (b.type === 'ARTIST_POPULAR_TRACKS') found = true;
                if (b.type === 'ARTIST_POPULAR_TRACKS_AND_RELEASES' && !wrapper) wrapper = b;
                const d = b.data || {};
                if (Array.isArray(d.tabs)) d.tabs.forEach((t) => scan(t && t.blocks));
                scan(d.blocks);
            }
        };
        scan(body.blocks);
        if (found) return;
        const block = {
            id: 'artist_popular_tracks',
            type: 'ARTIST_POPULAR_TRACKS',
            data: {
                title: 'Популярные треки',
                showPolicy: 'SHOW_AND_LOAD',
                viewAllAction: { deeplink: 'yandexmusic://artist/' + artistId + '/all/tracks', weblink: '/artist/' + artistId + '/tracks' },
                source: { uri: '/artists/' + artistId + '/tracks', countWeb: 0, count: 0 },
            },
        };
        if (wrapper) {
            wrapper.data = wrapper.data || {};
            wrapper.data.blocks = Array.isArray(wrapper.data.blocks) ? wrapper.data.blocks : [];
            wrapper.data.blocks.unshift(block);
            return;
        }
        // вкладка «Артист» — список, где лежат «Знакомое вам» или альбомы; блок — первым
        const list = lists.find((l) => l.some((b) => b && (b.type === 'FAMILIAR_YOU_AND_ARTIST_PICK' || b.type === 'ARTIST_ALBUMS'))) || lists[0];
        list.unshift({ id: 'artist_popular_tracks_and_releases', type: 'ARTIST_POPULAR_TRACKS_AND_RELEASES', data: { blocks: [block] } });
    }

    function ensureAlbumsBlock(artistId, data) {
        if (!insertionsFor(artistId, 'albums').length) return;
        const body = resultOf(data);
        if (!body || !Array.isArray(body.blocks)) return;
        let found = false;
        const lists = [];
        const scan = (blocks) => {
            if (!Array.isArray(blocks)) return;
            lists.push(blocks);
            for (const b of blocks) {
                if (!b || typeof b !== 'object') continue;
                if (b.type === 'ARTIST_ALBUMS') found = true;
                const d = b.data || {};
                if (Array.isArray(d.tabs)) d.tabs.forEach((t) => scan(t && t.blocks));
                scan(d.blocks);
            }
        };
        scan(body.blocks);
        if (found) return;
        // список вкладки «Артист»: в нём лежат популярные треки и «Знакомое вам»
        const list = lists.find((l) => l.some((b) => b && (b.type === 'ARTIST_POPULAR_TRACKS_AND_RELEASES' || b.type === 'FAMILIAR_YOU_AND_ARTIST_PICK'))) || lists[0];
        const after = ['FAMILIAR_YOU_AND_ARTIST_PICK', 'ARTIST_POPULAR_TRACKS_AND_RELEASES']
            .map((t) => list.findIndex((b) => b && b.type === t)).find((i) => i >= 0);
        list.splice(after === undefined ? Math.min(1, list.length) : after + 1, 0, {
            id: 'artist_albums',
            type: 'ARTIST_ALBUMS',
            data: {
                title: 'Популярные альбомы',
                showPolicy: 'SHOW_AND_LOAD',
                viewAllAction: { deeplink: 'yandexmusic://artist/' + artistId + '/all/albums', weblink: '/artist/' + artistId + '/albums' },
                source: { uri: '/artists/' + artistId + '/blocks/artist-albums', countWeb: 0, count: 0 },
            },
        });
    }

    function trackIdForMenu(menu) {
        const holder = menu.closest('[aria-labelledby]');
        const btn = holder && document.getElementById(holder.getAttribute('aria-labelledby'));
        if (!btn) return null;
        let scope = btn.closest('[class*="CommonTrack_root__"]') || btn.closest('[class*="CommonLayout_playerBar__"]') ||
            btn.closest('[class*="FullscreenPlayer"]');
        if (!scope) scope = btn.parentElement && btn.parentElement.parentElement && btn.parentElement.parentElement.parentElement;
        const link = scope && scope.querySelector('a[href*="trackId="]');
        if (link) {
            try { return new URL(link.getAttribute('href'), location.href).searchParams.get('trackId'); } catch (_) {}
        }
        // Плеер «Моей волны» ссылок на трек не показывает — берём id из React
        return trackIdFromFiber(btn);
    }

    // id трека из аналитического контекста React (props objectType: 'track', objectId),
    // которым клиент оборачивает плееры. Имена свойств не минифицируются.
    function trackIdFromFiber(el) {
        const key = el && Object.keys(el).find((k) => k.startsWith('__reactFiber$'));
        let f = key ? el[key] : null;
        for (let i = 0; f && i < 60; i++, f = f.return) {
            const p = f.memoizedProps;
            if (p && p.objectType === 'track' && p.objectId != null) return String(p.objectId);
        }
        return null;
    }
