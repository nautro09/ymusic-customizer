// Bundle only platform-independent code. Do not initialize the desktop loader.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const read = file=>readFileSync(file,'utf8');
const src=existsSync('engine.js') ? null : read('../macos/mod/ymusic-customizer.js');
function section(first,after) {
  const start=src.indexOf('  '+first), end=src.indexOf('\n  '+after,start);
  if(start<0||end<0) throw Error('Desktop code changed: '+first);
  return src.slice(start,end)+'\n';
}
const engine=src===null ? read('engine.js') : [
  section('const PALETTE_VARIANTS','const SPECTRUM_PROFILES'),
  section('const rgb =','const smartGroupEnabled'),
  section('const VKUSNO_MARK','const VKUSNO_WORDMARK'),
  section('function lyricAccentColor','function lyricAppearanceStyles'),
  section('const STROKE =','const patternVisible ='),
  section('function sizePattern','function syncPatternMount'),
  section('const wrapHue =','function suggestPalette'),
  section('function lyricSeconds','const lyricRomanLetters'),
  section('function parseLyricTtml','async function fetchPlusLyrics'),
  section('const shortLyricWords','// The six peaks'),
  section('const lyricStopWords','let lyricSessionPosition'),
  'const lyricPauseMin=4;'
].join('\n').replace('new Intl.Segmenter(', 'Intl.Segmenter && new Intl.Segmenter(')
  .replace('if (!/[\\p{Script=Han}', 'if (!lyricWordSegmenter || !/[\\p{Script=Han}');
const js=['(()=>{','"use strict";',engine,...['settings','theme-file','render','preview','editor','host'].map(n=>read('shared/'+n+'.js')),'})();'].join('\n').replaceAll('\r\n','\n');
new Function(js);
if (/<\/script/i.test(js)) throw Error('Unexpected script tag');
const hash=createHash('sha256').update(js).digest('base64');
const html=read('shared/view.html').replace('HASH',hash)
  .replace('/*PORTRAIT*/','data:image/png;base64,'+readFileSync('shared/portrait.png').toString('base64'))
  .replace('/*STYLE*/',()=>read('shared/style.css').replace('/*PREVIEW*/',()=>read('shared/preview.css')))
  .replace('/*SCRIPT*/',()=>js);
mkdirSync('build',{recursive:true});
if (!process.argv.includes('--android-only')) {
  writeFileSync('ios/Sources/YMusicCustomizer/Resources/Customizer.html',html);
}
writeFileSync('build/Customizer.html',html);
writeFileSync('build/engine.js',engine);

// Share the renderer but keep the editor and its native bridge out of the web player.
const css=read('shared/style.css');
const sceneCSS=css.slice(css.indexOf('#scene,'),css.indexOf('nav{'))+css.slice(css.indexOf('#lyrics{font'));
// Share catalog DTOs, native search and local playlist offsets with both desktop clients.
const plugin=name=>read('../plugins/fckcensor/'+name+'.js');
function before(source,marker){
  const i=source.indexOf(marker);
  if(i<0)throw Error('Missing desktop plugin boundary: '+marker);
  return source.slice(0,i);
}
const catalogCode=[before(plugin('catalog'),'function trackIdForMenu('),
  before(plugin('discovery'),'// Only the personal station')
    .replace('Math.min(2,results.length)',"add[0]?.artist&&compact(add[0].artist.name)===short?0:Math.min(2,results.length)"),
  plugin('playlists'),plugin('restore')
    .replaceAll('.startsWith(API_PREFIX)', '.match(/^https:\\/\\/api[.]music[.]yandex[.](?:net|ru)\\//)')
    .replace('href.split(\'?\')[0].slice(API_PREFIX.length)',"new URL(href).pathname.slice(1)")
].join('\n');
const originals=read('shared/web-originals.js').replace('/*CATALOG*/',()=>catalogCode);
const music=['(()=>{','"use strict";',read('shared/web-actions.js'),'/*BODY*/',read('shared/web-root.js'),
   'const sceneCSS='+JSON.stringify(sceneCSS)+';',engine,read('shared/settings.js'),
   read('shared/render.js'),read('shared/web-menu.js'),read('shared/web-navigation.js'),read('shared/web-wheel.js'),
   originals,read('shared/web-neighbors.js'),read('shared/web-swipe.js'),read('shared/web-layout.js'),read('shared/web-audio.js'),
   read('shared/web-library.js'),read('shared/web-native.js'),read('shared/web.js'), '})();'].join('\n');
new Function(music);
writeFileSync('build/Music.js',music);
