// Keep a single set of controls in the same position in both site layouts.
// Only delegate to the current native controls. Never move React-owned nodes.
const dock=page.createElement('div');
dock.dataset.ymcTransport='';
dock.setAttribute('role','group');
dock.setAttribute('aria-label','Управление треком');
const symbols={
  previous:'M5 5h2v14H5z M19 5v14L8 12z',next:'M17 5h2v14h-2z M5 5v14l11-7z',
  play:'M6 3.9v16.2c0 .9 1 1.4 1.8.9l12-8.1a1.1 1.1 0 0 0 0-1.8l-12-8.1c-.8-.5-1.8 0-1.8.9Z',
  pause:'M5 4h5v16H5z M14 4h5v16h-5z',
  like:'M12 21C9 18 2 14 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 6-7 10-10 13Z',
  dislike:'M3 3l18 18M6 6a5 5 0 0 0-4 5c0 3 6 8 10 11l4-4M10 4l2 2c5-7 14 0 8 9',
  more:'M3 10h4v4H3zm7 0h4v4h-4zm7 0h4v4h-4z'
};
const labels={previous:'Предыдущий трек',play:'Воспроизвести',pause:'Пауза',next:'Следующий трек',like:'Мне нравится',dislike:'Не нравится',more:'Меню трека'};
const playSelector='button:is([aria-label="Play" i],[aria-label="Pause" i],[aria-label="Playback" i],[aria-label="Пауза" i],[aria-label="Воспроизвести" i],[data-test-id="PLAY_BUTTON"],[data-test-id="PAUSE_BUTTON"],[class*="VibePlayerBar_playButton"])';
function nativeControl(scope,key){
  const selector=key==='play'?playSelector:key==='like'?controls.like+',button[aria-label="Like" i],button[aria-label="Unlike" i],button[aria-label="Убрать из коллекции" i]':
    key==='dislike'?controls.dislike+',button[aria-label="Dislike" i]':key==='previous'||key==='next'?direction[key]:controls[key];
  return scope?.querySelector(':is('+selector+'):not([data-action],:disabled,[aria-disabled=true])');
}
for(const key of ['dislike','previous','play','next','like','more']){
  const b=page.createElement('button');
  b.type='button';b.dataset.action=key;
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg>';
  b.onclick=e=>{
    e.stopPropagation();
    const scope=b.closest(bar);
    if(!scope)return;
    if(key==='next'||key==='previous')changeSong(scope,key);
    else nativeControl(scope,key)?.click();
    requestAnimationFrame(updateDock);
  };
  dock.append(b);
}
function updateDock(){
  const target=prefs.enabled&&page.querySelector(wave+' '+bar);
  if(!target||!target.querySelector(playSelector)){dock.remove();return}
  if(dock.parentElement!==target)target.append(dock);
  const next=metadata();
  for(const b of dock.children){
    const key=b.dataset.action, real=nativeControl(target,key);
    b.hidden=key!=='play'&&(!prefs['show_'+key]||!real&&!['next','previous'].includes(key));
    const paused=real?.matches('[aria-label="Pause" i],[aria-label="Пауза" i],[data-test-id="PAUSE_BUTTON"]');
    const icon=key==='play'&&paused?'pause':key;
    if(b.dataset.icon!==icon){
      b.dataset.icon=icon;b.setAttribute('aria-label',labels[icon]);
      b.querySelector('path').setAttribute('d',symbols[icon]);
    }
    const pressed=real?.getAttribute('aria-pressed')==='true'||/^(unlike|убрать)/i.test(real?.ariaLabel||'');
    if(key==='like'||key==='dislike')b.setAttribute('aria-pressed',String(pressed));
    b.disabled=!real&&!actionFor(key);
  }
  const title=target.querySelector('[class*="VibePlayerbarTimecodeContent_trackName"]');
  if(title&&next.title)title.title=next.title;
}
// Refresh the proxy buttons when the site swaps between its two player
// layouts. This also keeps play/pause in sync without waiting for polling.
let dockFrame=0;
const dockWatch=new MutationObserver(records=>{
  if(dockFrame||!prefs.enabled)return;
  for(const record of records){
    if(dock.contains(record.target))continue;
    if(record.target.closest?.(bar)||Array.from(record.addedNodes).some(n=>n.matches?.(bar)||n.querySelector?.(bar))){
      dockFrame=requestAnimationFrame(()=>{dockFrame=0;updateDock()});
      break;
    }
  }
});
dockWatch.observe(page.body,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-label','aria-pressed','disabled']});
function layoutRules(p,rule,hide,fade,ink){
  if(p.uiFont!=='system-ui')rule('main :is(h1,h2,h3,span,a,button,input),[class*="PlayerBarMobile_root"] :is(a,span)', 'font-family:'+p.uiFont+';');
  const meta=wave+' [class*="VibePage_meta__"]';
  const head=meta+' > [class*="VibePage_entityMeta__"]';
  const body=meta+' > [class*="VibePage_playerBlock"]';
  const root=body+' '+bar+':has(> [data-ymc-transport])';
  const art=root+' [class*="VibePage_albumCover"]';
  const rail=root+' [class*="VibePlayerBar_progress"]';
  const panelInk=tintedInk(p.text,[p.panel]);
  const onAccent=tintedInk('#111116',[p.accent]);
  const toolbar='[data-ymc-transport]';
  const large=p.homeLayout==='art';
  const extended=!p.waveWheel||!p.aiCards||!p.show_artist;
  const scale=p.scale/100;
  const size=p.show_cover?'clamp(54px,min('+(large?49:extended?42:34)+'vw,'+(large?extended?31:21:extended?23:16)+'dvh),244px)':'0px';
  const viewport='calc(100dvh / '+scale+' - 52px)';
  // The wheel floats above the bottom navigation. Keep the final line
  // of the recommendation above its raised thumbnails at any UI scale.
  const stacked=p.waveWheel&&p.aiCards;
  const available='calc('+ (stacked?69:75)+'dvh / '+scale+')';
  rule(meta+':has('+toolbar+')','display:flex;flex-direction:column;align-items:center;justify-content:center;box-sizing:border-box;width:100%;height:'+(p.waveWheel?'min('+available+','+viewport+')':viewport)+';min-height:0;padding:76px 16px 8px;gap:12px;--ymc-size:'+size+';');
  rule('html[data-ymc-compact-action] '+modal,'opacity:0;pointer-events:none;transition:none;');
  rule('html[data-ymc-compact-action] '+modal+' *','transition:none;');
  rule(meta+' > [class*="VibePage_context_mobile"]','position:absolute;top:20px;left:50%;transform:translateX(-50%);z-index:4;');
  rule(head,'flex:1 1 auto;width:100%;min-height:0;max-height:100%;');
  // Extend the site's own gesture surface over the album art. Its native
  // carousel is the only component with the real next and previous slides.
  if(p.show_cover){
    rule(head+'[class*="entityMeta_swipeable"]:has(~ [class*="VibePage_playerBlock"] [data-ymc-transport])','z-index:1;overflow:visible;');
    rule(head+'[class*="entityMeta_swipeable"]:has(~ [class*="VibePage_playerBlock"] [data-ymc-transport])::after','content:"";position:absolute;left:0;right:0;top:100%;height:calc(var(--ymc-size) + 12px);touch-action:pan-y;');
  }
  rule(head+' [class*="VibePage_vibeAnimation"]','pointer-events:none;');
  rule(head+' :is([class*="VibePage_textContainer"],[class*="VibePage_entityMetaBody"])','width:100%;height:100%;min-width:0;min-height:0;');
  rule(head+' [class*="VibeDynamicArtists_root"]','display:flex;align-items:center;justify-content:center;min-height:0;width:100%;height:100%;padding:0 6px;');
  rule(head+' [class*="VibePage_text"]','font-size:clamp(20px,min(7.5vw,4.1dvh),38px);line-height:1.12;word-break:normal;overflow-wrap:normal;hyphens:none;letter-spacing:-.03em;padding:0;text-wrap:balance;');
  rule(head+' [class*="VibeDynamicArtists_root"] > [class*="VibePage_text"]','display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;max-height:2.28em;overflow:hidden;');
  // The cut-out portrait is a sibling of the title. Give each a separate
  // vertical area so two lines of names stay readable on smaller phones.
  if(p.portrait&&p.show_artist){
    const hero=head+' [class*="VibePage_entityMetaBody"]:has([class*="VibeArtistCover_root"])';
    rule(hero+' [class*="VibePage_artistCover"]','position:absolute;inset:auto 0 0;width:100%;height:62%;pointer-events:none;');
    rule(hero+' [class*="VibeArtistCover_root"]','width:100%;height:100%;');
    rule(hero+' [class*="VibeArtistCover_cover"]','height:100%;max-height:100%;width:100%;object-fit:contain;object-position:center bottom;');
    rule(hero+' [class*="VibePage_textContainer"]','height:38%;position:absolute;inset:0 0 auto;z-index:1;');
    rule(hero+' [class*="VibePage_text"]','font-size:clamp(17px,min(6.6vw,3.2dvh),32px);');
  }
  rule(body+':has('+toolbar+')','flex:0 0 auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:0;height:auto;padding:0;margin:0;width:100%;max-width:480px;');
  rule(root,'box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;width:100%;height:auto;min-height:0;margin:0;padding:0;isolation:isolate;');
  rule(art,'order:0;position:relative;inset:auto;transform:none;translate:none;flex:none;margin:0;width:var(--ymc-size);height:var(--ymc-size);border-radius:'+p.radius+'px;overflow:hidden;box-shadow:0 12px 30px #0002;touch-action:pan-y;');
  rule(art+' :is([class*="AlbumCover_cover"],img)','width:100%;height:100%;border-radius:inherit;object-fit:cover;');
  rule(art+' [class*="AlbumCover_playButtonContainer"]','position:absolute;inset:0;width:100%;height:100%;background:'+rgbaColor(p.panel,.55)+';border-radius:inherit;');
  rule(art+' [class*="VibePlayerBar_playButton"] svg','width:36px;height:36px;');
  rule(art+' [class*="VibePlayerBar_playButton"]','width:100%;height:100%;border-radius:inherit;color:'+panelInk+';background:transparent;');
  rule(rail,'order:1;display:flex;position:relative;align-items:center;justify-content:center;flex:none;width:min(78vw,100%);height:52px;margin:0;touch-action:pan-y;');
  hide(rail+' > button');
  rule(rail+' [class*="TimecodeContent_root"]','display:flex;align-items:center;justify-content:center;width:100%;height:52px;min-width:0;overflow:hidden;touch-action:pan-y;user-select:none;transition:'+fade+';');
  rule(rail+' [class*="TimecodeContent_center"]','width:100%;padding:0 12px;box-sizing:border-box;justify-content:center;');
  rule(rail+' [class*="TimecodeContent_trackName"]','max-width:100%;margin:0;padding:0;');
  rule(rail+' [class*="trackNameText"]','color:'+panelInk+';');
  rule(rail+' input[type=range]','position:absolute;inset:auto 0 0;width:100%;margin:0;pointer-events:none;');
  rule(toolbar,'order:2;display:flex;align-items:center;justify-content:center;width:100%;gap:clamp(4px,2.4vw,14px);position:relative;z-index:2;');
  rule(toolbar+' button','display:grid;place-items:center;flex:0 1 48px;min-width:40px;height:48px;aspect-ratio:1;border:0;border-radius:50%;padding:0;background:'+rgbaColor(p.panel,p.buttonOpacity/100)+';color:'+panelInk+';transition:scale 120ms ease,'+fade+';touch-action:manipulation;cursor:pointer;');
  hide(toolbar+' button[hidden]');
  rule(toolbar+' button:disabled','opacity:.38;');
  rule(toolbar+' button[data-action=play]','flex:0 0 60px;height:60px;background:'+p.accent+';color:'+onAccent+';');
  rule(toolbar+' button:active','scale:.92;');
  rule(toolbar+' svg','width:24px;height:24px;fill:currentColor;pointer-events:none;');
  rule(toolbar+' button[data-action=play] svg','width:30px;height:30px;');
  rule(toolbar+' :is([data-action=like],[data-action=dislike]) svg','fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;');
  rule(toolbar+' button[aria-pressed=true] svg','fill:'+p.likedColor+';color:'+p.likedColor+';');
  if(p.aiCards)rule(body+' [class*="VibePage_words"]:not([data-ymc-year])','height:clamp(46px,7dvh,74px);max-height:74px;overflow:hidden;width:94%;margin:0;display:flex;align-items:center;justify-content:center;');
  rule(body+' [class*="VibePage_words"] [class*="WordsCard_root"]','max-width:100%;max-height:100%;color:'+ink+';');
  rule(body+' [class*="VibePage_words"]:empty','display:none;');
  if(!p.show_artist)rule(head+':not(:has([class*="VibeArtistCover_root"]))','flex:0 1 16px;');
  if(!p.show_title)rule(rail+','+rail+' [class*="TimecodeContent_root"]','height:32px;');
  if(!p.barBackdrop)rule('[class*="CommonLayout_compositePlayerBar"],[class*="CommonLayout_compositePlayerBar"]::before,[class*="CommonLayout_compositePlayerBar"]::after','background:transparent;box-shadow:none;backdrop-filter:none;');
  rule('[class*="PlayerBarMobile_root"]','user-select:none;backdrop-filter:'+(p.lightMode||!p.blur?'none':'blur('+p.blur+'px)')+';');
  rule('[class*="PlayerBarMobile_description"] :is(span,a,div)','color:'+panelInk+';');
  rule('[class*="FullscreenPlayerMobile_footerContainer"] button','min-width:44px;min-height:44px;');
  rule('[class*="FullscreenPlayerMobile_footerContainer"] button:not([aria-pressed=true])','color:'+panelInk+';');
  rule('[class*="SonataFullscreenControlsMobile_sonataButtons"] button:nth-child(2)','color:'+onAccent+';background-color:'+p.accent+';');
  rule('[class*="SonataFullscreenControlsMobile_sonataButtons"] button:nth-child(2) svg','color:'+onAccent+';');
  rule('[class*="PlayerBarMobile_infoCard"]','flex:1;min-width:0;');
  rule('[class*="PlayerBarMobile_infoButtons"] button','min-width:44px;min-height:44px;color:'+panelInk+';');
  rule('[class*="NavbarMobile_root"] :is(button,a,svg)','color:'+panelInk+';');
  rule('[class*="NavbarMobile_root"] :is(button,a)','box-sizing:border-box;min-height:44px;');
  rule('[class*="NavbarMobile_root"] li','min-width:0;');
  rule('[class*="NavbarMobile_root"] [aria-current=page] svg','color:'+tintedInk(p.accent,[p.panel])+';');
  rule(modal+' :is([class*="Meta_"],[class*="Timecode_root"],[class*="PlayingNow_"],[class*="FullscreenPlayerMobile_header"],button:not([aria-pressed=true]),[class*="ChangeTimecode_"])','color:'+ink+';');
  rule(modal+' :is([class*="Meta_"],[class*="PlayingNow_"]) :is(a,span)','color:inherit;');
  rule(modal+' :is([class*="playButton" i],'+playSelector+')','background-color:'+p.accent+';color:'+onAccent+';');
  rule(modal+' [class*="ChangeTimecode_root"]','touch-action:pan-y;');
  rule(':is([class*="BlockHeader_"],[class*="PageHeaderTitle_"],[class*="PageHeaderArtist_"],[class*="EntityMeta_"],[class*="PageHeaderBase_info"],[class*="Header_title"],[class*="HeaderTitle"],[class*="SearchPage_header"] input,h1,h2,h3)','color:'+ink+';');
  rule(':is([class*="BlockHeader_"],[class*="PageHeaderTitle_"],[class*="EntityMeta_"],[class*="PageHeaderBase_info"],h1,h2,h3) :is(span,a,svg)','color:inherit;');
  rule(':is([class*="PageHeaderBase_root"],[class*="PageHeaderArtist_root"],[class*="Header_root"]) button:not([aria-pressed=true])','color:'+ink+';');
  rule(playlist+' [class*="PageHeaderBase_root_withCover"]','grid-template-rows:min('+p.header+'px,72vw) auto;');
  rule(playlist+' [class*="PageHeaderBase_coverCell"]','width:min('+p.header+'px,72vw);height:min('+p.header+'px,72vw);max-height:none;aspect-ratio:1;');
  rule(playlist+' :is([class*="PageHeaderPlaylistCover_root"],[class*="PageHeaderPlaylistCover_coverImage"],[class*="PageHeaderPlaylistCover_coverButton"])','width:100%;height:100%;border-radius:'+p.playlistRadius+'px;overflow:hidden;');
  rule(playlist+' [class*="SearchPlaylistInput_root"]','color:'+ink+';min-height:44px;');
  rule(playlist+' [class*="SearchPlaylistInput_root"] input::placeholder','color:'+ink+';opacity:.76;');
  rule(playlist+' [class*="PlaylistFilter_root"]','min-height:44px;');
  rule(playlist+' [class*="PageHeaderCover_"]','border-radius:'+p.playlistRadius+'px;');
  rule(playlist+' [class*="PageHeaderBase_"] button:not([class*="coverButton"])','background-color:'+rgbaColor(p.panel,p.playlistButtons/100)+';color:'+panelInk+';');
  if(!p.search)hide(playlist+' :is([class*="SearchPlaylistInput_root"],[class*="SearchInput"],[class*="SearchField"],[class*="Search_root"])');
  if(!p.filters)hide(playlist+' :is([class*="Filters"],[class*="FilterCarousel"],[class*="Tags_root"])');
  // The search grid and the active search tab use separate site tokens.
  const search='[class*="SearchPage_root"]';
  rule(search+' :is([class*="ArtistCard_titleLink"],[class*="EntityCard_titleLink"],[class*="EntityMeta_text"],[class*="AlbumCard_titleLink"],[class*="PlaylistCard_titleLink"],[class*="ArtistCard_root"] [class*="_title_"])','color:'+ink+';');
  rule(search+' [class*="Tab_root"]','background-color:'+p.panel+';color:'+panelInk+';');
  rule(search+' [class*="Tab_root"] :is(span,div)','color:inherit;');
  rule(search+' :is([class*="SearchPage_tab_selected"],[class*="Tab_root"][aria-selected=true])','background-color:'+p.accent+';color:'+onAccent+';outline:0;');
  rule('[class*="PageHeaderArtist_controls"] button[class*="PageHeaderArtist_playControl"]:not([aria-pressed=true]),[class*="PageHeaderArtist_playControl"] svg','background-color:'+p.accent+';color:'+onAccent+';');
  rule('div:is([class*="ArtistCard_image"],[class*="PlayButtonWithCover_coverImage"])[data-ymc-cover]','position:relative;');
  rule('[data-ymc-cover]','overflow:hidden;');
  rule('[data-ymc-cover]::after','content:"";position:absolute;inset:0;background:var(--ymc-art) center/cover;border-radius:inherit;pointer-events:none;z-index:3;');
  if(innerHeight<600){
    // The wheel floats above the bottom navigation. Keep the final line
  // of the recommendation above its raised thumbnails at any UI scale.
  const stacked=p.waveWheel&&p.aiCards;
  const available='calc('+ (stacked?69:75)+'dvh / '+scale+')';
  rule(meta+':has('+toolbar+')','height:'+viewport+';padding-top:60px;--ymc-size:clamp(40px,15dvh,82px);gap:4px;');
    rule(root,'gap:5px;');
    hide(body+' [class*="VibePage_words"]');
  }
}
