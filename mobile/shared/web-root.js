if(window!==window.top || !/^https:\/\/music\.yandex\.(ru|by|kz|uz|com)$/.test(location.origin)
   || window.__ymcMobile || !window.document.body)return;
const page=window.document;
const layer=page.createElement('div');
layer.id='ymc-player-layer';
const shadow=layer.attachShadow({mode:'closed'});
layer.style.cssText='all:initial;position:fixed;inset:0;pointer-events:none;z-index:-1;contain:layout paint';
const sheet=page.createElement('style');
page.head.append(sheet);
page.body.append(layer);
function node(parent,tag,id){
  const n=page.createElement(tag); n.id=id; parent.append(n); return n;
}
const backdrop=node(shadow,'div','scene');
node(backdrop,'div','pattern').dataset.patternId='phone';
node(backdrop,'canvas','visual');
node(node(backdrop,'div','lyrics'),'div','lines');
node(backdrop,'small','source');
// Bind render.js to this component only. No global document or site prototypes are changed.
const document={head:shadow,body:layer,getElementById:id=>shadow.getElementById(id),
  createElement:tag=>page.createElement(tag)};
