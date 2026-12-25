// Portable appearance only. Playback, plugins and personal settings stay local.
const themeKeys = [
  'background','gradientEnd','text','accent','panel','likedColor','uiFont','radius',
  'smartTheme','palette','strength','backdrop','contrast','blur','opacity',
  'progress','waveColor','lyricColor','sungColor','special'
];
function themeDocument(settings){
  const values=normalize(settings);
  return {version:1,theme:Object.fromEntries(themeKeys.map(k=>[k,values[k]]))};
}
function readTheme(raw,current){
  const doc=JSON.parse(raw);
  if(!doc||doc.version!==1||Object.keys(doc).length!==2||!doc.theme||
    typeof doc.theme!=='object'||Array.isArray(doc.theme))throw Error('Invalid theme document');
  const data=doc.theme;
  for(const key of ['background','text','accent','panel','uiFont','radius']){
    if(!Object.hasOwn(data,key))throw Error('Missing '+key);
  }
  const normalized=normalize(data);
  for(const [key,value] of Object.entries(data)){
    if(!themeKeys.includes(key)||value!==normalized[key])throw Error('Invalid '+key);
  }
  // Manual colors must survive the first cover update even in a minimal file.
  const defaults=themeDocument(DEFAULT).theme;
  return normalize({...current,...defaults,enabled:true,smartTheme:false,
    gradientEnd:data.background,progress:data.accent,waveColor:data.accent,
    special:data.accent,lyricColor:data.text,sungColor:data.accent,...data});
}
