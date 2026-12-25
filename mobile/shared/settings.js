// Only keys declared here can cross the host boundary or enter a saved theme.
const sections = new Map(), schema = new Map();
let group;
function heading(tab, name) {
  if (!sections.has(tab)) sections.set(tab, []);
  group = {name, fields:[]};
  sections.get(tab).push(group);
}
function field(key,label,value,options={},when=()=>true) {
  const spec={key,label,value,options,when};
  if(schema.has(key)) throw Error(key);
  schema.set(key,spec);
  group.fields.push(spec);
}
function range(k,l,v,min=0,max=100,unit='%',when) {field(k,l,v,{min,max,unit},when)}
const color=(k,l,v,when)=>field(k,l,v,{color:true},when);
const toggle=(k,l,v=true,when)=>field(k,l,v,{},when);
const choices=(...entries)=>Object.fromEntries(entries.map(s=>s.split('|')));
const theme='Тема', home='Главная', full='Плеер', lyrics='Текст трека';
heading(theme,'Оформление');
toggle('enabled','Включить Customizer');
field('uiFont','Шрифт интерфейса','system-ui',choices('system-ui|Системный','serif|Антиква','monospace|Моноширинный'));
range('radius','Скругление',20,0,36,'');
toggle('smartTheme','Умная тема по обложке');
field('palette','Палитра','balanced',PALETTE_VARIANTS,t=>t.smartTheme);
range('strength','Сила подстройки',100,0,100,'%',t=>t.smartTheme);
field('backdrop','Фон','gradient',choices('solid|Цвет','gradient|Градиент','cover|Обложка'));
color('background','Основной фон','#14151F');
color('gradientEnd','Конец градиента','#382742',t=>t.backdrop==='gradient');
color('accent','Акцент','#E9AEFF');
color('text','Текст','#FAF5FF');
toggle('contrast','Защита контраста');
heading(theme,'Панели и карточки');
color('panel','Цвет панелей','#282635');
range('opacity','Непрозрачность',75);
range('blur','Размытие',12,0,32,' px');
range('scale','Масштаб интерфейса',100,85,125);
color('likedColor','Лайк','#FF72A7');
heading('Узоры','Рисунок');
toggle('patternEnabled','Показывать узор',true);
const linear=t=>isLinePattern(t.patternStyle);
const scattered=t=>!linear(t);
field('patternStyle','Вид узора','stars',{...PATTERNS,...LINE_PATTERNS});
field('patternScope','Где показывать','app',choices('app|Везде','wave|Моя волна'));
field('patternSymbols','Символы','✦ ◇ ♪',{text:true},t=>t.patternStyle==='symbols');
range('patternOpacity','Видимость',48);
range('patternDensity','Плотность',44,10,100,'%',scattered);
range('patternSize','Масштаб',100,45,200,'%',scattered);
range('patternSeed','Раскладка',173,1,65535,'',scattered);
range('patternCell','Ячейка',42,18,144,' px',linear);
range('patternLineWidth','Толщина',1,1,5,' px',linear);
range('patternJunctions','Узлы',0,0,100,'%',linear);
field('patternPalette','Цвета','theme',choices('theme|Из темы','custom|Свои'));
color('patternPrimary','Основной','#B5D4FF',t=>t.patternPalette==='custom');
color('patternSecondary','Дополнительный','#A88AFF',t=>t.patternPalette==='custom');
heading('Узоры','Движение и свет');
field('patternMotion','Анимация','still',choices('still|Нет','drift|Дрейф','shimmer|Мерцание','both|Оба эффекта'));
field('patternDirection','Направление','upRight',Object.fromEntries(Object.entries(PATTERN_DIRECTIONS).map(([k,v])=>[k,v[2]])),t=>scattered(t)&&['drift','both'].includes(t.patternMotion));
range('patternPeriod','Период',32,6,90,' с',t=>t.patternMotion!=='still');
range('patternGlow','Свечение',0,0,16,' px');
range('patternX','По горизонтали',0);
range('patternY','По вертикали',0);
range('patternNativeOpacity','Яркость волны',32);
heading('Узоры','Реакция на бас');
field('patternBeatEffect','Эффект','off',PATTERN_BEAT_EFFECTS);
range('patternBeatStrength','Сила',85,0,200);
range('patternBeatSensitivity','Чувствительность',70,10,100);
range('patternBeatRelease','Затухание',300,80,900,' мс');
heading(home,'Моя волна');
field('homeLayout','Компоновка','focus',choices('focus|Трек и кнопки','art|Крупная обложка'));
toggle('waveAnimation','Анимация «Моей волны»');
toggle('waveWheel','Колесо настроений');
toggle('aiCards','Карточки ИИ под треком');
toggle('yearReview','Итоги года');
toggle('scrollTitle','Бегущая строка названия',false);
toggle('lightMode','Снизить нагрузку на телефон',false);
heading(home,'Трек и управление');
toggle('portrait','Фото артиста');
field('portraitEffect','Эффект портрета','glow',choices('off|Нет','glow|Свечение','pulse|Пульсация'),t=>t.portrait);
for (const [k,v] of Object.entries({cover:'Обложка',title:'Название',artist:'Исполнитель',previous:'Предыдущий трек',next:'Следующий трек',like:'Лайк',dislike:'Дизлайк',more:'Меню'})) toggle('show_'+k,v);
range('buttonOpacity','Подложка кнопок',60);
heading(home,'Нижняя панель');
const tabs={
  search:['Поиск','Search'],wave:['Моя волна','MyVibe'],music:['Для вас и Тренды','ForYouAndTrends'],
  concerts:['Концерты','Concerts'],books:['Книги и подкасты','NonMusic'],collection:['Коллекция','Collection']
};
const dockKeys=Object.keys(tabs);
toggle('barBackdrop','Подложка мини-плеера',false);
range('navOpacity','Непрозрачность панели',85);
field('dockOrder','Порядок вкладок',dockKeys.join(','),{order:true});
for(const key of dockKeys)toggle('dock_'+key,tabs[key][0]);
heading(home,'Интерфейс');
toggle('hints','Подсказки');
toggle('notifications','Значки уведомлений');
range('motion','Длительность перехода',340,0,900,' мс');
heading(home,'Эквалайзер');
field('spectrum','Вид','wave',choices('off|Нет','wave|Волна','bars|Столбцы','line|Линия'));
color('waveColor','Цвет волны','#D3ABFF');
range('response','Реакция на музыку',70);
heading(full,'Полный экран');
range('controls','Непрозрачность панели',80);
color('progress','Полоса прогресса','#E9AEFF');
range('progressHeight','Толщина полосы',4,2,10,' px');
range('transition','Открытие и закрытие',320,0,900,' мс');
heading(full,'Частицы');
field('particles','Форма','off',choices('off|Нет','stars|Звёзды','snow|Снег','rain|Дождь','comets|Кометы','hearts|Сердца'));
range('amount','Количество',28,1,90,'',t=>t.particles!=='off');
range('brightness','Яркость',50,0,100,'%',t=>t.particles!=='off');
range('pulse','Реакция на бас',35,0,100,'%',t=>t.particles!=='off');
heading(lyrics,'Только на полном экране');
toggle('word','Word by Word');
toggle('predict','Предсказывать слова',true,t=>t.word);
toggle('credit','Подпись источника',false);
toggle('empty','Сообщение без текста',true);
toggle('pauseDots','Точки в паузах',false);
heading(lyrics,'Типографика');
field('font','Шрифт','system-ui',choices('system-ui|Системный','serif|Антиква','monospace|Моноширинный','sans-serif|Гротеск'));
range('size','Размер',26,15,48,' px');
range('weight','Насыщенность',700,300,900,'');
range('space','Межстрочный интервал',130,105,185);
field('align','Выравнивание','left',choices('left|Слева','center|По центру','right|Справа'));
range('position','Высота строки',43,20,80);
range('angle','Перспектива',0,-20,20,'°');
heading(lyrics,'Слова и строки');
field('highlight','Подсветка','fill',choices('fill|Заполнение','word|Целое слово','off|Нет'));
field('movement','Движение','rise',choices('off|Нет','rise|Подъём','zoom|Увеличение','tilt|Наклон'));
toggle('accents','Слова из названия и припева');
toggle('hold','Свечение протяжных слов');
range('faded','Спетые строки',45);
range('ahead','Следующие строки',58);
range('blurTop','Размытие сверху',2,0,8,' px');
range('blurBottom','Размытие снизу',1,0,8,' px');
color('lyricColor','Текущая строка','#FFFFFF');
color('sungColor','Спетые слова','#E3D0F9');
color('special','Акцентные слова','#E9AEFF');
heading('Плейлисты','Оформление');
range('header','Высота шапки',180,96,280,' px');
range('playlistRadius','Углы обложки',14,0,32,' px');
range('playlistButtons','Подложка кнопок',65);
toggle('filters','Фильтры');
toggle('search','Поиск в плейлисте');
const DEFAULT=Object.freeze(Object.fromEntries([...schema].map(([k,f])=>[k,f.value])));
function normalize(input) {
  const result={...DEFAULT};
  for(const [key,{options:o,value}] of schema){
    const v=input?.[key];
    if(typeof v!==typeof value) continue;
    if(typeof v==='boolean') result[key]=v;
    else if(typeof v==='number' && Number.isFinite(v)) result[key]=Math.max(o.min,Math.min(o.max,Math.round(v)));
    else if(o.order){
      if(v.split(',').sort().join(',')===dockKeys.slice().sort().join(','))result[key]=v;
    }
    else if(o.text) result[key]=Array.from(v).slice(0,32).join('');
    else if(o.color ? /^#[0-9a-f]{6}$/i.test(v) : typeof v==='string' && Object.hasOwn(o,v)) result[key]=v;
  }
  if(!dockKeys.some(k=>result['dock_'+k]))result.dock_wave=true;
  return result;
}
