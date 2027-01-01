    // The service cannot store synthetic IDs. Keep them as a local prefix.
    const listsKey='ymc:plugins:fckcensor:playlists';
    const playlistResources=new WeakSet();
    const prefixes=new Map();
    const lists=new Map();
    try {
        for (const [key,ids] of JSON.parse(localStorage.getItem(listsKey) || '[]')) {
            if (Array.isArray(ids)) lists.set(key,ids.filter(isNum));
        }
    } catch {}
    function playlistKey(uid,kind) {
        if (uid==null || kind==null) return '';
        return String(uid)+':'+kind;
    }
    function mergePlaylist(data,url) {
        const path=url.pathname.split('/');
        const uid=data.uid ?? data.owner?.uid ?? (path[1]==='users' ? path[2] : null);
        const key=playlistKey(uid,data.kind ?? (path[3]==='playlists' ? path[4] : null));
        if (!key || !Array.isArray(data.tracks) || Number(url.searchParams.get('page'))>0) return;
        const known=new Set(data.tracks.map(idOf));
        const ids=(lists.get(key)||[]).filter(id=>!known.has(id) && database.replacements[id]);
        prefixes.set(key,ids);
        if (!ids.length) return;
        const rich=url.searchParams.get('richTracks')==='true' || data.tracks.some(t=>t.track);
        const entries=ids.map(id=>{
            const track=indexedTrack(id);
            const row={id:track.id,albumId:track.albums[0]?.id};
            if (rich) row.track=track;
            return row;
        });
        data.tracks.unshift(...entries);
        if (typeof data.trackCount==='number') data.trackCount+=entries.length;
        if (data.pager?.total!=null) data.pager.total+=entries.length;
    }
    function saveList(key,ids) {
        const next=new Map(lists);
        if (ids.length) next.set(key,ids);
        else next.delete(key);
        localStorage.setItem(listsKey,JSON.stringify([...next]));
        lists.set(key,ids);
        prefixes.set(key,ids.filter(id=>database?.replacements[id]));
    }
    function patchPlaylists(proto) {
        if (playlistResources.has(proto)) return;
        playlistResources.add(proto);
        wrap(proto,'changePlaylistRelative',original=>async function(params,...args) {
            const key=playlistKey(params.userId,params.playlistKind);
            const send=options=>original.call(this,options,...args);
            if (!key || !active) return send(params);
            let diff;
            try { diff=JSON.parse(params.diff); } catch {
                if (prefixes.get(key)?.length) throw Error('Неизвестный формат редактирования плейлиста');
                return send(params);
            }
            const prefix=prefixes.get(key) || [];
            const count=prefix.length;
            if (count && !restore()) throw Error('Открой плейлист заново после отключения плагина.');
            const local=id=>isCustomId(id) || unavailable.has(id);
            if (!Array.isArray(diff) || !diff.length) return send(params);
            const needsLocal=diff.some(op=>op.tracks?.some(t=>local(idOf(t))));
            if (!count && !needsLocal) return send(params);
            // Never forward local offsets or translate an ambiguous bulk edit.
            if (diff.length!==1) throw Error('Измени треки по одному.');
            const [op]=diff;
            const saved=lists.get(key)||[];
            const ok={revision:params.revision,available:true};
            if (op.op==='insert') {
                const ids=(op.tracks || []).map(idOf);
                if (needsLocal) {
                    if (!restore() || ids.some(id=>!local(id) || !database.replacements[id])) throw Error('Запись недоступна');
                    const merged=[...new Set([...ids,...saved])];
                    saveList(key,merged);
                    host.playlistAdded?.(merged.length-saved.length);
                    return ok;
                }
                op.at=Math.max(0,op.at-count);
            } else if (op.op==='delete' && Number.isInteger(op.from) && Number.isInteger(op.to)) {
                if (op.from<0 || op.to<=op.from) throw Error('Ошибка позиции');
                if (op.to<=count) {
                    const removed=new Set(prefix.slice(op.from,op.to));
                    saveList(key,saved.filter(id=>!removed.has(id)));
                    return ok;
                }
                if (op.from<count) throw Error('Удали локальные треки отдельно.');
                op.from-=count;
                op.to-=count;
            } else throw Error('Эта операция недоступна с локальными треками.');
            return send({...params,diff:JSON.stringify(diff)});
        });
    }
