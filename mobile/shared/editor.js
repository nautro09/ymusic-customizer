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
}
const presets={
  'Сумерки':['#14151F','#382742','#E9AEFF','#FAF5FF','#282635'],
  'Север':['#0D2137','#174F61','#75E7E1','#E9FAFF','#12344B'],
  'Бумага':['#FFFAEF','#F0E7D7','#974122','#33251F','#FFF9EE'],
  'Моно':['#101010','#252525','#DADADA','#FFFFFF','#262626']
};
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
      b.disabled=prefs.smartTheme;
      b.onclick=()=>save({...prefs,background,gradientEnd,accent,text,panel,progress:accent,
        special:accent,waveColor:accent,lyricColor:text,sungColor:mixHex(text,accent,.4)},true);
    }
    if(prefs.smartTheme)element(fields,'small','Для ручной палитры отключите умную тему.');
  }
  for(const {name,fields:items} of sections.get(tab)){
    element(fields,'h2',name);
    const group=element(fields,'section');
    for(const {key,label,options:o,value,when} of items){
      if(!when(prefs)) continue;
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
        save({...prefs,[key]:v},isChoice||isToggle);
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
      tab=name;
      for(const b of nav.children)b.setAttribute('aria-pressed',String(b===btn));
      btn.scrollIntoView({block:'nearest',inline:'nearest'});
      window.scrollTo(0,0);
      paint();controls();
    };
  }
  controls();
}
