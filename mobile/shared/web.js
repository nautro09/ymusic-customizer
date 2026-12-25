const localStyle=node(shadow,'style','style');
localStyle.textContent='*{box-sizing:border-box}[hidden]{display:none!important}#lyrics{pointer-events:auto;touch-action:pan-y}#source{font:12px system-ui}'+sceneCSS;
const wave=':is([class*="VibePage_root"],[data-test-id="VIBE_PAGE"])';
const player=':is([class*="PlayerBarDesktop_root"],[class*="PlayerBarMobile_root"],[data-test-id="PLAYERBAR_DESKTOP"],[class*="PlayerBarDesktopWithBackgroundProgressBar_root"])';
const bar=':is([class*="VibePlayerBar_root"],[data-test-id="VIBE_PLAYERBAR"])';
const modal=':is([class*="FullscreenPlayerDesktop_root"],[class*="FullscreenPlayerMobile_root"],[data-test-id="FULLSCREEN_PLAYER_MODAL"])';
const playlist=':is([class*="PlaylistPage_root"],[class*="PlaylistPage_content"])';
const titleSel='[class*="VibePlayerbarTrackName_trackNameText"],[data-test-id="VIBE_PLAYERBAR_TRACK_NAME"],[class*="Meta_title"]';
const artistSel='[class*="Meta_artists"],[class*="VibeDynamicArtists_root"],[data-test-id="VIBE_DYNAMIC_ARTISTS"]';
const controls={
  cover:'[class*="VibePage_albumCover"],[data-test-id="VIBE_PLAYERBAR_ALBUM_COVER"]',
  title:titleSel,artist:artistSel,
  previous:'[data-test-id="PREVIOUS_TRACK_BUTTON"],[data-test-id="PREV_TRACK_BUTTON"],[class*="button_backward"],button[aria-label*="Предыдущ" i]',
  next:'[data-test-id="NEXT_TRACK_BUTTON"],[class*="button_forward"],button[aria-label*="Следующ" i]',
  like:'[data-test-id="LIKE_BUTTON"],[class*="VibePlayerBar_likeButton"],button[aria-label="Мне нравится" i]',
  dislike:'[data-test-id="DISLIKE_BUTTON"],button[aria-label*="Не нравится" i]',
  more:'[data-test-id="VIBE_CONTEXT_MENU_BUTTON"],[data-test-id="VIBE_PLAYERBAR_MORE"],button[aria-label="Контекстное меню" i]'
};
const colorRegistration=page.createElement('style');
colorRegistration.textContent='@property --ymc-start{syntax:"<color>";inherits:true;initial-value:#14151f}'+
  '@property --ymc-end{syntax:"<color>";inherits:true;initial-value:#382742}';
page.head.append(colorRegistration);
const particleLayer=page.createElement('div');
particleLayer.style.cssText='all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483600;contain:strict';
const particleRoot=particleLayer.attachShadow({mode:'closed'});
const particleStyle=page.createElement('style');
particleStyle.textContent='canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}';
particleRoot.append(particleStyle);
function styleSite(p){
  shortcut.style.setProperty('--ymc-shortcut',p.enabled?p.text:'#fff');
  if(p.enabled&&mode==='fullscreen'&&p.particles!=='off'){
    if(canvas.parentNode!==particleRoot){particleRoot.append(canvas);page.body.append(particleLayer)}
  }else if(canvas.parentNode===particleRoot){
    scene.insertBefore(canvas,el('lyrics'));particleLayer.remove();
  }
  dismissWords.hidden=!isLyrics();
  layer.style.zIndex=isLyrics()?'2147483645':'-1';
  if(!p.enabled){
    page.documentElement.style.removeProperty('--ymc-start');
    page.documentElement.style.removeProperty('--ymc-end');
    sheet.textContent='';stopMeter();return;
  }
  const duration=p.lightMode||reduced.matches||!p.smartTheme?0:p.motion;
  const withCover=p.backdrop==='cover'&&cover;
  const gradient=withCover?'linear-gradient(var(--ymc-start),var(--ymc-end)),url("'+cover+'")':
    'linear-gradient(130deg,var(--ymc-start),var(--ymc-end))';
  const fade='background-color '+duration+'ms ease,color '+duration+'ms ease';
  const pageColors=page.documentElement.style;
  pageColors.setProperty('--ymc-start',rgbaColor(p.background,withCover ? .79:1));
  pageColors.setProperty('--ymc-end',rgbaColor(p.gradientEnd,withCover ? .82:1));
  scene.style.backgroundImage=gradient;

  canvas.hidden=!showSpectrum()&&(!isFull()||p.particles==='off');
  // Keep the spectrum above the bottom navigation. Rasterize just the strip.
  canvas.style.top=showSpectrum()?'auto':'0';
  canvas.style.height=showSpectrum()?'34%':'100%';
  canvas.style.bottom=showSpectrum()&&page.querySelector('[class*="NavbarMobile_root"]')?'48px':'0';
  if(!showSpectrum()&&!beatEnabled())stopMeter();
  let css='';
  const rule=(sel,props)=>{ css+=sel+'{'+props.replace(/;(?!base64,)/g,'!important;')+'}\n' };
  const hide=sel=>rule(sel,'display:none;');
  // A playlist can be hundreds of thousands of pixels tall. Paint its backdrop
  // on the fixed viewport layer instead of stretching it across the whole list.

  rule('html','transition:--ymc-start '+duration+'ms ease,--ymc-end '+duration+'ms ease;');
  rule('html body','isolation:isolate;background:transparent;color:'+p.text+';');
  rule('[class*="VirtualScroll_root"],[class*="VirtualScroll_scroller"]','overflow-anchor:none;');
  rule('html,body','--ym-background-color-primary-enabled-basic:'+p.background+';--ym-controls-color-primary-text-enabled:'+p.text+';--ym-controls-color-primary-default-enabled:'+p.accent+';');
  rule(':is([class*="CommonLayout_root"],[class*="DefaultLayout_root"],[class*="Content_root"],[class*="Content_main"],[class*="MainPage_root"],[class*="VibePage_bigCardPanelBackground"],'+wave+')','background:transparent;');
  // Keep the virtualizer's scroll offsets and viewport in the same CSS pixels.
  if(p.scale!==100)rule(wave+',[class*="NavbarMobile_root"],'+player,'zoom:'+p.scale/100+';');
  rule(wave+' :is([class*="VibePage_text"],'+artistSel+','+titleSel+'),'+player+' :is('+titleSel+','+artistSel+'),[role="tooltip"]','color:'+p.text+';');
  rule('[role="tooltip"]','background-color:'+p.background+';');
  // Target the list item, so hiding a link also releases its space.
  const navigation=':is([class*="NavbarMobile_root"],nav[aria-label="Главное меню"])';
  const order=p.dockOrder.split(',');
  const routes={search:'/search',wave:'/',music:'/landing/main',concerts:'/concerts',books:'/non-music',collection:'/collection'};
  for(const key of dockKeys){
    const sel=navigation+' li:has(:is(use[*|href*="#navigation'+tabs[key][1]+'_"],a[href="'+routes[key]+'"]))';
    if(!p['dock_'+key])hide(sel);
    else if(p.dockOrder!==DEFAULT.dockOrder)rule(sel,'order:'+order.indexOf(key)+';');
  }
  if(dockKeys.some(k=>!p['dock_'+k])){
    rule(navigation+' :is(ol,ul)','display:flex;justify-content:space-evenly;');
    rule(navigation+' li','flex:1 1 0;min-width:0;');
  }
  if(!p.aiCards)hide('[class*="VibePage_words"],[data-test-id="WORDS_CARD_FULLSCREEN_MESSAGE"],'+wave+' [class*="WordsCard_root"]');
  if(!p.yearReview)hide('[class*="MainPage_actionsBar"] [class*="MainPageEntryPointButton_root"],[class*="VibePage_words"]:has([href*="year" i]),[data-ymc-year],[data-test-id="YEAR_RESULTS_BUTTON"]');
  if(!p.waveWheel)hide('[class*="VibePage_wheel"],[class*="WheelMobile_root"],[data-test-id="WHEEL_MOBILE"],[data-test-id="WHEEL_DESKTOP"]');
  const animation=':is([class*="VibePage_vibeAnimation"],[class*="VibeWidgetAnimation_root"],[class*="VibeBlock_vibeAnimation"])';
  if(!p.waveAnimation||p.patternNativeOpacity===0||p.lightMode)hide(animation);
  else rule(animation,'opacity:'+p.patternNativeOpacity/100+';');
  // Fit the site's dynamically sized heading, including two-artist names.
  const hero=wave+' [class*="VibeDynamicArtists_root"]';
  rule(hero,'max-width:100%;min-width:0;text-align:center;');
  rule(hero+' [class*="VibePage_text"]','font-size:min(var(--dynamic-font-size,40px),clamp(24px,min(9.6vw,5.4dvh),44px));line-height:1.08;letter-spacing:-.035em;text-wrap:balance;overflow-wrap:anywhere;max-width:100%;padding-block:.06em;transition:'+fade+';');
  rule(wave+' [class*="VibePage_entityMetaBody"]','max-width:100%;min-width:0;');
  rule(wave+' [class*="VibePage_playerBlock"]','width:100%;max-width:440px;margin-inline:auto;min-width:0;');
  rule(bar,'max-width:100%;min-width:0;');
  rule(bar+' [class*="VibePlayerbarTimecodeContent_center"]','min-width:0;overflow:hidden;');
  rule(wave+' [class*="VibePage_albumCover"] img','border-radius:clamp(12px,4vw,20px);object-fit:cover;');
  rule(wave+' [class*="VibePage_albumCover"]:not(:has(button))','width:clamp(76px,min(29vw,15dvh),124px);height:auto;aspect-ratio:1;');
  rule(wave+' [class*="VibePageFreemiumBlock_description"]','font-size:clamp(12px,1.8dvh,15px);line-height:1.35;max-width:32em;text-wrap:balance;');
  rule(wave+' [class*="VibePageFreemiumBlock_button"]','font-size:15px;min-height:44px;');
  rule('[class*="NavbarMobile_root"],'+player+','+bar+' [class*="TimecodeContent_root"]','transition:'+fade+';');
  rule('[class*="SearchPage_header"] input','color:'+p.text+';caret-color:'+p.text+';');
  rule('[class*="SearchPage_header"] input::placeholder','color:'+p.text+';opacity:.76;');
  rule('[class*="SearchPage_header"] [class*="placeholder" i]','color:'+p.text+';opacity:.76;');
  const cards=':is([class*="CommonTrack_root"],[data-test-id="TRACK_CONTAINER"],[class*="SearchPage_content"])';
  const ink=tintedInk(p.text,[p.background,p.gradientEnd]);
  rule(cards+' :is([class*="Meta_title"],[data-test-id="TRACK_TITLE"],[class*="Meta_artists"],[class*="Meta_album"],[class*="BlockHeader_title"],[class*="HorizontalCard_title"],[class*="HorizontalCard_subtitle"],[class*="CardTitle"],[class*="CardArtist"],[class*="CardSubtitle"])','color:'+ink+';transition:'+fade+';');
  rule(cards+' :is([class*="Meta_title"],[class*="Meta_artists"],[data-test-id="TRACK_TITLE"]) :is(span,a)','color:inherit;');
  rule(player+' :is([class*="Meta_"],button,button svg,[data-test-id="TRACK_TITLE"])','color:'+tintedInk(p.text,[p.panel])+';');
  const trackName='[class*="VibePlayerbarTimecodeContent_trackName"]';
  rule(trackName,'overflow:hidden;min-width:0;max-width:100%;');
  if(!p.scrollTitle||p.lightMode||reduced.matches){
    const marquee='[class*="VibePlayerbarTrackName_scrollingTrackName"]';
    rule(marquee+','+marquee+' *','animation:none;transition:none;transform:none;translate:none;');
    rule(marquee,'display:flex;align-items:center;justify-content:center;max-width:100%;width:100%;overflow:hidden;mask-image:none;');
    rule(marquee+' :is(.rfm-marquee-container,.rfm-marquee,.rfm-initial-child-container,.rfm-child)','min-width:0;width:100%;max-width:100%;flex:0 1 100%;padding:0;margin:0;overflow:hidden;mask-image:none;');
    // Keep the site's invisible width probe intact. Only format the live marquee child.
    rule(marquee+' .rfm-child > *','display:block;width:100%;max-width:100%;white-space:normal;overflow-wrap:anywhere;overflow:hidden;text-overflow:ellipsis;text-align:center;padding:0;margin:0;font-size:14px;line-height:17px;max-height:34px;');
    hide(marquee+' .rfm-marquee ~ .rfm-marquee,'+marquee+' .rfm-child ~ .rfm-child,'+marquee+' [class*="trackNameText"] ~ [class*="trackNameText"]');
  }
  const context='[class*="VibePage_context_mobile"]';
  rule(context,'max-width:calc(100% - 104px);');
  if(p.yearReview)rule('body:has([class*="MainPage_actionsBar"] [class*="MainPageEntryPointButton_root"]) '+context,'max-width:calc(100% - 112px);translate:24px 0;');
  rule(context+' [class*="VibeResetButton_context"]','overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:'+p.text+';');
  rule(context+' [class*="VibeResetButton_button"]','max-width:100%;padding-inline:10px;');
  rule(context+' [class*="VibeResetButton_context"]','font-size:15px;');
  rule(context+' button','background-color:'+rgbaColor(p.panel,0.86)+';color:'+p.text+';');
  if(p.contrast){
    rule(wave+' [class*="VibePageFreemiumBlock_description"]','color:'+p.text+';');
    rule(wave+' [class*="VibePageFreemiumBlock_button"]','color:'+tintedInk(p.background,[p.accent])+';');
    rule(navigation+' [aria-current=page]','color:'+tintedInk(p.accent,[p.panel])+';');
  }
  rule(wave+' [class*="WordsCard_content"]','color:'+p.text+';');
  rule(wave+' [class*="WordsCard_content"] > *','color:inherit;');
  rule('[class*="SettingsPage_root"] :is(h1,h2,h3,label,[class*="title" i]),[class*="SettingsModal_root"] :is(h1,h2,h3,label,[class*="title" i])','color:'+p.text+';');
  rule('[class*="PlayerBarMobile_root"]','overflow:hidden;clip-path:inset(0 round '+p.radius+'px);');
  rule(wave+' [class*="VibePage_meta__"]','touch-action:pan-y pinch-zoom;');
  rule(wave+' [class*="VibePage_meta__"] img','-webkit-user-drag:none;user-select:none;');
  rule(player+','+bar+' [class*="TimecodeContent_root"]','background-color:'+rgbaColor(p.panel,p.opacity/100)+';border-radius:'+p.radius+'px;backdrop-filter:'+(p.lightMode||!p.blur?'none':'blur('+p.blur+'px)')+';');
  rule('[class*="PlayerBarMobile_root"]','backdrop-filter:none;');
  rule(bar+' button:is([class*="VibePlayerBar_button"],[class*="VibePlayerBar_playButton"],[data-test-id$="_BUTTON"])' ,'background-color:'+rgbaColor(p.panel,p.buttonOpacity/100)+';color:'+p.text+';transition-duration:'+p.motion+'ms;');
  rule(bar+' [class*="VibePlayerBar_playButton__"]','background-color:'+rgbaColor(p.accent,p.buttonOpacity/100)+';color:'+tintedInk(p.background,[p.accent])+';');
  rule(':is('+bar+','+player+') :is('+controls.like+')[aria-pressed=true]','color:'+p.likedColor+';');
  rule(':is([class*="NavbarDesktop_root"],[class*="NavbarMobile_root"],[class*="Navbar_root"],[class*="Sidebar_root"])','background-color:'+rgbaColor(p.panel,p.navOpacity/100)+';');
  rule(modal,'background:'+gradient+' center/cover;transition-duration:'+p.transition+'ms;');
  rule(modal+' [data-ymc-words] + button[data-ymc-native-words]','display:none;');
  const footer=modal+' [class*="FullscreenPlayerMobile_footerContainer"]';
  rule(footer,'display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);align-items:center;justify-items:center;gap:0;width:calc(100% - 48px);max-width:420px;margin-inline:auto;min-height:52px;border-radius:28px;background-color:'+rgbaColor(p.panel,p.controls/100)+';color:'+tintedInk(p.text,[p.panel])+';');
  rule(footer+' button:not(:disabled,[aria-pressed=true])','color:inherit;');
  rule(footer+' [data-ymc-words]:active','background-color:'+rgbaColor(p.text,.13)+';');
  rule(':is('+modal+','+player+','+bar+') input[type=range]','accent-color:'+p.progress+';height:'+p.progressHeight+'px;');
  rule(playlist+' [class*="Header_cover"]','max-height:'+p.header+'px;border-radius:'+p.playlistRadius+'px;');
  rule(playlist+' [class*="Header"] button','background-color:'+rgbaColor(p.panel,p.playlistButtons/100)+';');
  if(!p.filters)hide(playlist+' [class*="filter" i]');
  if(!p.search)hide(playlist+' [class*="search" i]');
  if(!p.notifications)hide('[data-test-id="NOTIFICATIONS_BUTTON"],[class*="NotificationBadge_root"]');
  if(!p.hints)hide('[role="tooltip"]');
  const portrait=':is([class*="VibeArtistCover_root"],[data-test-id="VIBE_ARTIST_COVER"])';
  if(!p.portrait)hide(portrait);
  else if(!p.lightMode&&p.portraitEffect!=='off'){
    rule(portrait+' img','filter:drop-shadow(0 0 14px '+p.accent+');');
    if(p.portraitEffect==='pulse'&&!reduced.matches)
      css+='@keyframes ymcPulse{50%{scale:1.04}}'+portrait+' img{animation:ymcPulse 3s ease-in-out infinite}';
  }
  for(const [key,sel] of Object.entries(controls))if(!p['show_'+key])hide(wave+' :is('+sel+')');
  layoutRules(p,rule,hide,fade,ink);
  if(sheet.textContent!==css)sheet.textContent=css;
  if(p.patternScope==='wave'&&!page.querySelector(wave))surface.hidden=true;
}
function media(){
  if(playingElement&&!playingElement.muted&&!playingElement.ended&&Number.isFinite(playingElement.duration)&&!playingElement.paused)return playingElement;
  const nodes=[...page.querySelectorAll('audio,video:not([muted])')].filter(n=>!n.muted&&Number.isFinite(n.duration));
  return nodes.find(n=>!n.paused)||nodes[0]||
    (playingElement&&!playingElement.ended&&!playingElement.muted&&Number.isFinite(playingElement.duration)?playingElement:null);
}
function slider(){
  const timeline=' input[type=range]:is([class*="ChangeTimecode_slider"],[class*="slider" i],[aria-label*="time code" i])';
  return page.querySelector(modal+timeline)||page.querySelector('[data-test-id="VIBE_PLAYERBAR_TIMECODE_SLIDER"] input,'+player+timeline+','+bar+' input[type=range]');
}
// Some players keep audio off-DOM. Observe position updates without touching the stream.
let position=null;
const session=navigator.mediaSession;
if(typeof session?.setPositionState==='function'){
  const send=session.setPositionState.bind(session);
  try{
    session.setPositionState=function(state){
      const result=send(state);
      position=state?.duration>0?{title:session.metadata?.title,artist:session.metadata?.artist,
        duration:state.duration,value:state.position||0,rate:state.playbackRate??1,at:performance.now()}:null;
      return result;
    };
  }catch{ /* Read-only MediaSession, use the timeline. */ }
}
function clockForSong(){
  return position&&position.title&&position.title===session?.metadata?.title&&
    position.artist===session?.metadata?.artist?position:null;
}
let anchor=null;
function currentTime(now){
  if(sound&&Number.isFinite(sound.duration))return sound.currentTime;
  const clock=clockForSong();
  const raw=timeRange?.valueAsNumber;
  const sliderTime=timeRange?.max==='1'?raw*(clock?.duration||track.duration||0):raw;
  if(clock){
    const time=clock.value+(session.playbackState==='playing'?Math.max(0,now-clock.at)*clock.rate/1000:0);
    if(!Number.isFinite(sliderTime)||Math.abs(time-sliderTime)<1.5)return clamp(time,0,clock.duration);
  }
  if(!Number.isFinite(sliderTime))return 0;
  // Mobile timecode inputs may update only once per second.
  if(!anchor||anchor.range!==timeRange||anchor.value!==sliderTime||!running){
    anchor={range:timeRange,value:sliderTime,at:now};
  }
  return sliderTime+(running?clamp((now-anchor.at)/1000,0,.98):0);
}
function metadata(){
  const meta=navigator.mediaSession?.metadata;
  const box=page.querySelector(modal+' :is('+titleSel+')')?.closest(modal)||page.querySelector(player+' :is('+titleSel+')')?.closest(player)||page.querySelector(wave)||page.querySelector(bar);
  const raw=(meta?.title||box?.querySelector(titleSel)?.textContent||'').trim().slice(0,250);
  const title=raw.replace(/\s+[(\[]?prod\.?\s+by\s+.+$/i,'').trim()||raw;
  const artist=(meta?.artist||box?.querySelector(artistSel)?.textContent||'').trim().slice(0,250);
  const link=box?.querySelector('a[href*="/track/"]');
  const trackId=recordId||link?.pathname.match(/\/track\/(\d+)/)?.[1]||'';
  const audio=media(), s=slider();
  const duration=Math.round((audio?.duration>=1?audio.duration:0)||clockForSong()?.duration||(+s?.max>1?+s.max:0));
  return {title,artist,trackId,id:JSON.stringify([trackId,title,artist]),duration:duration>86400?0:duration};
}
function emit(type,data){
  if(type==='theme')styleSite(data);
  if(type==='seek'&&track.id===metadata().id)seekTo(data.seconds);
}
let art='',frame=0,waveVisible=false,lastSong='',artTimer=0,candidate='';
async function sampleArtwork(url){
  art=url;
  const img=new Image();
  img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';
  try {
    const src=new URL(url,location.href);
    if(src.href!==recordCover&&(src.protocol!=='https:'||!/(^|\.)(yandex\.net|yandex\.ru|yastatic\.net)$/.test(src.hostname)))throw Error('artwork origin');
    img.src=src.href;
    await img.decode();
    if(candidate!==url||art!==url){if(art===url)art='';return}
    const c=page.createElement('canvas');
    c.width=c.height=48;
    const ctx=c.getContext('2d');
    ctx.drawImage(img,0,0,48,48);
    sample=extractCoverColors(ctx.getImageData(0,0,48,48).data,48,48);
    cover=c.toDataURL();paint();
  } catch {
    // Keep the last decoded palette on transient cover errors.
  }
}
function siteMode(){
  return page.querySelector(modal)?.getClientRects().length?'fullscreen':page.querySelector(playlist)?'playlist':'home';
}
function sync(force=false){
  if(page.hidden){stopMeter();return}
  if((gesture||pull?.active||wheelMoving||listScrolling||compactPending)&&!force)return;
  mountMenu();
  if(!prefs.enabled)return;
  updateDock();
  refreshCover();
  if(!prefs.yearReview){
    const card=page.querySelector('[class*="VibePage_words"]');
    if(card)card.toggleAttribute('data-ymc-year',/итог[а-я]*.{0,30}(?:года|20[0-9]{2})|год в музыке/i.test(card.textContent));
  }
  const inWave=!!page.querySelector(wave);
  let url='';
  if(prefs.smartTheme||prefs.backdrop==='cover'){
    url=recordCover||navigator.mediaSession?.metadata?.artwork?.at(-1)?.src;
    if(!url){
      const image=page.querySelector(player+' img,'+wave+' :is('+controls.cover+') img,'+bar+' img');
      url=image?.currentSrc||image?.src||'';
    }
  }
  if(isLyrics()&&track.id!==metadata().id){
    setRows({});
    if(following){
      track=metadata();el('ymc-lyric-status').hidden=false;
      el('ymc-lyric-status').textContent='Ищу текст…';
    }else mode=siteMode();
    force=true;
  }
  else if(!isLyrics()){
    const next=siteMode();
    if(mode!==next){mode=next;force=true}
  }
  // During a skip the media session can temporarily publish an empty cover
  // or a placeholder. Commit only the latest successfully decoded artwork.
  if(url!==candidate){
    candidate=url;clearTimeout(artTimer);
    if(url&&url!==art)artTimer=setTimeout(()=>sampleArtwork(url),105);
  }
  const song=session?.metadata;
  const identity=song?.title?[song.title,song.artist].join(' / '):'';
  if(identity&&identity!==lastSong){
    if(lastSong&&!inWave&&!reduced.matches&&!prefs.lightMode&&prefs.motion&&!gesture){
      for(const item of page.querySelectorAll(wave+' [class*="VibePage_entityMetaBody"],'+modal+' [class*="Meta_title"],'+player+' [class*="Meta_title"]')){
        item.animate([{translate:'0 3px'},{translate:'0 0'}],
          {duration:prefs.motion,easing:'cubic-bezier(.2,.7,.25,1)'});
      }
    }
    lastSong=identity;anchor=null;
  }
  if(waveVisible!==inWave){waveVisible=inWave;force=true}
  if(force)paint();
  else if(wantsFrames())schedule();
}
let sound,timeRange,running=false;
function showSpectrum(){
  return waveVisible&&!isFull()&&!isPlaylist()&&prefs.spectrum!=='off';
}
function beatEnabled(){
  return !prefs.lightMode&&!reduced.matches&&(!surface.hidden&&prefs.patternBeatEffect!=='off'||
    isFull()&&prefs.particles!=='off'&&prefs.pulse>0);
}
function wantsFrames(){
  return !coveredByHost&&prefs.enabled&&!page.hidden&&(isLyrics()||isFull()&&prefs.particles!=='off'||showSpectrum()||beatEnabled());
}
function schedule(){
  if(!wantsFrames())return;
  sound=media();
  timeRange=slider();
  running=sound?!sound.paused:session?.playbackState==='playing'||!!page.querySelector(
    ':is('+modal+','+player+','+bar+') button:is([aria-label="Пауза"],[aria-label="Pause" i],[data-test-id="PAUSE_BUTTON"])');
  if(!frame)frame=requestAnimationFrame(tick);
}
function tick(now){
  frame=0;
  if(!wantsFrames())return;
  const home=showSpectrum();
  if(gesture||pull?.active||wheelMoving||listScrolling)return;
  if(now-lastTime<(prefs.lightMode?60:home?32:16)&&running){
    frame=requestAnimationFrame(tick);return;
  }
  const seconds=currentTime(now);
  if(home||beatEnabled()){
    const bass=spectrum(seconds,running&&!reduced.matches);
    draw(now,seconds,bass,home?levels:undefined);
  }else draw(now,seconds,0);
  if(running&&((home||beatEnabled()||prefs.particles!=='off')&&!reduced.matches||isLyrics()&&!rows[0]?.plain)){
    frame=requestAnimationFrame(tick);
  }
}
let following=false,requestedId='';
function closeWords(){
  following=false;
  requestedId='';
  el('ymc-lyric-status').hidden=true;
  if(!isLyrics())return false;
  mode=siteMode();setRows({});paint();return true;
}
mode='home';
window.__ymcMobile=Object.freeze({
  metadata,closeWords,navigateBack,setOriginals,nativeSnapshot,nativeCommand,nativeLines,nativeVisible,
  followingWords(){
    if(!following||!prefs.enabled)return false;
    const next=metadata();
    return next.title&&next.artist&&next.id!==requestedId?'next':true;
  },
  loadingWords(id){
    if(!prefs.enabled||metadata().id!==id)return false;
    following=true;requestedId=id;
    track=metadata();
    setRows({});mode='lyrics';paint();
    el('ymc-lyric-status').hidden=false;
    el('ymc-lyric-status').textContent='Ищу текст…';
    return true;
  },
  finishWords(id,result){
    if(!following||requestedId!==id||metadata().id!==id)return false;

    el('ymc-lyric-status').hidden=true;
    if(result?.lyrics&&this.words(id,result)&&rows.length)return true;
    if(!prefs.empty){closeWords();return false}
    el('ymc-lyric-status').hidden=false;
    el('ymc-lyric-status').textContent='Текст пока недоступен';
    return false;
  },
  settings(input){prefs=normalize(input);if(!prefs.enabled){closeWords();mode='home';mountMenu();updateDock();paint()}else sync(true);return true},
  words(id,result){
    if(!prefs.enabled||!id||id!==metadata().id)return false;
    sync();track={...metadata(),...result};
    setRows(track);
    if(!media()&&!clockForSong()&&!(+slider()?.max>0)&&track.format!=='plain'){
      setRows({format:'plain',lyrics:rows.map(r=>r.text).join('\n')});
    }
    if(!rows.length&&!prefs.empty)return false;
    mode='lyrics';paint();return true;
  },
  pause(){const a=media();if(a)a.pause();else page.querySelector('button[aria-label="Пауза" i],button[aria-label="Pause" i],button[data-test-id="PAUSE_BUTTON"]')?.click()}
});
page.addEventListener('play',()=>{sound=media();schedule()},true);
page.addEventListener('seeked',schedule,true);
page.addEventListener('visibilitychange',()=>sync(true));
let resizeTimer;
window.addEventListener('resize',()=>{
  clearTimeout(resizeTimer);
  resizeTimer=setTimeout(()=>{rendered=-2;sync();schedule()},120);
});
// Mobile lists use window scrolling and recycle rows. Recheck the virtual
// viewport once after a fling if the mounted items leave a hole on screen.
let listScrolling=false,settleTimer;
page.addEventListener('scroll',event=>{
  if(!prefs.enabled||isFull()||waveVisible||!event.isTrusted)return;
  listScrolling=true;
  clearTimeout(settleTimer);
  const target=event.target;
  settleTimer=setTimeout(()=>{
    listScrolling=false;
    if(!prefs.enabled||isFull()||page.hidden)return;
    const root=page.querySelector('[class*="VirtualScroll_root"]');
    if(!root)return;
    const list=root.querySelector('[class*="PlaylistPage_content"],[data-testid="virtuoso-item-list"]');
    if(!list)return;
    const rect=list.getBoundingClientRect();
    const top=Math.max(innerHeight*.23,rect.top),bottom=Math.min(innerHeight*.79,rect.bottom);
    if(bottom-top<140)return;
    const items=list.querySelectorAll('[class*="CommonTrack_root"],[data-test-id="TRACK_CONTAINER"]');
    if(items.length){
      const start=items[0].getBoundingClientRect().top;
      const end=items[items.length-1].getBoundingClientRect().bottom;
      if(start<=top+84&&end>=bottom-84)return;
    }
    window.dispatchEvent(new Event('resize'));
    target.dispatchEvent(new Event('scroll',{bubbles:target===page}));
  },115);
},{passive:true,capture:true});
wirePlayerPull();
wireSwipe();
let songTimer;
function queueSongSync(){
  clearTimeout(songTimer);
  songTimer=setTimeout(()=>sync(),65);
}
page.addEventListener('playing',queueSongSync,true);
page.addEventListener('loadedmetadata',queueSongSync,true);
// Coalesce portal and route changes. Avoid rescanning long lists every 500ms
// when the theme is disabled. A slow fallback catches delayed Swiper init.
let menuTimer=0;
new MutationObserver(records=>{
  if(menuTimer||page.hidden||wheelMoving||pull?.active||listScrolling||gesture)return;
  for(const record of records){
    if(!record.addedNodes.length&&!record.removedNodes.length)continue;
    if(record.target.closest?.('[data-ymc-wheel],[data-ymc-transport]'))continue;
    if(![...record.addedNodes,...record.removedNodes].some(n=>n.nodeType===1&&
      (n.matches('main,[role=dialog],[class*="MainPage_"],[class*="Settings"],[class*="WheelMobile_root"],[class*="FullscreenPlayerMobile_"]')||
       n.querySelector('[class*="MainPage_actionsBar"],[class*="SettingsPage"],[class*="WheelMobile_root"],[class*="FullscreenPlayerMobile_footerContainer"]'))))continue;
    menuTimer=setTimeout(()=>{menuTimer=0;sync()},65);
    break;
  }
}).observe(page.body,{childList:true,subtree:true});
function poll(){
  setTimeout(poll,prefs.enabled?750:1800);
  sync();
}
setTimeout(poll,500);
