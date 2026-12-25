// Only ordinary, user-activated links reach the two native screens.
// The home shortcut and the settings row share the same guarded link.
const settingsEntry=page.createElement('a');
settingsEntry.href='ymc-mobile://settings';
const shortcut=page.createElement('a');
shortcut.href=settingsEntry.href;
shortcut.dataset.ymcHome='';
shortcut.setAttribute('aria-label','Customizer');
shortcut.title='Customizer';
shortcut.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/></svg>';
const mobileStyle=page.createElement('style');
mobileStyle.textContent=`
  [data-ymc-home]{position:relative;z-index:5;display:grid;place-items:center;flex:0 0 42px;height:42px;margin-block:-7px;
    color:var(--ymc-shortcut,#fff);background:rgba(80,80,85,.46);border-radius:50%;touch-action:manipulation;
    transition:scale .13s ease;pointer-events:auto}
  [data-ymc-home]:active{scale:.91}
  [data-ymc-home] ~ [class*="MainPageEntryPointButton_root"]{margin-inline-start:auto}
  [class*="FullscreenPlayerMobile_header"],[class*="FullscreenPlayerMobileContent_coverWrapper"],
  [class*="PlayerBarMobile_root"]{touch-action:pinch-zoom!important;user-select:none}
`;
page.head.append(mobileStyle);
function mountHome(){
  if(!shortcut.isConnected){
    const profile=page.querySelector('[class*="MainPage_actionsBar"] > [class*="UserProfile_root"]');
    if(profile)profile.after(shortcut);
  }
  mountWheel();
}
settingsEntry.dataset.ymcSettings='';
settingsEntry.textContent='Customizer';
settingsEntry.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;padding:8px 16px;box-sizing:border-box;font:inherit;font-weight:600;text-decoration:none;color:inherit;cursor:pointer;flex:none';
const chevron=node(settingsEntry,'span','ymc-arrow');
chevron.textContent='›';
chevron.style.cssText='font-size:23px;font-weight:400;opacity:.6';
chevron.setAttribute('aria-hidden','true');
const textEntry=page.createElement('a');
textEntry.href='ymc-mobile://lyrics';
textEntry.dataset.ymcWords='';
textEntry.setAttribute('aria-label','Текст трека');
textEntry.title='Текст трека';
textEntry.style.cssText='display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;flex:none;border-radius:50%;color:inherit;text-decoration:none';
const icon=page.createElementNS('http://www.w3.org/2000/svg','svg');
icon.setAttribute('width','22');icon.setAttribute('height','22');icon.setAttribute('viewBox','0 0 24 24');
const glyph=page.createElementNS(icon.namespaceURI,'path');
glyph.setAttribute('d','M3 5h10M8 5v13M5 18h6M15 10h6m-6 4h6m-6 4h6');
glyph.setAttribute('stroke','currentColor');glyph.setAttribute('stroke-width','2');
glyph.setAttribute('stroke-linecap','round');icon.append(glyph);textEntry.append(icon);
const lyricStatus=node(backdrop,'div','ymc-lyric-status');
lyricStatus.setAttribute('role','status');
lyricStatus.hidden=true;
lyricStatus.style.cssText='position:absolute;inset:40% 24px auto;text-align:center;color:var(--ink);font:600 18px system-ui';
const dismissWords=node(backdrop,'button','ymc-dismiss');
dismissWords.type='button';dismissWords.textContent='×';dismissWords.hidden=true;
dismissWords.setAttribute('aria-label','Закрыть текст');
dismissWords.style.cssText='position:absolute;top:10px;right:12px;border:0;border-radius:50%;width:44px;height:44px;font:26px system-ui;background:var(--panel);color:var(--ink);pointer-events:auto';
dismissWords.onclick=()=>closeWords();

const settingsRow=page.createElement('li');
settingsRow.style.cssText='display:block;list-style:none;padding:0;margin:0;border-bottom:1px solid rgba(128,128,128,.2)';
function settingsHost(){
  const path=/^\/(?:users\/[^/]+\/)?settings(?:\/|$)/i.test(location.pathname);
  const scope=page.querySelector('[data-test-id="SETTINGS_PAGE"],[data-test-id="SETTINGS_MODAL"],[class*="SettingsPage_root"],[class*="SettingsModal_root"],[class*="SettingsLayout_root"]');
  const label=Array.from(page.querySelectorAll('h1,h2,[role="heading"],[class*="Modal_title"]'))
    .find(n=>/^(настройки|settings)$/i.test(n.textContent.trim())&&n.getClientRects().length);
  const host=scope||label?.closest('main,[role=dialog],section')||
    (path?page.querySelector('main,[role=main],[class*="Content_main"]'):null);
  if(!host)return null;
  // The mobile scroll container extends underneath the fixed heading.
  const list=Array.from(host.querySelectorAll('ul,ol,[role=list]')).find(n=>
    !n.closest('nav,footer') && n.querySelector('[role=switch],input[type=checkbox],button'));
  return list||host.querySelector('[class*="SettingsPage_list"],[role=tabpanel],[class*="SettingsPage_content"],[class*="SettingsModal_content"]');
}
function mountMenu(){
  mountHome();
  const host=settingsHost();
  if(!host){settingsRow.remove();settingsEntry.remove()}
  else if(!host.contains(settingsEntry)){
    settingsRow.remove();
    const inList=host.matches('ul,ol,[role=list]');
    settingsEntry.style.padding=inList?'12px 0':'12px 16px';
    settingsEntry.style.minHeight='60px';
    settingsEntry.style.fontSize='16px';
    if(inList){settingsRow.append(settingsEntry);host.prepend(settingsRow)}
    else host.prepend(settingsEntry);
  }
  mountTextButton();
}
function mountTextButton(){
  if(!prefs.enabled){textEntry.remove();return}
  const expanded=page.querySelector(modal);
  const footer=expanded?.querySelector('[class*="FullscreenPlayerMobile_footerContainer"]');
  const native=(footer||expanded)?.querySelector('use[*|href*="#syncLyrics"],use[*|href*="#lyrics_"]')?.closest('button')||
    (footer||expanded)?.querySelector('button[aria-label*="текст" i],button[aria-label*="lyrics" i],button[data-test-id="LYRICS_BUTTON"]');
  const slot=native?.parentElement||footer;
  if(!slot){textEntry.remove();return}
  if(native){
    native.toggleAttribute('data-ymc-native-words',true);
    if(textEntry.nextElementSibling!==native)native.before(textEntry);
  }else if(textEntry.parentElement!==slot)slot.append(textEntry);
}
