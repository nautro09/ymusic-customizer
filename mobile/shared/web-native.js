// Host-initiated requests only. No account data, cookies or arbitrary selectors
// cross this boundary. The service remains the single playback queue.
const stationSelector='[class*="WheelMobile_slide__"]';
let coveredByHost=false;
const chromeStyle=page.createElement('style');
page.head.append(chromeStyle);
function nativeVisible(visible){
  coveredByHost=visible===true;
  chromeStyle.textContent=visible==='chrome'?
    '[class*="NavbarMobile_root"],[class*="PlayerBarMobile_root"]{visibility:hidden!important}':'';
  if(coveredByHost)stopMeter();
  else sync(true);
}
function stationList(){
  const root=page.querySelector('[class*="WheelMobile_root"]');
  if(!root)return [];
  const cards=[...root.querySelectorAll(stationSelector)];
  const size=cards.length/3;
  return Number.isInteger(size)&&cards.every((n,i)=>n.textContent===cards[i%size].textContent)
    ?cards.slice(size,size*2):cards.slice(0,40);
}
function nativeControls(scope){
  const button=selector=>scope.querySelector(selector);
  return {
    play:nativeControl(scope,'play'),next:nativeControl(scope,'next'),previous:nativeControl(scope,'previous'),
    like:nativeControl(scope,'like'),dislike:nativeControl(scope,'dislike')||
      button('button[aria-label="I don\'t like it" i]'),
    more:button('button[aria-label="Context menu" i],button[aria-label="Контекстное меню" i]'),
    queue:button(fullHeader+' button:is([aria-label*="queue" i],[aria-label*="очеред" i])'),
    repeat:button('button[aria-label*="repeat" i],button[aria-label*="повтор" i]'),
    sound:button('button[aria-label*="sound settings" i],button[aria-label*="настройки звука" i]'),
    cast:button('[class*="FullscreenPlayerMobile_castButton"]'),
    artist:button('a[href*="/artist/"]'),
    open:button('[class*="PlayerBarMobile_infoCard"],[class*="AlbumCover_cover__"],[class*="VibePage_albumCover"] img'),
    close:playerClose(scope)
  };
}
function nativeSnapshot(){
  if(isLyrics()||page.hidden)return null;
  const panel=page.querySelector(modal);
  const full=!!panel?.getClientRects().length;
  const route=full?'player':location.pathname==='/'?'home':location.pathname==='/collection'?'collection':
    location.pathname==='/search'?'search':'chrome';
  const library=route==='search'||route==='collection'?nativeLibrary(route):null;
  const screen=!full&&(route==='search'||route==='collection')&&!library?'chrome':route;
  const nav=page.querySelector('[class*="NavbarMobile_root"]');
  if(!full&&screen==='chrome'&&!nav)return null;
  const mini=page.querySelector('[class*="PlayerBarMobile_root"]');
  const scope=full?panel:screen==='home'?page.querySelector(wave+' '+bar):mini||page.createElement('div');
  if(!scope||screen==='home'&&!scope.getClientRects().length)return null;
  if([...page.querySelectorAll('[role=dialog],[role=menu],[aria-modal=true]')].some(n=>
    n!==panel&&!n.contains(panel)&&n.getClientRects().length&&n.getAttribute('aria-hidden')!=='true'))return null;
  if(full&&panel.querySelector('[class*="PlayQueue_root"]')?.getClientRects().length)return null;
  const controls=nativeControls(scope);
  if((screen==='home'||full)&&!controls.play||full&&!controls.close)return null;
  const data=metadata();
  if(!full){
    const name=scope.querySelector('[class*="VibePlayerbarTrackName_trackNameText"]');
    const prefix=name?.querySelector('[class*="VibePlayerbarMeta_artists"]')?.textContent;
    if(prefix){
      data.artist=prefix.replace(/\s*[—–-]\s*$/,'').trim();
      data.title=name.textContent.slice(prefix.length).trim();
    }
  }
  const image=n=>n?.currentSrc||n?.src||'';
  // WebView can expose a silent sub-second audio element during restoration.
  const candidate=media(),audio=candidate?.duration>=1?candidate:null,range=slider(),clock=clockForSong();
  if(!audio&&Number(range?.max)>1)data.duration=Math.round(Number(range.max));
  const playing=audio?!audio.paused:!!controls.play?.matches('[aria-label="Pause" i],[aria-label="Пауза" i],[data-test-id="PAUSE_BUTTON"]');
  const elapsed=audio?.currentTime??(range?range.valueAsNumber*(range.max==='1'?data.duration:1):
    clock?clock.value+(playing?(performance.now()-clock.at)/1000:0):0);
  const stations=screen!=='home'||prefs.enabled&&!prefs.waveWheel?[]:stationList().map((n,i)=>({
    id:i,label:(n.querySelector('[class*="WheelItem_title"]')?.textContent||n.textContent).trim().slice(0,70),
    image:image(n.querySelector('img'))
  }));
  const links=[...page.querySelectorAll('[class*="NavbarMobile_root"] a')];
  return {full,screen,path:location.pathname,library,hasMini:!!mini&&!!controls.play,title:data.title,artist:data.artist,duration:data.duration,elapsed,playing,
    cover:recordCover||image(scope.querySelector('[class*="coverWrapper"] img,[class*="VibePage_albumCover"] img,[class*="PlayerBarMobile_coverContainer"] img'))||session?.metadata?.artwork?.at(-1)?.src||'',
    avatar:image(page.querySelector('[class*="UserProfile_root"] img')),
    context:scope.querySelector('[class*="PlayingNow_title"]')?.textContent||page.querySelector('[class*="VibeResetButton_context"]')?.textContent||'',
    byTrack:/by track|по треку/i.test(scope.querySelector('[class*="PlayingNow_subTitle"]')?.textContent||''),
    liked:controls.like?.ariaPressed==='true',repeat:controls.repeat?.ariaPressed==='true',
    actions:Object.keys(controls).filter(k=>controls[k]&&!controls[k].disabled&&controls[k].ariaDisabled!=='true'&&
      (!prefs.enabled||prefs['show_'+k]!==false)),
    links:links.map(n=>n.pathname||location.pathname),canSeek:!!(audio||range||actionFor('seekto')),stations,
    theme:prefs.enabled?{accent:effective.accent,background:effective.background,text:effective.text,
      panel:effective.panel,likedColor:effective.likedColor,uiFont:prefs.uiFont,radius:prefs.radius}:null,
    motion:!reduced.matches&&(!prefs.enabled||!prefs.lightMode&&prefs.waveAnimation)};
}
function nativeCommand(key,value){
  if(['query','filter','itemOpen','itemMenu','itemPlay'].includes(key))return libraryCommand(key,value);
  if(key==='nav'){
    const link=[...page.querySelectorAll('[class*="NavbarMobile_root"] a')].find(n=>n.pathname===value);
    if(link){link.click();return true}
    return location.pathname===value;
  }
  if(key==='profile'){
    const profile=page.querySelector('[class*="UserProfile_root"] .UserID-Account');
    if(profile){profile.click();return true}
    return false;
  }
  const panel=page.querySelector(modal);
  const scope=panel?.getClientRects().length?panel:location.pathname==='/'?page.querySelector(wave+' '+bar):
    page.querySelector('[class*="PlayerBarMobile_root"]');
  if(!scope)return false;
  if(key==='seek'){seekTo(value);return true}
  if((key==='next'||key==='previous')&&!nativeControls(scope)[key]){
    return changeSong(scope,key);
  }
  if(key==='radio'){
    const menu=nativeControls(scope).more;
    if(!menu)return false;
    const title=metadata().title;
    const observer=new MutationObserver(()=>{
      if(!scope.isConnected||metadata().title!==title){observer.disconnect();return}
      const item=[...page.querySelectorAll('[role=menuitem]')].find(el=>
        el.getClientRects().length&&/^(My Vibe by track|Моя волна по треку)$/i.test(el.textContent.trim()));
      if(item){observer.disconnect();item.click()}
    });
    observer.observe(page.body,{childList:true,subtree:true});
    setTimeout(()=>observer.disconnect(),1200);
    menu.click();
    return true;
  }
  let el;
  if(key==='station')el=stationList()[value]?.querySelector('[class*="WheelItem_root"]');
  else el=nativeControls(scope)[key];
  if(!el?.click||el.disabled)return false;
  el.click();return true;
}
function nativeLines(data){
  const text=data.lyrics.slice(0,200000);
  const lines=data.format==='ttml'?parseLyricTtml(text):data.format==='plain'?
    text.split(/\r?\n/).map(text=>({text,start:-1})):parseLyricLrc(text);
  return lines.filter(r=>r.text.trim()).slice(0,600).map(r=>[r.start,r.text.slice(0,400)]);
}
