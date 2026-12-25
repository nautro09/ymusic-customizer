const nav=document.querySelector('nav'), fields=el('fields');
function element(parent,type,text){
  const node=document.createElement(type);
  if(text!==undefined) node.textContent=text;
  parent.append(node);return node;
}
function save(next,rebuild){
  prefs=normalize(next);
  paint();
  emit('save',prefs);
  if(rebuild) controls();
  else refreshPalette();
}
const presets={
  'Мята':['#10101C','#193635','#62F5D0','#F3FBFF','#242639'],
  'Лава':['#241119','#53212C','#FF9469','#FFF5ED','#40232F'],
  'Сумерки':['#14151F','#382742','#E9AEFF','#FAF5FF','#282635'],
  'Север':['#0D2137','#174F61','#75E7E1','#E9FAFF','#12344B'],
  'Бумага':['#FFFAEF','#F0E7D7','#974122','#33251F','#FFF9EE'],
  'Моно':['#101010','#252525','#DADADA','#FFFFFF','#262626']
};
function refreshPalette(){
  if(!prefs.smartTheme)return;
  for(const input of fields.querySelectorAll('input[type=color]'))input.value=effective[input.id];
}
function dockRows(group){
  const order=prefs.dockOrder.split(',');
  const shown=order.filter(k=>prefs['dock_'+k]);
  for(const [index,key] of order.entries()){
    const name=tabs[key][0];
    const row=element(group,'div');row.className='dockRow';
    const icon=element(row,'i');icon.dataset.icon=key;drawIcon(icon);
    const title=element(row,'label',name);title.htmlFor='dock_'+key;
    for(const dir of [-1,1]){
      const button=element(row,'button',dir===-1?'↑':'↓');
      const target=index+dir;
      button.disabled=!order[target];
      button.setAttribute('aria-label',(dir===-1?'Поднять ':'Опустить ')+name);
      button.onclick=()=>{
        [order[index],order[target]]=[order[target],order[index]];
        save({...prefs,dockOrder:order.join(',')},true);
      };
    }
    const input=element(row,'input');
    input.type='checkbox';input.id=title.htmlFor;
    input.checked=prefs[input.id];
    input.disabled=shown.length===1&&input.checked;
    input.onchange=()=>save({...prefs,[input.id]:input.checked},true);
  }
  element(group,'small','Стрелки меняют порядок кнопок. Оставьте видимой хотя бы одну вкладку.');
}
function controls(){
  fields.replaceChildren();
  if(tab===theme){
    element(fields,'h2','Готовые палитры');
    const strip=element(fields,'div');
    strip.className='presets';
    for(const [name,[background,gradientEnd,accent,text,panel]] of Object.entries(presets)){
      const b=element(strip,'button',name);
      b.style.background='linear-gradient(110deg,'+background+','+gradientEnd+')';
      b.style.color=text;
      b.onclick=()=>save({...prefs,enabled:true,smartTheme:false,background,gradientEnd,accent,text,panel,progress:accent,
        special:accent,waveColor:accent,lyricColor:text,sungColor:mixHex(text,accent,.4)},true);
    }
    if(prefs.smartTheme)element(fields,'small','Выбор палитры отключит подбор цветов по обложке.');
  }
  for(const {name,fields:items} of sections.get(tab)){
    element(fields,'h2',name);
    const group=element(fields,'section');
    for(const {key,label,options:o,value,when} of items){
      if(o.order){dockRows(group);continue}
      if(key.startsWith('dock_')||!when(prefs)) continue;
      const row=element(group,'label',label);
      const isToggle=typeof value==='boolean';
      const isChoice=!(isToggle||o.color||o.text||o.min!==undefined);
      const output=o.min!==undefined?element(row,'output',prefs[key]+o.unit):null;
      const input=element(row,isChoice?'select':'input');
      input.id=key;
      input.setAttribute('aria-label',label);
      if(isChoice){
        for(const [id,text] of Object.entries(o))input.add(new Option(text,id));
      }else if(isToggle){
        input.type='checkbox';input.checked=prefs[key];
      }else if(output){
        row.className='range';
        Object.assign(input,{type:'range',min:o.min,max:o.max});
      }else input.type=o.color?'color':'text';
      if(!isToggle)input.value=prefs[key];
      if(prefs.smartTheme&&(o.color||key==='patternPalette')){
        row.classList.add('locked');
        input.disabled=true;
        if(o.color)input.value=effective[key];
        else input.value='theme';
      }
      input.oninput=()=>{
        const v=isToggle?input.checked:output?input.valueAsNumber:input.value;
        if(output)output.textContent=v+o.unit;
        const next={...prefs,[key]:v};
        const rebuild=isChoice||isToggle&&(key==='smartTheme'||sections.get(tab).some(g=>g.fields.some(f=>f.when(prefs)!==f.when(next))));
        save(next,rebuild);
        illustrate(key);
      };
    }
  }
  const reset=element(fields,'button','Сбросить раздел');
  reset.onclick=()=>{
    const next={...prefs};
    for(const g of sections.get(tab))for(const f of g.fields) next[f.key]=f.value;
    save(next,true);
  };
}
function editor(){
  document.body.className='editor';
  el('settings').hidden=false;
  nav.replaceChildren();
  for(const name of sections.keys()){
    const btn=element(nav,'button',name);
    btn.setAttribute('aria-pressed',String(tab===name));
    btn.onclick=()=>{
      tab=name;demoUntil=0;
      for(const b of nav.children)b.setAttribute('aria-pressed',String(b===btn));
      btn.scrollIntoView({block:'nearest',inline:'nearest'});
      window.scrollTo(0,0);
      paint();controls();
    };
  }
  controls();
}
