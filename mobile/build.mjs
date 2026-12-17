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
const js=['(()=>{','"use strict";',engine,...['settings','render','editor','host'].map(n=>read('shared/'+n+'.js')),'})();'].join('\n').replaceAll('\r\n','\n');
new Function(js);
if (/<\/script/i.test(js)) throw Error('Unexpected script tag');
const hash=createHash('sha256').update(js).digest('base64');
const html=read('shared/view.html').replace('HASH',hash).replace('/*STYLE*/',()=>read('shared/style.css')).replace('/*SCRIPT*/',()=>js);
mkdirSync('build',{recursive:true});
writeFileSync('ios/Sources/YMusicCustomizer/Resources/Customizer.html',html);
writeFileSync('build/Customizer.html',html);
writeFileSync('build/engine.js',engine);
