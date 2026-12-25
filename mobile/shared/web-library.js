// The service owns search, recommendations and collection contents. IDs are
// scoped to the current document and validated against the current card.
const libraryCards='[class*="CommonTrack_root__"],[data-test-id="TRACK_CONTAINER"],[class*="EntityCard_root__"],[class*="ArtistCard_root__"],[class*="AlbumCard_root__"],[class*="PlaylistCard_root__"]';
const libraryTokens=new Map();
const libraryIds=new WeakMap();
let nextLibraryId=0;
const libraryText=(node,selector)=>node.querySelector(selector)?.textContent.trim()||'';
function libraryCard(node){
  const track=node.querySelector('[class*="Meta_title__"]:not([class*="EntityMeta_title"])');
  const link=node.querySelector('a[href*="/artist/"],a[href*="/album/"],a[href*="/playlists/"],a[href*="/playlist/"]');
  const title=track?.textContent.trim()||libraryText(node,'[class*="_titleLink__"],[class*="EntityMeta_title__"]')||link?.textContent.trim();
  if(!title)return null;
  const kind=track?'track':link?.pathname.includes('/artist/')?'artist':link?.pathname.includes('/album/')?'album':link?.pathname.includes('/playlist')?'playlist':'other';
  const subtitle=track?libraryText(node,'[class*="Meta_artists__"]'):libraryText(node,'[class*="EntityMeta_subtitle__"],[class*="_description__"]');
  const identity=JSON.stringify([title,subtitle,kind,link?.pathname]);
  const earlier=libraryIds.get(node);
  const id=earlier?.identity===identity?earlier.id:String(++nextLibraryId);
  libraryIds.set(node,{id,identity});
  libraryTokens.set(id,{node,identity});
  return {id,title,subtitle,kind,image:node.querySelector('img')?.currentSrc||node.querySelector('img')?.src||'',
    menu:!!node.querySelector('button[aria-label="Context menu" i],button[aria-label="Контекстное меню" i]'),
    playable:!!node.querySelector('[class*="PlayButtonWithCover_root"],[class*="PlayButtonWithCover_cover"]'),
    link:!!link};
}
function nativeLibrary(route){
  const search=route==='search';
  const root=page.querySelector(search?'[class*="SearchPage_root__"]':'[class*="CollectionPage_root__"]');
  if(!root)return null;
  const input=search?root.querySelector('input[type=search]'):null;
  if(search&&!input)return null;
  libraryTokens.clear();
  const seen=new Set(),items=[];
  for(const node of root.querySelectorAll(libraryCards)){
    if(node.parentElement.closest(libraryCards))continue;
    const data=libraryCard(node);
    if(!data)continue;
    const key=JSON.stringify([data.title,data.subtitle,data.kind]);
    if(seen.has(key))continue;
    seen.add(key);items.push(data);
    if(items.length>=120)break;
  }
  const sections=search?[]:[...root.querySelectorAll('[class*="BlockHeader_root__"]')].map(node=>{
    const link=node.querySelector('a[href]');
    if(!link)return null;
    const id=String(++nextLibraryId);
    // Keep the ID stable when the same header is sampled repeatedly.
    const identity=link.pathname;
    const prior=libraryIds.get(node);
    const token=prior?.identity===identity?prior.id:id;
    libraryIds.set(node,{id:token,identity});
    libraryTokens.set(token,{node,identity,section:true});
    return {id:token,title:link.textContent.trim(),subtitle:libraryText(node,'[class*="BlockHeader_description__"]'),
      image:node.querySelector('img')?.src||'',kind:'section',link:true};
  }).filter(Boolean);
  const tabs=search?[...root.querySelectorAll('[role=tab]')].map(n=>({label:n.textContent.trim(),selected:n.getAttribute('aria-selected')==='true'})):[];
  return {query:input?.value||'',tabs,items,sections};
}
function libraryCommand(key,value){
  if(key==='query'){
    const input=page.querySelector('[class*="SearchPage_root__"] input[type=search]');
    if(!input||typeof value!=='string')return false;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,value.slice(0,200));
    input.dispatchEvent(new Event('input',{bubbles:true}));
    return true;
  }
  if(key==='filter'){
    const tab=[...page.querySelectorAll('[class*="SearchPage_root__"] [role=tab]')].find(n=>n.textContent.trim()===value);
    if(!tab)return false;
    tab.click();return true;
  }
  const entry=libraryTokens.get(String(value));
  if(!entry?.node.isConnected)return false;
  const {node,identity,section}=entry;
  let action;
  if(section){
    action=node.querySelector('a[href]');
    if(action?.pathname!==identity)return false;
  }else{
    const card=libraryCard(node);
    if(card?.id!==String(value))return false;
    if(key==='itemMenu')action=node.querySelector('button[aria-label="Context menu" i],button[aria-label="Контекстное меню" i]');
    else if(key==='itemPlay'||card.kind==='track'||!card.link)action=node.querySelector('[class*="PlayButtonWithCover_cover"] img,[class*="PlayButtonWithCover_cover"],[class*="PlayButtonWithCover_root"]');
    else action=node.querySelector('a[href*="/artist/"],a[href*="/album/"],a[href*="/playlists/"],a[href*="/playlist/"]');
  }
  if(!action||action.disabled)return false;
  action.click();return true;
}
