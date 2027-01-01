/*
 * YMusic Customizer v0.15.11 for Windows and macOS. MIT.
 * Copyright (c) 2026 YMusic Customizer contributors.
 * See licenses/Next-Music-Client-MIT.txt for the scaling tokens.
 */
(() => {
  'use strict';
  if (typeof document === 'undefined' || window.__YMusicCustomizer) return;
  window.__YMusicCustomizer = true;

  const mac = Boolean(window.ymcMac) || /Mac/i.test(window.navigator?.platform ?? '');
  const discordBridge = window.ymcMac ?? window.ymMods;
  const shortcut = mac ? '⌘⇧Y' : 'Ctrl+Shift+Y';
  const version = '0.15.11';
  const discordName = 'Я. Музыка · nautro';
  const LEGACY_KEY = 'ymc:theme:v1';
  const KEY = 'ymc:theme:v2';
  const GUIDE_SEEN_KEY = 'ymc:guide:seen';
  const RUN_VERSION_KEY = 'ymc:last-version';
  const PENDING_GUIDE_KEY = 'ymc:guide:upgrade';
  const EDITOR_WIDTH_KEY = 'ymc:editor:width';
  const UPDATE_DISMISSED_KEY = 'ymc:update:dismissed';
  const MAX_ADDON = 160_000;
  const MAX_VIBE_MEDIA = 100 * 1024 * 1024;
  const VIBE_MEDIA_TYPES = {
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
    gif: 'image/gif', mp4: 'video/mp4', webm: 'video/webm'
  };
  const PALETTE_VARIANTS = {
    balanced: 'Сбалансированная', calm: 'Спокойная', contrast: 'Контрастная',
    dark: 'Тёмная', light: 'Светлая', neon: 'Неоновая'
  };
  const PATTERNS = {
    stars: 'Звёздное небо', constellations: 'Созвездия', grid: 'Координатная сетка',
    hexagons: 'Соты', diamonds: 'Кристаллы', circuits: 'Микросхема', orbits: 'Орбиты',
    ripples: 'Круги на воде', rain: 'Метеорный дождь', snow: 'Снежинки',
    petals: 'Лепестки', bubbles: 'Пузырьки', notes: 'Ноты', pixels: 'Пиксели', fries:'Две полоски и точка', symbols: 'Свои символы'
  };
  const LINE_PATTERNS = {
    squareGrid: 'Клеточки', honeycombGrid: 'Сплошные соты', diamondGrid: 'Ромбы',
    triangleGrid: 'Треугольники', brickGrid: 'Кирпичная кладка', diagonalGrid: 'Диагонали', chevronGrid: 'Зигзаги'
  };
  const isLinePattern = key => Object.hasOwn(LINE_PATTERNS, key);
  const PATTERN_DIRECTIONS = {
    right: [1, 0, 'Вправо'], left: [-1, 0, 'Влево'], up: [0, -1, 'Вверх'], down: [0, 1, 'Вниз'],
    upRight: [1, -1, 'Вправо и вверх'], upLeft: [-1, -1, 'Влево и вверх'],
    downRight: [1, 1, 'Вправо и вниз'], downLeft: [-1, 1, 'Влево и вниз']
  };
  const PATTERN_BEAT_EFFECTS = {
    off: 'Без реакции', pulse: 'Пульсация', shake: 'Вибрация',
    echo: 'Эхо', bend: 'Изгиб линий', mixed: 'Смешанные эффекты'
  };
  const SPECTRUM_PROFILES = {
    wave: { label: 'Мягкая лента', settings: { spectrumStyle: 'wave', spectrumBands: 72, spectrumGradient: 'horizontal',
      spectrumLayout: 'flow', spectrumOverlay: 'echo', spectrumOverlayAmount: 32, spectrumGlow: 34, spectrumResponse: 72 } },
    studio: { label: 'Студийные столбцы', settings: { spectrumStyle: 'bars', spectrumBands: 48, spectrumGradient: 'vertical',
      spectrumLayout: 'flow', spectrumOverlay: 'grid', spectrumOverlayAmount: 24, spectrumGlow: 0, spectrumPeaks: true, spectrumResponse: 78 } },
    neon: { label: 'Неоновый контур', settings: { spectrumStyle: 'line', spectrumBands: 80, spectrumGradient: 'diagonal',
      spectrumLayout: 'mirror', spectrumOverlay: 'echo', spectrumOverlayAmount: 40, spectrumGlow: 82, spectrumResponse: 82 } },
    pixels: { label: 'Пиксели', settings: { spectrumStyle: 'segments', spectrumBands: 44, spectrumGradient: 'vertical',
      spectrumLayout: 'mirror', spectrumOverlay: 'none', spectrumGlow: 12, spectrumPeaks: true, spectrumResponse: 94 } },
    dots: { label: 'Россыпь точек', settings: { spectrumStyle: 'dots', spectrumBands: 56, spectrumGradient: 'horizontal',
      spectrumLayout: 'flow', spectrumOverlay: 'none', spectrumGlow: 44, spectrumResponse: 58 } }
  };
  const waveButtonLabels = {
    Play: 'Пуск и пауза', Previous: 'Предыдущий трек', Next: 'Следующий трек', Like: 'Лайк',
    Dislike: 'Дизлайк', Volume: 'Громкость', Menu: 'Меню', Repeat: 'Повтор', Lyrics: 'Текст'
  };
  const waveKeys = Object.keys(waveButtonLabels);
  const waveEntries = make => Object.fromEntries(waveKeys.flatMap(key => make('wave'+key)));
  const SMART_GROUPS = {
    smartAccent: { label: 'Акцент', fields: ['accent', 'accentHover', 'accentPress'] },
    smartBackground: { label: 'Основной фон', fields: ['background'] },
    smartGradient: { label: 'Конец градиента', fields: ['gradientEnd'] },
    smartPanels: { label: 'Панели', fields: ['panel', 'sidebar', 'sidebarEnd', 'player'] },
    smartText: { label: 'Текст и подписи', fields: ['text', 'textSecondary'] },
    smartHeart: { label: 'Сердечко', fields: ['likedColor'] },
    smartPortrait: { label: 'Аура портрета', fields: ['portraitColor'] },
    smartSpectrum: { label: 'Эквалайзер', fields: ['spectrumStart', 'spectrumMid', 'spectrumEnd'] },
    smartPlaylist: { label: 'Шапка плейлиста', fields: ['playlistStart', 'playlistEnd'] },
    smartClock: { label: 'Часы и их подложка', fields: ['clockColor', 'clockFill', 'clockAccent'] },
    smartFrame: { label: 'Светящаяся рамка', fields: ['edgeGlowStart', 'edgeGlowEnd'] },
    smartButtons: { label: 'Кнопки и стрелки', fields: [
      'vibeIcon', 'vibeTransport', 'vibeFill', 'vibeHover', 'vibePlayFill',
      'barButtonFill', 'barButtonText', 'barButtonHover', 'playlistPrimary', 'playlistPrimaryText',
      'playlistSecondary', 'playlistSecondaryText', 'playlistFilter', 'playlistFilterText',
      'playlistFilterBorder', 'playlistSelected', 'playlistButtonHover', 'playlistSearchFill', 'playlistSearchText',
      'navigationFill', 'navigationText'
    ] }
  };
  const smartGroups = Object.keys(SMART_GROUPS);
  const lyricSourceNames = Object.freeze({replacement:'F_ckCensor',red:'lrc.red',plus:'Lyrics+',lrclib:'LRCLIB',yandex:'Яндекс Музыка',mornye:'Mornye'});
  const lyricSourceOrder = Object.keys(lyricSourceNames);
  const DEFAULT = Object.freeze({
    fullscreenTheme: true, fullscreenGlass: false, fullscreenLayout: 'native', fullscreenDesign: 'cards',
    wordSync: false, lyricPredict: true, lyricLookahead: false, lyricAttribution: false, lyricNotice: false, lyricPauseDots: false, lyricPauseDefaults: 2, lyricPauseSync: true, lyricSkipSync: true,
    lyricSources:lyricSourceOrder.join(','),
    lyricOffsetButton:true, waveLyricOffsetButton:true, waveOffsetButtonSame:true,
    waveLyricsButton: true, hideWaveLyricsWithoutText: false, waveLyricsSame: true, waveLyricSide: 'right', lyricSide:'right', fullscreenCover:'auto',
    lyricFont:'system', waveLyricFont:'system', lyricSize:100, waveLyricSize:84, lyricWeight:780,waveLyricWeight:750,
    lyricContextOpacity:30,waveLyricContextOpacity:30,lyricTopBlur:2,lyricBottomBlur:2, waveLyricTopBlur:2,waveLyricBottomBlur:2,
    lyricAlign:'start', waveLyricAlign:'start', lyricWidth:100, waveLyricWidth:100,
    lyricSpacing:100, waveLyricSpacing:100, lyricFadeTop:20, lyricFadeBottom:18, waveLyricFadeTop:20, waveLyricFadeBottom:18,
    lyricPaint:'sweep', waveLyricPaint:'sweep', lyricPast:'muted', waveLyricPast:'muted',
    lyricEffect:'flow', waveLyricEffect:'flow', waveLyricMotion:'none', lyricMotionAmount:75, waveLyricMotionAmount:75,
    waveLyricTilt:0,
    lyricInk:'#FFFFFF', lyricSungInk:'#E2E9F7', lyricAccentInk:'#FFB486',
    waveLyricInk:'#FFFFFF', waveLyricSungInk:'#E2E9F7', waveLyricAccentInk:'#FFB486',
    lyricCustomColors:false,waveLyricCustomColors:false,
    fullPrev:true,fullNext:true,fullPlay:true,fullRepeat:true,fullShuffle:true,fullSpeed:true,
    fullQueue:true,fullMenu:true,fullLike:true,fullLyrics:true, lyricMotion: 'none', lyricDepth: false, lyricHold: true, lyricKeywords: true, lyricAccentOutline: true, lyricTilt: 0,
    particleBrightness: 85, particleDensity: 100, particleBeat: 0, fullscreenParticles: 'none', normalizeEffects: false,
    hideCornerPromo: false, hideNavAvatar: false,
    ...waveEntries(k => [[k+'Custom',false],[k+'Fill','#211A31'],[k+'Opacity',70],[k+'Blur',0],[k+'Round',32]]),
    navCustomColor:false, navSeparateHome: true, navOpacity: 83, navBlur:15, navRound:16, navHomeOpacity:83,
    version: 2, name: 'Purple Glass', enabled: true,
    accent: '#A855F7', background: '#100C1B', panel: '#1D1730',
    text: '#F7F4FF', textSecondary: '#CDC2E0', mode: 'gradient', gradientEnd: '#392057',
    blur: 15, round: 16, panelOpacity: 83, backgroundDim: 15,
    gradientAngle: 140, font: 'native', scale: 100, manualScale: false,
    separateSurfaces: false, sidebar: '#20182F', player: '#1D1730',
    cardRound: 16, widePlayer: false, playerOverlay: true,
    visualizer: false, wallpaper: '', customCss: '',
    vibeCoverOpacity: 100, vibeTrackOpacity: 100, vibeControlsOpacity: 100,
    vibeAnimation: true, hideVibeTrack: false, hideVibeControls: false, appMediaEnabled: true,
    showVibePortrait: true, showVibeHeading: true,
    waveClock: 'off', waveClockSize: 82, waveAlbumCard: false,
    clockTilt: 0, clockFont: 'rounded', clockWeight: 650, clockSpacing: -5, clockPosition: 'topRight',
    clockX: 20, clockY: 18, clockFormat: '24', clockSeconds: false,
    clockDatePosition: 'below', clockDateSize: 28, clockCustom: false,
    clockColor: '#E4F3FF', clockFill: '#101C30', clockAccent: '#A5EEEF',
    clockOpacity: 100, clockPlate: 0, clockRadius: 22, clockGlow: 0,
    clockStyle: 'editorial', clockMarks: 'hours',
    edgeGlow: 'off', edgeGlowStrength: 65, edgeGlowCustom: false,
    edgeGlowStart: '#FF8A78', edgeGlowEnd: '#FF61B6',
    edgeGlowStyle: 'full', edgeGlowInset: 4, edgeGlowRadius: 16, edgeGlowWidth: 2,
    edgeGlowHalo: 36, edgeGlowSpread: 18, edgeGlowAngle: 135,
    navBrand: 'native', navLogo:'',
    waveStyle: 'native', wavePalette: 'auto', waveTint: '#9B70EE', waveOpacity: 72, waveTone: 60, waveBeat: 70, waveSensitivity:74, waveRelease:320,
    waveClearRail: true, waveNativeOpacity: 100, vibeAdaptiveCover: false, vibeHideCoverWithPortrait: false, vibeAdaptiveCoverSize: 78,
    vibeTrackLayout: 'native',
    sidebarDock: 'native', sidebarAlign: 'center', sidebarSize: 62, sidebarGap: 5, sidebarInset: 10,
    homeLayout: '',
    sidebarCompact: true, sidebarCollapsed: false, sidebarOrder: '', sidebarHidden: '',
    sidebarIconSize: 22, sidebarEdgeHint: true, sidebarEdgeCustom: false, sidebarEdgeColor: '#B5D4FF',
    showCornerAppVersion: true, showCornerLoaderVersion: true, showCornerAudioFormat: true,
    patternEnabled: false, patternStyle: 'stars', patternScope: 'app', patternPalette: 'theme',
    patternPrimary: '#B5D4FF', patternSecondary: '#A88AFF', patternSymbols: '✦ ◇ ♪',
    patternOpacity: 48, patternDensity: 44, patternSize: 100, patternGlow: 0, patternSeed: 173,
    patternCell: 42, patternLineWidth: 1, patternJunctions: 0,
    patternMotion: 'still', patternDirection: 'upRight', patternPeriod: 32,
    patternX: 0, patternY: 0, patternNativeOpacity: 32,
    patternBeatEffect: 'off', patternBeatStrength: 85, patternBeatSensitivity: 70, patternBeatRelease: 300,
    barCustom: false, barSpectrum: false, barOpacity: 83, barWallpaper: '',
    spectrumPlacement: 'page', spectrumStyle: 'wave', spectrumGradient: 'horizontal',
    spectrumStart: '#8B5CF6', spectrumMid: '#C688FF', spectrumEnd: '#22D3EE', spectrumOpacity: 81,
    spectrumBands: 72, spectrumHeight: 23, spectrumGain: 125, spectrumResponse: 72,
    spectrumLayout: 'flow', spectrumOverlay: 'echo', spectrumOverlayAmount: 32,
    spectrumGlow: 34, spectrumRound: 5, spectrumIdle: 'line', spectrumTaper: 52,
    spectrumDynamics: 'balanced',
    sidebarGradient: false, sidebarEnd: '#453568',
    customVibeIcons: false, vibeIcon: '#FFFFFF', vibeTransport: '#17111D',
    aiTrackCards: true, showVibeWheel: true, playlistGradient: 'palette',
    playlistStart: '#36294D', playlistEnd: '#17121F', playlistOpacity: 65, playlistButtons: true,
    likedCustom: false, likedColor: '#FF6C9B', likedShape: 'native', likedImage: '', likedTintImage: false,
    addonSheets: Object.freeze([]), addonEnabled: false, addonPalette: true,
    mediaFit: 'cover', mediaX: 50, mediaY: 50, mediaBlur: 0, mediaOpacity: 100,
    sidebarAngle: 160, barFit: 'cover', barImagePosition: 'center',
    customAccentStates: false, accentHover: '#C084FC', accentPress: '#9333EA',
    likedOpacity: 100, likedScale: 100, likedMotion: 'off', likedMotionSpeed: 1800,
    spectrumWidth: 78, spectrumLineWidth: 2, spectrumPeaks: true,
    customVibeButtons: false, vibeFill: '#211A31', vibeHover: '#4D3666', vibePlayFill: '#A855F7',
    vibeButtonRound: 24, vibeWheelOpacity: 100, vibeAiOpacity: 100,
    portraitEffect: 'off', portraitColorSource: 'theme', portraitColor: '#A855F7',
    portraitOutline: 3, portraitSpread: 24, portraitIntensity: 80,
    portraitBeat: false, portraitBeatStrength: 70, portraitBeatSensitivity: 70, portraitBeatRelease: 260,
    smartTheme: false, smartTransition: 2200, smartTransitionFps: 30, smartStrength: 92, smartPaletteStyle: 'balanced',
    ...Object.fromEntries(smartGroups.flatMap(key => [[key, true], [key + 'Amount', 100]])),
    motionEnabled: false, motionDuration: 420, motionCurve: 'smooth', motionCards: true,
    motionCardScale: 103, motionCardLift: 5, motionAura: false, motionAuraSpeed: 3200,
    motionBackground: false, motionBackgroundSpeed: 18, glowIntensity: 0,
    hideVibeVolume: false, hideVibeMenu: false, hideVibeLike: false, hideVibeDislike: false, hideVibeRepeat:false,
    hideVibePrevious: false, hideVibeNext: false, hideVibePlay: false,
    showArtistName:true, showSoloCover:true, showArtistCover:true,
    showWaveTrackName:true, showWaveTrackArtist:true, showWaveTime:true, showWaveContext:true,
    hideBarVolume: false, hideBarQueue: false, hideBarCover: false, hideBarTitle: false, hideBarArtist: false, hideBarRepeat:false,
    barButtonsCustom: false, barButtonFill: '#251C36', barButtonText: '#F7F4FF',
    barButtonHover: '#51366F', barButtonOpacity: 92, barButtonRound: 14,
    barLayout: 'native', barHeight: 80, barCoverSize: 64, barControlsSize: 100,
    barTextScale: 100, barGap: 12, barProgressSize: 3, barProgressMode: 'native',
    playlistAngle: 180, playlistFade: 100, playlistDepth: 48,
    playlistCustomButtons: false, playlistButtonOpacity: 95, playlistButtonRound: 22,
    playlistPrimary: '#A855F7', playlistPrimaryText: '#160D22',
    playlistSecondary: '#261E37', playlistSecondaryText: '#F7F4FF',
    playlistFilter: '#1C1528', playlistFilterText: '#E6D9F6', playlistFilterBorder: '#5D4D76', playlistSelected: '#BC8BFF',
    playlistButtonHover: '#633F8C',
    playlistCoverCustom: false, playlistCoverRound: 14,
    playlistSearchCustom: false, playlistSearchFill: '#201729', playlistSearchText: '#F7F4FF',
    playlistSearchOpacity: 90, playlistSearchRound: 14,
    contrastGuard: true, contrastLevel: 45, navigationCustom: true,
    navigationFill: '#1D1730', navigationText: '#F7F4FF', navigationOpacity: 88,
    navigationRound: 28
  });
  const CINEMA_PRESET = {
    edgeGlow:'app',edgeGlowCustom:true,waveClock:'date',waveAlbumCard:true,
    barLayout:'floating',barProgressMode:'always',round:22,cardRound:16,panelOpacity:78,
    showVibeHeading:false,vibeCoverOpacity:100,waveNativeOpacity:36
  };
  const PRESETS = {
    'Purple Glass': { accent:'#B56CFF',background:'#0E0918',panel:'#211630',text:'#FBF6FF',gradientEnd:'#54247A',
      likedCustom:true,likedColor:'#FF6AAE',portraitEffect:'glow',portraitIntensity:65,panelOpacity:70,blur:22,motionEnabled:true },
    'Вкусно — и точка': {
      navBrand:'vkusno',patternEnabled:true,patternStyle:'fries',patternOpacity:22,patternDensity:36,patternSize:84,accent:'#FF9A40',background:'#13271C',gradientEnd:'#264F36',panel:'#203D2B',
      text:'#FFF6E9',textSecondary:'#DECDB6',likedCustom:true,likedColor:'#FB471F',
      barLayout:'floating',barProgressMode:'always',
      sidebarDock:'native',sidebarAlign:'center',sidebarSize:56,sidebarInset:12,sidebarCompact:false,waveNativeOpacity:30,
      edgeGlow:'wave',edgeGlowStyle:'corners',edgeGlowStrength:46,edgeGlowCustom:true,edgeGlowStart:'#EE7203',
      edgeGlowEnd:'#FB471F',edgeGlowHalo:24,edgeGlowWidth:1,cardRound:18,portraitEffect:'glow'
    },
    'Deep Blue': { accent:'#3CCBFF',background:'#03131F',panel:'#0D2A3B',text:'#EAF9FF',gradientEnd:'#075986',
      likedCustom:true,likedColor:'#52E0FF',spectrumStart:'#27A8FF',spectrumEnd:'#62FFE3',barSpectrum:true,spectrumStyle:'line' },
    'Forest': { accent:'#63F2A6',background:'#04150E',panel:'#102D20',text:'#EDFFF5',gradientEnd:'#0F5338',
      likedCustom:true,likedColor:'#93FFC0',portraitEffect:'outline',portraitColor:'#61ED9F',portraitColorSource:'custom' },
    'Pure AMOLED': { accent:'#FFFFFF',background:'#000000',panel:'#080808',text:'#FFFFFF',gradientEnd:'#000000',
      mode:'solid',panelOpacity:100,blur:0,round:7,cardRound:7,likedCustom:true,likedColor:'#FF315D',contrastGuard:true },
    'Закат': { accent:'#FFB06B',background:'#251015',panel:'#452329',text:'#FFF4EA',gradientEnd:'#843D45',
      likedCustom:true,likedColor:'#FF6684',spectrumStart:'#FF7A59',spectrumEnd:'#FFD36E',motionEnabled:true,motionBackground:true },
    'Северное сияние': { accent:'#78FFD0',background:'#041B25',panel:'#123B42',text:'#EBFFFA',gradientEnd:'#303A77',
      likedCustom:true,likedColor:'#A6FFED',spectrumStart:'#36E9B1',spectrumEnd:'#A0A8FF',portraitEffect:'both',
      motionEnabled:true,motionAura:true,motionBackground:true,motionBackgroundSpeed:24 },
    'Киберпанк': { accent:'#FF4FE1',background:'#120322',panel:'#30113F',text:'#FFF0FF',gradientEnd:'#101B55',
      likedCustom:true,likedShape:'diamond',likedColor:'#00EEFF',spectrumStart:'#FF40E6',spectrumEnd:'#13EFFF',
      portraitEffect:'both',portraitColor:'#00F0FF',portraitColorSource:'custom',motionEnabled:true,motionAura:true,
      barSpectrum:true,glowIntensity:78,likedMotion:'sparkle',spectrumGradient:'horizontal' },
    'Снежный день': { accent:'#275EA9',background:'#DDEBFB',panel:'#F5F9FF',text:'#13233D',gradientEnd:'#AED9F0',
      panelOpacity:91,likedCustom:true,likedColor:'#D12E6B',playlistFilterBorder:'#45699D',contrastGuard:true },
    'Сакура': { accent:'#BD3F79',background:'#FBE6F0',panel:'#FFF5F9',text:'#3E142C',gradientEnd:'#DCC5F2',
      likedCustom:true,likedColor:'#E52E79',likedShape:'star',portraitEffect:'glow',portraitColor:'#E64A96',portraitColorSource:'custom' },
    'Песок и кофе': { accent:'#F0C183',background:'#211711',panel:'#493327',text:'#FFF0D9',gradientEnd:'#785941',
      likedCustom:true,likedColor:'#E89672',round:12,cardRound:14,barLayout:'compact' },
    'Ночной монохром': { accent:'#E1E7EE',background:'#0C0F13',panel:'#20252C',text:'#F5F7FA',gradientEnd:'#353B45',
      likedCustom:true,likedColor:'#D7DEE8',spectrumStart:'#8899AC',spectrumEnd:'#F0F5FB',motionDuration:650 },
    'Гранат': { accent:'#FF839C',background:'#280B17',panel:'#4A1728',text:'#FFEAF0',gradientEnd:'#70243D',
      likedCustom:true,likedColor:'#FF305F',likedScale:112,portraitEffect:'glow',portraitColor:'#FF4E72',portraitColorSource:'custom',
      likedMotion:'pulse',likedMotionSpeed:2300 },
    'Неоновый лайм': { accent:'#C8FF28',background:'#071006',panel:'#172713',text:'#F7FFE6',gradientEnd:'#304E0D',
      likedCustom:true,likedShape:'star',likedColor:'#E6FF54',spectrumStart:'#B6FF00',spectrumEnd:'#42FFD0',
      portraitEffect:'both',portraitColor:'#B9FF20',portraitColorSource:'custom',motionEnabled:true,motionAura:true,
      barSpectrum:true,glowIntensity:88,likedMotion:'sparkle' },
    'Ультрафиолет': { accent:'#9B61FF',background:'#080318',panel:'#1B0C39',text:'#FAF5FF',gradientEnd:'#3E0877',
      likedCustom:true,likedShape:'diamond',likedColor:'#FF4DDF',spectrumStart:'#843DFF',spectrumEnd:'#FF52E2',
      barButtonsCustom:true,barButtonFill:'#29114C',barButtonHover:'#6231A1',glowIntensity:68 },
    'Лазерная волна': { accent:'#00E7FF',background:'#010C16',panel:'#072438',text:'#E9FCFF',gradientEnd:'#3B065B',
      likedCustom:true,likedColor:'#F343FF',spectrumStart:'#00D9FF',spectrumEnd:'#F33FFF',barSpectrum:true,
      motionEnabled:true,motionBackground:true,motionAura:true,portraitEffect:'glow',portraitColor:'#25E9FF',portraitColorSource:'custom',
      glowIntensity:96,spectrumPlacement:'page',spectrumStyle:'line',spectrumGradient:'horizontal' },
    'Красный импульс': { accent:'#FF465F',background:'#190307',panel:'#380B13',text:'#FFF2F3',gradientEnd:'#720D1E',
      likedCustom:true,likedColor:'#FF163E',likedScale:120,spectrumStart:'#FF1F49',spectrumEnd:'#FF9D47',
      motionEnabled:true,motionCurve:'snappy',motionCardLift:9,barLayout:'center',likedMotion:'pulse',likedMotionSpeed:1300 },
    'Мятное стекло': { accent:'#70E7C0',background:'#071A18',panel:'#16342F',text:'#ECFFFA',gradientEnd:'#28665A',
      panelOpacity:68,blur:24,round:24,cardRound:24,likedCustom:true,likedColor:'#95FFD9',portraitEffect:'glow' },
    'Розовый хром': { accent:'#FF71C8',background:'#180918',panel:'#3D1737',text:'#FFF2FC',gradientEnd:'#771B62',
      likedCustom:true,likedColor:'#FF8AD3',likedShape:'star',customAccentStates:true,accentHover:'#FF9BDB',accentPress:'#D947A1',
      barButtonsCustom:true,barButtonFill:'#4B1D43',barButtonHover:'#84306F',glowIntensity:60 },
    'Янтарная ночь': { accent:'#FFC052',background:'#171007',panel:'#392813',text:'#FFF5DF',gradientEnd:'#6A410E',
      likedCustom:true,likedColor:'#FF8C3B',spectrumStart:'#FF9C31',spectrumEnd:'#FFE37B',portraitEffect:'outline' },
    'Ледяной неон': { accent:'#82D9FF',background:'#04111D',panel:'#102C43',text:'#EDF9FF',gradientEnd:'#184F74',
      likedCustom:true,likedColor:'#B5E9FF',spectrumStart:'#5AC8FF',spectrumEnd:'#D0F4FF',
      portraitEffect:'both',portraitColor:'#7EDAFF',portraitColorSource:'custom',motionEnabled:true,motionAura:true,glowIntensity:72 },
    'Минимализм': { accent:'#F1F1F1',background:'#121212',panel:'#1D1D1D',text:'#F5F5F5',gradientEnd:'#1A1A1A',
      mode:'solid',round:4,cardRound:4,blur:0,barLayout:'compact',motionCards:false,likedCustom:true,likedColor:'#FFFFFF' },
    'Молочный свет': { accent:'#6C4EA0',background:'#F4F0E9',panel:'#FFFDF8',text:'#261D31',gradientEnd:'#D8CEED',
      panelOpacity:94,likedCustom:true,likedColor:'#B33470',playlistFilterBorder:'#75638F',contrastGuard:true },
    'Арктический рассвет': { accent:'#FF8C82',background:'#071922',panel:'#173642',text:'#F1FCFF',gradientEnd:'#4C395D',
      likedCustom:true,likedColor:'#FF8EA1',spectrumStart:'#5ED9DE',spectrumEnd:'#FF9A8D',motionEnabled:true,motionBackground:true },
    'Динамический хамелеон': { accent:'#A855F7',background:'#100C1B',panel:'#1D1730',text:'#F7F4FF',gradientEnd:'#392057',
      smartTheme:true,smartTransition:3600,smartStrength:85,likedCustom:true,likedColor:'#FF6C9B',
      portraitEffect:'both',portraitColorSource:'background',motionEnabled:true,motionAura:true,barSpectrum:true,glowIntensity:35 },
    'Коралловая рамка': { ...CINEMA_PRESET, accent:'#FF9A7A',background:'#221018',panel:'#2A1924',
      text:'#FFF4EE',textSecondary:'#E9BFC8',gradientEnd:'#591B4B',edgeGlowStart:'#FF9B70',edgeGlowEnd:'#FF68B8' },
    'Сиреневый кадр': { ...CINEMA_PRESET, accent:'#C8A4FF',background:'#151029',panel:'#211830',
      text:'#FAF5FF',textSecondary:'#DDCDED',gradientEnd:'#492B61',edgeGlowStart:'#B18CFF',edgeGlowEnd:'#FF8EDC' },
    'Лаймовый кадр': { ...CINEMA_PRESET, accent:'#D0FF69',background:'#0B1710',panel:'#19241B',
      text:'#F6FFE7',textSecondary:'#CBDDB7',gradientEnd:'#24432C',edgeGlowStart:'#DBFF79',edgeGlowEnd:'#91F67D' }
  };
  const PRESET_CATEGORIES = {
    'Purple Glass':'Стекло','Вкусно — и точка':'Тёплые','Deep Blue':'Природа','Forest':'Природа','Pure AMOLED':'Минимализм',
    'Закат':'Природа','Северное сияние':'Динамика','Киберпанк':'Неон','Снежный день':'Светлые',
    'Сакура':'Светлые','Песок и кофе':'Тёплые','Ночной монохром':'Минимализм','Гранат':'Тёплые',
    'Неоновый лайм':'Неон','Ультрафиолет':'Неон','Лазерная волна':'Неон','Красный импульс':'Динамика',
    'Мятное стекло':'Стекло','Розовый хром':'Неон','Янтарная ночь':'Тёплые','Ледяной неон':'Неон',
    'Минимализм':'Минимализм','Молочный свет':'Светлые','Арктический рассвет':'Природа','Динамический хамелеон':'Динамика',
    'Коралловая рамка':'Неон','Сиреневый кадр':'Неон','Лаймовый кадр':'Неон'
  };
  const BAR_LAYOUT_PROFILES = {
    compact: { barHeight: 64, barCoverSize: 46, barGap: 7, barControlsSize: 90, barTextScale: 95, barProgressSize: 3 },
    center: { barHeight: 80, barCoverSize: 62, barGap: 11, barControlsSize: 100, barTextScale: 100, barProgressSize: 3 },
    spacious: { barHeight: 96, barCoverSize: 76, barGap: 16, barControlsSize: 110, barTextScale: 112, barProgressSize: 4 },
    floating: { barHeight: 66, barCoverSize: 44, barGap: 8, barControlsSize: 90, barTextScale: 100, barProgressSize: 3 }
  };
  const FONTS = {
    native: '', system: 'system-ui, sans-serif', segui: mac ? '"Helvetica Neue", sans-serif' : '"Segoe UI", sans-serif',
    georgia: 'Georgia, serif', mono: mac ? 'Menlo, monospace' : 'Consolas, monospace',
    arial: 'Arial, sans-serif', verdana: 'Verdana, sans-serif'
  };
  const CHOICE = {
    fullscreenLayout: ['native', 'auto', 'compact', 'wide', 'theater'],
    fullscreenDesign: ['cards', 'disc', 'classic'],
    fullscreenCover: ['auto','square','landscape','circle','frame','none'],
    lyricSide:['left','right'], waveLyricSide:['left','right'],
    ...Object.fromEntries(['','wave'].flatMap(prefix => Object.entries({
      LyricFont:['system','serif','rounded','mono','condensed','custom'],
      LyricPaint:['sweep','word','line','none'], LyricPast:['muted','normal','accent'],
      LyricAlign:['start','center','end']
    }).map(([name, choices])=>[prefix ? prefix+name : name[0].toLowerCase()+name.slice(1),choices]))),
    lyricMotion: ['none','pulse','tremble','lift','tilt','stretch','focus'],
    waveLyricMotion: ['none','pulse','tremble','lift','tilt','stretch','focus'],
    waveLyricEffect: ['highlight', 'drop', 'glide', 'type', 'flow'],
    fullscreenParticles: ['none','snow','stars','comets','rain','hearts','mix'],
    lyricEffect: ['highlight', 'drop', 'glide', 'type', 'flow'],
    waveStyle: ['native', 'custom', 'rings'], wavePalette: ['auto', 'cover', 'custom'],
    sidebarDock: ['native', 'left', 'right', 'top', 'bottom'], sidebarAlign: ['start', 'center', 'end'],
    mode: ['solid', 'gradient', 'image', 'cover'], font: Object.keys(FONTS),
    spectrumPlacement: ['bar', 'page'], spectrumStyle: ['bars', 'line', 'wave', 'segments', 'dots'],
    spectrumGradient: ['solid', 'vertical', 'horizontal', 'diagonal'], spectrumLayout: ['flow', 'mirror'],
    spectrumOverlay: ['none', 'grid', 'echo'], spectrumIdle: ['line', 'hide'],
    spectrumDynamics: ['balanced', 'soft', 'punch'],
    playlistGradient: ['native', 'palette', 'theme', 'solid', 'off'],
    likedShape: ['native', 'star', 'diamond', 'image'], likedMotion: ['off', 'pulse', 'sparkle'],
    mediaFit: ['cover', 'contain'], barFit: ['cover', 'contain'], barImagePosition: ['center', 'top', 'bottom'],
    portraitEffect: ['off', 'glow', 'outline', 'both', 'bloom'], portraitColorSource: ['theme', 'background', 'custom'],
    vibeTrackLayout: ['native', 'noArtist', 'artist', 'time'],
    waveClock: ['off', 'time', 'date'], edgeGlow: ['off', 'app', 'wave'],
    edgeGlowStyle: ['full', 'horizontal', 'vertical', 'corners'],
    clockPosition: ['topLeft', 'topCenter', 'topRight', 'bottomLeft', 'bottomCenter', 'bottomRight'],
    clockFont: ['system', 'rounded', 'mono', 'serif'], clockFormat: ['24', '12'], clockDatePosition: ['above', 'below'],
    clockStyle: ['folio','metro','editorial','digital', 'tiles', 'stacked', 'outline', 'analog', 'orbit'], clockMarks: ['none', 'hours', 'minutes'],
    navBrand: ['native', 'custom', 'vkusno'],
    patternStyle: [...Object.keys(PATTERNS), ...Object.keys(LINE_PATTERNS)], patternScope: ['app', 'wave'], patternPalette: ['theme', 'custom'],
    patternMotion: ['still', 'drift', 'shimmer', 'both'], patternDirection: Object.keys(PATTERN_DIRECTIONS),
    patternBeatEffect: Object.keys(PATTERN_BEAT_EFFECTS),
    smartPaletteStyle: Object.keys(PALETTE_VARIANTS),
    motionCurve: ['smooth', 'soft', 'snappy', 'linear'], barLayout: ['native', 'compact', 'center', 'spacious', 'floating'],
    barProgressMode: ['native', 'always', 'minimal']
  };
  const COLORS = ['lyricInk','lyricSungInk','lyricAccentInk','waveLyricInk','waveLyricSungInk','waveLyricAccentInk',...waveKeys.map(k=>'wave'+k+'Fill'),'waveTint', 'accent', 'background', 'panel', 'text', 'textSecondary', 'gradientEnd', 'sidebar', 'player',
    'sidebarEnd', 'spectrumStart', 'spectrumMid', 'spectrumEnd', 'vibeIcon', 'vibeTransport', 'playlistStart', 'playlistEnd', 'likedColor',
    'accentHover', 'accentPress', 'vibeFill', 'vibeHover', 'vibePlayFill', 'playlistPrimary', 'playlistPrimaryText',
    'playlistSecondary', 'playlistSecondaryText', 'playlistFilter', 'playlistFilterText', 'playlistFilterBorder', 'playlistSelected',
    'playlistButtonHover', 'playlistSearchFill', 'playlistSearchText', 'barButtonFill', 'barButtonText', 'barButtonHover',
    'portraitColor', 'navigationFill', 'navigationText', 'patternPrimary', 'patternSecondary', 'sidebarEdgeColor',
    'edgeGlowStart', 'edgeGlowEnd', 'clockColor', 'clockFill', 'clockAccent'];
  const RANGES = {
    lyricTilt:[-24,24,'°'],waveLyricTilt:[-24,24,'°'],
    lyricWeight:[350,950,''],waveLyricWeight:[350,950,''],lyricContextOpacity:[5,100,'%'],waveLyricContextOpacity:[5,100,'%'],
    lyricTopBlur:[0,12,'px'],lyricBottomBlur:[0,12,'px'],waveLyricTopBlur:[0,12,'px'],waveLyricBottomBlur:[0,12,'px'],
    lyricSize:[45,155,'%'],waveLyricSize:[45,155,'%'],lyricWidth:[50,100,'%'],waveLyricWidth:[50,100,'%'],
    lyricSpacing:[75,160,'%'],waveLyricSpacing:[75,160,'%'],lyricMotionAmount:[0,150,'%'],waveLyricMotionAmount:[0,150,'%'],
    lyricFadeTop:[0,45,'%'],lyricFadeBottom:[0,45,'%'],waveLyricFadeTop:[0,45,'%'],waveLyricFadeBottom:[0,45,'%'],
    particleBrightness:[10,100,'%'], particleDensity:[25,220,'%'], particleBeat:[0,150,'%'],
    ...waveEntries(k => [[k+'Opacity',[0,100,'%']],[k+'Blur',[0,32,'px']],[k+'Round',[0,64,'px']]]),
    navOpacity:[0,100,'%'], navHomeOpacity:[0,100,'%'], navBlur:[0,40,'px'], navRound:[0,60,'px'],
    waveNativeOpacity: [0, 100, '%'], waveOpacity: [0, 100, '%'], waveTone: [10, 100, '%'], waveBeat: [0, 180, '%'], waveSensitivity:[10,100,'%'], waveRelease:[100,900,'мс'],
    vibeAdaptiveCoverSize: [35, 100, '%'], sidebarSize: [44, 120, 'px'], sidebarGap: [0, 28, 'px'], sidebarInset: [0, 36, 'px'],
    sidebarIconSize: [14, 38, 'px'],
    waveClockSize: [35, 190, '%'], clockWeight: [200, 850, ''], clockSpacing: [-8, 18, '%'],
    clockX: [0, 100, 'px'], clockY: [0, 120, 'px'], clockDateSize: [12, 62, '%'],
    clockTilt: [-48,48,'°'], clockOpacity: [10, 100, '%'], clockPlate: [0, 100, '%'], clockRadius: [0, 48, 'px'], clockGlow: [0, 40, 'px'],
    edgeGlowStrength: [0, 100, '%'], edgeGlowInset: [0, 40, 'px'], edgeGlowRadius: [0, 60, 'px'],
    edgeGlowWidth: [0, 12, 'px'], edgeGlowHalo: [0, 100, '%'], edgeGlowSpread: [0, 80, 'px'], edgeGlowAngle: [0, 360, '°'],
    blur: [0, 40, 'px'], round: [0, 40, 'px'], panelOpacity: [0, 100, '%'], barOpacity: [0, 100, '%'],
    backgroundDim: [0, 80, '%'], gradientAngle: [0, 360, '°'], cardRound: [0, 40, 'px'], scale: [85, 125, '%'],
    vibeCoverOpacity: [0, 100, '%'], vibeTrackOpacity: [0, 100, '%'], vibeControlsOpacity: [0, 100, '%'],
    spectrumOpacity: [0, 100, '%'], spectrumBands: [16, 120, ''], spectrumHeight: [6, 45, '%'],
    spectrumGain: [25, 250, '%'], spectrumResponse: [5, 100, '%'], playlistOpacity: [0, 100, '%'],
    mediaX: [0, 100, '%'], mediaY: [0, 100, '%'], mediaBlur: [0, 30, 'px'], mediaOpacity: [0, 100, '%'],
    sidebarAngle: [0, 360, '°'], likedOpacity: [10, 100, '%'], likedScale: [70, 140, '%'], likedMotionSpeed: [500, 5000, 'мс'],
    spectrumWidth: [20, 100, '%'], spectrumLineWidth: [1, 8, 'px'],
    spectrumRound: [0, 14, 'px'], spectrumGlow: [0, 100, '%'], spectrumOverlayAmount: [0, 100, '%'], spectrumTaper: [0, 100, '%'],
    vibeButtonRound: [0, 48, 'px'], vibeWheelOpacity: [15, 100, '%'], vibeAiOpacity: [15, 100, '%'],
    playlistAngle: [0, 360, '°'], playlistFade: [25, 100, '%'], playlistDepth: [0, 100, '%'],
    playlistButtonOpacity: [0, 100, '%'], playlistButtonRound: [0, 48, 'px'], playlistCoverRound: [0, 48, 'px'],
    playlistSearchOpacity: [0, 100, '%'], playlistSearchRound: [0, 40, 'px'],
    barButtonOpacity: [0, 100, '%'], barButtonRound: [0, 48, 'px'],
    portraitOutline: [1, 8, 'px'], portraitSpread: [4, 48, 'px'], portraitIntensity: [0, 100, '%'],
    portraitBeatStrength: [0, 250, '%'], portraitBeatSensitivity: [10, 100, '%'], portraitBeatRelease: [80, 900, 'мс'],
    patternOpacity: [0, 100, '%'], patternDensity: [10, 100, '%'], patternSize: [45, 200, '%'],
    patternCell: [18, 144, 'px'], patternLineWidth: [1, 5, 'px'], patternJunctions: [0, 100, '%'],
    patternGlow: [0, 16, 'px'], patternSeed: [1, 65535, ''], patternPeriod: [6, 90, 'с'],
    patternX: [0, 100, '%'], patternY: [0, 100, '%'], patternNativeOpacity: [0, 100, '%'],
    patternBeatStrength: [0, 200, '%'], patternBeatSensitivity: [10, 100, '%'], patternBeatRelease: [80, 900, 'мс'],
    smartTransition: [400, 8000, 'мс'], smartTransitionFps: [15, 500, 'FPS'], smartStrength: [0, 100, '%'],
    ...Object.fromEntries(smartGroups.map(key => [key + 'Amount', [0, 100, '%']])),
    motionDuration: [80, 1600, 'мс'], motionCardScale: [100, 112, '%'], motionCardLift: [0, 20, 'px'],
    motionAuraSpeed: [800, 8000, 'мс'], motionBackgroundSpeed: [4, 60, 'с'], glowIntensity: [0, 100, '%'],
    barHeight: [56, 140, 'px'], barCoverSize: [36, 112, 'px'], barControlsSize: [70, 150, '%'],
    barTextScale: [70, 140, '%'], barGap: [0, 36, 'px'], barProgressSize: [1, 12, 'px'],
    contrastLevel: [30, 70, ':1'], navigationOpacity: [0, 100, '%'], navigationRound: [0, 48, 'px']
  };
  const TOGGLES = ['navSeparateHome','navCustomColor',...waveKeys.map(k=>'wave'+k+'Custom'),'enabled', 'manualScale', 'separateSurfaces', 'widePlayer', 'playerOverlay', 'visualizer', 'addonEnabled', 'addonPalette',
    'vibeAnimation', 'hideVibeTrack', 'hideVibeControls', 'appMediaEnabled', 'barCustom', 'barSpectrum', 'sidebarGradient',
    'showVibePortrait', 'showVibeHeading', 'showCornerAppVersion', 'showCornerLoaderVersion',
    'showCornerAudioFormat', 'patternEnabled', 'portraitBeat', 'waveClearRail', 'vibeAdaptiveCover', 'vibeHideCoverWithPortrait',
    'sidebarCompact', 'sidebarCollapsed', 'waveAlbumCard', 'edgeGlowCustom',
    'clockCustom', 'clockSeconds',
    'sidebarEdgeHint', 'sidebarEdgeCustom',
    'customVibeIcons', 'aiTrackCards', 'showVibeWheel', 'playlistButtons', 'likedCustom', 'likedTintImage',
    'customAccentStates', 'spectrumPeaks', 'customVibeButtons', 'hideVibeVolume', 'hideVibeMenu', 'hideVibeLike', 'hideVibeRepeat',
    'hideVibeDislike', 'hideVibePrevious', 'hideVibeNext', 'showArtistName', 'showSoloCover', 'showArtistCover', 'showWaveTrackName', 'showWaveTrackArtist', 'showWaveTime', 'showWaveContext', 'hideVibePlay', 'hideBarVolume', 'hideBarQueue', 'hideBarCover', 'hideBarTitle', 'hideBarArtist', 'hideBarRepeat',
    'playlistCustomButtons', 'playlistCoverCustom', 'playlistSearchCustom', 'barButtonsCustom',
    'smartTheme', ...smartGroups,
    'motionEnabled', 'motionCards', 'motionAura', 'motionBackground',
    'contrastGuard', 'navigationCustom'];
  const isDataImage = s => typeof s === 'string' && s.length < 3_500_000 &&
    /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/]+={0,2}$/i.test(s);
  const bounded = (n, min, max, fallback) =>
    typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;

  const navIds = raw => typeof raw === 'string' ? [...new Set(raw.slice(0, 12000).split('|')
    .filter(key => /^[A-Za-z0-9_.:/%~-]{1,150}$/.test(key)))].slice(0, 80) : [];

  function sanitizeTheme(input) {
    const value = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
    const safe = { ...DEFAULT };
    const sources = typeof value.lyricSources==='string' ? value.lyricSources.split(',').filter(id=>lyricSourceOrder.includes(id)) : [];
    if (!sources.includes("replacement")) sources.unshift("replacement");
    safe.lyricSources = [...new Set([...sources,...lyricSourceOrder])].join(',');
    for (const key of COLORS) {
      const raw = value[key];
      if (typeof raw === 'string' && /^#[\da-f]{6}$/i.test(raw)) safe[key] = raw.toUpperCase();
    }
    if (!/^#[\da-f]{6}$/i.test(value.spectrumMid) && (value.spectrumStart || value.spectrumEnd)) {
      safe.spectrumMid = mixHex(safe.spectrumStart, safe.spectrumEnd, .5);
    }
    if (!/^#[\da-f]{6}$/i.test(value.textSecondary) && value.text) {
      safe.textSecondary = mixHex(safe.text, safe.background, .15);
    }
    for (const [key, [min, max]] of Object.entries(RANGES)) {
      const raw = key === 'cardRound' && value.version === 1 ? value.round : value[key];
      safe[key] = bounded(raw, min, max, DEFAULT[key]);
    }
    for (const [key, values] of Object.entries(CHOICE)) {
      if (values.includes(value[key])) safe[key] = value[key];
    }
    // Imported 0.7.0 themes retain an effect after the old animation and contour are replaced.
    if (['mist', 'ribbons', 'orbits'].includes(value.waveStyle)) safe.waveStyle = 'custom';
    if (value.portraitEffect === 'ribbon') safe.portraitEffect = 'bloom';
    for (const key of [...TOGGLES, 'fullscreenTheme', 'fullscreenGlass', 'wordSync', 'lyricDepth', 'lyricHold', 'lyricKeywords', 'lyricAccentOutline', 'lyricPredict', 'lyricLookahead', 'lyricAttribution', 'lyricNotice', 'lyricPauseDots', 'lyricPauseSync', 'lyricSkipSync', 'waveLyricsButton', 'hideWaveLyricsWithoutText', 'waveLyricsSame', 'lyricOffsetButton', 'waveLyricOffsetButton', 'waveOffsetButtonSame', 'lyricCustomColors','waveLyricCustomColors', ...Object.keys(DEFAULT).filter(key => /^full[A-Z]/.test(key)), 'normalizeEffects', 'hideCornerPromo', 'hideNavAvatar']) {
      if (typeof value[key] === 'boolean') safe[key] = value[key];
    }
    for (const key of ['hideVibePrevious','hideVibeNext']) {
      if (!(key in value) && value.hideVibeSkip === true) safe[key] = true;
    }
    if (value.vibeAdaptiveCover === true && !Object.hasOwn(value, 'vibeHideCoverWithPortrait')) safe.vibeHideCoverWithPortrait = true;
    for (const [key,old] of [['navOpacity','panelOpacity'],['navHomeOpacity','panelOpacity'],['navBlur','blur'],['navRound','round']]) {
      if (!(key in value)) safe[key] = safe[old];
    }
    if (!('navCustomColor' in value)) safe.navCustomColor = safe.separateSurfaces;
    if (value.vibeCoverFocus === true) safe.vibeAdaptiveCover = true;
    if (safe.vibeTrackLayout === 'native' && (value.vibeCoverFocus === true || value.showVibeArtist === false)) {
      safe.vibeTrackLayout = 'noArtist';
    }
    for (const [key, max] of Object.entries({ name: 60, customCss: 20_000 })) {
      if (typeof value[key] === 'string') safe[key] = value[key].slice(0, max);
    }
    if (typeof value.patternSymbols === 'string') {
      safe.patternSymbols = Array.from(value.patternSymbols.slice(0, 96).replace(/[\p{Cc}\p{Cf}\p{Cs}]/gu, ''))
        .slice(0, 16).join('');
    }
    for (const key of ['sidebarOrder', 'sidebarHidden']) safe[key] = navIds(value[key]).join('|');
    if (value.homeLayout) {
      const layout = decodeHomeLayout(value.homeLayout);
      if (Object.keys(layout).length) safe.homeLayout = JSON.stringify(layout);
    }
    safe.wallpaper = isDataImage(value.wallpaper) ? value.wallpaper : '';
    safe.barWallpaper = isDataImage(value.barWallpaper) ? value.barWallpaper : '';
    safe.navLogo = isDataImage(value.navLogo) && value.navLogo.length < 400000 ? value.navLogo : '';
    safe.likedImage = isDataImage(value.likedImage) ? value.likedImage : '';
    if (Array.isArray(value.addonSheets) && value.addonSheets.length <= 24) {
      let remaining = MAX_ADDON;
      const sheets = [];
      for (const sheet of value.addonSheets) {
        if (typeof sheet?.name !== 'string' || typeof sheet?.css !== 'string' ||
          !sheet.css.trim() || sheet.css.includes('\0') || sheet.css.length > remaining) break;
        sheets.push({ name: sheet.name.slice(0, 100), css: sheet.css });
        remaining -= sheet.css.length;
      }
      if (sheets.length === value.addonSheets.length) safe.addonSheets = sheets;
    }
    safe.addonEnabled = safe.addonEnabled && safe.addonSheets.length > 0;
    return safe;
  }

  function readTheme() {
    for (const [key, version] of [[KEY, 2], [LEGACY_KEY, 1]]) {
      try {
        const value = JSON.parse(localStorage.getItem(key));
        if (value?.version === version) {
          // Older profiles persisted the old default even when the switch was untouched.
          if (!value.lyricPauseDefaults) value.lyricPauseDots=false;
          if (value.name === 'Вкусно — и точка' && value.navBrand === 'vkusno' &&
              value.sidebarDock === 'top' && value.sidebarSize === 56 && value.sidebarInset === 12 &&
              !Object.hasOwn(value,'waveRelease')) {
            value.sidebarDock = 'native';
            value.sidebarCollapsed = false;
          }
          return sanitizeTheme(value);
        }
      } catch { /* A damaged entry should not block the legacy theme. */ }
    }
    return { ...DEFAULT };
  }

  const PLAYLIST = ':is([class*="PlaylistPage_wrapper__"],[class*="PlaylistPage_root__"],[data-test-id="PLAYLIST_PAGE"])';
  const PLAYLIST_HEADER = `${PLAYLIST} [class*="CommonPageHeader_controlsContainer__"]`;
  const PLAYLIST_PLAY = ':is([class*="CommonPageHeader_playControl__"],[data-test-id="PLAY_BUTTON"],[data-test-id="PAUSE_BUTTON"])';
  const PLAYLIST_FILTER = `${PLAYLIST} [class*="PlaylistFilters_carousel__"] button`;
  const PLAYLIST_SELECTED = PLAYLIST_FILTER + ':is([aria-pressed="true"],[aria-selected="true"],[aria-current="true"])';
  const PLAYLIST_SEARCH = ':is(input[data-test-id="PLAYLIST_SEARCH_INPUT"],input[data-test-id="SEARCH_PLAYLIST_INPUT"],input[aria-label="Поиск трека"],input[placeholder="Поиск трека"])';
  const SEARCH_BOX = '[class*="AnimatedSearchInput_root__"]';
  const SEARCH_INPUT = 'input[data-test-id="SEARCH_PAGE_SEARCH_INPUT"]';
  const SEARCH_PAGE = ':is([data-test-id="SEARCH_PAGE"],[class*="SearchPage_root__"])';
  const SEARCH_TRACK = '[class*="CommonTrack_root__"]:not([class*="CommonTrack_root_disabled__"],[aria-disabled="true"])';
  const BUNDLED_SEARCH_AUDIO = /* YMC_SEARCH_AUDIO */ {};
  const SEARCH_SURPRISES = new Map([
    ['6767', { id: '67', query: 'Gazan 67 (Six Seven)', titles: ['67 six seven', '67'], artists: ['gazan', 'газан'] }],
    ['катя катерина эх душа', { id: 'katya' }],
    ['кирилл лох', { id: 'kirill', query: 'Казённый Унитаз Супер унитаз', titles: ['супер унитаз'], artists: ['казенный унитаз'] }]
  ]);
  const VIBE_PLAY = 'button:is([class*="VibePlayerControls_playButton__"],[class*="VibePlayerControls_playButton_playing__"],[class*="VibePlayerBar_button_play__"],[class*="VibePlayerBar_playButton__"],[data-test-id="PLAY_BUTTON"],[data-test-id="PAUSE_BUTTON"],[aria-label="Пауза" i],[aria-label="Играть" i],[aria-label="Воспроизвести" i],[aria-label="Pause" i],[aria-label="Play" i])';
  const VIBE_ALBUM = '[class*="VibePage_albumCover__"]:not([class*="VibePage_albumCover_hidden__"])';
  const VIBE_ALBUM_IMAGE = ':is([class*="AlbumCover_coverContainer__"],[data-test-id="VIBE_PLAYERBAR_ALBUM_COVER"])';
  const VIBE_TRANSPORT = ':is([data-test-id="VIBE_PLAYERBAR"],[class*="VibePlayerBar_root__"],[class*="VibePlayerControls_root__"])';
  const VIBE_LYRICS_BUTTON = '[data-ymc-wave-lyrics-button]';
  const VIBE_PREVIOUS = ':is([data-test-id="PREVIOUS_TRACK_BUTTON"],[data-test-id="PREV_TRACK_BUTTON"],[class*="VibePlayerBar_button_backward"],button[aria-label*="Предыдущ" i],button[aria-label*="Previous" i])';
  const VIBE_DYNAMIC_HEADING = '[data-test-id="VIBE_DYNAMIC_TITLE_VIBE"]';
  const VIBE_OTHER_TITLES = ':is(' + VIBE_DYNAMIC_HEADING + ',[data-test-id="VIBE_DYNAMIC_TITLE_GENERATIVE"],[data-test-id="VIBE_DYNAMIC_TITLE_NON_MUSIC_ENTITY_TITLE"])';
  const VIBE_HERO = '[class*="VibePage_root__"], [data-test-id="VIBE_PAGE"]';
  const VIBE_TRACK_NAME = ':is([data-test-id="VIBE_PLAYERBAR_TRACK_NAME"],[class*="VibePlayerbarMeta_trackName__"])';
  const VIBE_TRACK_ARTIST = '[class*="VibePlayerbarMeta_artists__"]';
  const VIBE_TIMECODE = ':is([data-test-id="VIBE_PLAYERBAR_TIMECODE"],[class*="VibePlayerbarMeta_timecodeOverlay__"])';
  const PORTRAIT = ':is([data-test-id="VIBE_ARTIST_COVER"],[class*="VibeArtistCover_root__"])';
  const SELECTOR = {
    layout: '[class*="DefaultLayout_root"]',
    surface: '[class*="DefaultLayout_root"], [class^="Content_root"], [class*=" Content_root"], [class*="MainPage_root"], [class*="MainPage_content"], [class^="Layout_root"], [class*=" Layout_root"]',
    sidebar: '[class*="NavbarDesktop_root"], [class*="Navbar_root"], [class*="Sidebar_root"], [class*="MainPage_sidebar"]',
    player: ':is(section[class*="PlayerBarDesktop"],[data-test-id="PLAYERBAR_DESKTOP"])',
    vibe: ':is([data-test-id="VIBE_PLAYERBAR"],[class*="VibePlayerBar_root__"])',
    vibeAnimation: '[class*="VibePage_vibeAnimation__"], [class*="VibeBlock_vibeAnimation__"], [class*="VibeWidgetAnimation_root__"]',
    vibeTrack: '[data-test-id="VIBE_PLAYERBAR_TIMECODE_SLIDER"]',
    vibeButtons: 'button:is([class*="VibePlayerBar_button__"],[class*="VibePlayerBar_playButton__"],[data-test-id="VIBE_CONTEXT_MENU_BUTTON"])',
    vibeControls: '[class*="VibePlayerControls_root__"]',
    vibeAi: '[class*="VibePage_words__"], [data-test-id="WORDS_CARD_FULLSCREEN_MESSAGE"]',
    vibeWheel: '[class*="VibePage_wheel__"], [data-test-id="WHEEL_DESKTOP"], [data-test-id="WHEEL_MOBILE"]',
    portrait: PORTRAIT + ' img:is([src]:not([src=""]),[srcset]:not([srcset=""]))',
    vibeArtist: ':is([data-test-id="VIBE_DYNAMIC_ARTISTS"],[class*="VibeDynamicArtists_root__"]):not(:has(' + VIBE_OTHER_TITLES + '))',
    vibeHeading: VIBE_DYNAMIC_HEADING + ', [data-test-id="RESET_VIBE_CONTEXT_STATIC_TEXT"]',
    cornerVersion: '[class*="MainPage_betaSlot"] [data-test-id="RELEASE_NOTES_BUTTON"]',
    cornerLoader: '[class*="MainPage_betaSlot"] .ymmods-modver',
    cornerFormat: '[class*="MainPage_betaSlot"] .ymmods-quality.ymmods-in-slot',
    vibeText: '[class*="VibePage_text__"], [class*="VibePage_words__"], [class*="VibePage_words__"] :is(button,a,p,span), [data-test-id="WORDS_CARD_TEXT"], [class*="WordsCard_text__"], [data-test-id="VIBE_DYNAMIC_ARTISTS"], [data-test-id="VIBE_DYNAMIC_ARTISTS"] a, [data-test-id="WHEEL_ITEM_TITLE"], [data-test-id="WHEEL_ITEM_DESCRIPTION"], [data-test-id="WHEEL_ITEM_TITLE"] *, [class*="VibePlayerbarTrackName_trackNameText__"]',
    barText: '[class*="PlayerBarDesktopWithBackgroundProgressBar_description__"], [class*="PlayerBarDesktopWithBackgroundProgressBar_description__"] a, [class*="PlayerBarDesktopWithBackgroundProgressBar_artists__"], [class*="PlayerBarDesktopWithBackgroundProgressBar_artistLink__"], [class*="PlayerBarDesktopWithBackgroundProgressBar_description__"] [class*="Meta_title__"], [class*="PlayerBarDesktopWithBackgroundProgressBar_description__"] [class*="Meta_artists__"]',
    playlistBackdrop: `[class*="PlaylistPage_averageColorBackground__"], ${PLAYLIST} [class*="AverageColorBackground_root__"]`,
    playlistPlay: `${PLAYLIST_HEADER} ${PLAYLIST_PLAY}`,
    playlistSecondary: `${PLAYLIST_HEADER} button:not(${PLAYLIST_PLAY})`,
    playlistCover: `${PLAYLIST} :is(img[class*="CommonPageHeader_cover__"],[class*="CommonPageHeader_coverContainer__"] img,[class*="PageHeaderPlaylistCover_root__"] img)`,
    playlistSearch: `${PLAYLIST} ${PLAYLIST_SEARCH}`,
    navigation: 'button:is([data-test-id="NAVIGATION_BACKWARD_BUTTON"],[data-test-id="NAVIGATION_FORWARD_BUTTON"],[aria-label="Вернуться назад"],[aria-label="Вернуться вперед"],[aria-label="Go back"],[aria-label="Go forward"])',
    barRow: '[class*="PlayerBarDesktopWithBackgroundProgressBar_player__"]',
    barInfo: '[class*="PlayerBarDesktopWithBackgroundProgressBar_info__"]',
    barInfoCard: '[class*="PlayerBarDesktopWithBackgroundProgressBar_infoCard__"]',
    barTitle: ':is([class*="Meta_title__"],[class*="Meta_trackTitle__"])',
    barArtist: ':is([class*="Meta_artists__"],[class*="PlayerBarDesktopWithBackgroundProgressBar_artists__"])',
    barControls: '[class*="PlayerBarDesktopWithBackgroundProgressBar_sonata__"]',
    barActions: '[class*="PlayerBarDesktopWithBackgroundProgressBar_meta__"]',
    barCover: ':is([data-test-id="PLAYERBAR_DESKTOP_COVER_CONTAINER"],[class*="PlayerBarDesktopWithBackgroundProgressBar_coverContainer__"])',
    barProgress: '[class*="PlayerBarDesktopWithBackgroundProgressBar_progressBar__"]',
    barThumb: '[class*="PlayerBarDesktopWithBackgroundProgressBar_thumb__"]',
    hoverButtons: '[class*="ArtistCard_playButton__"], [class*="PlaylistCard_playButton__"], [class*="TrackCard_playButton__"], [class*="ArtistCard_root__"] [class*="CardControls_"] button, [class*="PlaylistCard_root__"] [class*="CardControls_"] button, [class*="Track"][class*="_playButtonCell__"] button, [class*="TrackCard_root__"] [class*="CardControls_"] button',
    liked: 'svg:has(use[*|href*="#liked_"],use[*|href*="#likedVariant_"])',
    navbar: '[class*="NavbarDesktop_root__"]',
    profile: '[class*="NavbarDesktopUserWidget_userProfileContainer__"], [class*="NavbarDesktopUserWidget_unauthorizedBar__"]',
    fullscreen: '[data-test-id="FULLSCREEN_PLAYER_MODAL"], [class*="FullscreenPlayerDesktop_root__"]',
    cards: '[class*="PlaylistCard_root"], [class*="AlbumCard_root"], [class*="ArtistCard_root"]',
    track: '[class*="PlayerBarDesktopWithBackgroundProgressBar_meta"], [class*="Meta_root"]',
    progress: 'input[type="range"][class*="PlayerBarDesktopWithBackgroundProgressBar_slider"], input[type="range"][class*="FullscreenPlayerDesktopContent_slider"]'
  };
  const testId = id => `[data-test-id="${id}"]`;
  const repeatControl=':is([data-ymmods="repeat"],[data-test-id^="REPEAT_BUTTON"],[data-test-id="VIBE_CONTEXT_MENU_REPEAT_ITEM"],button:is([data-test-id*="REPEAT"],[class*="repeatButton" i],[aria-label*="повтор" i],[aria-label*="repeat" i]))';
  const PLAYER_ACTIONS = {
    prev: ['PREVIOUS_TRACK_BUTTON', 'PREV_TRACK_BUTTON'],
    toggle: ['PAUSE_BUTTON', 'PLAY_BUTTON'],
    next: ['NEXT_TRACK_BUTTON'],
    like: ['LIKE_BUTTON'],
    queue: ['PLAYERBAR_DESKTOP_PLAY_QUEUE_BUTTON', 'VIBE_CONTEXT_MENU_PLAY_QUEUE_ITEM']
  };
  const VIBE_VISIBILITY = {
    hideVibeVolume: ':is([class*="ChangeVolume_root__"],[class*="VibePlayerBar_changeVolume__"],button[aria-label*="звук" i],button[aria-label*="volume" i])',
    hideVibeMenu: 'button:is([data-test-id="CONTEXT_MENU_BUTTON"],[data-test-id="VIBE_CONTEXT_MENU_BUTTON"],[data-test-id="VIBE_PLAYERBAR_MORE"],[aria-label="Контекстное меню" i],[aria-label="Context menu" i],[aria-label="More options" i])',
    hideVibeLike: 'button:is([data-test-id="LIKE_BUTTON"],[aria-label="Нравится" i],[aria-label="Убрать лайк" i],[aria-label="Больше не нравится" i],[aria-label="Like" i],[aria-label="Unlike" i])',
    hideVibeDislike: 'button:is([data-test-id="DISLIKE_BUTTON"],[aria-label="Не нравится" i],[aria-label="Убрать дизлайк" i],[aria-label="Dislike" i],[aria-label="Remove dislike" i])',
    hideVibeRepeat: repeatControl,
    hideVibePrevious: VIBE_PREVIOUS,
    hideVibeNext: ':is([data-test-id="NEXT_TRACK_BUTTON"],button[aria-label*="Следующ" i],[class*="VibePlayerControls_skipButton__"]):not(:where('+VIBE_PREVIOUS+'))',
    hideVibePlay: VIBE_PLAY
  };
  const BAR_VISIBILITY = {
    hideBarVolume: ':is([class*="ChangeVolume_root__"],[class*="ChangeVolume_button__"],[class*="PlayerBarDesktopWithBackgroundProgressBar_volume__"])',
    hideBarQueue: '[data-test-id="PLAYERBAR_DESKTOP_PLAY_QUEUE_BUTTON"]',
    hideBarRepeat: repeatControl,
    hideBarCover: SELECTOR.barCover,
    hideBarTitle: SELECTOR.barTitle,
    hideBarArtist: SELECTOR.barArtist
  };

  const rgb = hex => { const n = parseInt(hex.slice(1),16); return (n >> 16)+','+(n >> 8 & 255)+','+(n & 255); };
  const rgba = (hex, percent) => `rgba(${rgb(hex)},${percent / 100})`;
  const linearChannel = Array.from({ length: 256 }, (_, i) => {
    const n = i / 255;
    return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
  });
  const luminance = hex => {
    const value = parseInt(hex.slice(1), 16);
    return .2126 * linearChannel[value >> 16] + .7152 * linearChannel[value >> 8 & 255] + .0722 * linearChannel[value & 255];
  };

  function readableText(text, surface, minimum = 4.5) {
    const foreground = luminance(text), background = luminance(surface);
    const contrast = (Math.max(foreground, background) + .05) / (Math.min(foreground, background) + .05);
    return contrast >= minimum ? text : contrastRatio('#000000', surface) >= contrastRatio('#FFFFFF', surface) ? '#000000' : '#FFFFFF';
  }
  const contrastRatio = (foreground, background) => {
    const a = luminance(foreground), b = luminance(background);
    return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  };
  function blendRGB(a,b,f) {
    const r=Math.round((a>>>16)*(1-f)+(b>>>16)*f);
    const g=Math.round((a>>8&255)*(1-f)+(b>>8&255)*f);
    const blue=Math.round((a&255)*(1-f)+(b&255)*f);
    return (r<<16)|(g<<8)|blue;
  }
  const hexRGB=n=>'#'+n.toString(16).padStart(6,'0').toUpperCase();
  const mixHex = (from,to,amount) => from===to ? from :
    hexRGB(blendRGB(parseInt(from.slice(1),16),parseInt(to.slice(1),16),amount));
  const contrastCache = new Map();
  function tintedInk(ink,surfaces,minimum=4.5) {
    const key = ink + '/' + surfaces.join('/') + '/' + minimum;
    if (contrastCache.has(key)) return contrastCache.get(key);
    const color = resolveTintedInk(ink,surfaces,minimum);
    if (contrastCache.size >= 256) contrastCache.clear();
    contrastCache.set(key,color);
    return color;
  }
  function resolveTintedInk(ink, surfaces, minimum) {
    const levels = surfaces.map(luminance);
    const score = color => {
      const inkLevel = luminance(color) + .05;
      return Math.min(...levels.map(level => Math.max(inkLevel, level + .05) / Math.min(inkLevel, level + .05)));
    };
    if (score(ink) >= minimum) return ink;
    const candidates = ['#FFFFFF', '#000000'].map(end => {
      if (score(end) < minimum) return { color: end, amount: 1 };
      let low = 0, high = 1;
      for (let step = 0; step < 9; step++) {
        const mid = (low + high) / 2;
        if (score(mixHex(ink, end, mid)) >= minimum) high = mid;
        else low = mid;
      }
      return { color: mixHex(ink, end, high), amount: high };
    });
    const passing = candidates.filter(({ color }) => score(color) >= minimum).sort((a, b) => a.amount - b.amount);
    if (passing.length) return passing[0].color;
    return [ink, ...candidates.map(({ color }) => color)].sort((a, b) => score(b) - score(a))[0];
  }
  const smartGroupEnabled = (t, group) => Boolean(t.enabled && t.smartTheme && t[group] && t[group + 'Amount'] && t.smartStrength);
  const smartOn = (t, group) => Boolean(t.coverColors && smartGroupEnabled(t, group));
  const smartOwnsBackdrop = t => smartGroupEnabled(t, 'smartBackground') || smartGroupEnabled(t, 'smartGradient');
  const guardedInk = (t, ink, fill) => t.contrastGuard ? readableText(ink, fill, t.contrastLevel / 10) : ink;
  const blendedFill = (fill, opacity, behind) => mixHex(behind, fill, opacity / 100);
  const panelFill = (t, fill = t.panel) => blendedFill(fill, t.panelOpacity, t.background);
  const motionCurve = value => ({ smooth:'cubic-bezier(.22,1,.36,1)', soft:'ease-in-out',
    snappy:'cubic-bezier(.2,.9,.3,1.25)', linear:'linear' }[value]);
  const ACTIVE = 'html[data-ymc-active="yes"]';
  const scoped = selectors => selectors.split(', ').map(s => `${ACTIVE} ${s}`).join(', ');
  // Rem tokens adapted from Next-Music-Client v3.11.1, src/inject/noAutoZoom.css (MIT).
  const SCALE_TOKENS = `
    --ym-font-size-label-xs: 0.75rem;
    --ym-font-size-label-s: 0.8125rem;
    --ym-font-size-label-m: 0.875rem;
    --ym-font-size-label-l: 1rem;
    --ym-font-size-headline-xs: 1.25rem;
    --ym-font-size-headline-s: 1.375rem;
    --ym-font-size-headline-m: 1.5rem;
    --ym-font-size-headline-l: 1.625rem;
    --ym-font-size-headline-xl: 2rem;
    --ym-spacer-size-xs: 0.5rem;
    --ym-spacer-size-s: 0.625rem;
    --ym-spacer-size-m: 0.75rem;
    --ym-spacer-size-l: 1rem;
    --ym-spacer-size-xl: 1.25rem;
    --ym-spacer-size-xxl: 1.5rem;
    --ym-icon-size-xxs: 1.25rem;
    --ym-icon-size-xs: 1.5rem;
    --ym-icon-size-s: 1.75rem;
    --ym-icon-size-m: 2rem;
    --header-height: 3.75rem;
    --player-bar-height: 5rem;
  `.trim().split('\n').map(line => line.trim().replace(/;$/, ' !important;')).join('\n');
  const cssUrl = url => `url("${url.replace(/["\\\n\r\f]/g, c => `\\${c.codePointAt(0).toString(16)} `)}")`;
  const assetUrls = new Map();
  function assetPaint(url, paint) {
    if (paint === literal) return cssUrl(url);
    if (!assetUrls.has(url)) {
      if (assetUrls.size >= 4) assetUrls.delete(assetUrls.keys().next().value);
      assetUrls.set(url, cssUrl(url));
    }
    return paint(assetUrls.get(url));
  }

  function likedMask(t) {
    if (t.likedShape === 'image') return t.likedImage;
    const path = { star: 'M12 1 15.5 8 23 9 17.5 14.5 19 22 12 18.3 5 22 6.5 14.5 1 9 8.5 8Z',
      diamond: 'M12 1 23 12 12 23 1 12Z' }[t.likedShape];
    return path ? 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="' + path + '"/></svg>') : '';
  }

  function playlistBackground(t, paint = literal) {
    if (t.playlistGradient === 'native' && !smartOn(t, 'smartPlaylist')) return '';
    if (t.playlistGradient === 'off') return 'none';
    const fromPalette = t.playlistGradient === 'palette' && !smartOn(t, 'smartPlaylist');
    const start = fromPalette ? t.panel : t.playlistStart;
    const end = fromPalette ? t.background : t.playlistEnd;
    if (t.playlistGradient === 'solid') return paint(rgba(start, t.playlistOpacity));
    return `linear-gradient(${t.playlistAngle}deg,${paint(rgba(start,t.playlistOpacity))} 0%,${paint(rgba(end,t.playlistOpacity * t.playlistDepth / 100))} ${t.playlistFade * .62}%,transparent ${t.playlistFade}%)`;
  }

  function playlistColors(t) {
    const custom = t.playlistCustomButtons, painted = custom || smartOn(t, 'smartButtons');
    const opacity = custom ? t.playlistButtonOpacity : Math.max(65, t.panelOpacity);
    const primary = painted ? t.playlistPrimary : t.accent;
    const secondary = painted ? t.playlistSecondary : t.panel;
    const filter = painted ? t.playlistFilter : t.panel;
    const ink = (chosen, fill, alpha) => {
      const surface = blendedFill(fill, alpha, t.background);
      const minimum = t.contrastGuard ? t.contrastLevel / 10 : custom ? 0 : 4.5;
      return smartOn(t, 'smartButtons') ? tintedInk(chosen, [surface], minimum) : readableText(chosen, surface, minimum);
    };
    return {
      primary,
      primaryText: ink(painted ? t.playlistPrimaryText : t.background, primary, custom ? opacity : 100),
      secondary,
      secondaryText: ink(painted ? t.playlistSecondaryText : t.text, secondary, opacity),
      filter,
      filterText: ink(painted ? t.playlistFilterText : t.text, filter, opacity),
      filterBorder: custom || smartOn(t, 'smartButtons') ? t.playlistFilterBorder : null,
      selected: painted ? t.playlistSelected : t.accent,
      hover: painted ? t.playlistButtonHover : t.accent,
      opacity,
      radius: custom ? t.playlistButtonRound : null
    };
  }

  const literal = value => value;
  function buttonRules(selector, { fill, ink, hover, opacity, radius, behind = fill, minimum = 4.5, tonal = false }, paint = literal) {
    const hoverSurface = blendedFill(hover, opacity, behind);
    return `${scoped(selector)} {
      background-color:${paint(rgba(fill, opacity))} !important; color:${paint(ink)} !important;
      ${radius === null ? '' : `border-radius:${radius}px !important;`}
    }
    ${scoped(selector + ':is(:hover,:focus-visible):not(:disabled,[aria-disabled="true"])')} {
      background-color:${paint(rgba(hover, opacity))} !important;
      color:${paint(tonal ? tintedInk(ink, [hoverSurface], minimum) : readableText(ink, hoverSurface, minimum))} !important;
    }`;
  }

  function playlistStyles(t, useCustomizerPalette, paint) {
    const background = playlistBackground(t, paint);
    const paintButtons = t.playlistButtons && (useCustomizerPalette || t.playlistCustomButtons);
    const c = playlistColors(t);
    const smartButtons = smartOn(t, 'smartButtons');
    const minimum = t.contrastGuard ? t.contrastLevel / 10 : 0;
    const shape = { hover: c.hover, opacity: c.opacity, radius: c.radius, behind: t.background, minimum, tonal: smartButtons };
    const searchSurface = blendedFill(t.playlistSearchFill, t.playlistSearchOpacity, t.background);
    const searchInk = smartButtons ? tintedInk(t.playlistSearchText, [searchSurface], minimum)
      : guardedInk(t, t.playlistSearchText, searchSurface);
    const readableSearch = useCustomizerPalette && t.contrastGuard && t.coverColors;
    const searchContainer = `${PLAYLIST} [class*="SearchInput_root__"]:has(${PLAYLIST_SEARCH})`;
    return `
      ${background ? `${scoped(SELECTOR.playlistBackdrop)} {
        background:${background} !important; opacity:${background === 'none' ? 0 : 1} !important;
      }` : ''}
      ${paintButtons ? `
        ${buttonRules(SELECTOR.playlistSecondary, { ...shape, fill: c.secondary, ink: c.secondaryText }, paint)}
        ${buttonRules(SELECTOR.playlistPlay, { ...shape, fill: c.primary, ink: c.primaryText, opacity: c.radius === null ? 100 : c.opacity }, paint)}
        ${buttonRules(PLAYLIST_FILTER, { ...shape, fill: c.filter, ink: c.filterText }, paint)}
        ${c.filterBorder ? `${scoped(PLAYLIST_FILTER)} { border-color:${paint(c.filterBorder)} !important; box-shadow:inset 0 0 0 1px ${paint(c.filterBorder)} !important; }` : ''}
        ${scoped(PLAYLIST_SELECTED)} {
          border-color:${paint(c.selected)} !important;
          ${t.playlistCustomButtons ? `box-shadow:inset 0 0 0 1px ${paint(c.selected)} !important;` : ''}
        }
      ` : ''}
      ${t.playlistCoverCustom ? `${scoped(SELECTOR.playlistCover)} { border-radius:${t.playlistCoverRound}px !important; }` : ''}
      ${t.playlistSearchCustom || (smartButtons && t.playlistButtons) || readableSearch ? `
        ${scoped(searchContainer)}, ${scoped(SELECTOR.playlistSearch)} {
          background-color:${paint(readableSearch ? searchSurface : rgba(t.playlistSearchFill,t.playlistSearchOpacity))} !important;
          color:${paint(searchInk)} !important;
          ${t.playlistSearchCustom ? `border-radius:${t.playlistSearchRound}px !important;` : ''}
        }
        ${scoped(searchContainer + ' input')} { background-color:transparent !important; }
        ${scoped(SELECTOR.playlistSearch + '::placeholder')} {
          color:${paint(searchInk)} !important; opacity:${t.contrastGuard ? 1 : .72};
        }
      ` : ''}
    `;
  }

  function visibilityRules(scope, controls, t) {
    const hidden = Object.entries(controls).filter(([key]) => t[key]).map(([, selector]) => `${scope} ${selector}`);
    return hidden.length ? `${scoped(hidden.join(', '))} { display:none !important; }` : '';
  }

  function portraitEffectColor(t, backgroundColor) {
    if (smartOn(t, 'smartPortrait')) return t.portraitColor;
    if (t.portraitColorSource === 'custom') return t.portraitColor;
    return (t.portraitColorSource === 'background' && backgroundColor) || t.accent;
  }

  // Keep the filter graph stable across track colours. Only the flood
  // nodes need to change, not the morphology, blur or an SVG data URL.
  const smartPortraitFilter=t=>t.smartTheme && t.portraitEffect!=='off' && t.portraitIntensity>0;
  let portraitTintFilter, portraitTintShape;
  function syncPortraitTint(t,background) {
    if (!smartPortraitFilter(t)) {
      portraitTintFilter?.remove();
      portraitTintFilter=null;
      return;
    }
    const key=[t.portraitEffect,t.portraitSpread,t.portraitOutline,t.portraitIntensity].join('/');
    const color=portraitEffectColor(t,background);
    if (!portraitTintFilter?.isConnected || portraitTintShape!==key) {
      portraitTintFilter?.remove();
      const defs=waveFilter.firstElementChild;
      defs.insertAdjacentHTML('beforeend',portraitFilterMarkup('ymc-portrait-smart',t,color));
      portraitTintFilter=defs.lastElementChild;
      portraitTintShape=key;
    } else for (const flood of portraitTintFilter.querySelectorAll('feFlood')) {
      if (flood.getAttribute('flood-color')!==color) flood.setAttribute('flood-color',color);
    }
  }

  function portraitFilter(t, color) {
    if (t.portraitEffect === 'off' || t.portraitIntensity === 0) return 'none';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg">${portraitFilterMarkup('portrait', t, color)}</svg>`;
    return cssUrl('data:image/svg+xml,' + encodeURIComponent(svg) + '#portrait');
  }

  function portraitFilterMarkup(id, t, color) {
    const glow = t.portraitEffect !== 'outline';
    const outline = ['outline', 'both'].includes(t.portraitEffect);
    const bloom = t.portraitEffect === 'bloom';
    return `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB">
      ${glow ? `<feMorphology in="SourceAlpha" operator="dilate" radius="${t.portraitSpread / (bloom ? 3 : 6)}" result="spread"/>
      <feGaussianBlur in="spread" stdDeviation="${t.portraitSpread / (bloom ? 2.25 : 3)}" result="soft"/>
      <feFlood flood-color="${color}" flood-opacity="${t.portraitIntensity / 100}" result="auraPaint"/>
      <feComposite in="auraPaint" in2="soft" operator="in" result="glow"/>` : ''}
      ${outline ? `<feMorphology in="SourceAlpha" operator="dilate" radius="${t.portraitOutline}" result="edge"/>
      <feFlood flood-color="${color}" flood-opacity="${t.portraitIntensity / 100}" result="outlinePaint"/>
      <feComposite in="outlinePaint" in2="edge" operator="in" result="outline"/>` : ''}
      <feMerge>${glow ? '<feMergeNode in="glow"/>' : ''}${outline ? '<feMergeNode in="outline"/>' : ''}<feMergeNode in="SourceGraphic"/></feMerge>
    </filter>`;
  }

  const hasPortraitAura = t => t.showVibePortrait && t.portraitIntensity > 0 && ['glow', 'both', 'bloom'].includes(t.portraitEffect);
  const hasBeatAura = t => hasPortraitAura(t) && t.portraitBeat && t.portraitBeatStrength > 0;

  const navigationFill = t => t.navigationCustom ? blendedFill(t.navigationFill, t.navigationOpacity, t.background) : t.background;
  function navigationStyles(t, paint) {
    if (!t.navigationCustom && !t.contrastGuard) return '';
    const chosen = t.navigationCustom ? t.navigationText : t.text;
    const fill = navigationFill(t);
    const ink = smartOn(t, 'smartButtons') && t.contrastGuard ? tintedInk(chosen, [fill], t.contrastLevel / 10)
      : guardedInk(t, chosen, fill);
    const icon = SELECTOR.navigation + ' svg';
    return `
      ${scoped(SELECTOR.navigation)} {
        color:${paint(ink)} !important;
        ${t.navigationCustom ? `background-color:${paint(rgba(t.navigationFill, t.navigationOpacity))} !important;
        border-radius:${t.navigationRound}px !important;` : ''}
      }
      ${scoped(icon)} {
        color:${paint(ink)} !important;
        filter:drop-shadow(0 0 1px ${paint(readableText(ink, ink))}) !important;
      }
      ${scoped(icon + ' :is(use,path,polygon):not([fill="none"],[stroke])')} { fill:currentColor !important; }
      ${scoped(icon + ' [fill]:not([fill="none"])')} { fill:currentColor !important; }
      ${scoped(icon + '[stroke]:not([stroke="none"]), ' + icon + ' [stroke]:not([stroke="none"])')} { stroke:currentColor !important; }
      ${scoped(SELECTOR.navigation + ':focus-visible')} { outline:2px solid currentColor !important; outline-offset:2px; }
    `;
  }

  function barLayoutStyles(t, playerFill, paint) {
    const { player, barRow, barInfo, barInfoCard, barControls, barActions, barCover, barProgress, barThumb, barTitle, barArtist } = SELECTOR;
    const inner = selector => scoped(`${player} ${selector}`);
    const floating = t.barLayout === 'floating';
    const padded = t.barLayout === 'spacious' ? 22 : t.barLayout === 'compact' ? 6 : 10;
    const progress = `
      ${inner(barProgress)} { height:${t.barProgressSize}px !important; }
      ${inner(barProgress + '::before')} { height:100% !important; }
      ${t.barProgressMode === 'always' ? `${inner(barProgress)} { opacity:1 !important; }` : ''}
      ${t.barProgressMode === 'minimal' ? `
        ${scoped(`${player}:focus-within ${barProgress}`)} { opacity:1 !important; }
        ${scoped(`${player}:not(:focus-within) :is(${barProgress},${barThumb})`)} { opacity:0 !important; }
      ` : ''}
    `;
    if (t.barLayout === 'native') return t.barProgressMode === 'native' ? '' : progress;
    return `
      ${scoped(player)} {
        --player-bar-height:${t.barHeight}px !important;
        height:var(--player-bar-height) !important; min-height:var(--player-bar-height) !important;
        container-type:inline-size;
      }
      ${inner(barRow)} {
        --player-cover-size:min(${t.barCoverSize}px, calc(var(--player-bar-height) - 8px)) !important;
        gap:${t.barGap}px !important; padding-inline:${padded}px !important;
      }
      ${inner(barInfoCard)} { gap:${t.barGap}px !important; padding-inline-end:0 !important; }
      ${inner(barCover)} { width:var(--player-cover-size); height:var(--player-cover-size); }
      ${inner(barControls)} { zoom:${t.barControlsSize / 100}; gap:${t.barGap}px !important; }
      ${inner(barActions)} { min-width:0; padding-inline:0 !important; gap:${t.barGap}px !important; }
      ${inner(barTitle)} { font-size:${.875 * t.barTextScale / 100}rem !important; }
      ${inner(barArtist)} { font-size:${.75 * t.barTextScale / 100}rem !important; }
      ${floating ? `
        ${scoped(player)} {
          box-sizing:border-box; margin-inline:auto !important; margin-block-end:8px !important;
          width:calc(100% - 16px) !important; min-width:0 !important;
          ${t.widePlayer ? '' : 'max-width:58rem !important;'}
          border-radius:${Math.max(14, t.round)}px !important;
          ${t.barCustom ? '' : `background-color:${paint(rgba(playerFill, t.panelOpacity))} !important;
          backdrop-filter:${t.panelOpacity && t.blur ? 'blur(' + Math.min(10, t.blur) + 'px)' : 'none'} !important;`}
          box-shadow:0 6px 18px #0003;
        }
        ${scoped(player + ':not(:has(' + barRow + '))')} { height:auto !important; }
        ${inner(barRow)} { border-radius:inherit !important; box-sizing:border-box; min-width:0; }
        @container (max-width:38rem) {
          ${inner(barRow)} { gap:4px !important; padding-inline:5px !important; }
          ${inner(barInfo)}, ${inner(barInfoCard)} { min-width:0; }
          ${inner(barActions)}, ${inner(barControls)} { gap:4px !important; }
        }
      ` : ''}
      ${t.barLayout === 'center' ? `
        @container (min-width:38rem) {
          ${inner(barRow)} { display:grid !important; grid-template-columns:minmax(0,1fr) auto minmax(0,1fr) !important; }
          ${inner(barInfo)} { grid-column:1; grid-row:1; min-width:0; width:100%; }
          ${inner(barControls)} { grid-column:2; grid-row:1; justify-self:center; }
          ${inner(barActions)} { grid-column:3; grid-row:1; justify-self:stretch; }
        }
      ` : ''}
      ${progress}
    `;
  }

  // Official wordmark from https://vkusnoitochka.ru/. The lettering changes ink on dark surfaces.
  const VKUSNO_MARK = `<path fill="#EE7203" d="M22.63.091c-2.735 1.854-3.602 5.48-1.908 8.347l10.77 18.24c.146.248.48.316.72.152 2.735-1.855 3.602-5.48 1.907-8.349L23.35.243a.51.51 0 0 0-.72-.153M11.86.091c-2.734 1.854-3.6 5.48-1.906 8.347l10.77 18.24c.146.248.48.316.72.152 2.735-1.855 3.601-5.48 1.906-8.349L12.582.243A.51.51 0 0 0 11.86.09"/>
    <path fill="#FB471F" d="M12.892 20.623c0-3.478-2.886-6.297-6.446-6.297S0 17.146 0 20.623s2.886 6.298 6.446 6.298 6.446-2.82 6.446-6.298"/>`;
  const VKUSNO_WORDMARK = `<path fill="#264F36" d="M60.65 8.213h3.805l-.02 5.06h.69l4.155-5.06h4.546l-5.7 6.5 5.978 6.924h-4.7l-4.27-5.143h-.688l.02 5.143H60.66V8.213z"/>
    <path fill="#264F36" d="m76.315 21.626 2.625-4.528-5.288-8.895h4.33l3.056 5.403 2.86-5.403h4.257l-7.58 13.423zm-19.153-7.074c1.1-.563 1.851-1.68 1.851-2.978 0-1.852-1.542-3.361-3.436-3.361h-8.229v13.424h8.54c2.067 0 3.733-1.64 3.733-3.653 0-1.57-1.019-2.908-2.448-3.432zm-6.12-3.35h3.004c.667 0 1.203.523 1.203 1.177s-.536 1.177-1.203 1.177h-3.004zm3.497 7.436h-3.497V16.16h3.497c.7 0 1.266.554 1.266 1.238s-.567 1.239-1.266 1.239m46.629-10.425h3.807v5.02h5.245v-5.02h3.807v13.424h-3.807v-5.102h-5.245v5.102h-3.807zm33.215 5.152h14.69v3.11h-14.69zm28.247 8.26v-7.647l-5.843 7.648h-3.312V8.203h3.807v7.365l5.647-7.365h3.507v13.423zm14.906-10.152h-4.094v-3.26h12.014v3.26h-4.115v10.164h-3.805zm-54.88-3.713c-4.042 0-7.323 3.21-7.323 7.165s3.28 7.164 7.323 7.164c4.042 0 7.325-3.21 7.325-7.164 0-3.955-3.283-7.165-7.325-7.165m0 10.606c-1.944 0-3.518-1.54-3.518-3.441 0-1.903 1.574-3.442 3.518-3.442s3.518 1.54 3.518 3.442c0 1.9-1.574 3.44-3.518 3.44m87.364-.785c-.935.17-1.903.292-2.746.292-3.59 0-5.473-1.801-5.473-4.971V8.2h3.807v4.197c0 1.479.71 2.093 2.231 2.093.762 0 1.492-.08 2.182-.252V8.203h3.805v13.423h-3.805zm5.153-9.368h3.807l-.02 5.06h.688l4.157-5.06h4.546l-5.7 6.5 5.978 6.924h-4.702l-4.268-5.143h-.69l.02 5.143h-3.805V8.213zm-21.775-.453c-4.043 0-7.325 3.21-7.325 7.165s3.282 7.164 7.325 7.164 7.322-3.21 7.322-7.164c0-3.955-3.28-7.165-7.322-7.165m0 10.606c-1.945 0-3.518-1.54-3.518-3.441 0-1.903 1.573-3.442 3.518-3.442s3.517 1.54 3.517 3.442c0 1.9-1.573 3.44-3.517 3.44m-96.56-1.45a3.55 3.55 0 0 1-2.87 1.45c-1.945 0-3.519-1.54-3.519-3.441 0-1.903 1.574-3.442 3.518-3.442 1.183 0 2.233.574 2.871 1.45l3.003-2.275a7.35 7.35 0 0 0-5.874-2.898c-4.042 0-7.323 3.21-7.323 7.165s3.28 7.164 7.323 7.164a7.36 7.36 0 0 0 5.874-2.898z"/>
    <path fill="#264F36" d="M238.02 8.213h-3.743l-5.783 13.424h3.981l.979-2.416h5.306l.979 2.416h4.072l-5.802-13.424zm-3.456 8.11 1.553-3.793 1.533 3.793h-3.086"/>`;
  const vkusnoLogo = (wordmark, ink) => cssUrl('data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (wordmark ? 244 : 35) + ' 27">' +
    VKUSNO_MARK + (wordmark ? VKUSNO_WORDMARK.replaceAll('#264F36', ink) : '') + '</svg>'));
  function brandStyles(t, sidebar) {
    const custom = t.navBrand === 'custom' && t.navLogo;
    if (!custom && t.navBrand !== 'vkusno') return '';
    const logo = '[class*="NavbarDesktop_logoWrapper__"] a';
    const holder = logo + ' [class*="NavbarDesktop_logo__"]';
    const compact = ':is([data-ymc-nav-compact],[data-ymc-nav-dock="left"],[data-ymc-nav-dock="right"])';
    const nativeCompact = '[class*="NavbarDesktop_root__"]:not([data-ymc-nav-dock]):has([class*="UserProfile_userMeta_collapsed__"])';
    return `
      ${scoped(holder)} { position:relative; }
      ${scoped(holder + ' svg')} { visibility:hidden !important; }
      ${scoped(holder + '::after')} {
        content:""; position:absolute; inset:0; min-width:28px; pointer-events:none;
        background:${custom ? cssUrl(custom) : vkusnoLogo(true, luminance(sidebar) > .44 ? '#264F36' : '#FFF6E9')} center / contain no-repeat;
      }
      ${scoped(compact + ' ' + holder + '::after, ' + nativeCompact + ' ' + holder + '::after')} {
        background-image:${custom ? cssUrl(custom) : vkusnoLogo(false, '#264F36')}; background-size:min(90%,28px) auto;
      }
      ${scoped('[data-ymc-nav-dock] ' + holder)} { width:100% !important; min-height:30px; }
    `;
  }

  function cinemaStyles(t, paint, textInk) {
    const colorStart = t.edgeGlowCustom || smartOn(t, 'smartFrame') ? t.edgeGlowStart : t.accent;
    const colorEnd = t.edgeGlowCustom || smartOn(t, 'smartFrame') ? t.edgeGlowEnd : t.textSecondary;
    const frameMask = {
      horizontal: 'linear-gradient(#000 0 6%,transparent 19% 81%,#000 94%)',
      vertical: 'linear-gradient(90deg,#000 0 6%,transparent 18% 82%,#000 94%)',
      corners: 'linear-gradient(#000 0 6%,transparent 20% 80%,#000 94%),linear-gradient(90deg,#000 0 8%,transparent 24% 76%,#000 92%)'
    }[t.edgeGlowStyle];
    const frame = t.edgeGlow !== 'off' && t.edgeGlowStrength ? `
      ${scoped('[data-ymc-window-glow]')} {
        position:fixed; inset:${t.edgeGlowInset}px calc(var(--ymc-reserved-width) + ${t.edgeGlowInset}px) ${t.edgeGlowInset}px ${t.edgeGlowInset}px;
        z-index:11; pointer-events:none; border-radius:${t.edgeGlowRadius}px;
        ${frameMask ? `mask-image:${frameMask}; mask-composite:intersect;` : ''}
        ${t.edgeGlowHalo && t.edgeGlowSpread ? `
          box-shadow:inset 2px 1px ${t.edgeGlowSpread}px -4px ${paint(rgba(colorStart, t.edgeGlowStrength * t.edgeGlowHalo / 100))},
            inset -2px -1px ${t.edgeGlowSpread}px -4px ${paint(rgba(colorEnd, t.edgeGlowStrength * t.edgeGlowHalo / 100))};
        ` : ''}
      }
      ${t.edgeGlowWidth ? `${scoped('[data-ymc-window-glow]::before')} {
        content:""; position:absolute; inset:0; box-sizing:border-box; border-radius:inherit; padding:${t.edgeGlowWidth}px;
        background:linear-gradient(${t.edgeGlowAngle}deg,${paint(rgba(colorStart, t.edgeGlowStrength))},${paint(rgba(colorEnd, t.edgeGlowStrength))});
        mask:linear-gradient(white 0 0) content-box,linear-gradient(white 0 0); mask-composite:exclude;
      }` : ''}
    ` : '';
    const clockColors = t.clockCustom || smartOn(t, 'smartClock');
    const clockFill = clockColors ? t.clockFill : t.panel;
    const behindClock = t.clockPlate ? blendedFill(clockFill, t.clockPlate, t.background) : t.background;
    const clockSurfaces = !t.clockPlate && t.mode === 'gradient' ? [behindClock, t.gradientEnd] : [behindClock];
    if (t.clockStyle === 'orbit') clockSurfaces.splice(0, clockSurfaces.length, blendedFill(clockFill, 86, behindClock));
    const clockInk = t.waveClock !== 'off' ? textInk(clockColors ? t.clockColor : t.text, clockSurfaces) : '';
    const clockAccent = clockInk && textInk(clockColors ? t.clockAccent : t.accent, clockSurfaces);
    const end = t.clockPosition.endsWith('Right'), center = t.clockPosition.endsWith('Center');
    const vertical = t.clockPosition.startsWith('bottom') ? 'end' : 'start';
    const offset = `min(${t.clockX}px,12%)`;
    const clockFonts = { system:'system-ui,sans-serif', rounded:'ui-rounded,"Arial Rounded MT Bold",system-ui,sans-serif',
      mono:'ui-monospace,monospace', serif:'Georgia,serif' };
    const clock = clockInk ? `
      ${scoped(':where([data-ymc-clock-host])')} { position:relative; }
      ${scoped('[data-ymc-wave-clock]')} {
        position:absolute; inset-block-${vertical}:min(${t.clockY}px,20%);
        ${center ? 'inset-inline:0; margin-inline:auto; width:max-content;' : `inset-inline-${end ? 'end' : 'start'}:${offset};`}
        z-index:2; display:grid; justify-items:${center ? 'center' : end ? 'end' : 'start'};
        font-size:clamp(23px,calc(min(${t.clockSeconds ? 5.5 : 7.5}cqw,11cqh) * ${t.waveClockSize / 100}),164px);
        max-width:calc(100% - 2 * ${offset}); pointer-events:none; box-sizing:border-box;
        color:${paint(clockInk)}; opacity:${t.clockOpacity / 100}; font-family:${clockFonts[t.clockFont]};
        --ymc-clock-accent:${paint(clockAccent)};
        ${t.clockPlate ? `padding:.13em .25em; border-radius:${t.clockRadius}px; background-color:${paint(rgba(clockFill, t.clockPlate))};` : ''}
        ${t.clockGlow ? `text-shadow:0 1px 4px ${paint(rgba(readableText(clockInk, clockInk), 67))},
          0 0 ${t.clockGlow}px ${paint(rgba(clockInk, 34))};` : ''}
      }
      ${scoped('[data-ymc-clock-time]')} {
        font-weight:${t.clockWeight}; line-height:1.04; letter-spacing:${t.clockSpacing / 100}em;
        font-variant-numeric:tabular-nums lining-nums; font-optical-sizing:auto; white-space:nowrap;
      }
      ${scoped('[data-ymc-clock-date]')} {
        ${t.clockDatePosition === 'above' ? 'grid-row:1; margin-block-end:.35em;' : 'margin-block-start:.35em;'}
        font-size:clamp(10px,${t.clockDateSize / 100}em,32px);
        font-weight:550; letter-spacing:.01em; text-align:${center ? 'center' : end ? 'right' : 'left'};
      }
      ${scoped('[data-ymc-clock-date][hidden]')} { display:none; }
      ${scoped('[data-ymc-clock-period]')} {font-size:.31em; letter-spacing:.02em; vertical-align:baseline;}
      ${t.clockTilt ? `${scoped('[data-ymc-wave-clock] > *')} {transform:perspective(6em) rotateY(${t.clockTilt}deg)}` : ''}
      ${t.clockStyle === 'folio' ? `${scoped('[data-ymc-clock-time]')} {font-family:Georgia,serif;font-style:italic;letter-spacing:-.06em}
        ${scoped('[data-ymc-clock-date]')} {border-top:1px solid currentColor;padding-top:.4em;letter-spacing:.1em}` : ''}
      ${t.clockStyle === 'metro' ? `${scoped('[data-ymc-clock-time]')} {display:flex;align-items:center;gap:.07em}
        ${scoped('[data-ymc-clock-number]')} {padding:0 .09em;border-bottom:.06em solid var(--ymc-clock-accent)}
        ${scoped('[data-ymc-clock-separator]')} {font-size:.42em}` : ''}
      ${t.clockStyle === 'editorial' ? `
        ${scoped('[data-ymc-clock-time]')} {display:flex;align-items:baseline;line-height:.94;font-stretch:condensed;}
        ${scoped('[data-ymc-clock-number="minute"]')} {color:var(--ymc-clock-accent);}
        ${scoped('[data-ymc-clock-separator]')} {font-weight:400;opacity:.72;margin-inline:.012em;}
        ${scoped('[data-ymc-clock-number="second"],[data-ymc-clock-separator]:has(+ [data-ymc-clock-number="second"])')} {font-size:.38em;}
        ${scoped('[data-ymc-clock-date]')} {font-weight:620;letter-spacing:.06em;font-variant-caps:all-small-caps;}
      ` : ''}
      ${t.clockStyle === 'digital' ? `
        ${scoped('[data-ymc-clock-separator]')} {opacity:.68;}
        ${scoped('[data-ymc-clock-number="second"]')} {font-size:.56em;letter-spacing:-.035em;}
        ${scoped('[data-ymc-clock-separator]:has(+ [data-ymc-clock-number="second"])')} {font-size:.56em;}
      ` : ''}
      ${t.clockStyle === 'tiles' ? `
        ${scoped('[data-ymc-clock-time]')} { display:flex; align-items:center; gap:.08em; }
        ${scoped('[data-ymc-clock-number]')} {
          padding:.14em .13em; border-radius:.19em;
          background:linear-gradient(155deg,${paint(rgba(clockAccent, 11))},transparent 66%),${paint(rgba(clockFill, 76))};
          box-shadow:inset 0 0 0 1px ${paint(rgba(clockAccent, 18))},0 2px 6px #0002;
        }` : ''}
      ${t.clockStyle === 'stacked' ? `
        ${scoped('[data-ymc-clock-time]')} { display:grid; justify-items:center; gap:.03em; }
        ${scoped('[data-ymc-clock-time] [data-ymc-clock-number="minute"]')} { color:var(--ymc-clock-accent); }
        ${scoped('[data-ymc-clock-time] [data-ymc-clock-number="second"], [data-ymc-clock-period]')} { font-size:.42em; }
        ${scoped('[data-ymc-clock-separator]')} { position:absolute; clip-path:inset(50%); }` : ''}
      ${t.clockStyle === 'outline' ? `${scoped('[data-ymc-clock-time]')} {
        -webkit-text-fill-color:transparent; -webkit-text-stroke:max(1px,.018em) currentColor;
        text-shadow:none;
      }` : ''}
      ${['analog','orbit'].includes(t.clockStyle) ? `
        ${scoped('[data-ymc-clock-time]')} { position:absolute; clip-path:inset(50%); }
        ${scoped('[data-ymc-clock-face]')} {
          display:block; position:relative; inline-size:2.05em; block-size:2.05em;
          border:1px solid ${paint(rgba(clockInk, 30))}; border-radius:50%;
          box-shadow:inset 0 .015em .035em ${paint(rgba(clockInk, 18))},0 .06em .18em #0002;
          background:radial-gradient(ellipse at 36% 20%,${paint(rgba(clockAccent, 14))},transparent 68%),${paint(rgba(clockFill, 78))};
        }
        ${t.clockStyle === 'orbit' ? `
          ${scoped('[data-ymc-clock-face]')} {
            border:0; background:radial-gradient(ellipse at 34% 23%,${paint(rgba(clockAccent, 15))},transparent 75%),${paint(rgba(clockFill, 86))};
          }
          ${scoped('[data-ymc-clock-ring]')} {
            position:absolute;inset:2%;border-radius:50%;
            background:conic-gradient(var(--ymc-clock-accent) var(--ymc-clock-minute),${paint(rgba(clockAccent,18))} 0);
            mask:radial-gradient(closest-side,transparent 93%,#000 94%);
          }` : ''}
        ${t.clockMarks !== 'none' ? `
          ${scoped('[data-ymc-clock-face]::before')} {
            content:""; position:absolute; inset:4%; border-radius:inherit;
            background:repeating-conic-gradient(from -1deg,currentColor 0 2deg,transparent 2deg ${t.clockMarks === 'hours' ? 30 : 6}deg);
            mask:radial-gradient(closest-side,transparent 88%,#000 89%); opacity:.68;
          }` : ''}
        ${scoped('[data-ymc-hour-marker]')} {position:absolute;left:var(--x);top:var(--y);translate:-50% -50%;font:650 .24em/1 ui-rounded,system-ui,sans-serif;letter-spacing:-.04em;}
        ${t.clockMarks === 'none' ? `${scoped('[data-ymc-hour-marker]')} {display:none;}` : ''}
        ${scoped('[data-ymc-clock-face]::after')} {
          content:""; position:absolute; inset:47%; border-radius:50%; background:var(--ymc-clock-accent);
        }
        ${scoped('[data-ymc-clock-hand]')} {
          position:absolute; bottom:50%; left:calc(50% - var(--hand-width) / 2); width:var(--hand-width);
          border-radius:10px; transform-origin:bottom center; background:currentColor;
        }
        ${scoped('[data-ymc-clock-hand="hour"]')} { --hand-width:max(2px,.08em); height:27%; rotate:var(--ymc-clock-hour); }
        ${scoped('[data-ymc-clock-hand="minute"]')} { --hand-width:max(2px,.052em); height:37%; rotate:var(--ymc-clock-minute); }
        ${scoped('[data-ymc-clock-hand="second"]')} {
          --hand-width:max(1px,.027em); height:39%; rotate:var(--ymc-clock-second); background:var(--ymc-clock-accent);
          ${t.clockSeconds ? '' : 'display:none;'}
        }` : ''}
    ` : '';
    const card = t.waveAlbumCard ? `
      ${scoped('[data-ymc-wave-album]')} {
        --ymc-caption-width:clamp(92px,17cqw,190px);
        --ymc-card-fill:${paint(t.panel)};
        box-sizing:border-box; isolation:isolate;
        border-radius:${Math.max(10, t.cardRound)}px;
        box-shadow:0 8px 24px #0004;
      }
      ${scoped('[data-ymc-wave-album="side"]')} {
        width:calc(var(--album-cover-size) + var(--ymc-caption-width)) !important;
        justify-content:flex-start;
        background:linear-gradient(118deg,${paint(rgba(t.panel, 94))},${paint(rgba(t.accent, 24))}),var(--ymc-card-fill);
      }
      ${scoped('[data-ymc-wave-album="side"] > :is(a,[class*="AlbumCover_cover__"])')} {
        left:0; width:var(--album-cover-size) !important;
      }
      ${scoped('[data-ymc-album-caption]')} {
        position:absolute; z-index:3; inset:auto 0 0; display:grid; gap:2px; box-sizing:border-box; padding:.5rem .6rem;
        pointer-events:none; overflow:hidden; border-radius:inherit; line-height:1.2; font-size:clamp(10px,1.65cqw,14px);
        color:${paint(readableText(t.text, t.panel))};
        background:linear-gradient(transparent,${paint(rgba(t.panel, 94))} 48%);
      }
      ${scoped('[data-ymc-wave-album="side"] > [data-ymc-album-caption]')} {
        inset:0 0 0 auto; align-content:center; width:var(--ymc-caption-width); background:none;
      }
      ${scoped('[data-ymc-album-caption] > :is(strong,span)')} {
        min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
      }
      ${scoped('[data-ymc-album-caption] > span')} { font-size:.85em; }
      ${scoped('[data-ymc-wave-album="side"] > :is(a,img)')} { border-end-end-radius:0; border-start-end-radius:0; }
    ` : '';
    return frame + clock + card;
  }


  function waveButtonInk(t, paint, ordinaryInk, playInk) {
    const controls = VIBE_TRANSPORT + ' :is(button,[role="button"])';
    const play = VIBE_TRANSPORT + ' ' + VIBE_PLAY;
    const styledHeart = t.likedCustom || smartOn(t, 'smartHeart');
    const svg = ':is(svg' + (styledHeart ? ':not(' + SELECTOR.liked + ')' : '') + ')';
    const artwork = ':not(:where(defs *,mask *,clipPath *,symbol *,pattern *))';
    const fill = ':not([fill="none"],[fill^="url("])';
    const stroke = '[stroke]:not([stroke="none"],[stroke^="url("])';
    const paintInk = (selector, color) => `
      ${scoped(selector)} { --accent-color:${paint(color)} !important; color:var(--accent-color) !important; }
      ${scoped(selector + ' ' + svg)} { --accent-color:currentColor !important; color:inherit !important; opacity:1 !important; }
      ${scoped(selector + ' ' + svg + fill + ', ' + selector + ' ' + svg + ' :is([fill],use:not([stroke]))' + fill + artwork)} { fill:currentColor !important; }
      ${scoped(selector + ' ' + svg + stroke + ', ' + selector + ' ' + svg + ' ' + stroke + artwork)} { stroke:currentColor !important; }
    `;
    return paintInk(controls + ':not(' + VIBE_PLAY + ')', ordinaryInk) + paintInk(play, playInk);
  }

  function waveStyles(t) {
    const wavePage = '[data-ymc-on-wave]';
    const clear = t.navSeparateHome && t.waveClearRail && t.vibeAnimation;
    const widgets=SELECTOR.vibeAnimation.replaceAll(', ', ',');
    return `
      /* The client owns the shader, animation state, transforms and fades.
         Fit its intrinsic aspect ratio to the responsive native container. */
      ${ACTIVE} :is(${widgets}) canvas {object-fit:contain!important}
      /* Match the artwork half of the lyrics layout, without changing
         the native shader's animation, transform or aspect ratio. */
      ${ACTIVE} [data-ymc-wave-lyrics-open] [class*="VibePage_vibeAnimation__"] {
        width:125%!important; inset-inline-start:${t.waveLyricSide==='right' ? 25 : 75}%!important;
      }
      ${ACTIVE} [data-ymc-wave-lyrics-open] [data-ymc-fluid-wave] {
        width:50%; inset-inline:${t.waveLyricSide==='right' ? '0 auto' : 'auto 0'};
      }
      ${t.vibeAnimation && t.waveStyle==='custom' ? `
        ${ACTIVE} :is(${widgets}) canvas,
        ${ACTIVE} :is(${widgets}) [class*="VibeWidgetAnimation_fallback__"] {
          filter:url(#ymc-native-wave-tint) !important;
        }
      ` : ''}
      ${windowsWave ? `
        ${ACTIVE} canvas[data-ymc-win-wave] {position:absolute!important;visibility:hidden!important;pointer-events:none}
        ${ACTIVE} [data-ymc-wave-recovered] {mix-blend-mode:normal!important}
        ${ACTIVE} [data-ymc-wave-recovered] > :is([class*="VibeWidgetAnimation_fallback__"],[class*="VibeWidgetAnimation_image__"]) {display:none!important}
        ${ACTIVE} [data-ymc-wave-recovered] > canvas:not([data-ymc-win-wave]) {
          position:absolute!important;opacity:0!important;pointer-events:none
        }
        ${ACTIVE} [data-ymc-wave-recovered] > canvas[data-ymc-win-wave] {
          display:block!important;position:relative!important;visibility:visible!important;
          width:100%!important;height:auto!important;aspect-ratio:1;pointer-events:none
        }` : ''}
      ${scoped('[data-ymc-fluid-host]')} { isolation:isolate; position:relative; }
      ${ACTIVE} [data-ymc-fluid-host] > :is(${widgets}) {visibility:hidden!important}
      ${scoped('[data-ymc-fluid-wave]')} {
        position:absolute; inset:0; width:100%; height:100%; object-fit:contain;
        pointer-events:none; z-index:-1; opacity:${t.waveOpacity/100};
      }
      ${clear ? `
        ${ACTIVE}${wavePage} :is([class*="DefaultLayout_navbar__"],${SELECTOR.navbar}) {
          background:transparent !important; backdrop-filter:none !important; box-shadow:none !important;
        }
        ${ACTIVE}${wavePage} [class*="NavbarDesktop_scrollableContainer__"]::before,
        ${ACTIVE}${wavePage} [class*="NavbarDesktop_scrollableContainer__"]::after { background:none !important; }
        ${ACTIVE}${wavePage} { overflow-x:clip; }
        ${ACTIVE}${wavePage} :is([class*="Content_root__"],[class*="Content_main__"]):has([class*="VibePage_vibeAnimation__"]) {
          overflow:visible !important;
        }
      ` : ''}
      ${t.vibeAdaptiveCover || t.vibeHideCoverWithPortrait ? `
        @media (prefers-reduced-motion:no-preference) {
          ${scoped('[data-ymc-track-art] ' + VIBE_ALBUM)} {
            transform-origin:bottom center;
            transition:opacity 240ms ease, visibility 240ms ease;
          }
        }
        ${scoped('[data-ymc-track-art="portrait"] ' + VIBE_ALBUM)} {
          opacity:0 !important; visibility:hidden !important; pointer-events:none !important;
        }
        ${scoped('[data-ymc-track-art="cover"] [data-ymc-sized-cover]')} {
          --album-cover-size:var(--ymc-large-art) !important;
          width:var(--ymc-large-art) !important; height:var(--ymc-large-art) !important;
        }
        ${scoped('[data-ymc-track-art="cover"] [data-ymc-sized-cover] img')} {
          width:100% !important; height:100% !important; object-fit:cover;
        }
        ${scoped('[data-ymc-track-art="cover"] [data-ymc-art-no-room]')} {
          visibility:hidden !important; pointer-events:none !important;
        }
      ` : ''}
      ${['artist', 'time'].includes(t.vibeTrackLayout) ? `
        ${scoped('[data-ymc-wave-title-slot]')} { position:relative; visibility:hidden !important; }
        ${scoped('[data-ymc-wave-track-title]')} {
          position:absolute; inset:0; margin:auto; width:max-content; height:max-content; max-width:100%; box-sizing:border-box;
          font-family:var(--ym-font-heading,inherit); font-weight:800; line-height:1.04; visibility:visible !important;
          font-size:clamp(24px,6.2vw,104px); text-align:center; overflow-wrap:anywhere;
          display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; pointer-events:none;
        }
        ${scoped('[data-ymc-vibe-timeline] ' + VIBE_TRACK_NAME)} { visibility:hidden !important; }
        ${scoped('[data-ymc-vibe-timeline="time"] [class*="VibePlayerbarMeta_explicitMarkContainer__"]')} { visibility:hidden !important; }
        ${scoped('[data-ymc-vibe-timeline="time"]:not(:hover,:focus-within)')}::before { visibility:hidden !important; }
        ${scoped('[data-ymc-vibe-timeline] ' + VIBE_TIMECODE)} { opacity:0 !important; }
        ${scoped('[data-ymc-vibe-timeline]:is(:hover,:focus-within) ' + VIBE_TIMECODE)} { opacity:1 !important; }
        ${scoped('[data-ymc-vibe-timeline] [data-ymc-timeline-artist]')} {
          position:absolute; inset-inline:12%; inset-block-start:50%; translate:0 -50%;
          pointer-events:none; overflow:hidden; white-space:nowrap;
          text-overflow:ellipsis; text-align:center; font-weight:700;
        }
        ${scoped('[data-ymc-vibe-timeline]:is(:hover,:focus-within) [data-ymc-timeline-artist]')} { visibility:hidden; }
      ` : ''}
    `;
  }

  let waveMatrix, waveSample, sampledWaveKey, waveKey = '', waveAbort, waveRetry = 0, waveFailures = 0, activeHero, portraitNode;

  function waveBackground(t) {
    const sample = t.appMediaEnabled && vibeMedia ? suggestedPalette?.sample : t.mode === 'image' ? portraitWallpaper.sample : null;
    if (!sample || t.addonEnabled && t.addonPalette) return t.background;
    const swatch = sample.neutralBackdrop || !sample.backdrop ? neutralTone(sample.neutralBias, sample.backdropLight)
      : coverTone(sample.backdrop, 1, sample.backdrop.light);
    const mediaAlpha = t.appMediaEnabled && vibeMedia ? t.mediaOpacity / 100 : 1;
    return mixHex(t.background, swatch, mediaAlpha * (1 - t.backgroundDim / 100));
  }

  const waveUsesTint = t => t.vibeAnimation && t.waveStyle !== 'native';
  function smartLightWave(t) {
    if (!t.smartTheme || t.addonEnabled && t.addonPalette || t.appMediaEnabled && vibeMedia) return false;
    return luminance(t.background) >= .56 &&
      (t.mode === 'solid' || t.mode === 'gradient' && luminance(t.gradientEnd) >= .56);
  }
  const waveNeedsCover = t => t.wavePalette === 'cover';
  function paintCustomWave(t) {
    if (!waveMatrix || !waveUsesTint(t)) return;
    const background = waveBackground(t);
    const coverInk = waveSample && (waveSample.sample.achromatic ? waveSample.spectrumMid : waveSample.portraitAccent);
    const auto = t.wavePalette === 'auto';
    const base = auto && smartOn(t,'smartSpectrum') ? t.spectrumMid : t.accent;
    const seed = (waveNeedsCover(t) && coverInk) || base;
    const ink = t.wavePalette === 'custom' ? t.waveTint : tintedInk(seed, [background], 2.4);
    if (activeHero && activeHero.style.getPropertyValue('--ymc-wave-ink')!==ink)
      activeHero.style.setProperty('--ymc-wave-ink',ink);
    if (t.waveStyle==='rings') {
      if (fluidWave && (fluidWave.ink!==ink || fluidWave.tone!==t.waveTone)) {
        fluidWave.tone=t.waveTone;
        fluidWave.ink=ink;
        if (reducedMotion()) drawFluidWave(fluidWave);
      }
      return;
    }
    // Remap the original RGB channels. Preserve transparency, dark areas,
    // the shader's own motion, and the gradients between its colour stops.
    const top=auto ? mixHex(ink,smartOn(t,'smartSpectrum') ? t.spectrumStart : t.accent,.7) : ink;
    const bottom=auto ? mixHex(ink,smartOn(t,'smartSpectrum') ? t.spectrumEnd : t.gradientEnd,.58) : ink;
    const channels=[ink,top,bottom].map(c=>rgb(c).split(',').map(Number));
    const matrix=[0,1,2].flatMap(i=>[.65*channels[0][i]/255,.52*channels[1][i]/255,.46*channels[2][i]/255,0,0])
      .concat(0,0,0,1,0).map(v=>v.toFixed(4)).join(' ');
    if (waveMatrix.getAttribute('values')!==matrix) waveMatrix.setAttribute('values',matrix);
  }

  async function syncWavePalette(track, shared = false) {
    const sources = track?.sampleCovers || [track?.cover].filter(Boolean);
    const key = sources.join('\n');
    if (key !== waveKey) {
      waveKey = key;
      waveAbort?.abort();
      waveAbort = undefined;
      if (!sources.length) waveSample = undefined;
      waveFailures = waveRetry = 0;
      paintCustomWave(visualTheme());
    }
    if (shared || !sources.length || waveSample && sampledWaveKey === key || waveAbort || waveFailures >= 3 || performance.now() < waveRetry) return;
    const controller = new AbortController();
    waveAbort = controller;
    try {
      for (const source of sources) {
        const sample = await loadCoverPalette(source, controller.signal);
        if (controller.signal.aborted) return;
        if (sample) {
          sampledWaveKey = key;
          waveSample = sample;
          paintCustomWave(visualTheme());
          return;
        }
      }
      waveRetry = performance.now() + 1000 * ++waveFailures;
    } finally {
      if (waveAbort === controller) waveAbort = undefined;
    }
  }

  const WAVE_TITLES = '[class*="VibePage_text__"],[data-test-id="VIBE_DYNAMIC_ARTISTS"] > :not([aria-hidden="true"]),'
    + '[data-ymc-wave-track-title],' + VIBE_OTHER_TITLES;
  let sizedArt, sizedHero, artObserver, artSizeSetting, artTargets = [], coverAnimation, waveBeatCanvas;
  let trackTitleSlot, waveTrackTitle, timeline, timelineArtist;

  function syncWaveTrackLayout(hero) {
    const layout = theme.vibeTrackLayout;
    const rearrange = layout === 'artist' || layout === 'time';
    const readTrack = hero && (rearrange || theme.waveAlbumCard);
    const slider = readTrack ? hero.querySelector(SELECTOR.vibeTrack) : null;
    const metadata = readTrack ? navigator.mediaSession?.metadata : null;
    const artistSlot = readTrack && hero.querySelector(SELECTOR.vibeArtist);
    const nativeArtist = artistSlot && Array.from(artistSlot.childNodes)
      .filter(child => child !== waveTrackTitle).map(child => child.textContent).join('').trim();
    const nativeName = slider?.querySelector('[class*="VibePlayerbarTrackName_trackNameText__"]') ||
      slider?.querySelector(VIBE_TRACK_NAME);
    const artistPrefix = nativeName?.querySelector(VIBE_TRACK_ARTIST)?.textContent.trim();
    const artist = artistPrefix?.replace(/\s*—$/, '') || nativeArtist || metadata?.artist || '';
    const line = nativeName?.textContent.trim() || '';
    const prefix = artistPrefix || artist + ' —';
    const title = (line.startsWith(prefix) ? line.slice(prefix.length).trim() : line) || metadata?.title || '';
    const slot = rearrange && slider && title ? artistSlot : null;
    if (trackTitleSlot !== slot) {
      trackTitleSlot?.removeAttribute('data-ymc-wave-title-slot');
      waveTrackTitle?.remove();
      trackTitleSlot = slot;
      waveTrackTitle = null;
    }
    if (slot && waveTrackTitle?.parentNode !== slot) {
      waveTrackTitle = document.createElement('div');
      waveTrackTitle.dataset.ymcWaveTrackTitle = '';
      slot.append(waveTrackTitle);
      slot.dataset.ymcWaveTitleSlot = '';
    }
    if (waveTrackTitle) setText(waveTrackTitle, title);

    const nextTimeline = slot ? slider : null;
    if (timeline !== nextTimeline) {
      timeline?.removeAttribute('data-ymc-vibe-timeline');
      timelineArtist?.remove();
      timeline = nextTimeline;
      timelineArtist = null;
    }
    if (!timeline) return { title, artist };
    if (timeline.dataset.ymcVibeTimeline !== layout) timeline.dataset.ymcVibeTimeline = layout;
    if (layout === 'artist' && artist) {
      if (timelineArtist?.parentNode !== timeline) {
        timelineArtist = document.createElement('span');
        timelineArtist.dataset.ymcTimelineArtist = '';
        timeline.append(timelineArtist);
      }
      setText(timelineArtist, artist);
    } else if (timelineArtist) {
      timelineArtist.remove();
      timelineArtist = null;
    }
    return { title, artist };
  }

  let windowGlow, waveClock, clockHost, clockTick, clockShowDate, clockFormatKey, clockFormat, dateFormat;
  function syncCinemaDecor(hero, fullscreen) {
    const showGlow = !fullscreen && isStyled() && theme.edgeGlowStrength > 0 &&
      (theme.edgeGlow === 'app' || (theme.edgeGlow === 'wave' && hero));
    if (showGlow && !windowGlow) {
      windowGlow = document.createElement('div');
      windowGlow.dataset.ymcWindowGlow = '';
      windowGlow.setAttribute('aria-hidden', 'true');
    }
    if (showGlow && !windowGlow.isConnected) document.body.append(windowGlow);
    if (!showGlow) windowGlow?.remove();

    const host = theme.waveClock !== 'off' && hero && !hero.closest('[class*="VibePage_bigCardPanel_opened__"]') ? hero : null;
    if (host !== clockHost) {
      clockHost?.removeAttribute('data-ymc-clock-host');
      waveClock?.remove();
      clockHost = host;
    }
    if (!host) return;
    if (!waveClock) {
      waveClock = document.createElement('time');
      waveClock.dataset.ymcWaveClock = '';
      waveClock.innerHTML = '<span data-ymc-clock-time></span><span data-ymc-clock-face aria-hidden="true" hidden>'
        + '<i data-ymc-clock-ring></i>'
        + [[12,50,18],[3,82,50],[6,50,82],[9,18,50]].map(([n,x,y]) =>
          `<b data-ymc-hour-marker style="--x:${x}%;--y:${y}%">${n}</b>`).join('')
        + '<i data-ymc-clock-hand="hour"></i><i data-ymc-clock-hand="minute"></i><i data-ymc-clock-hand="second"></i></span>'
        + '<span data-ymc-clock-date></span>';
    }
    if (waveClock.parentElement !== host) {
      host.dataset.ymcClockHost = '';
      host.append(waveClock);
    }
    const locale = document.documentElement.lang || navigator.language;
    const formatKey = [locale, theme.clockFormat, theme.clockSeconds, theme.clockStyle].join('/');
    if (clockFormatKey !== formatKey) {
      clockFormatKey = formatKey;
      clockFormat = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit',
        second: theme.clockSeconds ? '2-digit' : undefined, hourCycle: theme.clockFormat === '12' ? 'h12' : 'h23' });
      dateFormat = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'long' });
      clockTick = undefined;
    }
    const tick = Math.floor(Date.now() / (theme.clockSeconds ? 1000 : 60000));
    const showDate = theme.waveClock === 'date';
    if (clockTick === tick && clockShowDate === showDate) return;
    clockTick = tick;
    clockShowDate = showDate;
    const now = new Date();
    waveClock.dateTime = now.toISOString();
    const digits = waveClock.firstElementChild;
    if (['folio','metro','editorial','digital', 'tiles', 'stacked'].includes(theme.clockStyle)) {
      const parts = clockFormat.formatToParts(now);
      if (digits.dataset.format !== formatKey || digits.childElementCount !== parts.length) {
        digits.replaceChildren(...parts.map(({ type }) => {
          const part = document.createElement('span');
          if (type === 'dayPeriod') part.dataset.ymcClockPeriod = '';
          else if (type === 'literal') part.dataset.ymcClockSeparator = '';
          else part.dataset.ymcClockNumber = type;
          return part;
        }));
        digits.dataset.format = formatKey;
      }
      parts.forEach(({ value }, index) => setText(digits.children[index], value));
    } else if (digits.childElementCount) digits.textContent = clockFormat.format(now);
    else setText(digits, clockFormat.format(now));
    const dial = digits.nextElementSibling;
    dial.hidden = !['analog','orbit'].includes(theme.clockStyle);
    if (!dial.hidden) {
      const minute = now.getMinutes() + (theme.clockSeconds ? now.getSeconds() / 60 : 0);
      dial.style.setProperty('--ymc-clock-hour', (now.getHours() + minute / 60) * 30 + 'deg');
      dial.style.setProperty('--ymc-clock-minute', minute * 6 + 'deg');
      dial.style.setProperty('--ymc-clock-second', now.getSeconds() * 6 + 'deg');
    }
    waveClock.lastElementChild.hidden = !showDate;
    if (showDate) setText(waveClock.lastElementChild, dateFormat.format(now));
  }

  let albumFrame, albumCaption;
  function syncWaveAlbumCard(hero, artMode, { title, artist }) {
    const album = hero && theme.waveAlbumCard && title && artMode !== 'portrait' &&
      !hero.closest('[class*="VibePage_bigCardPanel_opened__"]') ? hero.querySelector(VIBE_ALBUM) : null;
    const next = album?.querySelector(VIBE_ALBUM_IMAGE);
    const frame = next?.querySelector('img[src],img[srcset]') ? next : null;
    if (albumFrame !== frame) {
      albumFrame?.removeAttribute('data-ymc-wave-album');
      albumCaption?.remove();
      albumFrame = frame;
    }
    if (!frame) return;
    if (!albumCaption) {
      albumCaption = document.createElement('div');
      albumCaption.dataset.ymcAlbumCaption = '';
      albumCaption.setAttribute('aria-hidden', 'true');
      albumCaption.innerHTML = '<strong></strong><span></span>';
    }
    if (albumCaption.parentElement !== frame) frame.append(albumCaption);
    const mode = artMode === 'cover' ? 'overlay' : 'side';
    if (frame.dataset.ymcWaveAlbum !== mode) frame.dataset.ymcWaveAlbum = mode;
    setText(albumCaption.firstElementChild, title);
    setText(albumCaption.lastElementChild, theme.vibeTrackLayout === 'noArtist' ? '' : artist);
    albumCaption.lastElementChild.toggleAttribute('hidden', !albumCaption.lastElementChild.textContent);
  }

  function resizeAdaptiveArt() {
    if (!sizedArt?.isConnected || !sizedHero?.isConnected) return;
    const frame = sizedHero.getBoundingClientRect();
    const player = artTargets[1];
    const art = sizedArt.getBoundingClientRect();
    if (!player) return;
    const artBottom = Math.min(art.bottom, player.getBoundingClientRect().top);
    let titleBottom = frame.top;
    for (let index = 2; index < artTargets.length; index++) {
      const title = artTargets[index];
      const box = title.getBoundingClientRect();
      if (box.height && getComputedStyle(title).visibility === 'visible') titleBottom = Math.max(titleBottom, box.bottom);
    }
    const coverFocus = theme.vibeTrackLayout === 'noArtist';
    const room = Math.floor(Math.min(coverFocus ? 560 : 352, frame.width * .66, artBottom - titleBottom - 12));
    const size = Math.max(0, Math.floor(room * theme.vibeAdaptiveCoverSize / 100));
    sizedArt.toggleAttribute('data-ymc-art-no-room', size < 16);
    const css = Math.max(1, size) + 'px';
    if (sizedArt.style.getPropertyValue('--ymc-large-art') !== css) sizedArt.style.setProperty('--ymc-large-art', css);
  }

  function syncAdaptiveArt(hero) {
    const cover = hero?.querySelector(VIBE_ALBUM);
    const player = cover?.closest(SELECTOR.vibe);
    const art = player ? cover : null;
    const changedArt = sizedArt !== art;
    if (changedArt) {
      sizedArt?.removeAttribute('data-ymc-sized-cover');
      sizedArt?.removeAttribute('data-ymc-art-no-room');
      sizedArt?.style.removeProperty('--ymc-large-art');
      sizedArt = art;
    }
    sizedHero = hero;
    const titles = art ? [...hero.querySelectorAll(WAVE_TITLES)] : [];
    const targets = art ? [hero, player, ...titles] : [];
    const changedTargets = targets.length !== artTargets.length || targets.some((node, index) => node !== artTargets[index]);
    if (changedTargets) {
      artObserver?.disconnect();
      artTargets = targets;
      if (art) {
        artObserver ||= new ResizeObserver(resizeAdaptiveArt);
        for (const node of new Set(targets)) artObserver.observe(node);
      }
    }
    const sizeSetting = [theme.vibeAdaptiveCoverSize, theme.vibeTrackLayout, theme.showVibeHeading].join('/');
    if (art && (changedArt || changedTargets || artSizeSetting !== sizeSetting)) {
      // Measure the native anchor before applying the new dimensions on the first pass.
      artSizeSetting = sizeSetting;
      resizeAdaptiveArt();
      art.setAttribute('data-ymc-sized-cover', '');
    }
  }

  // Rings are a separate optional renderer. Only this mode owns a canvas.
  let fluidWave;
  function ringGeometry() {
    return Array.from({length:144},(_,i)=>{
      const a=i*Math.PI/72;
      return {x:Math.cos(a),y:Math.sin(a),a,width:0,radius:0,s:0,c:0};
    });
  }

  function drawFluidWave(w) {
    const {ctx, canvas, phase:t, ink} = w;
    const pulse = !reducedMotion() ? waveBeatValue / 100 : 0;
    const {sin, cos} = Math;
    const points=w.points ??= ringGeometry();
    if (w.glowColor!==ink) {
      // The soft radial halo is identical in each band and each frame.
      const halo=w.halo ??= document.createElement('canvas');
      halo.width=halo.height=192;
      const draw=halo.getContext('2d');
      const glow=draw.createRadialGradient(96,96,0,96,96,96);
      glow.addColorStop(0,ink+'00');
      glow.addColorStop(.55,ink+'c0');
      glow.addColorStop(1,ink+'00');
      draw.fillStyle=glow;
      draw.fillRect(0,0,192,192);
      w.glowColor=ink;
    }
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.save();
    ctx.translate(canvas.width/2, canvas.height/2);
    const scale=canvas.height/224;
    ctx.scale(scale*1.12,scale);
    const tone = theme.waveTone / 100;
    for (let band=0; band<4; band++) {
      const offset = band * 1.56;
      const color = ink;
      const x = 26*cos(t*.64+offset), y = 16*sin(t*.84+offset);
      ctx.globalAlpha = .12+tone*.11;
      ctx.drawImage(w.halo,x-93,y-93,186,186);
      // Nested asymmetric lobes. Each edge has its own phase and curvature.
      const shade = ctx.createLinearGradient(-68,-62,68,62);
      shade.addColorStop(0,color+'00');
      shade.addColorStop(.5+.32*sin(t*.61+offset),color);
      shade.addColorStop(1,color+'00');
      ctx.fillStyle = shade;
      const strength = .045+tone*.06;
      // Build a ribbon between two deformed loops. Fade its outer edges
      // and vary its thickness independently along the circumference.
      // Contours in the same band share the same harmonics.
      for (const point of points) {
        const {a}=point;
        point.width=10+7*sin(3*a-t*.8+offset);
        point.radius=49+8*cos(3*a-t*.83+offset*.6)+4*sin(5*a+t*1.3+offset)+4*pulse;
        point.s=(12+6*pulse)*sin(2*a+t+offset);
        point.c=(12+6*pulse)*cos(2*a+t+offset);
      }
      for (let layer=0; layer<5; layer++) {
        const f=layer/4, shiftSin=sin(f*.23), shiftCos=cos(f*.23);
        ctx.globalAlpha=1-(1-strength*(.5+f))**1.4;
        ctx.beginPath();
        for (let edge=-1;edge<=1;edge+=2) {
          const thickness=edge*(1-.92*f);
          for (let i=0; i<points.length; i++) {
            const p=points[i];
            const radius=p.radius+thickness*p.width+p.s*shiftCos+p.c*shiftSin;
            const px=x*.58+radius*p.x, py=y*.62+radius*p.y;
            if (i===0) ctx.moveTo(px,py);
            else ctx.lineTo(px,py);
          }
          ctx.closePath();
        }
        ctx.fill('evenodd');
      }
    }
    ctx.restore();
  }

  function tickFluidWave(now) {
    const w=fluidWave;
    if (!w) return;
    w.frame=undefined;
    if (document.hidden || w.outside || !w.canvas.isConnected || reducedMotion()) return;
    const elapsed=now-w.last;
    if (elapsed >= (secondary || scrolling || now<editorBusyUntil ? 65 : activeDialog==='editor' || paletteFrame!==undefined ? 42 : 31)) {
      w.phase+=Math.min(100,elapsed)*.00115;
      w.last=now;
      drawFluidWave(w);
    }
    w.frame=requestAnimationFrame(tickFluidWave);
  }

  function sizeRings(w,width,height) {
    if (!width || !height || w!==fluidWave) return;
    // Keep a 5:4 surface even during a dock drag. Quantise backing sizes
    // to avoid reallocating the canvas on every pixel of a resize.
    const size = Math.min(768,Math.max(256,Math.ceil(Math.min(height,width*.8)*(devicePixelRatio||1)/64)*64));
    if (w.canvas.height===size) return;
    w.canvas.width=size*1.25;
    w.canvas.height=size;
    drawFluidWave(w);
  }

  function syncFluidWave(hero) {
    const rings=hero && theme.vibeAnimation && theme.waveStyle==='rings' && theme.waveOpacity>0
      && !hero.closest('[class*="VibePage_bigCardPanel_opened__"]');
    const parent=rings ? hero.querySelector(SELECTOR.vibeAnimation)?.parentElement ||
      hero.querySelector('[class*="VibePage_meta__"]') || hero : null;
    if (fluidWave && (parent!==fluidWave.parent || !fluidWave.canvas.isConnected)) {
      fluidWave.resize?.disconnect();
      cancelAnimationFrame(fluidWave.frame);
      fluidWave.observer?.disconnect();
      fluidWave.parent.removeAttribute('data-ymc-fluid-host');
      fluidWave.canvas.remove();
      fluidWave.canvas.width=fluidWave.canvas.height=0;
      fluidWave=undefined;
    }
    if (!parent) return null;
    if (!fluidWave) {
      const canvas=document.createElement('canvas');
      canvas.width=640;
      canvas.height=512;
      const ctx=canvas.getContext('2d');
      if (!ctx) return null;
      canvas.setAttribute('aria-hidden','true');
      canvas.dataset.ymcFluidWave='rings';
      parent.prepend(canvas);
      parent.dataset.ymcFluidHost='';
      fluidWave={parent,canvas,ctx,phase:0,last:performance.now(),
        ink:hero.style.getPropertyValue('--ymc-wave-ink') || theme.waveTint};
      const surface=fluidWave;
      surface.resize=new ResizeObserver(([entry])=>sizeRings(surface,entry.contentRect.width,entry.contentRect.height));
      surface.resize.observe(canvas);
      drawFluidWave(surface);
      if (typeof IntersectionObserver==='function') {
        const w=fluidWave;
        w.observer=new IntersectionObserver(([entry])=>{
          if (w!==fluidWave) return;
          w.outside=!entry.isIntersecting;
          if (!w.outside && w.frame===undefined && !reducedMotion() && !document.hidden)
            w.frame=requestAnimationFrame(tickFluidWave);
        });
        w.observer.observe(canvas);
      }
    }
    if (!fluidWave.outside && !reducedMotion() && fluidWave.frame===undefined) fluidWave.frame=requestAnimationFrame(tickFluidWave);
    return fluidWave.canvas;
  }

  // On Windows the client can mount VibeWidgetFallbackAnimation (a single
  // image), or its OffscreenCanvas can stop presenting while playback runs.
  // Never replace a live widget, modify global client settings or ship a
  // second shader. Use the same local worker factory as the installed app.
  const windowsWave = !mac && /^Win/i.test(window.navigator?.platform || '');
  let waveRuntime, winWave;
  async function clientWaveEngine() {
    const chunks=window.webpackChunk_N_E;
    if (!waveRuntime && Array.isArray(chunks) && chunks.push!==Array.prototype.push) {
      chunks.push([['ymc-wave-runtime-'+version],{},runtime=>{waveRuntime=runtime;}]);
    }
    const runtime=waveRuntime;
    if (!runtime?.m) return;
    // The fallback-only route can omit the animation chunk altogether.
    const locate=()=>runtime.m[54683] ? '54683' : Object.keys(runtime.m).find(id=>{
      const factory=runtime.m[id];
      if (typeof factory!=='function') return false;
      const src=Function.prototype.toString.call(factory);
      return src.includes('vibe-animation-worker-init') && src.includes('updateAudioFrequencies');
    });
    let id=locate();
    if (!id && runtime.e && runtime.u && /(^|\/)4683[.-]/.test(runtime.u(4683))) {
      await runtime.e(4683);
      id=locate();
    }
    if (!id) return;
    const api=runtime(id);
    return Object.values(api).find(x=>typeof x==='function' &&
      ['enable','disable','applySettings','updateLayout','playAnimation','idleAnimation','updateAudioFrequencies','destroy']
        .every(method=>typeof x.prototype?.[method]==='function'));
  }

  function waveRunning(w) {
    const media=currentMedia();
    if (media && !media.paused && !media.ended) return true;
    return w.model?.sonataState?.isPlaying ?? (navigator.mediaSession?.playbackState==='playing' ||
      Boolean(w.host.closest(VIBE_HERO)?.querySelector('[data-test-id="PAUSE_BUTTON"]')));
  }

  // Read only a thumbnail at heartbeat frequency. Do not access the source
  // rendering context: the real canvas belongs to the client's worker.
  function waveSampleFrame(w,node) {
    if (!w.probe) {
      const probe=document.createElement('canvas');
      probe.width=probe.height=24;
      w.probe=probe.getContext('2d',{willReadFrequently:true});
    }
    if (!node.width || !node.height) return new Uint8ClampedArray(0);
    try {
      w.probe.clearRect(0,0,24,24);
      w.probe.drawImage(node,0,0,24,24);
      return w.probe.getImageData(0,0,24,24).data;
    } catch { return null; }
  }

  function waveChanged(a,b) {
    if (!a || !b || a.length!==b.length) return false;
    let changes=0;
    for (let i=0;i<a.length;i++) if (Math.abs(a[i]-b[i])>2 && ++changes>=4) return true;
    return false;
  }

  function releaseWinWave(w=winWave) {
    if (!w) return;
    clearTimeout(w.verify);
    w.host.removeAttribute('data-ymc-wave-recovered');
    w.canvas?.remove();
    try { w.engine?.destroy(); } catch {}
    w.engine=w.canvas=null;
    w.live=false;
    if (winWave===w) winWave=undefined;
  }

  function waveFailure(w) {
    if (winWave!==w) return;
    releaseWinWave(w);
    w.failed=true;
    winWave=w;
    const status=$('ymc-wave-recovery-status');
    if (status) {
      status.hidden=false;
      setText(status,'Клиент не запустил анимацию. Проверьте аппаратное ускорение и облегчённый режим Яндекс Музыки.');
    }
  }

  function updateWinWave(w) {
    if (!w.engine) return;
    const playing=waveRunning(w);
    if (w.playing!==playing) {
      if (playing) w.engine.playAnimation({});
      else w.engine.idleAnimation();
      w.playing=playing;
    }
  }

  async function startWinWave(w) {
    w.starting=true;
    try {
      const Engine=await clientWaveEngine();
      if (winWave!==w || !w.host.isConnected) return;
      if (!Engine) return waveFailure(w);
      const canvas=document.createElement('canvas');
      canvas.setAttribute('aria-hidden','true');
      canvas.dataset.ymcWinWave='';
      canvas.width=canvas.height=650;
      w.canvas=canvas;
      w.host.append(canvas);
      const error=()=>{if (w.canvas===canvas) waveFailure(w);};
      const useV3=w.model?.experiments?.checkExperiment?.('WebNextShaderV3','on') ?? true;
      w.engine=new Engine({
        offscreenCanvas:canvas.transferControlToOffscreen(),state:'DEFAULT',
        isShaderV3Enabled:useV3,shaderOptions:{transparent:true},
        onMessage:e=>{if (e.data?.type==='vibe-animation-worker-error') error();},onError:error
      });
      w.engine.applySettings({customColors:{
        top:{h:50,s:1,l:.5},middle:{h:330,s:1,l:.5},bottom:{h:300,s:1,l:.5}
      }});
      w.engine.updateLayout(Boolean(w.model?.settings?.isMobile));
      w.engine.enable();
      updateWinWave(w);
      syncSpectrumAnimation(true);
      // Keep the original frame on screen until the client has produced
      // two different frames. A GPU error must never leave a blank widget.
      let first,attempt=0;
      const check=()=>{
        if (winWave!==w || w.canvas!==canvas) return;
        if (!canvas.isConnected) return releaseWinWave(w);
        if (!document.hidden) {
          const frame=waveSampleFrame(w,canvas);
          if (frame?.some((v,i)=>i%4===3 && v>8)) {
            if (waveChanged(frame,first)) {
              w.host.setAttribute('data-ymc-wave-recovered','');
              w.live=true;
              return;
            }
            first=frame;
          }
          if (++attempt>=16) return error();
        }
        w.verify=setTimeout(check,240);
      };
      w.verify=setTimeout(check,160);
    } catch { waveFailure(w); }
  }

  function syncWinWave(hero) {
    if (!windowsWave) return;
    const host=hero && theme.vibeAnimation && theme.waveStyle!=='rings' && !reducedMotion() &&
      !hero.closest('[class*="VibePage_bigCardPanel_opened__"]') && hero.querySelector(SELECTOR.vibeAnimation);
    const stock=host && host.querySelector('canvas:not([data-ymc-win-wave])');
    const still=host && host.querySelector('[class*="VibeWidgetAnimation_fallback__"],[class*="VibeWidgetAnimation_image__"]');
    if (winWave && (host!==winWave.host || stock!==winWave.stock || still!==winWave.still ||
        winWave.canvas && !winWave.canvas.isConnected)) {
      releaseWinWave();
      const status=$('ymc-wave-recovery-status');
      if (status) status.hidden=true;
    }
    if (!host || !stock && !still || document.hidden) return;
    const w=winWave ??= {host,stock,still,model:playerRootModel(host),next:0,unchanged:0};
    if (w.failed) return;
    try {
      updateWinWave(w);
      if (stock) {
        const now=performance.now();
        if (now<w.next || scrolling || now<editorBusyUntil) return;
        if (!waveRunning(w)) {w.unchanged=0;w.previous=null;return;}
        const frame=waveSampleFrame(w,stock);
        if (!frame) return;
        const moving=waveChanged(w.previous,frame);
        w.next=now+(moving || w.live ? 3500 : 650);
        if (moving) {
          if (w.starting) releaseWinWave(w);
          w.unchanged=0;
        } else if (w.previous) w.unchanged++;
        w.previous=frame;
        if (w.unchanged<3) return;
      }
      if (!w.starting) startWinWave(w);
    } catch { waveFailure(w); }
  }

  function feedWinWave(w,bins,rate,now) {
    if (!w?.engine || !w.playing || now<(w.audioAt || 0)) return;
    w.audioAt=now+38;
    const band=(lo,hi)=>{
      if (!bins) return 0;
      const step=bins.length*2/rate;
      const start=Math.floor(lo*step),end=Math.min(bins.length,Math.ceil(hi*step));
      let sum=0;
      for (let i=start;i<end;i++) sum+=Math.max(0,Math.min(1,(bins[i]+88)/65));
      return sum/Math.max(1,end-start);
    };
    try {w.engine.updateAudioFrequencies({low:band(0,250),middle:band(500,2000),high:band(2000,4000)});}
    catch {waveFailure(w);}
  }

  function syncWaveMount(fullscreen, checkBlocks = true) {
    const hero = !fullscreen && isStyled() ? [...document.querySelectorAll(VIBE_HERO)]
      .find(node => node.getClientRects().length && !node.closest('[aria-hidden="true"]')) : null;
    const block=!hero && !fullscreen && isStyled() && theme.vibeAnimation
      ? document.querySelector('[class*="VibeBlock_root__"]') : null;
    const waveHost=hero || (block?.getClientRects().length ? block : null);
    syncWinWave(waveHost);
    const surface = syncFluidWave(waveHost);
    const waveCanvas = theme.waveBeat ? surface : null;
    if (waveCanvas !== waveBeatCanvas) {
      paintWaveBeat(0);
      waveBeatCanvas?.removeAttribute('data-ymc-wave-beat');
      waveBeatCanvas = waveCanvas;
      waveBeatCanvas?.setAttribute('data-ymc-wave-beat', '');
      resetBeatEnvelope(waveBeatState);
    }
    if (activeHero && activeHero !== hero) {
      coverAnimation?.cancel();
      activeHero.removeAttribute('data-ymc-track-art');
      activeHero.removeAttribute('data-ymc-cover-off');
      paintWaveBeat(0);
      resetBeatEnvelope(waveBeatState);
    }
    const newHero=activeHero!==hero;
    if (newHero) activeHero?.style.removeProperty('--ymc-wave-ink');
    activeHero = hero;
    if ((newHero && hero) || (block && surface)) paintCustomWave(visualTheme());
    $('ymc-builder-open').disabled = !hero;
    setText($('ymc-builder-help'), hero ? 'Перетащите виджет из правой панели или выберите блок прямо на экране.' : 'Откройте «Мою волну», чтобы редактировать её блоки.');
    const track = syncWaveTrackLayout(hero);
    syncCinemaDecor(hero, fullscreen);
    document.documentElement.toggleAttribute('data-ymc-on-wave', Boolean(hero));
    const needsCoverVariant = homeDraft || theme.homeLayout || !theme.showSoloCover || !theme.showArtistCover;
    const enlargesArt = theme.vibeAdaptiveCover;
    const adaptsArt = enlargesArt || theme.vibeHideCoverWithPortrait;
    portraitNode = hero && theme.showVibePortrait && (adaptsArt || hasBeatAura(theme) || needsCoverVariant) ? [...hero.querySelectorAll(SELECTOR.portrait)]
      .find(img => img.complete && img.naturalWidth > 0 && img.getClientRects().length &&
        getComputedStyle(img).visibility === 'visible') : undefined;
    const variant = portraitNode && theme.vibeTrackLayout !== 'noArtist' ? 'coverArtist' : 'coverSolo';
    const variantChanged = coverVariant !== variant;
    coverVariant = variant;
    if (hero) hero.toggleAttribute('data-ymc-cover-off', variant === 'coverSolo' ? !theme.showSoloCover : !theme.showArtistCover);
    const adaptiveHero = adaptsArt && !hero?.matches('[class*="VibePage_bigCardPanel_opened__"]') ? hero : null;
    const priorArt = adaptiveHero?.dataset.ymcTrackArt;
    const nextArt = portraitNode && theme.vibeHideCoverWithPortrait ? 'portrait' : !portraitNode && enlargesArt ? 'cover' : 'native';
    const animateArt = priorArt && priorArt !== nextArt && !reducedMotion();
    const cover = animateArt ? adaptiveHero.querySelector(VIBE_ALBUM) : null;
    const oldWidth = cover?.getBoundingClientRect().width;
    if (adaptiveHero && priorArt !== nextArt) adaptiveHero.dataset.ymcTrackArt = nextArt;
    else if (!adaptiveHero && hero?.hasAttribute('data-ymc-track-art')) {
      coverAnimation?.cancel();
      hero.removeAttribute('data-ymc-track-art');
    }
    syncAdaptiveArt(nextArt === 'cover' ? adaptiveHero : null);
    syncWaveAlbumCard(hero, nextArt, track);
    if (checkBlocks || variantChanged || homeDraft || (theme.homeLayout && hero !== homeScene) || theme.homeLayout !== homeSource) {
      syncHomeLayout(hero);
    }
    if (animateArt) {
      coverAnimation?.cancel();
      const width = cover?.getBoundingClientRect().width;
      if (oldWidth && width && Math.abs(oldWidth - width) > 2) {
        coverAnimation = cover.animate([{ scale: String(oldWidth / width) }, { scale: '1' }],
          { duration: 290, easing: 'cubic-bezier(.22,1,.36,1)' });
      }
      if (portraitNode && priorArt === 'cover') {
        portraitNode.animate([{ opacity: 0 }, { opacity: getComputedStyle(portraitNode).opacity }],
          { duration: 250, easing: 'ease-out' });
      }
    }
    if (!hero && waveKey) syncWavePalette(null);
  }

  const NAV_ROUTE = '[data-test-id^="NAVBAR_NAVIGATION_ITEM_"],[class*="NavbarDesktop_disabledNavigationItem__"]';
  const NAV_ENTRY = NAV_ROUTE + ',[data-test-id="PIN_ITEM"],[class*="PinItem_root__"],[class*="NavbarDesktop_logoWrapper__"]';
  const NAV_SLOT = '[class*="DefaultLayout_navbar__"]';
  const NAV_AVATAR = '[data-test-id="USER_PROFILE_AVATAR_CONTAINER"],[class*="UserProfile_avatarContainer__"]';
  const NAV_STYLES = `
    [data-ymc-nav-hide] { display:none !important; }
    ${SELECTOR.navbar} :is(a,button,[role=link],[role=button]){-webkit-app-region:no-drag}
    body:has([data-ymc-wave-lyrics-open],:is(${SELECTOR.fullscreen}):not([aria-hidden=true])) ${SELECTOR.navbar}:not([data-ymc-nav-dock]){
      position:relative;z-index:16
    }
    :is(${SELECTOR.vibeAnimation}) :is(canvas,svg){pointer-events:none!important}
    [data-ymc-native-nav-order] { order:var(--ymc-nav-order) !important; }
    [data-ymc-nav-sized]:not([data-ymc-nav-dock]) :is([data-test-id^="NAVBAR_NAVIGATION_ITEM_"],[data-ymc-launcher]) svg {
      inline-size:var(--ymc-nav-icon-size) !important; block-size:var(--ymc-nav-icon-size) !important; flex:none;
    }

    [data-ymc-nav-dock] {
      --ymc-nav-top:max(var(--ymc-native-titlebar-height),var(--ymc-nav-inset)); --ymc-nav-bottom:var(--ymc-nav-inset);
      --ymc-icon-box:calc(var(--ymc-nav-icon-size) + 8px);
      --ymc-cell-height:calc(var(--ymc-icon-box) + 34px);
      position:fixed !important; z-index:12; box-sizing:border-box !important; margin:0 !important;
      display:grid !important; gap:var(--ymc-nav-gap) !important; reading-flow:grid-rows;
      padding:6px !important; overflow:auto !important; scrollbar-width:none; overscroll-behavior:contain;
      border-radius:var(--ym-radius-size-m,16px); backdrop-filter:none !important; -webkit-app-region:no-drag;
    }
    [data-ymc-nav-dock]::-webkit-scrollbar { display:none; }
    [data-ymc-nav-dock] [data-ymc-nav-path] { display:contents !important; }
    [data-ymc-nav-dock] [data-ymc-nav-path]::before, [data-ymc-nav-dock] [data-ymc-nav-path]::after { content:none !important; }
    /* The native spacers and headings are sized for the left sidebar. Leave them in its DOM. */
    [data-ymc-nav-dock] > :not([data-ymc-nav-cell],[data-ymc-nav-path]),
    [data-ymc-nav-dock] [data-ymc-nav-path] > :not([data-ymc-nav-cell],[data-ymc-nav-path]) { display:none !important; }

    :is([data-ymc-nav-dock="left"],[data-ymc-nav-dock="right"]) {
      inset-block:var(--ymc-nav-top) var(--ymc-nav-bottom);
      inline-size:var(--ymc-nav-width) !important; min-inline-size:0 !important; max-inline-size:none !important;
      block-size:max-content !important; min-block-size:0 !important;
      max-block-size:calc(100dvh - var(--ymc-nav-top) - var(--ymc-nav-bottom)) !important;
      margin-block:auto !important; overflow-x:hidden !important;
      grid-template:none / minmax(0,1fr) !important; grid-auto-flow:row !important; grid-auto-rows:max-content !important;
    }
    [data-ymc-nav-dock="left"] { left:var(--ymc-nav-inset); right:auto; }
    [data-ymc-nav-dock="right"] { right:calc(var(--ymc-nav-inset) + var(--ymc-reserved-width)); left:auto; }
    :is([data-ymc-nav-dock="left"],[data-ymc-nav-dock="right"])[data-ymc-nav-align="start"] { margin-block-start:0 !important; }
    :is([data-ymc-nav-dock="left"],[data-ymc-nav-dock="right"])[data-ymc-nav-align="end"] { margin-block-end:0 !important; }
    :is([data-ymc-nav-dock="left"],[data-ymc-nav-dock="right"])[data-ymc-nav-compact] {
      --ymc-cell-height:max(42px,calc(var(--ymc-icon-box) + 12px));
    }

    :is([data-ymc-nav-dock="top"],[data-ymc-nav-dock="bottom"]) {
      --ymc-cell-min:max(64px,calc(var(--ymc-icon-box) + 10px));
      --ymc-cell-width:max(var(--ymc-cell-min),calc((100dvw - var(--ymc-reserved-width) - 2 * var(--ymc-nav-inset) -
        38px - var(--ymc-nav-brand-width) - var(--ymc-nav-profile-width) - var(--ymc-nav-gaps) * var(--ymc-nav-gap)) / var(--ymc-nav-item-count)));
      inset-inline:var(--ymc-nav-inset) calc(var(--ymc-nav-inset) + var(--ymc-reserved-width));
      inline-size:auto !important; min-inline-size:0 !important; max-inline-size:none !important;
      block-size:max(var(--ymc-nav-depth),calc(var(--ymc-cell-height) + 12px)) !important;
      min-block-size:0 !important; max-block-size:none !important;
      scroll-padding-inline:6px; overflow-y:hidden !important;
      grid-template:var(--ymc-cell-height) / none !important; grid-auto-flow:column !important; grid-auto-columns:max-content !important;
      align-content:center !important; justify-content:safe center !important;
    }
    :is([data-ymc-nav-dock="top"],[data-ymc-nav-dock="bottom"]):not([data-ymc-nav-align="center"]) {
      --ymc-cell-width:max(var(--ymc-cell-min),88px);
    }
    [data-ymc-nav-dock="top"] { top:var(--ymc-nav-top); bottom:auto; }
    [data-ymc-nav-dock="bottom"] { bottom:var(--ymc-nav-bottom); top:auto; }
    :is([data-ymc-nav-dock="top"],[data-ymc-nav-dock="bottom"])[data-ymc-nav-align="start"] { justify-content:safe start !important; }
    :is([data-ymc-nav-dock="top"],[data-ymc-nav-dock="bottom"])[data-ymc-nav-align="end"] { justify-content:safe end !important; }

    [data-ymc-nav-dock] [data-ymc-nav-cell] {
      order:var(--ymc-nav-order) !important; grid-area:auto !important; place-self:stretch !important;
      display:grid !important; grid-template:minmax(0,1fr) / minmax(0,1fr); position:relative !important;
      box-sizing:border-box !important; inline-size:100% !important; block-size:var(--ymc-cell-height) !important;
      min-inline-size:0 !important; max-inline-size:none !important; min-block-size:0 !important; max-block-size:none !important;
      padding:0 !important; margin:0 !important; border-radius:10px; overflow:visible !important;
    }
    [data-ymc-nav-dock] [data-ymc-nav-cell][data-ymc-nav-hide] { display:none !important; }
    :is([data-ymc-nav-dock="top"],[data-ymc-nav-dock="bottom"]) [data-ymc-nav-cell] { inline-size:var(--ymc-cell-width) !important; }
    :is([data-ymc-nav-dock="top"],[data-ymc-nav-dock="bottom"]) [data-ymc-nav-cell="brand"] { inline-size:var(--ymc-nav-brand-width) !important; }
    :is([data-ymc-nav-dock="top"],[data-ymc-nav-dock="bottom"]) [data-ymc-nav-cell="profile"] { inline-size:var(--ymc-nav-profile-width) !important; }

    [data-ymc-nav-dock] [data-ymc-nav-action] {
      display:grid !important; grid-template:var(--ymc-icon-box) minmax(0,1fr) / minmax(0,1fr) !important;
      justify-items:center !important; align-items:center !important; gap:0 !important;
      box-sizing:border-box !important; padding:3px 4px !important; margin:0 !important;
      min-inline-size:0 !important; max-inline-size:none !important;
      min-block-size:0 !important; overflow:visible !important; font-size:0 !important; line-height:0 !important;
      text-align:center !important; border-radius:10px !important; -webkit-app-region:no-drag;
    }
    [data-ymc-nav-dock] [data-ymc-nav-action]:not([data-ymc-nav-cell]) { inline-size:100% !important; block-size:100% !important; }
    :is([data-ymc-nav-dock="left"],[data-ymc-nav-dock="right"])[data-ymc-nav-compact] [data-ymc-nav-action] {
      grid-template:minmax(0,1fr) / minmax(0,1fr) !important;
    }
    [data-ymc-nav-dock] [data-ymc-nav-symbol] {
      grid-row:1; grid-column:1; display:grid !important; place-items:center; padding:0 !important; margin:0 !important;
      inline-size:var(--ymc-icon-box) !important; block-size:var(--ymc-icon-box) !important;
      min-inline-size:0 !important; max-inline-size:none !important; min-block-size:0 !important; max-block-size:none !important;
    }
    [data-ymc-nav-dock] [data-ymc-nav-symbol] svg,
    [data-ymc-nav-dock] svg[data-ymc-nav-symbol] { inline-size:var(--ymc-nav-icon-size) !important; block-size:var(--ymc-nav-icon-size) !important; }
    [data-ymc-nav-dock] :is([data-ymc-nav-action],[data-ymc-nav-symbol],[data-ymc-nav-brand-link]) {
      transform:none !important; translate:none !important;
    }
    [data-ymc-nav-dock] [data-ymc-nav-action][aria-current="page"] {
      background-color:color-mix(in srgb,currentColor 9%,transparent); border-radius:10px;
    }
    [data-ymc-nav-dock] [data-ymc-nav-action]:focus-visible {outline:2px solid currentColor;outline-offset:-2px;}
    [data-ymc-nav-dock] [data-ymc-nav-native-label] { display:none !important; }
    [data-ymc-nav-dock]:not([data-ymc-nav-compact]) [data-ymc-nav-caption]::after {
      content:attr(data-ymc-nav-caption); grid-row:2; grid-column:1; align-self:start;
      max-inline-size:min(100%,156px); max-block-size:28px; margin-block-start:1px; overflow:hidden;
      display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical;
      font:560 12px/14px var(--ym-font-text,system-ui,sans-serif); text-wrap:balance;
      color:inherit; white-space:normal; overflow-wrap:break-word; text-align:center; pointer-events:none;
    }
    [data-ymc-nav-dock] [data-ymc-nav-cell="pin"] [class*="Pin_contextMenu__"] {
      position:absolute !important; inset:0 0 auto auto !important; z-index:2; padding:0 !important; margin:0 !important;
      inline-size:20px !important; block-size:20px !important; opacity:0; pointer-events:none;
    }
    [data-ymc-nav-dock] [data-ymc-nav-cell="pin"]:is(:hover,:focus-within) [class*="Pin_contextMenu__"] {
      opacity:1; pointer-events:auto;
    }
    [data-ymc-nav-dock] [data-ymc-nav-cell="pin"] [class*="Pin_contextMenu__"] > div {
      inline-size:100%; block-size:100%;
    }
    [data-ymc-nav-dock] [data-ymc-nav-cell="pin"] [class*="Pin_contextMenu__"] button {
      display:grid !important; place-items:center; box-sizing:border-box;
      inline-size:100% !important; block-size:100% !important;
      min-inline-size:0 !important; min-block-size:0 !important; padding:0 !important;
    }
    [data-ymc-nav-dock] [data-ymc-nav-cell="pin"] [class*="Pin_contextMenu__"] svg {
      inline-size:13px !important; block-size:13px !important;
    }
    [data-ymc-nav-dock] [data-ymc-nav-cell="pin"] [data-ymc-nav-action] { color:inherit; }
    [data-ymc-nav-dock] [data-ymc-nav-symbol] [class*="PinItem_cover__"] {
      inline-size:100% !important; block-size:100% !important;
    }

    [data-ymc-nav-dock] [data-ymc-nav-cell="brand"] [class*="NavbarDesktop_collapseButton__"] { display:none !important; }
    [data-ymc-nav-dock] [data-ymc-nav-brand-link] {
      display:grid !important; place-items:center !important; inline-size:100% !important; min-inline-size:0 !important;
      padding:0 !important; margin:0 !important; overflow:visible !important; -webkit-app-region:no-drag;
    }
    :is([data-ymc-nav-dock="top"],[data-ymc-nav-dock="bottom"]) [data-ymc-nav-brand-link] {
      place-self:start center !important; block-size:var(--ymc-icon-box) !important; margin-block-start:3px !important;
    }
    [data-ymc-nav-dock] [data-ymc-nav-brand-link] [class*="NavbarDesktop_logo__"] {
      inline-size:auto !important; padding:0 !important;
      --icon-size:30px !important; --icon-height:30px !important; --collapsed-icon-size:30px !important;
    }
    [data-ymc-nav-dock] [data-ymc-nav-brand-part] {
      display:grid !important; place-items:center; place-self:center; position:relative !important; inset:auto !important;
      block-size:30px !important; overflow:visible !important;
      opacity:1 !important; visibility:visible !important; animation:none !important; transform:none !important;
    }
    [data-ymc-nav-dock] [data-ymc-nav-brand-part="full"] { inline-size:calc(30px * var(--icon-ratio,3.5625)) !important; }
    [data-ymc-nav-dock] [data-ymc-nav-brand-part="mark"] {
      inline-size:var(--ymc-icon-box) !important; block-size:var(--ymc-icon-box) !important;
    }
    [data-ymc-nav-dock] [data-ymc-nav-brand-part] svg { display:block; inline-size:100% !important; block-size:100% !important; }
    [data-ymc-nav-dock][data-ymc-nav-compact] [data-ymc-nav-brand-part="full"],
    [data-ymc-nav-dock]:not([data-ymc-nav-compact]) [data-ymc-nav-brand-part="mark"] { display:none !important; }

    [data-ymc-nav-dock] [data-ymc-nav-cell="profile"] :is([class*="UserProfile_root__"],[class*="NavbarDesktopUserWidget_userProfileContainer__"]) {
      display:grid !important; grid-template:var(--ymc-icon-box) minmax(0,1fr) / minmax(0,1fr) !important;
      justify-items:center; align-items:center; gap:0 !important; padding:3px 4px !important; margin:0 !important;
      inline-size:100% !important; block-size:100% !important; box-sizing:border-box !important;
    }
    [data-ymc-nav-dock] [data-ymc-nav-cell="profile"]:has([class*="UserProfile_root__"]) [class*="NavbarDesktopUserWidget_userProfileContainer__"],
    [data-ymc-nav-dock] [data-ymc-nav-cell="profile"][class*="NavbarDesktopUserWidget_userProfileContainer__"]:has([class*="UserProfile_root__"]) {
      grid-template:minmax(0,1fr) / minmax(0,1fr) !important; padding:0 !important;
    }
    [data-ymc-nav-dock] [data-ymc-nav-cell="profile"] [class*="UserProfile_meta__"] {
      display:grid !important; justify-items:center; align-self:start; gap:1px !important; inline-size:100%; min-inline-size:0;
      opacity:1 !important; visibility:visible !important; animation:none !important;
    }
    [data-ymc-nav-dock] [data-ymc-nav-cell="profile"] [class*="UserProfile_userName__"] { max-inline-size:100%; font-size:11px !important; line-height:12px !important; }
    [data-ymc-nav-dock] [data-ymc-nav-cell="profile"] [class*="UserProfile_plusLink__"] { display:block; line-height:0; }
    [data-ymc-nav-dock] [data-ymc-nav-cell="profile"] [data-test-id="USER_PROFILE_PLUS_BADGE"] { zoom:.78; }
    [data-ymc-nav-dock] [data-ymc-nav-cell="profile"] [class*="UserProfile_userId__"] {
      --user-id-size:calc(var(--ymc-icon-box) - 2px) !important;
    }
    [data-ymc-nav-dock] [data-ymc-nav-cell="profile"] :is(${NAV_AVATAR}) {
      inline-size:calc(var(--ymc-icon-box) - 2px) !important; block-size:calc(var(--ymc-icon-box) - 2px) !important;
      justify-self:center !important; align-self:center !important;
    }
    :is([data-ymc-nav-dock="left"],[data-ymc-nav-dock="right"])[data-ymc-nav-compact] [data-ymc-nav-cell="profile"] [class*="UserProfile_root__"] {
      grid-template:minmax(0,1fr) / minmax(0,1fr) !important;
    }
    [data-ymc-nav-dock][data-ymc-nav-compact] [data-ymc-nav-cell="profile"] [class*="UserProfile_meta__"] { display:none !important; }

    [data-ymc-nav-dock] [data-ymc-nav-toggle] {
      place-items:center !important; border:0; background:transparent; color:inherit; cursor:pointer;
    }
    [data-ymc-nav-dock] [data-ymc-nav-action]:is(:hover,:focus-visible), [data-ymc-nav-dock] [data-ymc-nav-toggle]:is(:hover,:focus-visible) {
      background-color:var(--ym-controls-color-secondary-default-hovered,#ffffff12);
    }
    [data-ymc-nav-dock] [data-ymc-nav-action]:focus-visible,
    [data-ymc-nav-dock] [data-ymc-nav-toggle]:focus-visible,
    [data-ymc-nav-dock] [data-ymc-nav-brand-link]:focus-visible { outline:2px solid currentColor; outline-offset:-2px; }

    [data-ymc-nav-slot] { width:0 !important; min-width:0 !important; margin:0 !important; }
    [data-ymc-search-nav] { position:relative; z-index:12 !important; overflow:visible !important; }
    [data-ymc-search-content] { isolation:isolate; z-index:0 !important; }
    [data-ymc-search-nav] :is(a,button,[role="link"],[role="button"]) { -webkit-app-region:no-drag; }
    [data-ymc-nav-layout] { box-sizing:border-box; }
    [data-ymc-nav-layout]:has([data-ymc-nav-slot]) { grid-template-columns:0 minmax(0,1fr) !important; }
    @media (max-width:600px) {
      [data-ymc-nav-layout]:has([data-ymc-nav-slot]) { grid-template-columns:1fr !important; }
    }
    [data-ymc-nav-layout="left"] { padding-inline-start:var(--ymc-nav-reserve) !important; }
    [data-ymc-nav-layout="right"] { padding-inline-end:var(--ymc-nav-reserve) !important; }
    [data-ymc-nav-layout="top"] {
      padding-block-start:calc(max(var(--ymc-native-titlebar-height),var(--ymc-nav-inset,0px)) + var(--ymc-nav-reserve)) !important;
    }
    [data-ymc-nav-layout="bottom"] { padding-block-end:var(--ymc-nav-reserve) !important; }

    [data-ymc-nav-dock], [data-ymc-nav-collapsed] { transition:opacity .18s ease,transform .18s ease,visibility .18s; }
    [data-ymc-nav-collapsed] { visibility:hidden !important; opacity:0 !important; pointer-events:none !important; }
    [data-ymc-nav-collapsed="left"] { transform:translateX(calc(-100% - var(--ymc-nav-inset,0px))) !important; }
    [data-ymc-nav-collapsed="right"] { transform:translateX(calc(100% + var(--ymc-nav-inset,0px))) !important; }
    [data-ymc-nav-collapsed="top"] { transform:translateY(calc(-100% - var(--ymc-nav-top,32px))) !important; }
    [data-ymc-nav-collapsed="bottom"] { transform:translateY(calc(100% + var(--ymc-nav-inset,0px))) !important; }
    [data-ymc-nav-edge] {
      z-index:13; display:grid; place-items:center; width:26px; height:26px; padding:0;
      border:0; border-radius:6px;
      color:var(--ym-controls-color-primary-text-enabled,light-dark(#28252c,#eee));
      background:transparent; cursor:pointer; opacity:.66; -webkit-app-region:no-drag;
    }
    [data-ymc-nav-edge]:not([data-ymc-nav-cell]) { position:fixed; }
    [data-ymc-nav-dock] [data-ymc-nav-cell="fold"] {
      place-self:center !important; inline-size:26px !important; block-size:26px !important; border-radius:6px;
    }
    :is([data-ymc-nav-dock="top"],[data-ymc-nav-dock="bottom"]) [data-ymc-nav-cell="fold"] {
      align-self:start !important;
      margin-block-start:calc(3px + (var(--ymc-icon-box) - 26px) / 2) !important;
    }
    [data-ymc-nav-edge]:hover, [data-ymc-nav-edge]:focus-visible { opacity:1; }
    [data-ymc-nav-edge][aria-expanded="true"]:hover { background:color-mix(in srgb,currentColor 9%,transparent); }
    [data-ymc-nav-edge]:focus-visible { outline:2px solid currentColor; outline-offset:2px; }
    [data-ymc-nav-edge] svg { width:14px; height:14px; rotate:var(--ymc-edge-rotation,0deg); }
    [data-ymc-nav-edge="left"] { --ymc-edge-rotation:180deg; }
    [data-ymc-nav-edge="top"] { --ymc-edge-rotation:-90deg; }
    [data-ymc-nav-edge="bottom"] { --ymc-edge-rotation:90deg; }
    [data-ymc-nav-edge="left"][aria-expanded="true"]:not([data-ymc-nav-cell]) {
      left:var(--ymc-edge-offset,4px); top:var(--ymc-edge-anchor,calc(100% - 28px)); translate:0 -50%;
    }
    [data-ymc-nav-edge][aria-expanded="false"] {
      z-index:2147483639;
      color:var(--ymc-edge-color,var(--ym-controls-color-secondary-text-enabled,currentColor)); opacity:1;
    }
    [data-ymc-nav-edge][aria-expanded="false"] svg { display:none; }
    [data-ymc-nav-edge][aria-expanded="false"]:is([data-edge-hint],:focus-visible)::before {
      content:""; border-radius:10px; background:currentColor; opacity:.62;
    }
    [data-ymc-nav-edge][aria-expanded="false"]:is(:hover,:focus-visible)::before { opacity:1; }
    :is([data-ymc-nav-edge="left"],[data-ymc-nav-edge="right"])[aria-expanded="false"] {
      width:42px; height:116px; top:var(--ymc-edge-anchor,50%); translate:0 -50%;
    }
    :is([data-ymc-nav-edge="left"],[data-ymc-nav-edge="right"])[aria-expanded="false"]::before { width:3px; height:34px; }
    [data-ymc-nav-edge="left"][aria-expanded="false"] { left:max(6px,env(safe-area-inset-left)); justify-items:start; padding-left:3px; }
    [data-ymc-nav-edge="right"][aria-expanded="false"] {
      right:calc(var(--ymc-reserved-width) + max(6px,env(safe-area-inset-right))); justify-items:end; padding-right:3px;
    }
    :is([data-ymc-nav-edge="top"],[data-ymc-nav-edge="bottom"])[aria-expanded="false"] {
      width:132px; height:17px; translate:-50% 0;
      left:clamp(66px,var(--ymc-edge-anchor,50%),max(66px,calc(100dvw - var(--ymc-reserved-width) - 66px)));
    }
    :is([data-ymc-nav-edge="top"],[data-ymc-nav-edge="bottom"])[aria-expanded="false"]::before { width:44px; height:3px; }
    [data-ymc-nav-edge="top"][aria-expanded="false"] { top:0; align-items:start; padding-top:2px; }
    [data-ymc-nav-edge="bottom"][aria-expanded="false"] { bottom:0; align-items:end; padding-bottom:2px; }
    @media (prefers-reduced-motion:reduce) {
      [data-ymc-nav-dock], [data-ymc-nav-collapsed] { transition:none; }
    }
  `;

  let navRoot, navLayout, navSlot, navObserver, navToggle, navEdgeToggle, navRevealTimer, navFoldPoint;
  function cancelNavReveal() {
    clearTimeout(navRevealTimer);
    navRevealTimer = navFoldPoint = undefined;
  }
  let navEntries = [], navMarks = new Map(), navMenuKey = '', navView = '';
  function navKey(prefix, value) {
    if (!value) return prefix + ':';
    let hash = 2166136261;
    for (const char of value) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
    return prefix + ':' + (hash >>> 0).toString(36);
  }
  function discoverNav(nav) {
    const nodes = [...nav.querySelectorAll(NAV_ENTRY)];
    // Each pinned tile and route keeps its original node, including its context menu.
    const entries = [];
    for (const node of nodes) {
      if (entries.some(item => item.node.contains(node))) continue;
      const pinned = node.matches('[data-test-id="PIN_ITEM"],[class*="PinItem_root__"]');
      const brand = node.matches('[class*="NavbarDesktop_logoWrapper__"]');
      const control = pinned ? node.querySelector('[class*="Pin_link__"]') || node :
        node.matches('a,button') ? node : node.querySelector('a[href],button') || node;
      const pinTitle = pinned ? node.querySelector('[class*="Pin_title__"]')?.textContent.trim() : '';
      const nativeAttribute = (el, name) => {
        const value = el?.getAttribute(name);
        return value && navMarks.get(el)?.get(name) !== value ? value : '';
      };
      const label = (brand ? (theme.navBrand === 'vkusno' ? 'Логотип «Вкусно — и точка»' : theme.navBrand === 'custom' && theme.navLogo ? 'Свой логотип' : 'Логотип Яндекс Музыки') : pinTitle || nativeAttribute(control, 'aria-label') ||
        nativeAttribute(node, 'aria-label') || nativeAttribute(node, 'title') || node.textContent.trim() ||
        nativeAttribute(control, 'title') || '').slice(0, 100);
      const test = node.dataset.testId;
      const href = control?.getAttribute('href');
      const key = brand ? 'logo' : pinned ? navKey('pin', href || label) : navKey('link', test || href || label);
      if (key.endsWith(':') || entries.some(item => item.key === key)) continue;
      const kind = brand ? 'brand' : pinned ? 'pin' : 'route';
      entries.push({ node, control, kind, key, label: label || (pinned ? 'Закреплённая карточка' : test?.split('ITEM_').at(-1) || 'Раздел') });
    }
    return entries;
  }

  function orderedNav(t, entries = navEntries) {
    const order = navIds(t.sidebarOrder);
    const index = key => { const i = order.indexOf(key); return i < 0 ? 1000 : i; };
    return [...entries].sort((a, b) => index(a.key) - index(b.key));
  }

  function renderNavMenu() {
    if (activeDialog !== 'editor') return;
    const list = $('ymc-sidebar-items');
    const rows = orderedNav(theme);
    const hidden = new Set(navIds(theme.sidebarHidden));
    rows.push({ key: 'profile-avatar', label: 'Иконка профиля' });
    if (theme.hideNavAvatar) hidden.add('profile-avatar');
    const key = JSON.stringify([theme.sidebarDock, rows.map(({ key, label }) => [key, label, hidden.has(key)])]);
    if (key === navMenuKey) return;
    navMenuKey = key;
    const focused = shadow.activeElement;
    const refocus = focused?.closest('li')?.dataset.navKey;
    const action = focused?.dataset.navAction;
    const fragment = document.createDocumentFragment();
    for (const [i, { key: id, label }] of rows.entries()) {
      const row = document.createElement('li');
      row.dataset.navKey = id;
      const name = document.createElement('span');
      name.textContent = label;
      row.append(name);
      for (const [command, text, description] of [
        ['visibility', hidden.has(id) ? 'Показать' : 'Скрыть', hidden.has(id) ? 'Показать' : 'Скрыть'],
        ['up', '↑', 'Переместить выше'], ['down', '↓', 'Переместить ниже']
      ]) {
        if (id === 'profile-avatar' && command !== 'visibility') continue;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn';
        button.textContent = text;
        button.setAttribute('aria-label', description + ': ' + label);
        button.dataset.navAction = command;
        button.disabled = command === 'up' && !i || command === 'down' && i === rows.length - 2;
        row.append(button);
      }
      fragment.append(row);
    }
    list.replaceChildren(fragment);
    const status = theme.sidebarDock === 'native' ? 'В штатном режиме разделы и закреплённое сохраняют свои группы.' :
      'Кнопка Customizer остаётся доступна.';
    setText($('ymc-sidebar-status'), rows.length ? status : 'Пункты появятся, когда клиент загрузит панель.');
    if (refocus) [...list.children].find(el => el.dataset.navKey === refocus)
      ?.querySelector('[data-nav-action="' + action + '"]:not(:disabled)')?.focus({ preventScroll: true });
  }

  function markNav(next, node, name, value = '') {
    if (!node) return;
    let properties = next.get(node);
    if (!properties) next.set(node, properties = new Map());
    properties.set(name, String(value));
  }

  function syncNavMarks(next) {
    for (const [node, properties] of navMarks) {
      for (const [name, oldValue] of properties) {
        if (next.get(node)?.has(name)) continue;
        if (name.startsWith('--')) node.style.removeProperty(name);
        else if (node.getAttribute(name) === oldValue) node.removeAttribute(name);
      }
    }
    for (const [node, properties] of next) {
      for (const [name, value] of properties) {
        if (name.startsWith('--')) {
          if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value);
        } else if (node.getAttribute(name) !== value) node.setAttribute(name, value);
      }
    }
    navMarks = next;
  }

  function navCell(nav, entry) {
    if (entry.kind !== 'route') return entry.node;
    const row = entry.node.closest('li');
    return row && nav.contains(row) && [...row.querySelectorAll(NAV_ROUTE)].every(node =>
      entry.node.contains(node) || node.contains(entry.node)) ? row : entry.node;
  }

  function planDockCell(next, nav, cell, kind, order) {
    if (!cell) return;
    markNav(next, cell, 'data-ymc-nav-cell', kind);
    markNav(next, cell, '--ymc-nav-order', order);
    for (let parent = cell.parentElement; parent && parent !== nav; parent = parent.parentElement) {
      markNav(next, parent, 'data-ymc-nav-path');
    }
  }

  function planDockBrand(next, link) {
    if (!link) return;
    markNav(next, link, 'data-ymc-nav-brand-link');
    const full = link.querySelector('svg:has(use[*|href*="#musicLogoLeft"],use[*|href*="#musicLogoRight"])');
    const mark = link.querySelector('svg:has(use[*|href$="#musicLogo"])');
    if (!full || !mark) return;
    for (const [part, name] of [[full, 'full'], [mark, 'mark']]) {
      // Yandex layers a full wordmark and a compact mark in the same native logo.
      const wrapper = part.parentElement;
      markNav(next, wrapper !== link && wrapper.children.length === 1 ? wrapper : part, 'data-ymc-nav-brand-part', name);
    }
  }

  function planDockAction(next, action, kind, label) {
    if (!action) return;
    const children = [...action.children];
    const symbol = kind === 'pin' ? action.querySelector('[class*="Pin_cover__"],[data-test-id="PIN_COVER"]') ||
      children.find(child => child.matches('img')) :
      children.find(child => child.matches('svg,img') || child.querySelector('svg,img'));
    // Some client versions put both caption and SVG inside one flex wrapper.
    if (symbol && !symbol.matches('svg,img') && kind !== 'pin') {
      for (let icon = symbol.querySelector('svg,img'); icon && icon !== symbol; icon = icon.parentElement) {
        for (const sibling of icon.parentElement.children) {
          if (sibling !== icon && sibling.textContent.trim()) markNav(next, sibling, 'data-ymc-nav-native-label');
        }
      }
    }
    markNav(next, action, 'data-ymc-nav-action');
    markNav(next, action, 'data-ymc-nav-caption', label);
    markNav(next, symbol, 'data-ymc-nav-symbol');
    const labels = kind === 'pin' ? [...action.querySelectorAll('[class*="Pin_meta__"]')] :
      children.filter(child => child !== symbol && child.textContent.trim());
    for (const node of labels) markNav(next, node, 'data-ymc-nav-native-label');
    for (const name of ['aria-label', 'title']) {
      const existing = action.getAttribute(name);
      if (!existing || navMarks.get(action)?.get(name) === existing) markNav(next, action, name, label);
    }
  }

  function decorateNav(nav, profile, { available, move, edit, collapsed }) {
    const next = new Map();
    if (available && (move || theme.sidebarIconSize !== DEFAULT.sidebarIconSize)) {
      markNav(next, nav, '--ymc-nav-icon-size', theme.sidebarIconSize + 'px');
      if (!move) markNav(next, nav, 'data-ymc-nav-sized');
    }
    if (edit) {
      const hidden = new Set(navIds(theme.sidebarHidden));
      const entries = orderedNav(theme);
      for (const [index, entry] of entries.entries()) {
        const cell = navCell(nav, entry);
        if (hidden.has(entry.key)) markNav(next, cell, 'data-ymc-nav-hide');
        if (move) {
          planDockCell(next, nav, cell, entry.kind, index);
          if (entry.kind === 'brand') planDockBrand(next, entry.control);
          else planDockAction(next, entry.control, entry.kind, entry.label);
        } else if (theme.sidebarOrder) {
          // Keep the native route and pinned groups. CSS order works within each group.
          markNav(next, cell, 'data-ymc-native-nav-order');
          markNav(next, cell, '--ymc-nav-order', index);
        }
      }
      if (move) {
        const shown = entries.filter(entry => !hidden.has(entry.key));
        const brand = shown.some(entry => entry.kind === 'brand');
        const columns = shown.length - Number(brand) + 2;
        const { sidebarSize, sidebarCompact, sidebarGap, sidebarInset, sidebarIconSize } = theme;
        const width = sidebarCompact ? Math.max(50, sidebarSize, sidebarIconSize + 28) : Math.max(118, sidebarSize + 44);
        markNav(next, nav, '--ymc-nav-inset', sidebarInset + 'px');
        markNav(next, nav, '--ymc-nav-width', width + 'px');
        markNav(next, nav, '--ymc-nav-depth', sidebarSize + 'px');
        markNav(next, nav, '--ymc-nav-gap', sidebarGap + 'px');
        markNav(next, nav, '--ymc-nav-brand-width', brand ? '114px' : '0px');
        markNav(next, nav, '--ymc-nav-profile-width', profile ? Math.max(58, sidebarIconSize + 24) + 'px' : '0px');
        markNav(next, nav, '--ymc-nav-gaps', shown.length + 2 + Number(Boolean(profile)));
        markNav(next, nav, '--ymc-nav-item-count', columns);
        planDockCell(next, nav, launcher, 'customizer', entries.length);
        planDockAction(next, launcher, 'route', 'Customizer');
        planDockCell(next, nav, navToggle, 'labels', entries.length + 1);
        markNav(next, navToggle, 'data-ymc-nav-action');
        markNav(next, navToggle, 'data-ymc-nav-caption', 'Подписи');
        markNav(next, navToggle.firstElementChild, 'data-ymc-nav-symbol');
        planDockCell(next, nav, profile, 'profile', entries.length + 2);
        if (!collapsed) planDockCell(next, nav, navEdgeToggle, 'fold', entries.length + 3);
      }
    }
    syncNavMarks(next);
  }

  const horizontalDock = dock => dock === 'top' || dock === 'bottom';
  let collapsedNav, wasNavInert;

  function setNavCollapsed(nav, edge) {
    if (collapsedNav && collapsedNav !== nav) {
      collapsedNav.removeAttribute('data-ymc-nav-collapsed');
      collapsedNav.inert = wasNavInert;
      collapsedNav = null;
    }
    if (!nav) return;
    if (!collapsedNav) {
      collapsedNav = nav;
      wasNavInert = nav.inert;
      nav.inert = true;
    }
    if (nav.dataset.ymcNavCollapsed !== edge) nav.dataset.ymcNavCollapsed = edge;
  }

  function syncDockGeometry() {
    if (!navRoot || !navEdgeToggle?.isConnected) return;
    const dock = navRoot.dataset.ymcNavDock;
    const rect = navRoot.getBoundingClientRect();
    const collapsed = navRoot.hasAttribute('data-ymc-nav-collapsed');
    const { sidebarInset } = theme;
    if (horizontalDock(dock)) {
      navLayout?.style.setProperty('--ymc-nav-reserve', collapsed ? '0px' : Math.ceil(rect.height + 6) + 'px');
    } else if (dock) {
      navLayout?.style.setProperty('--ymc-nav-reserve', collapsed ? '0px' : Math.ceil(rect.width + sidebarInset * 2) + 'px');
    }
    if (navEdgeToggle.parentElement === navRoot) return;
    const profile = navRoot.querySelector(NAV_AVATAR) || navRoot.querySelector(SELECTOR.profile);
    const avatar = profile?.getBoundingClientRect();
    const align = theme.sidebarAlign;
    const fraction = align === 'start' ? .18 : align === 'end' ? .82 : .5;
    const anchor = horizontalDock(dock) ? rect.left + rect.width * fraction :
      Math.min(innerHeight - (collapsed ? 62 : 14), Math.max(collapsed ? 62 : 14,
        avatar?.height ? avatar.y + avatar.height / 2 : rect.bottom - 24));
    navEdgeToggle.style.setProperty('--ymc-edge-anchor', Math.round(anchor) + 'px');
    if (!dock && !collapsed) navEdgeToggle.style.setProperty('--ymc-edge-offset', Math.ceil(rect.right + 3) + 'px');
    else navEdgeToggle.style.removeProperty('--ymc-edge-offset');
  }

  function scrollDock(event) {
    const dock = event.currentTarget;
    if (!horizontalDock(dock.dataset.ymcNavDock) || dock.scrollWidth <= dock.clientWidth ||
        event.ctrlKey || event.metaKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    event.preventDefault();
    dock.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? dock.clientWidth : 1);
  }

  function activeSearchPage() {
    if (!isStyled()) return null;
    const input = [...document.querySelectorAll(SEARCH_INPUT)]
      .find(node => node.getClientRects().length && !node.closest('[aria-hidden="true"],[hidden],[inert]'));
    return input?.closest(SEARCH_PAGE) || null;
  }

  function desktopNavbar(search = activeSearchPage()) {
    const nodes = [...document.querySelectorAll(SELECTOR.navbar)].filter(node => {
      const suppressed = node.closest('[hidden],[aria-hidden="true"],[inert]:not([data-ymc-nav-collapsed])');
      return !suppressed && node.getClientRects().length;
    });
    const visible = nodes.filter(node => node === collapsedNav || getComputedStyle(node).visibility === 'visible');
    const layout = search?.closest(SELECTOR.layout);
    return (layout && visible.find(node => node.closest(SELECTOR.layout) === layout)) ||
      (visible.includes(navRoot) ? navRoot : visible[0]) || (nodes.includes(navRoot) ? navRoot : undefined);
  }

  function syncSidebar(nav, fullscreen, search = activeSearchPage()) {
    const profile = nav?.querySelector(SELECTOR.profile);
    const available = Boolean(isStyled() && !fullscreen && nav);
    const move = available && theme.sidebarDock !== 'native';
    const collapsed = available && theme.sidebarCollapsed;
    const edit = available && Boolean(move || theme.sidebarOrder || theme.sidebarHidden);
    const edge = move ? theme.sidebarDock : 'left';
    const layout = move || collapsed ? nav.closest(SELECTOR.layout) : null;
    const slot = move || collapsed ? nav.closest(NAV_SLOT) : null;
    syncSearchNavigation(nav, available ? nav.closest(SELECTOR.layout) : null, search);
    if (!collapsed) cancelNavReveal();
    if (navRoot !== nav) {
      navRoot?.removeAttribute('data-ymc-nav-dock');
      navRoot?.removeAttribute('data-ymc-nav-align');
      navRoot?.removeAttribute('data-ymc-nav-compact');
      navRoot?.removeEventListener('wheel', scrollDock);
      navObserver?.disconnect();
      navRoot = nav;
      navView = '';
      if (navRoot) {
        navObserver ||= new ResizeObserver(syncDockGeometry);
        navObserver.observe(navRoot);
        navRoot.addEventListener('wheel', scrollDock, { passive: false });
      }
    }
    if (navLayout !== layout) {
      navLayout?.removeAttribute('data-ymc-nav-layout');
      navLayout?.style.removeProperty('--ymc-nav-reserve');
      navLayout?.style.removeProperty('--ymc-nav-inset');
    }
    if (navSlot !== slot) navSlot?.removeAttribute('data-ymc-nav-slot');
    navLayout = layout;
    if (layout && layout.style.getPropertyValue('--ymc-nav-inset') !== theme.sidebarInset + 'px') {
      layout.style.setProperty('--ymc-nav-inset', theme.sidebarInset + 'px');
    }
    navSlot = slot;
    if (slot && !slot.hasAttribute('data-ymc-nav-slot')) slot.setAttribute('data-ymc-nav-slot', '');
    setNavCollapsed(collapsed ? nav : null, edge);

    if (launcher.hidden !== fullscreen) launcher.hidden = fullscreen;
    if (move && launcher.parentElement !== nav) nav.append(launcher);
    else if (!move && profile && launcher.nextElementSibling !== profile) profile.before(launcher);
    else if (!move && !profile) launcher.remove();

    if (available) {
      const destination = move && !collapsed ? nav : document.body;
      if (navEdgeToggle.parentElement !== destination) destination.append(navEdgeToggle);
      navEdgeToggle.dataset.ymcNavEdge = edge;
      navEdgeToggle.setAttribute('aria-expanded', String(!collapsed));
      navEdgeToggle.toggleAttribute('data-edge-hint', theme.sidebarEdgeHint);
      navEdgeToggle.title = collapsed ? 'Развернуть панель навигации' : 'Свернуть панель навигации';
      navEdgeToggle.setAttribute('aria-label', navEdgeToggle.title);
      if (layout) layout.dataset.ymcNavLayout = move ? edge : 'native-collapsed';
    } else navEdgeToggle.remove();

    if (move) {
      nav.dataset.ymcNavDock = theme.sidebarDock;
      nav.dataset.ymcNavAlign = theme.sidebarAlign;
      nav.toggleAttribute('data-ymc-nav-compact', theme.sidebarCompact);
      if (navToggle.parentElement !== nav) nav.append(navToggle);
      navToggle.setAttribute('aria-expanded', String(!theme.sidebarCompact));
      navToggle.title = theme.sidebarCompact ? 'Показать подписи' : 'Скрыть подписи';
      navToggle.setAttribute('aria-label', navToggle.title);
    } else {
      navToggle.remove();
      nav?.removeAttribute('data-ymc-nav-dock');
      nav?.removeAttribute('data-ymc-nav-align');
      nav?.removeAttribute('data-ymc-nav-compact');
    }

    navEntries = nav && (edit || activeDialog === 'editor' && (editorTab === 'layout' || $('ymc-home-sidebar').hasAttribute('data-picked'))) ? discoverNav(nav) : [];
    decorateNav(nav, profile, { available, move, edit, collapsed });
    const view = move ? [theme.sidebarDock, theme.sidebarAlign, theme.sidebarCompact].join('/') : '';
    if (view !== navView) {
      navView = view;
      if (nav) {
        nav.scrollLeft = 0;
        nav.scrollTop = 0;
      }
    }
    syncDockGeometry();
    renderNavMenu();
  }

  let searchNavBranch, searchContentBranch;
  function syncSearchNavigation(nav, layout, search) {
    const branchInLayout = node => {
      while (node && node !== layout && node.parentElement !== layout) node = node.parentElement;
      return node?.parentElement === layout ? node : null;
    };
    const content = search && layout?.contains(search) ? branchInLayout(search) : null;
    const branch = content && branchInLayout(nav);
    const nextNav = branch && branch !== content ? branch : null;
    const nextContent = nextNav ? content : null;
    if (searchNavBranch !== nextNav) {
      searchNavBranch?.removeAttribute('data-ymc-search-nav');
      nextNav?.setAttribute('data-ymc-search-nav', '');
      searchNavBranch = nextNav;
    }
    if (searchContentBranch !== nextContent) {
      searchContentBranch?.removeAttribute('data-ymc-search-content');
      nextContent?.setAttribute('data-ymc-search-content', '');
      searchContentBranch = nextContent;
    }
  }

  const glassControls = ':is([class*="FullscreenPlayerDesktopControls_root__"] button,button[class*="FullscreenPlayerDesktopButton_button__"],[class*="FullscreenPlayerDesktop_closeButton__"])';
  function moveGlassLight(event) {
    const button = event.target.closest?.(glassControls);
    if (!button || !theme.fullscreenGlass || !isStyled()) return;
    const box = button.getBoundingClientRect();
    if (!box.width || !box.height) return;
    button.style.setProperty('--ymc-light-x', 100 * (event.clientX-box.left)/box.width + '%');
    button.style.setProperty('--ymc-light-y', 100 * (event.clientY-box.top)/box.height + '%');
  }
  const particleStyles = `
    .ymc-sky{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:0;color:var(--scene-ink,currentColor);opacity:var(--sky-alpha,1);filter:brightness(calc(1 + var(--sky-beat,0) * .85))}
    [class*="FullscreenPlayerDesktopContent_root__"]:has(> .ymc-sky) > :is([data-test-id="FULLSCREEN_PLAYER_FULLSCREEN_CONTENT"],[class*="FullscreenPlayerDesktopContent_additionalContent__"]){z-index:1}
    .ymc-sky i{position:absolute;top:-20px;left:var(--x);font:normal var(--size)/1 system-ui;opacity:0;scale:calc(1 + var(--sky-beat,0) * .38);text-shadow:0 0 .4em currentColor;
      animation:ymc-fall var(--period) linear var(--delay) infinite}
    .ymc-sky [data-kind=stars]{animation-name:ymc-twinkle;top:var(--y)}
    .ymc-sky :is([data-kind=rain],[data-kind=comets]){width:1px;height:var(--tail);border-radius:100%;
      background:linear-gradient(transparent,currentColor);animation-name:ymc-streak}
    .ymc-sky [data-kind=comets]{width:2px;box-shadow:0 1px 5px currentColor}
    @keyframes ymc-fall{0%{transform:translate(0,-2vh) rotate(-12deg)}12%,80%{opacity:.91}50%{transform:translate(var(--drift),50dvh) rotate(14deg)}100%{transform:translate(0,105dvh) rotate(32deg)}}
    @keyframes ymc-twinkle{0%,100%{opacity:.08;transform:scale(.62)}56%{opacity:.96;transform:scale(1.08)}}
    @keyframes ymc-streak{0%{transform:translate(0,-8vh) rotate(var(--angle))}10%,72%{opacity:.92}100%{transform:translate(var(--run),110dvh) rotate(var(--angle))}}
    @media(prefers-reduced-motion:reduce){.ymc-sky{display:none}.ymc-sky i{animation:none}}
  `;
  let particleLayer;
  function syncParticles(stage) {
    const host = stage && (stage.querySelector('[class*="FullscreenPlayerDesktopContent_root__"]') || stage);
    const mode = theme.fullscreenParticles;
    const count = Math.round((mode === 'comets' ? 5 : mode === 'rain' ? 30 : 20) * theme.particleDensity / 100);
    if (particleLayer && (particleLayer.childElementCount !== count || particleLayer.parentNode !== host || particleLayer.dataset.mode !== mode)) {
      particleLayer.remove();
      particleLayer = null;
    }
    if (!host || mode === 'none') return;
    if (particleLayer) {
      particleLayer.style.setProperty('--sky-alpha',theme.particleBrightness / 100);
      if (!theme.particleBeat) particleLayer.style.removeProperty('--sky-beat');
      return;
    }
    const layer = document.createElement('div');
    layer.className = 'ymc-sky';
    layer.dataset.mode = mode;
    layer.setAttribute('aria-hidden','true');
    const glyphs = {snow:'❄',stars:'✦',hearts:'♥'};
    layer.style.setProperty('--sky-alpha',theme.particleBrightness / 100);
    for (let i = 0; i < count; i++) {
      const kind = mode === 'mix' ? ['stars','hearts','stars','comets'][i % 4] : mode;
      const streak = kind === 'comets' || kind === 'rain';
      const period = (kind === 'rain' ? 1.1 : kind === 'comets' ? 3 : kind === 'stars' ? 3.6 : 8) * (1 + Math.random() * .8);
      const dot = document.createElement('i');
      dot.dataset.kind = kind;
      dot.textContent = glyphs[kind] || '';
      dot.style.cssText = `--x:${Math.random() * (streak ? 128 : 100)}%;--y:${Math.random()*100}%;--period:${period}s;
        --delay:${-Math.random()*period}s;--size:${7+Math.random()*9}px;--drift:${Math.random()*40-20}px`;
      if (streak) {
        const slope = kind === 'comets' ? .74 : .13;
        dot.style.setProperty('--run',(-118*slope)+'dvh');
        dot.style.setProperty('--angle',Math.atan(slope)+'rad');
        dot.style.setProperty('--tail',(kind === 'comets' ? 42 : 13)+'px');
      }
      layer.append(dot);
    }
    host.append(layer);
    particleLayer = layer;
  }
  function listeningSceneStyles(t, paint) {
    if (t.fullscreenDesign === 'classic') return '';
    const scene = '[data-ymc-scene]';
    const deck = scene+' :where([data-test-id="FULLSCREEN_PLAYER_FULLSCREEN_CONTENT"])';
    const poster = deck+' :where([data-test-id="FULLSCREEN_PLAYER_POSTER_CONTENT"])';
    const cover = poster+' [class*="FullscreenPlayerDesktopPoster_cover__"]';
    const info = deck+' [class*="FullscreenPlayerDesktopContent_info__"]';
    const controls = poster+' [class*="FullscreenPlayerDesktopControls_root__"]';
    const button = controls+' :is([class*="sonataControls__"] button,button[class*="FullscreenPlayerDesktopControls_"])';
    const side = scene+' [class*="FullscreenPlayerDesktopContent_additionalContent__"]';
    const slide = scene+' [data-test-id="SYNC_LYRICS_LINE"]';
    const split = scene+':has('+activeLyricSide+')';
    const width = {compact:'320px',wide:'600px',theater:'680px'}[t.fullscreenLayout] || '520px';
    return `
      ${scene}{--scene-ink:${paint(t.text)};--scene-panel:${paint(t.panel)};--scene-accent:${paint(t.accent)};
        --scene-edge:clamp(20px,4vw,86px);--scene-radius:clamp(12px,1.3vw,23px)}
      ${scene} [class*="FullscreenPlayerDesktopContent_root__"]{
        position:relative;display:grid;align-items:center;justify-items:center;box-sizing:border-box;isolation:isolate;
        grid-template-columns:minmax(0,1fr);padding:clamp(36px,6dvh,75px) var(--scene-edge);column-gap:clamp(24px,5vw,110px)}
      ${split} [class*="FullscreenPlayerDesktopContent_root__"]{grid-template-columns:minmax(0,.82fr) minmax(0,1.18fr)}
      ${scene} [class*="FullscreenPlayerDesktopContent_root__"]::before{
        content:"";pointer-events:none;position:absolute;inset:0;z-index:-1;
        background:radial-gradient(ellipse at 68% 96%,color-mix(in srgb,var(--scene-accent) 24%,transparent),transparent 67%)}
      ${deck}{position:relative!important;inset:auto!important;grid-column:1;grid-row:1;display:grid!important;
        grid-template-columns:minmax(0,1fr);grid-template-areas:"art" "info" "controls";align-items:stretch;
        justify-content:stretch;width:min(100%,${width})!important;max-height:100%;margin:0;
        transform:none;animation:none!important;transition:none!important}
      ${deck}{container:ymc-deck / inline-size}
      ${poster}{display:contents!important}
      ${cover}{position:relative;grid-area:art;z-index:1;display:block;width:100%!important;height:auto!important;min-width:0;
        aspect-ratio:1.85;max-height:50dvh;border-radius:var(--scene-radius);overflow:hidden;object-fit:cover;
        box-shadow:0 12px 40px #0003}
      ${cover} img{width:100%;height:100%;object-fit:cover}
      ${info},${controls}{box-sizing:border-box;background:transparent!important;border:0}
      ${info}{grid-area:info;height:auto!important;min-width:0;margin:0;padding:12px 0 0}
      ${info} [class*="FullscreenPlayerDesktopContent_meta__"]{width:100%!important;margin:0;padding:0 0 5px;
        align-items:flex-start!important;justify-content:flex-start!important;display:flex;flex-direction:column;text-align:start!important}
      ${info} :is([class*="FullscreenPlayerDesktopContent_title__"],[class*="FullscreenPlayerDesktopContent_artists__"]){justify-content:flex-start;text-align:start;color:var(--scene-ink)}
      ${info} [class*="FullscreenPlayerDesktopContent_title__"]{font-size:clamp(17px,1.9vw,30px);font-weight:750;line-height:1.13}
      ${info} [class*="FullscreenPlayerDesktopContent_sliderContainer__"],${info} [class*="FullscreenPlayerDesktopContent_slider__"]{width:100%!important;min-width:0!important}
      ${controls}{position:relative!important;inset:auto!important;grid-area:controls;display:flex!important;align-items:center;
        justify-content:center;flex-wrap:wrap;gap:clamp(2px,.45vw,9px);width:100%;height:auto!important;min-height:44px;
        opacity:1!important;cursor:default;padding:4px 8px 10px;border-top:0;border-radius:0 0 var(--scene-radius) var(--scene-radius)}
      ${controls} > *{margin:0!important;align-self:center!important;flex:none}
      ${controls} [class*="sonataControls__"]{order:-1;flex:0 0 100%;display:flex;align-items:center;justify-content:center;gap:6px}
      ${button}{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:none;
        width:34px!important;height:34px!important;min-width:0!important;min-height:0!important;padding:0!important;margin:0!important;border-radius:50%;
        background-color:transparent;color:var(--scene-ink)}
      ${button} svg{width:18px!important;height:18px!important}
      ${button}:is([data-test-id="PLAY_BUTTON"],[data-test-id="PAUSE_BUTTON"]){width:44px!important;height:44px!important;background-color:var(--scene-ink);color:var(--scene-panel)}
      ${button}:is([aria-pressed=true],[data-open]){box-shadow:inset 0 0 0 1px var(--scene-accent)}
      ${button}:enabled:hover{background-color:color-mix(in srgb,var(--scene-accent) 48%,var(--scene-panel))}
      ${controls} [class*="bottomRightButtonsWrapper__"]{gap:clamp(2px,.45vw,9px)}
      ${controls} [class*="bottomRightButtonsWrapper__"]{display:flex;align-items:center}
      ${info} [class*="FullscreenPlayerDesktopContent_meta__"] > *{align-self:flex-start;max-width:100%;margin-inline:0!important}
      ${controls}{justify-content:center;align-content:center;gap:4px;padding:4px 0 0}
      ${controls} [class*="sonataControls__"]{width:auto!important;min-width:0!important;gap:5px}
      ${controls} [class*="sonataControls__"] :is(div,span):has(button){position:static!important;flex:0 0 auto!important;
        width:auto!important;margin-inline:0!important;gap:5px;justify-content:center}
      ${controls} [class*="sonataControls__"] button{position:relative!important;inset:auto!important}
      @container ymc-deck (min-width:410px){
        ${controls}{justify-content:center;column-gap:clamp(4px,.6vw,10px)}
        ${controls} [class*="sonataControls__"]{flex:0 1 auto}
      }
      ${side}{position:relative!important;grid-column:2;grid-row:1;align-self:stretch;width:100%!important;min-height:0;
        height:100%;transform:none!important;animation:none!important;transition:none!important;overflow:hidden}
      ${side}[data-ymc-side-exit]:not([data-ymc-owned-lyrics-side]){opacity:0;transition:opacity .42s ease!important}
      ${side} [class*="FullscreenPlayerDesktopContent_syncLyrics__"]{height:100%!important;margin:0;
        mask-image:linear-gradient(to bottom,transparent,#000 13%,#000 85%,transparent)}
      ${side} [class*="SyncLyrics_content__"]::before,${side} [class*="SyncLyrics_content__"]::after{background:none;pointer-events:none}
      ${slide}{justify-content:flex-start!important;transform:none!important}
      ${slide} [class*="SyncLyricsLine_root__"]{max-width:100%;text-align:start;font-weight:800;line-height:1.13;
        letter-spacing:-.035em;font-size:clamp(21px,3.55vw,64px)!important}
      ${slide}:not([class*="line_active__"]){filter:blur(.8px)}
      ${slide}:focus-within,${slide}:hover{filter:none}
      ${scene}[data-ymc-scene="disc"] [class*="FullscreenPlayerDesktopContent_root__"]::before{
        background:linear-gradient(90deg,color-mix(in srgb,var(--scene-panel) 85%,transparent),color-mix(in srgb,var(--scene-panel) 67%,transparent)),
        var(--ymc-scene-art,none) center/cover}
      ${scene}[data-ymc-scene="disc"] [data-test-id="FULLSCREEN_PLAYER_FULLSCREEN_CONTENT"]::before{
        content:"";grid-area:art;align-self:center;justify-self:start;margin-inline-start:min(26%,14dvh);width:min(73%,45dvh);
        aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,#111 0 3%,#aaa8 3.5%,transparent 5%,transparent 68%,#ddd8 70%,#333 71%),
        repeating-radial-gradient(circle,transparent 0 3px,#1113 4px),var(--ymc-scene-art,linear-gradient(135deg,#999,#222)) center/cover;
        box-shadow:0 8px 24px #0005}
      ${scene}[data-ymc-scene="disc"] [class*="FullscreenPlayerDesktopPoster_cover__"]{
        width:min(75%,46dvh)!important;aspect-ratio:1}
      ${scene}[data-ymc-scene="disc"] [data-test-id="FULLSCREEN_PLAYER_FULLSCREEN_CONTENT"]{grid-template-areas:"heading" "art" "progress" "controls"}
      ${scene}[data-ymc-scene="disc"] [class*="FullscreenPlayerDesktopContent_info__"]{display:contents}
      ${scene}[data-ymc-scene="disc"] [class*="FullscreenPlayerDesktopContent_meta__"]{grid-area:heading;padding:0 0 12px}
      ${scene}[data-ymc-scene="disc"] [class*="FullscreenPlayerDesktopContent_sliderContainer__"]{grid-area:progress;padding-top:12px}
      ${scene}[data-ymc-scene="disc"] [class*="FullscreenPlayerDesktopControls_root__"]{justify-content:center;background:none!important;
        backdrop-filter:none;border:0;padding:4px 0}
      @media(prefers-reduced-motion:no-preference){
        ${scene}[data-ymc-scene="disc"] [data-test-id="FULLSCREEN_PLAYER_FULLSCREEN_CONTENT"]::before{
          animation:ymc-disc-turn 22s linear infinite;animation-play-state:paused}
        ${scene}[data-ymc-disc-playing] [data-test-id="FULLSCREEN_PLAYER_FULLSCREEN_CONTENT"]::before{animation-play-state:running}
      }
      @keyframes ymc-disc-turn{to{transform:rotate(1turn)}}
      ${t.lyricSide === 'left' ? `${split} [class*="FullscreenPlayerDesktopContent_root__"]{grid-template-columns:minmax(0,1.18fr) minmax(0,.82fr)}
        ${split} ${deck.slice(scene.length)}{grid-column:2}${side}{grid-column:1}` : ''}
      ${t.fullscreenCover !== 'auto' ? `
        ${scene} ${cover.slice(scene.length)}{aspect-ratio:${t.fullscreenCover==='landscape' ? 1.85 : 1};
          width:${t.fullscreenCover==='landscape' ? '100%' : 'min(100%,46dvh)'}!important;justify-self:center}
        ${scene} ${cover.slice(scene.length)} img{object-fit:${t.fullscreenCover==='frame' ? 'contain' : 'cover'}}
        ${scene} ${cover.slice(scene.length)}{${t.fullscreenCover==='circle' ? 'border-radius:50%' : t.fullscreenCover==='frame' ? 'padding:clamp(7px,1vw,18px);box-sizing:border-box;background:var(--scene-panel)' : t.fullscreenCover==='none' ? 'display:none' : ''}}
        ${t.fullscreenCover==='none' ? `${scene}[data-ymc-scene="disc"] ${deck.slice(scene.length)}::before{display:none}` : ''}
      ` : ''}
      @media(min-height:580px) and (orientation:landscape){
        ${deck}{translate:0 -1.6dvh}
      }
      @media(max-width:680px) and (orientation:portrait){
        ${split} [class*="FullscreenPlayerDesktopContent_root__"]{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);gap:12px;padding:48px 16px 10px}
        ${split} ${deck.slice(scene.length)}{grid-column:1}
        ${side}{grid-column:1;grid-row:2;--sync-lyrics-scroller-inset-top-vh:9vh;--sync-lyrics-scroller-inset-top-dvh:9dvh}
        ${cover}{max-height:19dvh;aspect-ratio:auto}
        ${scene}[data-ymc-scene="disc"] [class*="FullscreenPlayerDesktopPoster_cover__"]{width:min(60%,19dvh)!important}
        ${scene}[data-ymc-scene="disc"] [data-test-id="FULLSCREEN_PLAYER_FULLSCREEN_CONTENT"]::before{width:min(58%,18dvh);margin-inline-start:6dvh}
      }
    `;
  }
  const FULLSCREEN_BUTTONS = {
    fullPrev:['Предыдущий трек','[data-test-id="PREVIOUS_TRACK_BUTTON"],[data-test-id="PREV_TRACK_BUTTON"]'],
    fullNext:['Следующий трек','[data-test-id="NEXT_TRACK_BUTTON"]'],
    fullPlay:['Воспроизведение и пауза','[data-test-id="PLAY_BUTTON"],[data-test-id="PAUSE_BUTTON"]'],
    fullRepeat:['Повтор',repeatControl],
    fullShuffle:['Перемешивание','[data-test-id^="SHUFFLE_BUTTON"]'],
    fullSpeed:['Скорость','[class*="FullscreenPlayerDesktopControls_speedButton__"]'],
    fullQueue:['Очередь','[class*="FullscreenPlayerDesktopControls_playQueueButton__"],[data-test-id="PLAYERBAR_DESKTOP_PLAY_QUEUE_BUTTON"]'],
    fullMenu:['Меню трека','[class*="FullscreenPlayerDesktopControls_menuWrapper__"],[class*="FullscreenPlayerDesktopControls_menuButton__"]'],
    fullLike:['Нравится','[class*="FullscreenPlayerDesktopControls_likeButton__"],[data-test-id="LIKE_BUTTON"]'],
    fullLyrics:['Текст трека','[data-test-id="PLAYERBAR_DESKTOP_SYNC_LYRICS_BUTTON"]']
  };
  const lyricFonts = {system:'inherit',serif:'Georgia, serif',rounded:'ui-rounded, "Avenir Next", system-ui',
    mono:'ui-monospace, Consolas, monospace',condensed:'"Arial Narrow", "Roboto Condensed", sans-serif',custom:'YMC-Lyrics, system-ui'};
  const lyricSettings = (t,wave) => name => {
    const field = 'Lyric'+name;
    return t[wave && !t.waveLyricsSame ? 'wave'+field : 'lyric'+name];
  };
  const lyricRow = '[data-test-id="SYNC_LYRICS_LINE"]';
  const lyricText = '[class*="SyncLyricsLine_root__"]';
  const lyricPane = '[class*="FullscreenPlayerDesktopContent_syncLyrics__"]';
  const lyricButtonSelector='button[data-test-id="PLAYERBAR_DESKTOP_SYNC_LYRICS_BUTTON"]';
  const lyricSideSelector='[class*="FullscreenPlayerDesktopContent_additionalContent__"]';
  const activeLyricSide=lyricSideSelector+':not([data-ymc-side-exit],[data-ymc-hidden-native-lyrics],[class*="additionalContent_exit__"],[class*="additionalContent_exit_active__"])';
  const fullscreenDeck='[data-test-id="FULLSCREEN_PLAYER_FULLSCREEN_CONTENT"]';
  const meaningfulLyric=text=>/[\p{L}\p{N}]/u.test(text||'');
  const lyricActive = ':is([data-ymc-current-line],[class*="SyncLyricsScroller_line_active__"]:not([data-ymc-native-inactive]))';

  function lyricAccentColor(base, surfaces, sung, custom) {
    const color=tintedInk(base,surfaces);
    if (custom) return color;
    const channels=hex=>rgb(hex).split(',').map(Number);
    const tones=[base,...surfaces].map(hex=>hueOf(...channels(hex)));
    const tone=tones[0].chroma>.045 ? tones[0] : tones.reduce((a,b)=>a.chroma>b.chroma ? a : b);
    const saturation=tone.chroma<.025 ? 0 : Math.min(.98,.36+tone.saturation*.65);
    const text=channels(sung), seed=channels(base);
    let best=color, score=-Infinity;
    for (let step=2;step<=38;step++) {
      const candidate=coverTone(tone,saturation,step/40);
      const contrast=Math.min(...surfaces.map(bg=>contrastRatio(candidate,bg)));
      if (contrast<3) continue;
      const values=channels(candidate);
      const distance=target=>Math.hypot(...values.map((v,i)=>v-target[i]));
      const rank=Math.min(contrast,4.5)*22+Math.min(distance(text),118)-distance(seed)*.16;
      if (rank>score) {best=candidate;score=rank;}
    }
    return best;
  }

  function lyricAppearanceStyles(t,root,paint,wave = false) {
    const get = lyricSettings(t,wave);
    const pane = wave ? root : root+' '+lyricPane;
    const custom = !t.smartTheme && get('CustomColors');
    const ink = custom ? get('Ink') : t.text;
    const sung = custom ? get('SungInk') : t.text;
    const surfaces = t.mode === 'solid' ? [t.background] : [t.background,t.gradientEnd];
    const accent = lyricAccentColor(custom ? get('AccentInk') : t.accent,surfaces,sung,custom);
    const accentEdge = readableText(ink,ink);
    const fadeTop = get('FadeTop'), fadeBottom = get('FadeBottom');
    const align = {start:'flex-start',center:'center',end:'flex-end'}[get('Align')];
    const edge = get('Tilt') ? 'clamp(25px,6%,86px)' : wave ? 'clamp(8px,2%,18px)' : 'clamp(16px,4%,52px)';
    return `
      ${root}{--ymc-lyric-ink:${paint(ink)};--ymc-lyric-sung:${paint(sung)};--ymc-lyric-accent:${paint(accent)};
        --ymc-lyric-accent-edge:${paint(rgba(accentEdge,24))};
        --ymc-credit-ink:${paint(luminance(t.background)>.36 ? '#626262' : '#ADADAD')}}
      ${pane}{box-sizing:border-box;padding-inline:${edge};
        ${get('Tilt') ? 'transform:perspective(1600px) rotateY('+get('Tilt')+'deg) scale(.96);' : ''}
        mask-image:${fadeTop || fadeBottom ? 'linear-gradient(to bottom,'+(fadeTop ? 'transparent' : '#000')+',#000 '+fadeTop+'%,#000 '+(100-fadeBottom)+'%,'+(fadeBottom ? 'transparent' : '#000')+')' : 'none'}!important}
      ${root} ${lyricRow}{justify-content:${align}!important;box-sizing:border-box;padding-inline:${wave ? '4px' : 'clamp(8px,1.3vw,20px)'};
        cursor:pointer;overflow:visible;pointer-events:auto!important}
      ${root} ${lyricRow} ${lyricText}{box-sizing:border-box;max-width:${get('Width')}%;min-width:0;overflow-wrap:anywhere;white-space:normal;
        font-family:${lyricFonts[get('Font')]}!important;font-size:clamp(16px,${(wave ? 2.85 : 3.55)*get('Size')/100}vw,${Math.round(64*get('Size')/100)}px)!important;
        text-align:${get('Align')}!important;line-height:${1.15*get('Spacing')/100};color:var(--ymc-lyric-ink)!important;font-weight:${get('Weight')}!important}
      ${root} ${lyricRow}${lyricActive}{opacity:1!important;filter:none!important}
      ${root} ${lyricRow}[data-ymc-native-inactive]{opacity:${get('ContextOpacity')/100}!important;filter:blur(${t.lyricDepth ? get('BottomBlur') : 0}px)!important}
      ${root} ${lyricRow}[data-ymc-past]{filter:blur(${t.lyricDepth ? get('TopBlur') : 0}px)!important}
      ${root} ${lyricRow}[data-ymc-native-inactive]:is(:hover,:focus-visible){filter:none!important;opacity:.87!important}
      ${root} ${lyricRow}[data-ymc-past]{${get('Past') !== 'muted' ? 'opacity:.72!important;' : ''}}
      ${root} ${lyricRow}[data-ymc-past] ${lyricText}{color:var(--ymc-lyric-${get('Past')==='accent' ? 'accent' : 'sung'})!important}
      ${root} .ymc-lyric-word{display:inline-block;white-space:nowrap;overflow-wrap:normal;vertical-align:baseline;opacity:1;color:color-mix(in srgb,var(--ymc-lyric-ink) 57%,transparent)}
      ${root} .ymc-lyric-word > span{display:inline-block;vertical-align:baseline}
      ${root} .ymc-lyric-word[data-natural-wrap]{max-inline-size:100%;white-space:normal;overflow-wrap:anywhere}
      @media(prefers-reduced-motion:no-preference){
        ${root} ${lyricRow}{transition:opacity .42s ease,filter .36s ease}
      }
      ${root} .ymc-lyric-word[data-sung]{color:var(--ymc-lyric-sung)}
      ${root} [data-ymc-paint="sweep"] .ymc-lyric-word,
      ${root} [data-ymc-paint="sweep"]:is([data-ymc-lyric="type"],[data-ymc-lyric="drop"],[data-ymc-lyric="flow"]) .ymc-lyric-word > span{
        padding-inline:.14em;margin-inline:-.14em;background-origin:content-box;background-clip:text}
      ${root} .ymc-lyric-word[data-keyword][data-sung]{color:var(--ymc-lyric-accent)}
      ${root} .ymc-lyric-word[data-keyword][data-current]{color:var(--ymc-lyric-accent);text-shadow:none}
      ${root} [data-ymc-paint="none"] .ymc-lyric-word:not([data-keyword][data-sung]){color:var(--ymc-lyric-ink)}
      ${root} [data-ymc-paint="line"] .ymc-lyric-word:not([data-keyword][data-sung]){color:var(--ymc-lyric-sung)}
      ${root} [data-ymc-paint="sweep"]:not([data-ymc-lyric="type"],[data-ymc-lyric="drop"],[data-ymc-lyric="flow"]) .ymc-lyric-word[data-current]{
        background:linear-gradient(90deg,currentColor calc(var(--fill) - .12em),color-mix(in srgb,var(--ymc-lyric-ink) 57%,transparent) calc(var(--fill) + .12em));
        background-clip:text;-webkit-text-fill-color:transparent}
      ${root} [data-ymc-phrase] [data-keyword]{color:var(--ymc-lyric-accent)}
      ${t.lyricAccentOutline ? `${root} :is(.ymc-lyric-word[data-keyword][data-sung]:not([data-current]),[data-ymc-phrase] [data-keyword]){
        text-shadow:0 .045em .13em var(--ymc-lyric-accent-edge)}` : ''}
      ${root} [data-ymc-paint="sweep"]:is([data-ymc-lyric="type"],[data-ymc-lyric="drop"],[data-ymc-lyric="flow"]) .ymc-lyric-word[data-current] > span{
        background:linear-gradient(90deg,currentColor calc(var(--glyph-fill,0%) - 14%),color-mix(in srgb,var(--ymc-lyric-ink) 57%,transparent) calc(var(--glyph-fill,0%) + 14%));
        background-clip:text;-webkit-text-fill-color:transparent}
      @media(prefers-reduced-motion:no-preference){
        ${root} .ymc-lyric-word[data-current]{rotate:var(--word-tilt,0deg);translate:0 var(--word-lift,0px);scale:var(--word-scale,1);transform-origin:center 75%}
        ${root} [data-ymc-lyric=flow] .ymc-lyric-word{translate:0 var(--ymc-flow-lift,0px)}
        ${root} [data-ymc-lyric=flow] .ymc-lyric-word[data-current]{translate:0 calc(var(--word-lift,0px) + var(--ymc-flow-lift,0px))}
        ${root} [data-ymc-lyric=flow] .ymc-lyric-word > span{display:inline-block;translate:0 var(--ymc-glyph-lift,0px)}
        ${root} [data-ymc-lyric=flow] .ymc-lyric-word[data-hold]:not([data-keyword]) > span{
          text-shadow:0 0 var(--ymc-glyph-glow,0em) color-mix(in srgb,currentColor 74%,transparent)}
      }
    `;
  }

  const lyricIcon = (lines) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+lines+'</svg>';
  const songTextIcon = lyricIcon('<path d="M3.5 5.5h11M9 5.5v13m-2.5 0h5m5-9h4m-5 4.5h5m-6 4.5h6"/>');
  const lyricOffsetIcon = lyricIcon('<circle cx="5" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="19" cy="12" r="1" fill="currentColor"/>');
  const waveLyricsStyles = `
    :where([data-ymc-wave-lyrics-host]){position:relative}
    [data-ymc-wave-lyrics-button],.ymc-lyrics-offset summary{display:grid;place-items:center;inline-size:42px;block-size:42px;
      padding:0;border:0;border-radius:50%;background:color-mix(in srgb,currentColor 10%,transparent);color:inherit;cursor:pointer}
    [data-ymc-wave-lyrics-button]:is(:hover,[aria-expanded=true]),.ymc-lyrics-offset:is(:hover,[open]) summary{background:color-mix(in srgb,currentColor 20%,transparent)}
    [data-ymc-wave-lyrics-button] svg,.ymc-lyrics-offset svg{inline-size:23px;block-size:23px;pointer-events:none}
    [data-ymc-wave-lyrics-button]:disabled{opacity:.42;cursor:default}
    [data-ymc-wave-lyrics-button][hidden],[data-ymc-wave-floating][hidden]{display:none!important}
    :where([data-ymc-wave-controls]){position:relative}
    [data-ymc-wave-controls]{z-index:7}
    label[data-ymc-wave-controls]{display:inline-block}
    .ymc-wave-lyrics-floating{position:absolute;inset:auto 4% 4% auto;z-index:7;display:flex;align-items:center;gap:6px}
    [data-ymc-wave-lyrics-open]:has(> [data-ymc-wave-lyrics-column] > [data-side=right]) > .ymc-wave-lyrics-floating{inset-inline:4% auto}
    [data-ymc-wave-lyrics-open] :is([data-test-id="VIBE_DYNAMIC_TITLE_VIBE"],[data-test-id="RESET_VIBE_CONTEXT_STATIC_TEXT"]){
      visibility:hidden!important;pointer-events:none!important}
    [data-ymc-wave-lyrics-column]{--ymc-wave-lyrics-edge:clamp(12px,2%,32px);--ymc-wave-lyrics-gap:min(20px,2.5%);
      position:absolute;z-index:5;inset:9% var(--ymc-wave-lyrics-edge) max(14%,60px) calc(50% + var(--ymc-wave-lyrics-gap));
      display:grid;grid-template-rows:minmax(0,1fr);opacity:0;visibility:hidden;translate:18px 0;transition:opacity .34s ease,translate .48s ease,visibility .34s}
    [data-ymc-wave-lyrics-column]:has(> [data-side=left]){inset-inline:var(--ymc-wave-lyrics-edge) calc(50% + var(--ymc-wave-lyrics-gap));translate:-18px 0}
    [data-ymc-wave-lyrics-open] > [data-ymc-wave-lyrics-column]{opacity:1;visibility:visible;translate:none;transition-delay:.16s,.12s,0s}
    [data-ymc-wave-lyrics]{overflow:auto;overscroll-behavior:contain;overflow-anchor:none;padding-block:var(--ymc-wave-words-padding,23vh)}
    [data-ymc-wave-lyrics] button[data-test-id="SYNC_LYRICS_LINE"]{background:none;border:0;color:inherit;display:flex;width:100%;padding-block:.28em;opacity:.34}
    [data-ymc-wave-lyrics] .SyncLyricsLine_root__ymc{font-weight:770}
    [data-ymc-wave-art]{translate:var(--ymc-art-x,0px) var(--ymc-art-y,0px);scale:var(--ymc-art-scale,1);
      transition:translate .64s cubic-bezier(.32,0,.16,1),scale .64s cubic-bezier(.32,0,.16,1),opacity .24s,visibility .24s!important}
    .ymc-lyrics-tools{position:relative;display:inline-flex;align-items:center;flex:none;color:inherit;font:500 13px/1.35 system-ui}
    .ymc-lyrics-tools[hidden]{display:none!important}
    .ymc-lyrics-tools:has(details[open]){z-index:8}
    [data-ymc-stage-tools-fallback]{position:absolute;inset:auto 5% 4% auto;z-index:6}
    [data-ymc-scene] .ymc-lyrics-offset summary{inline-size:34px;block-size:34px}
    [data-ymc-scene] .ymc-lyrics-offset svg{inline-size:19px;block-size:19px}
    .ymc-lyrics-offset{position:relative}
    .ymc-lyrics-tools:not([data-ymc-native-lyrics-tools]) .ymc-lyrics-offset[data-open-right] > div{left:0;right:auto}
    .ymc-lyrics-offset summary::-webkit-details-marker{display:none}
    .ymc-lyrics-offset > div{position:absolute;z-index:1;inset:auto 0 calc(100% + 8px) auto;width:min(290px,78vw);padding:11px 13px;
      box-sizing:border-box;max-block-size:min(55dvh,var(--ymc-offset-room,55dvh));overflow:auto;scroll-padding-block:13px;
      scrollbar-width:thin;scrollbar-color:color-mix(in srgb,currentColor 24%,transparent) transparent;
      display:grid;grid-template-columns:minmax(0,1fr);align-items:center;gap:10px;
      background:color-mix(in srgb,#17151b 90%,transparent);color:#fff;border:1px solid #fff3;border-radius:14px;backdrop-filter:blur(16px)}

    .ymc-lyrics-offset button{padding:5px;border:0;border-radius:8px;background:#ffffff1a;color:inherit;cursor:pointer}
    .ymc-lyrics-offset [data-offset-control]{display:grid;gap:11px;padding:0 0 12px;border-bottom:1px solid color-mix(in srgb,currentColor 15%,transparent)}
    .ymc-offset-value{display:flex;align-items:center;gap:4px;padding:0 9px;border-radius:8px;
      background:color-mix(in srgb,currentColor 10%,transparent);cursor:text;font-weight:600}
    .ymc-offset-value:focus-within{box-shadow:0 0 0 2px color-mix(in srgb,currentColor 65%,transparent)}
    .ymc-offset-value input[type=number]{appearance:textfield;inline-size:6ch;min-inline-size:0;block-size:30px;padding:0;
      color:inherit;caret-color:currentColor;font:inherit;text-align:right;background:none;border:0;outline:none;user-select:text}
    .ymc-offset-value input::-webkit-inner-spin-button,.ymc-offset-value input::-webkit-outer-spin-button{appearance:none;margin:0}
    [data-ymc-lyrics-credit][hidden]{display:none!important}
    [data-ymc-lyrics-credit]{position:absolute;inset:auto 4% max(8px,2dvh) auto;z-index:5;pointer-events:none;
      max-width:min(38ch,40%);text-align:end;font:500 12px/1.4 system-ui;color:var(--ymc-credit-ink,#aaa)}
    [data-ymc-lyrics-credit][data-leading]{inset-inline:4% auto;text-align:start}
    [data-ymc-wave-lyrics-host] > [data-ymc-lyrics-credit]{inset:auto 25% 7px;max-width:none;
      color:var(--ymc-wave-credit-ink,#969696);font-size:10px;text-align:center;opacity:.62;overflow-wrap:anywhere}
    [data-ymc-lyric-pause]{--ymc-pause-dot-size:clamp(12px,1.05vw,19px);--ymc-countdown-size:clamp(36px,4vw,68px);
      display:flex;align-items:center;gap:clamp(8px,.72vw,14px);box-sizing:border-box;overflow:hidden;
      block-size:0;visibility:hidden;opacity:0;translate:0 .2em;pointer-events:none;
      padding-inline:var(--ymc-pause-inset,0px);justify-content:var(--ymc-pause-align,flex-start);
      color:var(--ymc-lyric-ink,currentColor);transition:block-size .28s,opacity .28s,translate .32s,visibility .28s}
    [data-ymc-lyric-pause][data-visible]{block-size:calc(var(--ymc-pause-dot-size) + 20px);visibility:visible;opacity:var(--ymc-pause-opacity,1);translate:none}
    [data-ymc-lyric-pause][data-intro][data-visible]{block-size:calc(var(--ymc-countdown-size) + 12px)}
    [data-ymc-lyric-pause][data-overlay]{position:fixed;inset:var(--ymc-pause-y) auto auto var(--ymc-pause-x);
      inline-size:var(--ymc-pause-width);z-index:8;transition-property:opacity,translate,visibility}
    [data-ymc-lyric-pause][data-overlay][data-visible]{translate:0 -50%}
    [data-ymc-lyric-pause] span{inline-size:var(--ymc-pause-dot-size);block-size:var(--ymc-pause-dot-size);border-radius:50%;background:currentColor;
      opacity:calc(.36 + .64 * var(--ymc-dot-beat,0))}
    [data-ymc-lyric-pause][data-intro] span{translate:0 calc(-.32em * var(--ymc-dot-beat,0))}
    [data-ymc-lyric-pause] strong{display:none;font:650 var(--ymc-countdown-size)/1 system-ui;font-variant-numeric:tabular-nums}
    [data-ymc-lyric-pause][data-countdown]{justify-content:center}
    [data-ymc-lyric-pause][data-countdown] span{display:none}
    [data-ymc-lyric-pause][data-countdown] strong{display:block}
    @media(prefers-reduced-motion:reduce){[data-ymc-wave-lyrics-column],[data-ymc-wave-art],[data-ymc-lyric-pause],[data-ymc-lyric-pause][data-intro] span{transition:none!important}}
    [data-ymc-lyrics-notice]{display:grid;place-items:center;padding:clamp(12px,4vw,36px);padding-block:0;color:inherit}
    [data-ymc-plain-lyrics]{mask-image:none!important;padding-block:12px!important}
    [data-ymc-plain-lyrics] p{margin:0 0 .65em;white-space:pre-wrap;overflow-wrap:anywhere;font-weight:600}
    .ymc-lyrics-source-actions{display:grid;grid-column:1/-1;gap:8px;min-inline-size:0;text-align:start}
    .ymc-lyrics-source-actions button,.ymc-lyrics-source-actions a{
      box-sizing:border-box;inline-size:100%;padding:7px 9px;border:0;border-radius:8px;font:inherit;
      color:inherit;background:color-mix(in srgb,currentColor 10%,transparent)}
    .ymc-lyric-source-list{display:grid;grid-column:1/-1;gap:3px}
    .ymc-lyric-source-list > span{padding:3px 6px;font-size:.88em;font-weight:600;opacity:.76}
    .ymc-lyric-source-list button{display:flex;align-items:center;justify-content:space-between;gap:10px;
      padding:7px 9px;border-radius:8px;background:transparent;text-align:start;font:inherit;transition:background .16s ease}
    .ymc-lyric-source-list button:is(:hover,:focus-visible){background:color-mix(in srgb,currentColor 10%,transparent)}
    .ymc-lyric-source-list button[aria-pressed=true]{background:color-mix(in srgb,currentColor 15%,transparent);font-weight:650}
    .ymc-lyric-source-list button [aria-hidden=true]{visibility:hidden}
    .ymc-lyric-source-list button[aria-pressed=true] [aria-hidden=true]{visibility:visible}
    .ymc-lyric-source-list [role=status]{padding:4px 6px;font-size:.88em;line-height:1.35;opacity:.78}
    .ymc-lyric-source-list [role=status]:empty{display:none}
    .ymc-lyrics-source-actions a{text-decoration:none}
    .ymc-lyrics-source-actions p{margin:0;line-height:1.35;font-size:.92em}
    [data-ymc-native-lyrics-tools]{display:block;margin:0;font:inherit;min-inline-size:0;-webkit-app-region:no-drag}
    [data-ymc-native-lyrics-tools] > details > summary{display:flex;align-items:center;gap:var(--ymc-menu-gap,10px);justify-content:start;
      inline-size:100%;min-block-size:var(--ymc-menu-height,40px);block-size:auto;padding:5px 6px 5px var(--ymc-menu-inset,6px);
      border-radius:9px;font:var(--ymc-menu-font,inherit);color:inherit;cursor:pointer;list-style:none;
      box-sizing:border-box;border:0;background:transparent;transition:background .15s}
    [data-ymc-native-lyrics-tools] > details > summary svg{inline-size:var(--ymc-menu-icon,20px);block-size:var(--ymc-menu-icon,20px);flex:none}
    [data-ymc-native-lyrics-tools] > details > summary:is(:hover,:focus-visible){background:color-mix(in srgb,currentColor 12%,transparent)}
    [data-ymc-native-lyrics-tools] > details > summary::after{content:"";margin-inline:auto 6px;inline-size:7px;block-size:7px;
      border:solid currentColor;border-width:0 2px 2px 0;rotate:45deg;opacity:.72;transition:rotate .16s;pointer-events:none}
    [data-ymc-native-lyrics-tools] > details[open] > summary::after{rotate:225deg}
    .ymc-playback-panel{display:grid;gap:13px;margin:2px 0 6px;padding:13px;border-radius:12px;
      background:color-mix(in srgb,currentColor 7%,transparent)}
    .ymc-adjustments{font-size:14px;line-height:1.35;font-variant-numeric:tabular-nums}
    .ymc-adjustments label,.ymc-adjustments .ymc-adjust{display:flex;align-items:center;justify-content:space-between;gap:9px}
    .ymc-adjustments label{font-weight:550}
    .ymc-playback-panel label{margin-bottom:7px}
    .ymc-playback-panel output{font-weight:650}
    .ymc-adjustments button{display:grid;place-items:center;flex:none;padding:0;border:0;border-radius:8px;
      color:inherit;background:color-mix(in srgb,currentColor 9%,transparent);cursor:pointer;font:inherit;height:30px}
    .ymc-adjustments .ymc-adjust button{width:30px;font-size:19px}
    .ymc-adjustments button:hover{background:color-mix(in srgb,currentColor 17%,transparent)}
    .ymc-adjustments button:is(:disabled,[aria-disabled=true]){opacity:.42;cursor:default}
    .ymc-adjustments input[type=range]{appearance:none;min-width:0;width:100%;height:24px;margin:0;color:inherit;cursor:pointer;
      background:linear-gradient(to right,currentColor var(--level),color-mix(in srgb,currentColor 20%,transparent) var(--level)) center/100% 4px no-repeat}
    .ymc-adjustments input::-webkit-slider-thumb{appearance:none;width:14px;height:14px;border-radius:50%;background:currentColor;box-shadow:0 1px 5px #0004}
    .ymc-adjustments :is(input[type=range],button):focus-visible{outline:2px solid color-mix(in srgb,currentColor 65%,transparent);outline-offset:2px;border-radius:8px}
    .ymc-playback-panel [role=status]:empty{display:none}
    .ymc-playback-panel [role=status]{font-size:12px}
    .ymc-playback-panel button[role=switch]{display:flex;align-items:center;justify-content:space-between;gap:12px;
      height:auto;text-align:start;background:none;font-weight:550}
    .ymc-playback-panel [role=switch] small{display:block;font-weight:400;font-size:12px;opacity:.78;margin-top:2px}
    .ymc-playback-panel [role=switch] i{display:flex;align-items:center;flex:none;width:36px;height:21px;border-radius:20px;
      background:color-mix(in srgb,currentColor 17%,transparent)}
    .ymc-playback-panel [role=switch] i::before{content:"";width:15px;height:15px;border-radius:50%;background:currentColor;translate:3px}
    .ymc-playback-panel [role=switch][aria-checked=true] i{background:color-mix(in srgb,currentColor 44%,transparent)}
    .ymc-playback-panel [role=switch][aria-checked=true] i::before{translate:18px}
    @media(prefers-reduced-motion:no-preference){.ymc-playback-panel [role=switch] i::before{transition:translate .16s ease}}
    @media(prefers-reduced-motion:reduce){[data-ymc-native-lyrics-tools] > details > summary::after{transition:none}}
    [data-ymc-native-lyrics-tools] .ymc-lyrics-offset > div{position:static;inline-size:auto;max-block-size:56dvh;
      margin:2px 0 6px;padding:13px;border:0;border-radius:12px;color:inherit;background:color-mix(in srgb,currentColor 7%,transparent);
      backdrop-filter:none}
    .ymc-lyrics-offset [hidden]{display:none!important}
    [data-ymc-stock-lyrics-unavailable]{display:none!important}
    :is([data-ymc-full-lyrics-toggle],[data-ymc-bar-lyrics-toggle]){display:inline-grid;place-items:center;min-inline-size:34px;min-block-size:34px;
      position:relative;pointer-events:auto!important;
      color:inherit;background:transparent;border:0;border-radius:50%;cursor:pointer;-webkit-app-region:no-drag}
    :is([data-ymc-full-lyrics-toggle],[data-ymc-bar-lyrics-toggle]) svg{width:20px;height:20px;pointer-events:none}
  `;

  function fullscreenStyles(t, backdrop, paint) {
    const root = ':is('+SELECTOR.fullscreen+')';
    const layout = root+' [class*="FullscreenPlayerDesktopContent_root__"]';
    const sizes = {
      compact: ['min(38vmin,240px)','min(44vmin,320px)'],
      wide: ['min(40vmin,440px)','min(45vw,540px)'],
      theater: ['min(48vmin,620px)','min(49vw,720px)'],
      auto: ['clamp(100px,38vmin,580px)','clamp(140px,44vmin,670px)']
    }[t.fullscreenLayout];
    return `
      ${t.fullscreenTheme ? `${root}{background:${paint(t.background)} ${backdrop} center/cover!important;isolation:isolate;color:${paint(t.text)}}
        ${root} > :is([data-ymc-pattern],[data-ymc-app-backdrop]){inset:0;position:absolute}
        ${root} [class*="SyncLyricsLine_root__"]{color:${paint(t.text)}!important}` : ''}
      ${t.fullscreenGlass ? `${root} ${glassControls}{
        background:linear-gradient(155deg,#ffffff42 0%,#ffffff0d 38%,transparent 66%,#ffffff1c),${paint(rgba(t.panel,32))}!important;
        backdrop-filter:blur(16px) saturate(155%);box-shadow:inset 0 1px 1px #fffa,inset 0 -1px 1px #ffffff40,0 2px 8px #0003;border-radius:999px}
        ${root} ${glassControls}:is(:hover,:active){background:radial-gradient(ellipse at var(--ymc-light-x,50%) var(--ymc-light-y,25%),#ffffff55,#ffffff08 75%),${paint(rgba(t.panel,32))}!important}
        @media(prefers-reduced-motion:no-preference){${root} ${glassControls}{transition:scale .24s cubic-bezier(.2,1.6,.4,1)}${root} ${glassControls}:active{scale:1.055}}` : ''}
      ${sizes ? `${layout}{--fullscreen-player-poster-size-px:${sizes[0]};--fullscreen-player-content-size-px:${sizes[1]};--fullscreen-player-height-px:min(74dvh,calc(${sizes[0]} + 9rem))}
        ${layout} [class*="SyncLyricsLine_root__"]{font-size:clamp(18px,${t.fullscreenLayout==='theater'?'3.5':'2.6'}vw,72px)}` : ''}
      ${listeningSceneStyles(t,paint)}
      ${lyricAppearanceStyles(t,root,paint)}
      ${lyricAppearanceStyles(t,'[data-ymc-wave-lyrics]',paint,true)}
      [data-ymc-wave-lyrics-host]{--ymc-wave-credit-ink:${paint(luminance(t.background)>.36 ? '#626262' : '#969696')}}
      ${t.fullscreenDesign==='classic' && t.fullscreenCover!=='auto' ? `${root} [class*="FullscreenPlayerDesktopPoster_cover__"]{
        ${t.fullscreenCover==='none' ? 'visibility:hidden' : t.fullscreenCover==='circle' ? 'border-radius:50%!important;overflow:hidden' :
          t.fullscreenCover==='landscape' ? 'clip-path:inset(22% 0 round 14px)' : t.fullscreenCover==='frame' ? 'outline:8px solid '+paint(t.panel) : ''}}` : ''}
      ${waveLyricsStyles}
      ${Object.entries(FULLSCREEN_BUTTONS).filter(([key])=>!t[key]).map(([, [,selector]])=>
        root+' [class*="FullscreenPlayerDesktopControls_root__"] :is('+selector+'){display:none!important}').join('')}
      ${!t.fullRepeat ? `${root} ${repeatControl}{display:none!important}` : ''}
      @media(prefers-reduced-motion:no-preference){
        ${root} [data-ymc-lyric]:not([data-ymc-lyric=flow]) .ymc-lyric-word[data-hold][data-current]:not([data-keyword]),
        [data-ymc-wave-lyrics] [data-ymc-lyric]:not([data-ymc-lyric=flow]) .ymc-lyric-word[data-hold][data-current]:not([data-keyword]){
          filter:drop-shadow(0 0 var(--halo,0em) currentColor)}
      }
      ${t.lyricDepth ? `
        ${root} [data-test-id="SYNC_LYRICS_LINE"]{transition:opacity .42s ease,filter .36s ease,translate .42s cubic-bezier(.2,.7,.25,1)}
        ${root} [data-test-id="SYNC_LYRICS_LINE"]:has(~ [class*="line_active__"]){filter:blur(2px);translate:0 -.14em;opacity:.16}
        ${root} [data-test-id="SYNC_LYRICS_LINE"]:has(+ [class*="line_active__"]){opacity:.42;filter:blur(1.3px)}
        ${root} [class*="line_active__"] ~ [data-test-id="SYNC_LYRICS_LINE"]{filter:blur(1.3px)}
        ${root} [class*="line_active__"] ~ [data-test-id="SYNC_LYRICS_LINE"] ~ [data-test-id="SYNC_LYRICS_LINE"]{filter:blur(2.4px)}
        ${root} [data-test-id="SYNC_LYRICS_LINE"]:is(:hover,:focus-within){filter:none}
        @media(prefers-reduced-motion:reduce){${root} [data-test-id="SYNC_LYRICS_LINE"]{translate:none!important;transition:none}}
      ` : ''}
      @media(prefers-reduced-motion:no-preference){
        [data-ymc-motion] .ymc-lyric-word[data-current]{scale:var(--word-scale,1);transform-origin:50% 80%}
        [data-ymc-motion=tremble] .ymc-lyric-word[data-current]{rotate:var(--word-tilt,0deg)}
      }
      ${particleStyles}
      [data-ymc-replaced]{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;
        opacity:0!important;clip-path:inset(50%)!important;overflow:hidden!important;pointer-events:none!important}
      ${root} [data-ymc-hidden-native-lyrics]{display:none!important}
      ${root}:not([data-ymc-scene]) [data-ymc-owned-lyrics-side]{position:absolute;inset:8% 3% 8% 52%;width:auto;overflow:hidden}
      ${root}:not([data-ymc-scene]):has([data-ymc-owned-lyrics-side]:not([data-ymc-side-exit])) ${fullscreenDeck}{translate:-20vw 0;scale:.76}
      ${root}[data-ymc-managed-full-lyrics] ${fullscreenDeck}{animation:none!important;transition:none!important}
      ${root} [data-ymc-side-exit]{position:absolute!important;
        inset:var(--ymc-exit-top) auto auto var(--ymc-exit-left)!important;
        width:var(--ymc-exit-width)!important;height:var(--ymc-exit-height)!important;pointer-events:none}
      ${root} [data-ymc-fallback-lyrics]{position:relative;width:100%;height:100%;overflow:auto;overscroll-behavior:contain;
        padding-block:var(--ymc-wave-words-padding,23vh);overflow-anchor:none;scroll-behavior:auto!important}
      ${root} [data-ymc-fallback-lyrics][data-ymc-lyrics-notice]{padding-block:16px;mask-image:none!important}
      ${root},${root} :is(${lyricPane},[data-ymc-fallback-lyrics],[class*="SyncLyrics_content__"],[class*="SyncLyricsScroller_root__"]){
        scrollbar-width:none!important;scrollbar-gutter:auto!important}
      ${root}::-webkit-scrollbar,${root} :is(${lyricPane},[data-ymc-fallback-lyrics],[class*="SyncLyrics_content__"],[class*="SyncLyricsScroller_root__"])::-webkit-scrollbar{
        display:none!important;width:0!important;height:0!important}
      ${root} [data-ymc-fallback-lyrics] ${lyricRow}{width:100%;background:none;border:0;color:inherit;display:flex;padding-block:.28em}
      ${root} [class*="SyncLyricsFooter_major__"]{color:var(--ymc-credit-ink)!important}
      [data-ymc-lyric]{pointer-events:none}
      [data-ymc-lyric=glide] .ymc-lyric-word[data-current]{transform:translateX(calc(.08em * (1 - var(--enter))));opacity:calc(.72 + .28 * var(--enter))}
      [data-ymc-lyric=drop] .ymc-lyric-word[data-current] > span{display:inline-block;transform:translateY(calc(-.11em * (1 - var(--reveal,1))));opacity:calc(.5 + .5 * var(--reveal,1))}
      [data-ymc-lyric=type] .ymc-lyric-word[data-current] > span{opacity:var(--reveal,1)}
    `;
  }

  function makeStyles(t, cover = '', portraitBackground = '', paint = literal) {
    if (!t.enabled) return '';
    const gradient = () => `linear-gradient(${t.gradientAngle}deg,${paint(t.background)},${paint(t.gradientEnd)})`;
    const image = t.mode === 'image' ? t.wallpaper : t.mode === 'cover' ? cover : '';
    const tint = image ? paint(rgba(t.background, t.backgroundDim)) : '';
    const backdrop = image ? `linear-gradient(${tint},${tint}),${assetPaint(image, paint)},${gradient()}`
      : t.mode === 'solid' ? 'none' : gradient();
    const surface = hex => `background-color:${paint(rgba(hex, t.panelOpacity))} !important;
      backdrop-filter:${t.panelOpacity ? `blur(${t.blur}px)` : 'none'} !important; border-radius:${t.round}px !important;`;
    const separate = t.separateSurfaces || smartOn(t, 'smartPanels');
    const player = separate ? t.player : t.panel;
    const sidebar = t.navCustomColor || smartOn(t,'smartPanels') ? t.sidebar : t.panel;
    const useCustomizerPalette = !(t.addonEnabled && t.addonPalette);
    const replacement = t.likedCustom ? likedMask(t) : '';
    const portraitColor = portraitEffectColor(t, portraitBackground);
    const portrait = paint===paintToken && smartPortraitFilter(t)
      ? 'url(#ymc-portrait-smart)' : portraitFilter(t, portraitColor);
    const portraitRule = portrait === 'none' ? 'none' : paint(portrait);
    const pulsePortrait = t.motionEnabled && t.motionAura && hasPortraitAura(t) && !hasBeatAura(t);
    const hiddenElements = [
      [!t.hideNavAvatar, ':is('+SELECTOR.navbar+') :is('+NAV_AVATAR+',[data-test-id="USER_PROFILE_PLUS_BADGE"],[class*="NavbarDesktopUserWidget_userMeta"],[class*="NavbarDesktopUserWidget_userId"],[class*="UserProfile_plusLink"],[class*="UserProfile_userId"],[data-test-id="USER_PROFILE_PLUS_LINK"])'],
      [!t.hideCornerPromo, '[data-test-id="MAIN_PAGE_ENTRY_POINT_BUTTON"], [class*="MainPageEntryPointButton_root__"], [class*="PromoButton_root__"], [class*="NotificationsInitializer_notificationContainer__"]'],
      [t.showVibePortrait, PORTRAIT], [t.showArtistName && t.vibeTrackLayout !== 'noArtist', SELECTOR.vibeArtist],
      [t.showVibeHeading, SELECTOR.vibeHeading],
      [t.showWaveTrackName, VIBE_TRACK_NAME + ', [data-ymc-wave-track-title]'],
      [t.showWaveTrackArtist, VIBE_TRACK_ARTIST + ', [data-ymc-timeline-artist]'],
      [t.showWaveTime, VIBE_TIMECODE], [t.showWaveContext, '[data-test-id="VIBE_PAGE_CONTEXT_MENU_BUTTON"]'],
      [t.showCornerAppVersion, SELECTOR.cornerVersion], [t.showCornerLoaderVersion, SELECTOR.cornerLoader],
      [t.showCornerAudioFormat, SELECTOR.cornerFormat]
    ].filter(([visible]) => !visible).map(([, selector]) => selector).join(', ');
    const originalImageColors = t.likedShape === 'image' && !t.likedTintImage;
    const moveBackground = useCustomizerPalette && t.motionEnabled && t.motionBackground && t.mode === 'gradient';
    const minimum = t.contrastGuard ? t.contrastLevel / 10 : 0;
    const smartText = smartOn(t, 'smartText');
    const textMinimum = smartText ? Math.max(minimum, smartLightWave(t) ? 5.5 : 4.5) : minimum;
    const bodySurfaces = t.mode === 'solid' ? [t.background] : [t.background, t.gradientEnd];
    const textInk = (ink, surfaces) => smartText
      ? tintedInk(ink, surfaces, textMinimum)
      : guardedInk(t, ink, surfaces[0]);
    const bodyText = textInk(t.text, bodySurfaces);
    const bodySecondary = textInk(t.textSecondary, bodySurfaces);
    const panelText = textInk(t.text, [panelFill(t, sidebar)]);
    const panelSecondary = textInk(t.textSecondary, [panelFill(t, sidebar)]);
    const playerText = textInk(t.text, [panelFill(t, player)]);
    const playerSecondary = textInk(t.textSecondary, [panelFill(t, player)]);
    const smartButtons = smartOn(t, 'smartButtons');
    const buttonInk = (ink, surface) => smartButtons ? tintedInk(ink, [surface], Math.max(4.5, minimum)) : guardedInk(t, ink, surface);
    const styleVibeButtons = t.customVibeButtons || smartButtons;
    const vibeSecondary = ':is('+[
      SELECTOR.vibe+' '+SELECTOR.vibeButtons, VIBE_TRANSPORT+' '+VIBE_PREVIOUS,
      SELECTOR.vibeControls+' button', VIBE_LYRICS_BUTTON
    ].join(',')+'):not(:where('+VIBE_PLAY+',.ymc-lyrics-offset button))';
    const vibePlay = VIBE_TRANSPORT+' '+VIBE_PLAY;
    const chosenIcon = t.customVibeIcons || smartButtons ? t.vibeIcon : bodyText;
    const vibeInk = buttonInk(chosenIcon,
      styleVibeButtons ? blendedFill(t.vibeFill, t.vibeControlsOpacity, t.background) : t.background);
    const playSurface = styleVibeButtons ? blendedFill(t.vibePlayFill, t.vibeControlsOpacity, t.background) : t.accent;
    const playInk = styleVibeButtons ? buttonInk(t.customVibeIcons && !smartButtons ? t.vibeTransport : chosenIcon, playSurface)
      : textInk(t.customVibeIcons ? t.vibeTransport : chosenIcon, bodySurfaces);
    const searchFill = panelFill(t);
    const searchInk = textInk(t.text, [searchFill]);
    const textTokens = (ink, subtext) => {
      const primary = paint(ink), secondary = paint(subtext);
      return `
      --ym-controls-color-primary-text-enabled:${primary} !important;
      --ym-controls-color-primary-text-hovered:${primary} !important;
      --ym-controls-color-primary-text-pressed:${primary} !important;
      --ym-controls-color-secondary-text-pressed:${primary} !important;
      --ym-controls-color-primary-text-enabled_variant:${primary} !important;
      --ym-controls-color-secondary-text-enabled:${secondary} !important;
      --ym-controls-color-secondary-text-enabled_variant:${secondary} !important;
      --ym-controls-color-secondary-text-hovered:${primary} !important;
      `;
    };
    const painting = useCustomizerPalette ? `
      ${scoped('body, .ym-dark-theme, .ym-light-theme')} {
        --ym-controls-color-primary-default-enabled:${paint(t.accent)} !important;
        --ym-controls-color-primary-default-hovered:${paint(t.customAccentStates || smartOn(t, 'smartAccent') ? t.accentHover : t.accent)} !important;
        --ym-controls-color-primary-default-pressed:${paint(t.customAccentStates || smartOn(t, 'smartAccent') ? t.accentPress : t.accent)} !important;
        --ym-controls-color-primary-outline-selected_stroke:${paint(t.accent)} !important;
        --ym-logo-color-primary-variant:${paint(t.accent)} !important;
        --ym-logo-color-primary-player:${paint(t.accent)} !important;
        ${textTokens(bodyText, bodySecondary)}
        ${smartButtons ? `
          --ym-controls-color-primary-on_default-enabled:${paint(buttonInk(t.vibeTransport, t.accent))} !important;
          --ym-controls-color-secondary-default-enabled:${paint(rgba(t.vibeFill, 88))} !important;
          --ym-controls-color-secondary-default-hovered:${paint(rgba(t.vibeHover, 94))} !important;
          --ym-controls-color-secondary-on_default-enabled:${paint(vibeInk)} !important;
        ` : ''}
        --ym-background-color-primary-enabled-content:transparent !important;
        --ym-background-color-primary-enabled-basic:transparent !important;
        --ym-background-color-primary-enabled-vibe:transparent !important;
        --ym-background-color-primary-enabled-player:${paint(rgba(player, t.panelOpacity))} !important;
        --ym-background-color-primary-enabled-popover:${paint(t.panel)} !important;
        --ym-background-color-primary-enabled-tooltip:${paint(t.panel)} !important;
        --ym-background-color-primary-enabled-menu:${paint(t.panel)} !important;
      }
      ${scoped('body')} {
        color:${paint(bodyText)};
        background-color:${paint(t.background)} !important;
        background-image:${backdrop} !important;
        background-position:${image ? `center,${t.mediaX}% ${t.mediaY}%,center` : 'center'} !important;
        background-size:${image ? `cover,${t.mediaFit},cover` : 'cover'} !important;
        background-repeat:no-repeat !important;
        background-attachment:fixed !important;
        ${FONTS[t.font] ? `font-family:${FONTS[t.font]} !important;` : ''}
      }
      ${scoped('[role="tooltip"], [class*="Tooltip_root__"], [class*="TooltipWithTitle_root__"]')} {
        background-color:${paint(t.panel)} !important;
        color:${paint(tintedInk(t.text,[t.panel]))} !important;
        ${textTokens(tintedInk(t.text,[t.panel]),tintedInk(t.textSecondary,[t.panel]))}
      }
      ${scoped(SELECTOR.surface + ', [class*="VibePage_root__"]')} { background:transparent !important; }
      ${smartText ? `
        ${scoped(SELECTOR.vibeTrack)} { --accent-color:${paint(bodyText)} !important; color:${paint(bodyText)} !important; }
      ` : ''}
      ${scoped(SELECTOR.sidebar)} { background-color:${paint(rgba(sidebar,t.navOpacity))} !important;
        border-radius:${t.navRound}px !important;backdrop-filter:${t.navOpacity && t.navBlur ? 'blur('+t.navBlur+'px)' : 'none'} !important;
        ${textTokens(panelText, panelSecondary)}
        ${t.navCustomColor && t.sidebarGradient ? `background:linear-gradient(${t.sidebarAngle}deg,${paint(rgba(sidebar,t.navOpacity))},${paint(rgba(t.sidebarEnd,t.navOpacity))}) !important;` : ''}
      }
      ${t.navSeparateHome && !t.waveClearRail ? `${scoped(SELECTOR.sidebar).replaceAll(ACTIVE,ACTIVE+'[data-ymc-on-wave]')} {background-color:${paint(rgba(sidebar,t.navHomeOpacity))} !important;}` : ''}
      ${scoped(SELECTOR.player)} { ${surface(player)}
        ${textTokens(playerText, playerSecondary)}
        ${smartButtons || smartText ? `--ym-controls-color-secondary-text-disabled:${paint(tintedInk(mixHex(playerSecondary,player,.45),[panelFill(t,player)],3))} !important;` : ''}
      }
      ${scoped(SELECTOR.player+' [class*="PlayerBarDesktopWithBackgroundProgressBar_playerBar__"]')} {border-radius:inherit !important}
      ${scoped(SELECTOR.player+' [class*="PlayerBarDesktopWithBackgroundProgressBar_root__"]')} {background:transparent !important;border-radius:inherit !important}
      ${scoped(SELECTOR.player+' '+SELECTOR.barRow)}, ${scoped(SELECTOR.player+' '+SELECTOR.barRow)}::before {
        background:transparent !important; backdrop-filter:none !important; border-radius:inherit !important;
      }
      ${smartButtons || smartText ? `${scoped(SELECTOR.player+' '+VIBE_VISIBILITY.hideVibeDislike)} {color:${paint(playerText)} !important;--accent-color:currentColor !important}
        ${scoped(SELECTOR.player+' '+VIBE_VISIBILITY.hideVibeDislike+' svg')} {color:inherit !important;fill:currentColor}` : ''}
      ${scoped(SELECTOR.cards)} { border-radius:${t.cardRound}px !important; }
      ${FONTS[t.font] ? `${scoped('button, input, textarea, select')} { font-family:${FONTS[t.font]} !important; }` : ''}
    ` : '';
    return `
      ${pulsePortrait ? '@property --ymc-aura-pulse { syntax:"<percentage>"; inherits:false; initial-value:0%; }' : ''}
      ${painting}
      ${useCustomizerPalette && t.smartTheme && t.contrastGuard ? `
        ${scoped(SEARCH_BOX + ', ' + SEARCH_BOX + ' input, [class*="SearchPage_tab__"]')} {
          background-color:${paint(searchFill)} !important;
          color:${paint(searchInk)} !important;
          --q2v-accent-color:${paint(searchInk)} !important;
          --ym-controls-color-secondary-on_outline-enabled:${paint(searchInk)} !important;
        }
        ${scoped(SEARCH_BOX + ' input')} { border-radius:inherit; caret-color:${paint(searchInk)} !important; }
        ${scoped(SEARCH_BOX + ' input::placeholder')} { color:${paint(searchInk)} !important; }
        ${scoped(SEARCH_BOX + ' [class*="AnimatedSearchInputText_base__"]')} { fill:${paint(searchInk)} !important; opacity:1 !important; }
        ${scoped(SEARCH_BOX + ' [class*="AnimatedSearchInputText_gradientStop_"]')} { stop-color:${paint(searchInk)} !important; }
      ` : ''}
      ${t.sidebarEdgeCustom ? `${scoped('[data-ymc-nav-edge]')} { --ymc-edge-color:${paint(t.sidebarEdgeColor)}; }` : ''}
      ${t.navOpacity === 0 ? `${scoped('[class*="DefaultLayout_navbar__"], ' + SELECTOR.sidebar)} {
        background:transparent !important; backdrop-filter:none !important; box-shadow:none !important;
      }` : ''}
      ${useCustomizerPalette ? `
        ${scoped(SELECTOR.vibeText)} { color:${paint(bodyText)} !important; }
        ${scoped('[data-test-id="RESET_VIBE_CONTEXT_STATIC_TEXT"], [class*="VibePage_context__"], [data-test-id="VIBE_PAGE_CONTEXT_MENU_BUTTON"]')} { color:${paint(bodySecondary)} !important; }
        ${scoped(SELECTOR.barText)} { color:${paint(playerText)} !important; }
        ${scoped(`${SELECTOR.player} ${SELECTOR.barArtist}, ${SELECTOR.player} ${SELECTOR.barArtist} a`)} { color:${paint(playerSecondary)} !important; }
        ${smartText && (image || t.appMediaEnabled) ? `
          ${scoped(SELECTOR.vibeText)} { text-shadow:0 1px 4px ${paint(rgba(readableText(bodyText, bodyText), 65))}; }
        ` : ''}
      ` : ''}
      ${fullscreenStyles(t, backdrop, paint)}
      ${!t.aiTrackCards ? `${scoped(SELECTOR.vibeAi)} { display:none !important; }` : ''}
      ${scoped('[data-ymc-layout-inline]')} { display:inline-block !important; }
      ${scoped('[data-ymc-cover-off] :is(' + coverBlock + ')')} { visibility:hidden !important; pointer-events:none !important; }
      ${hiddenElements ? `${scoped(hiddenElements)} { display:none !important; }` : ''}
      ${!t.showVibeWheel ? `${scoped(SELECTOR.vibeWheel)} { display:none !important; }` : ''}
      ${t.showVibeWheel && t.vibeWheelOpacity < 100 ? `${scoped(SELECTOR.vibeWheel)} { opacity:${t.vibeWheelOpacity / 100} !important; }` : ''}
      ${t.aiTrackCards && t.vibeAiOpacity < 100 ? `${scoped(SELECTOR.vibeAi)} { opacity:${t.vibeAiOpacity / 100} !important; }` : ''}
      ${t.showVibePortrait && !decodeHomeLayout(t.homeLayout).portrait ? `
        ${ACTIVE} :is(${VIBE_HERO}):not([inert]) ${PORTRAIT} {
          --ymc-fit-portrait:1;
        }
        ${ACTIVE} :is(${VIBE_HERO}):not([inert]) ${PORTRAIT}[data-ymc-wave-art] { transform-origin:center bottom;pointer-events:none }
        ${ACTIVE} :is(${VIBE_HERO}):not([inert]) ${PORTRAIT}[data-ymc-wave-art] img {object-fit:contain!important;object-position:center bottom!important;pointer-events:auto}
        ` : ''}
      ${portrait !== 'none' ? `${scoped(SELECTOR.portrait)} { filter:${portraitRule} !important; }` : ''}
      ${hasBeatAura(t) ? `${scoped(SELECTOR.portrait + '[data-ymc-beat-portrait]')} { filter:url(#ymc-portrait-beat) !important; }` : ''}
      @media (prefers-reduced-motion:no-preference) {
        ${t.motionEnabled ? `
          ${scoped('body, .ym-dark-theme, .ym-light-theme')} { --ym-duration-transition:${t.motionDuration}ms !important; }
          ${scoped(SELECTOR.navigation + ', ' + SELECTOR.player + ' button, ' + SELECTOR.vibe + ' button, ' + SELECTOR.playlistPlay)} {
            transition-timing-function:${motionCurve(t.motionCurve)} !important;
          }
          ${t.motionCards ? `
            ${scoped(SELECTOR.cards)} { transition:translate ${t.motionDuration}ms ${motionCurve(t.motionCurve)}, scale ${t.motionDuration}ms ${motionCurve(t.motionCurve)} !important; }
            ${scoped(SELECTOR.cards.split(', ').map(s => s + ':hover').join(', '))} {
              translate:0 -${t.motionCardLift}px !important; scale:${t.motionCardScale / 100} !important;
            }
          ` : ''}
          ${pulsePortrait ? `
            @keyframes ymc-portrait-breathe{from{--ymc-aura-pulse:0%}to{--ymc-aura-pulse:${Math.round(t.portraitIntensity * .5)}%}}
            ${scoped(SELECTOR.portrait)} {
              filter:${portraitRule} drop-shadow(0 0 ${t.portraitSpread / 3}px color-mix(in srgb,${paint(portraitColor)} var(--ymc-aura-pulse),transparent)) !important;
              animation:ymc-portrait-breathe ${t.motionAuraSpeed}ms ease-in-out infinite alternate !important;
            }
          ` : ''}
          ${moveBackground ? `
            @keyframes ymc-background-drift { from { transform:translate3d(-8%,-5%,0); } to { transform:translate3d(8%,5%,0); } }
            ${scoped('body')} { isolation:isolate; }
            ${scoped('body:not(:has(> [data-ymc-app-backdrop]))::before')} {
              content:""; position:fixed; inset:-12%; z-index:-4; pointer-events:none;
              background:${gradient()}; animation:ymc-background-drift ${t.motionBackgroundSpeed}s ease-in-out infinite alternate;
            }
          ` : ''}
        ` : ''}
        ${t.likedCustom && t.likedMotion !== 'off' ? `
          @keyframes ymc-heart-pulse{0%,54%,100%{transform:scale(1)}18%{transform:scale(1.16)}}
          @keyframes ymc-heart-sparkle{0%,100%{filter:brightness(1)}50%{filter:brightness(1.55)}}
          ${scoped(SELECTOR.liked)} { animation:ymc-heart-${t.likedMotion} ${t.likedMotionSpeed}ms ease-in-out infinite !important; }
        ` : ''}
      }
      ${navigationStyles(t, paint)}
      ${t.glowIntensity ? `
        ${scoped(SELECTOR.playlistPlay + ', ' + SELECTOR.navigation + ':hover, ' + SELECTOR.vibe + ' ' + VIBE_PLAY + ', ' + SELECTOR.player + ' ' + VIBE_PLAY)} {
          box-shadow:0 0 ${Math.round(t.glowIntensity * .24)}px ${paint(rgba(t.accent, t.glowIntensity * .66))} !important;
        }
      ` : ''}
      ${visibilityRules(VIBE_TRANSPORT, VIBE_VISIBILITY, t)}
      ${visibilityRules(SELECTOR.player, BAR_VISIBILITY, t)}
      ${t.hideVibeRepeat ? `${scoped(':is([data-ymmods="repeat"],[data-test-id="VIBE_CONTEXT_MENU_REPEAT_ITEM"])')}{display:none!important}` : ''}
      ${t.barButtonsCustom || smartButtons ? buttonRules(`${SELECTOR.player} button:not([data-ymc-launcher])`, {
        fill: t.barButtonFill, ink: buttonInk(t.barButtonText, blendedFill(t.barButtonFill, t.barButtonOpacity, panelFill(t, player))),
        hover: t.barButtonHover, opacity: t.barButtonOpacity, radius: t.barButtonsCustom ? t.barButtonRound : null,
        behind: panelFill(t, player), minimum, tonal: smartButtons
      }, paint) : ''}
      ${waveStyles(t)}
      ${cinemaStyles(t, paint, textInk)}
      ${brandStyles(t, sidebar)}
      ${playlistStyles(t, useCustomizerPalette, paint)}
      ${t.playlistButtons && useCustomizerPalette ? `
        ${scoped(SELECTOR.hoverButtons)} {
          background-color:${paint(rgba(t.panel, Math.max(65,t.panelOpacity)))} !important;
          color:${paint(readableText(t.text, t.panel))} !important;
        }
        ${scoped(`${SELECTOR.hoverButtons.split(', ').map(s => s + ':hover').join(', ')}`)} {
          background-color:${paint(t.accent)} !important;
          color:${paint(readableText(t.background,t.accent))} !important;
        }
      ` : ''}
      ${t.likedCustom || t.coverColors && t.smartHeart && t.smartHeartAmount && t.smartStrength ? `${scoped(SELECTOR.liked)} {
        color:${paint(t.likedColor)} !important; fill:${paint(t.likedColor)} !important;
        ${t.likedOpacity < 100 ? `opacity:${t.likedOpacity / 100} !important;` : ''}
        ${t.likedScale !== 100 ? `scale:${t.likedScale / 100} !important;` : ''}
        ${replacement ? originalImageColors
          ? `background:${assetPaint(replacement, paint)} center / contain no-repeat !important;`
          : `background:${paint(t.likedColor)} !important; mask:${assetPaint(replacement, paint)} center / contain no-repeat;` : ''}
      }
      ${replacement ? `${scoped(SELECTOR.liked)} use { opacity:0 !important; }` : ''}` : ''}
      ${t.manualScale ? `${ACTIVE} {
        --html-font-size:${t.scale * 16 / 100}px !important;
        font-size:var(--html-font-size) !important;
        ${SCALE_TOKENS}
      }` : ''}
      ${t.vibeCoverOpacity < 100 ? `${scoped('[class*="VibePage_albumCover__"]:not([class*="VibePage_albumCover_hidden__"])')} {
        opacity:${t.vibeCoverOpacity / 100};
      }` : ''}
      ${!t.vibeAnimation ? `${scoped(SELECTOR.vibeAnimation)} { visibility:hidden !important; }` : ''}
      ${t.vibeTrackOpacity < 100 ? `
        ${scoped(SELECTOR.vibeTrack)} { background-color:${paint(rgba(t.panel, .08 * t.vibeTrackOpacity))} !important; }
        ${scoped(SELECTOR.vibeTrack)}::before { background:${paint(rgba(t.accent, .1 * t.vibeTrackOpacity))} !important; }
      ` : ''}
      ${t.vibeControlsOpacity < 100 ? `
        ${scoped(vibeSecondary)} { background-color:${paint(rgba(t.panel, .08 * t.vibeControlsOpacity))} !important; }
        ${scoped(vibePlay)} {
          background-color:color-mix(in srgb,var(--ym-logo-color-primary-player,${paint(t.accent)}) ${t.vibeControlsOpacity}%,transparent) !important;
          ${t.vibeControlsOpacity < 50 && !t.customVibeIcons ? `color:${paint(t.text)} !important;` : ''}
        }
      ` : ''}
      ${styleVibeButtons ? `
        ${buttonRules(vibeSecondary, {
          fill: t.vibeFill, ink: vibeInk, hover: t.vibeHover, opacity: t.vibeControlsOpacity,
          radius: t.customVibeButtons ? t.vibeButtonRound : null, behind: t.background, minimum, tonal: smartButtons
        }, paint)}
        ${buttonRules(vibePlay, {
          fill: t.vibePlayFill, ink: playInk, hover: t.vibeHover, opacity: t.vibeControlsOpacity,
          radius: t.customVibeButtons ? t.vibeButtonRound : null, behind: t.background, minimum, tonal: smartButtons
        }, paint)}
      ` : ''}
      ${useCustomizerPalette || t.customVibeIcons || styleVibeButtons || smartText ? waveButtonInk(t, paint, vibeInk, playInk) : ''}
      ${waveKeys.filter(key=>t['wave'+key+'Custom']).map(key=>{
        const prop='wave'+key;
        const target=VIBE_VISIBILITY['hideVibe'+key] || 'button:is([data-test-id*="REPEAT"],[aria-label*="повтор" i],[aria-label*="repeat" i])';
        const selector=key==='Lyrics'
          ? '[data-ymc-wave-lyrics-host] :is('+VIBE_TRANSPORT+',.ymc-wave-lyrics-floating) '+VIBE_LYRICS_BUTTON
          : VIBE_TRANSPORT+VIBE_TRANSPORT+' '+target;
        const fill=smartButtons ? (key==='Play' ? t.vibePlayFill : t.vibeFill) : t[prop+'Fill'];
        const opacity=t[prop+'Opacity'];
        const ink=buttonInk(key==='Play' ? t.vibeTransport : t.vibeIcon,blendedFill(fill,opacity,t.background));
        return buttonRules(selector,{fill,ink,hover:t.vibeHover,opacity,radius:t[prop+'Round'],behind:t.background,minimum,tonal:smartButtons},paint)
          +`${scoped(selector)}{backdrop-filter:${t[prop+'Blur']?'blur('+t[prop+'Blur']+'px)':'none'} !important;--accent-color:${paint(ink)} !important}
            ${scoped(selector+' svg')} {color:${paint(ink)} !important}`;
      }).join('')}
      ${t.hideVibeTrack ? `${scoped(SELECTOR.vibeTrack)} { visibility:hidden !important; pointer-events:none !important; }` : ''}
      ${t.hideVibeControls ? `${scoped(`${SELECTOR.vibe} ${SELECTOR.vibeButtons}, ${SELECTOR.vibeControls}`)} {
        visibility:hidden !important; pointer-events:none !important;
      }` : ''}
      ${t.barCustom ? `
        ${scoped(SELECTOR.player)}:has(> [data-ymc-bar-backdrop]) {
          background:none !important; backdrop-filter:none !important;
        }
        ${scoped(SELECTOR.player)} > [data-ymc-bar-backdrop]::before {
          background-color:${paint(player)};
          ${t.barWallpaper ? `background-image:${assetPaint(t.barWallpaper, paint)};` : ''}
          background-size:${t.barFit}; background-position:${t.barImagePosition};
          opacity:${t.barOpacity / 100};
        }
        ${t.barOpacity === 0 ? `${scoped('[class*="PlayerBarDesktopWithBackgroundProgressBar_player__"]')} {
          border-color:transparent !important;
        }
        ${scoped('[class*="PlayerBarDesktopWithBackgroundProgressBar_progressBar__"], [class*="BarBelow_root__"]')} {
          background:transparent !important; backdrop-filter:none !important;
        }
        ${scoped('[class*="PlayerBarDesktopWithBackgroundProgressBar_player__"]')}::before {
          background:transparent !important; box-shadow:none !important; backdrop-filter:none !important;
        }` : ''}
      ` : ''}
      ${barLayoutStyles(t, player, paint)}
      ${t.widePlayer ? `${ACTIVE} [data-ymc-wide] { grid-template-areas:var(--ymc-wide-areas) !important; }` : ''}
    `;
  }

  function artworkUrl(value) {
    if (typeof value !== 'string' || !value) return '';
    if (isDataImage(value)) return value;
    try {
      const url = new URL(value, location.href);
      if (url.protocol === 'https:' && !url.username && !url.password &&
        /(^|\.)(yandex\.(net|ru|com)|yastatic\.net)$/.test(url.hostname)) return url.href;
      if (url.protocol === 'blob:' && (
        url.origin !== 'null' && url.origin === location.origin ||
        location.protocol === 'music-application:' && location.host === 'desktop' &&
          url.href.startsWith('blob:music-application://desktop/')
      )) return url.href;
    } catch { /* Unknown cover sources use the configured gradient. */ }
    return '';
  }

  function expandGrid(areas) {
    const rows = [...areas.matchAll(/"([^"]+)"/g)].map(match => match[1].trim().split(/\s+/));
    if (!rows.length || rows.some(row => row.length !== 2)) return '';
    const playerRows = rows.filter(row => row.includes('playerbar'));
    if (playerRows.length !== 1 || playerRows[0][1] !== 'playerbar' ||
      !['navbar', '.'].includes(playerRows[0][0])) return '';
    // A navbar spanning this row can be shortened only if it remains present above it.
    if (playerRows[0][0] === 'navbar' && !rows.some(row => row !== playerRows[0] && row[0] === 'navbar')) return '';
    // The named navbar area must stay rectangular when the bottom bar spans both columns.
    for (const row of rows.slice(rows.indexOf(playerRows[0]) + 1)) {
      if (row[0] !== 'navbar') continue;
      if (row[1] !== 'barBelow') return '';
      row[0] = 'barBelow';
    }
    playerRows[0][0] = 'playerbar';
    return rows.map(row => `"${row.join(' ')}"`).join(' ');
  }

  function nativePlayer() {
    const candidates = [...document.querySelectorAll(`${SELECTOR.player}, ${SELECTOR.vibe}`)]
      .filter(node => node.getClientRects().length && getComputedStyle(node).visibility === 'visible');
    return candidates.find(node => node.matches(SELECTOR.vibe)) || candidates[0] || null;
  }

  function nativeButton(player, action) {
    if (!player) return null;
    for (const id of PLAYER_ACTIONS[action]) {
      const node = player.querySelector(testId(id));
      if (node instanceof HTMLElement && !node.matches(':disabled,[aria-disabled="true"]') &&
        node.getClientRects().length && getComputedStyle(node).visibility === 'visible') return node;
    }
    return null;
  }

  function nativeRange(player) {
    const input = player?.querySelector(SELECTOR.progress);
    return input && !input.disabled && input.getClientRects().length ? input : null;
  }

  function isTrackCardRequest(input) {
    try {
      const url = new URL(input?.url ?? input, location.href);
      return (url.origin === location.origin || /(^|\.)yandex\.(ru|net|com)$/i.test(url.hostname)) &&
        /(?:^|\/)words\/(?:cards(?:\/feedback)?|big-cards)\/?$/.test(url.pathname);
    } catch {
      return false;
    }
  }

  const pendingTrackCards = new Set();
  function blockDisabledTrackCards() {
    const nativeFetch = window.fetch;
    window.fetch = function (input, init) {
      if (!isTrackCardRequest(input)) {
        const response=Reflect.apply(nativeFetch,this,arguments);
        if (init?.body && String(input?.url ?? input).includes('/change-relative')) {
          recap?.observePlaylist(input,init.body,response);
        }
        return response;
      }
      if (isStyled() && !theme.aiTrackCards) {
        return Promise.reject(new DOMException('AI-подсказки отключены в Customizer.', 'AbortError'));
      }
      const controller = new AbortController();
      const sourceSignal = init?.signal ?? input?.signal;
      const signal = sourceSignal ? AbortSignal.any([sourceSignal, controller.signal]) : controller.signal;
      pendingTrackCards.add(controller);
      return nativeFetch.call(this, input, { ...init, signal }).finally(() => pendingTrackCards.delete(controller));
    };
  }

  // Audio elements may own large demux buffers. Keep discovery order, but
  // let the client release retired players even before the next track.
  const recentAudio = new Set();
  const audioRefs = new WeakMap();
  function* rememberedMedia() {
    for (const ref of recentAudio) {
      const media=ref.deref();
      if (media) yield media;
      else recentAudio.delete(ref);
    }
  }
  const playerAudioNodes = new WeakMap();
  const localSounds = new WeakSet();
  const defaultPlayback = {pitch:0, speed:100, keepPitch:true};
  const playbackSettings = {...defaultPlayback};
  const pitchPaths = new WeakMap();
  const adjustedRates = new WeakMap();
  let playbackContext, pitchError='';

  // Resample once, then align overlapping fragments (WSOLA) to recover the
  // requested duration. Keep the two stereo channels phase-locked.
  class PlaybackDSP {
    constructor(rate) {
      this.hop=Math.round(rate*.023);
      this.overlap=Math.round(rate*.015);
      this.radius=Math.round(rate*.012);
      this.stride=Math.max(1,Math.round(rate/8000));
      this.fade=Float32Array.from({length:this.overlap},(_,i)=>.5-.5*Math.cos(Math.PI*i/this.overlap));
      // Keep the previous tail available even at the minimum ratio (0.25).
      const size=2**Math.ceil(Math.log2(rate*.25));
      this.mask=size-1;
      this.left=new Float32Array(size);
      this.right=new Float32Array(size);
      this.historyL=new Float32Array(32);
      this.historyR=new Float32Array(32);
      this.written=this.cursor=this.offset=0;
      this.start=-1;
    }

    // Polyphase low-pass interpolation. Compute coefficients on the control
    // thread only when a slider changes, never inside the audio callback.
    static tuning(ratio) {
      const kernel=new Float32Array(128*32);
      const cutoff=Math.min(1,1/ratio);
      for (let phase=0;phase<128;phase++) {
        const base=phase*32;
        let sum=0;
        for (let i=0;i<32;i++) {
          const x=i-15-phase/128;
          const a=Math.PI*x*cutoff;
          const window=.42+.5*Math.cos(Math.PI*x/16)+.08*Math.cos(Math.PI*x/8);
          sum+=kernel[base+i]=window*(a ? Math.sin(a)/a : 1);
        }
        for (let i=0;i<32;i++) kernel[base+i]/=sum;
      }
      return {ratio,kernel};
    }

    // Both channels must use the same offset to preserve the stereo image.
    align(center,tail) {
      const {mask,left,right,radius,overlap,stride}=this;
      let best=center;
      // Coarse search, then refine the winning region to one sample.
      for (let step=stride; ; step=1) {
        const range=step===1 ? stride : radius;
        const lo=Math.max(center-radius,best-range);
        const hi=Math.min(center+radius,best+range);
        const skip=step===1 ? 2 : stride;
        let score=-Infinity;
        for (let pos=lo;pos<=hi;pos+=step) {
          let dot=0, energy=1e-10;
          for (let i=0;i<overlap;i+=skip) {
            const a=(tail+i)&mask, b=(pos+i)&mask;
            const l=left[b], r=right[b];
            dot+=left[a]*l+right[a]*r;
            energy+=l*l+r*r;
          }
          // Normalized correlation with a small bias against timing drift.
          const distance=(pos-center)/radius;
          const match=dot/Math.sqrt(energy)*(1-.05*distance*distance);
          if (match>score) { score=match; best=pos; }
        }
        if (step===1) return score>0 ? best : center;
      }
    }

    render(l,r,outL,outR) {
      const {ratio,kernel}=this.tuning;
      const {historyL,historyR,left,right,mask,hop,overlap,radius,fade}=this;
      for (let i=0;i<outL.length;i++) {
        const a=l ? l[i] : 0, b=r ? r[i] : a;
        historyL[this.cursor]=a;
        historyR[this.cursor]=b;
        this.cursor=(this.cursor+1)&31;
        while (this.offset<1) {
          let x=0, y=0;
          const base=Math.floor(this.offset*128)*32;
          for (let k=0;k<32;k++) {
            const tap=kernel[base+k], index=(this.cursor+k)&31;
            x+=historyL[index]*tap;
            y+=historyR[index]*tap;
          }
          left[this.written&mask]=x;
          right[this.written&mask]=y;
          this.written++;
          this.offset+=ratio;
        }
        this.offset--;
        if (this.start<0 || this.index===hop) {
          const center=this.written-hop-overlap-radius;
          if (center<radius) {
            // The dry branch is already connected during warm-up. Never
            // advertise untransposed samples as processed audio.
            outL[i]=outR[i]=0;
            continue;
          }
          this.tail=this.start<0 ? -1 : this.start+hop;
          this.start=this.tail<0 ? center : this.align(center,this.tail);
          this.index=0;
        }
        const n=this.index++, pos=(this.start+n)&mask;
        let x=left[pos], y=right[pos];
        if (n<overlap) {
          const prev=(this.tail+n)&mask;
          const u=this.tail<0 ? 0 : left[prev], v=this.tail<0 ? 0 : right[prev];
          x=u+fade[n]*(x-u);
          y=v+fade[n]*(y-v);
        }
        outL[i]=x;
        outR[i]=y;
      }
    }
  }

  function registerPlaybackDSP() {
    class PlaybackProcessor extends AudioWorkletProcessor {
      constructor(options) {
        super();
        this.dsp=new PlaybackDSP(sampleRate);
        this.dsp.tuning=this.tuning=options.processorOptions;
        this.port.onmessage=event=>{
          if (event.data==='stop') {
            this.dsp=null;
            this.port.close();
          } else if (event.data==='reset') {
            this.dsp=new PlaybackDSP(sampleRate);
            this.dsp.tuning=this.tuning;
          } else {
            this.dsp.tuning=this.tuning=event.data;
          }
        };
      }
      process(inputs,outputs) {
        if (!this.dsp) return false;
        this.dsp.render(inputs[0][0],inputs[0][1],outputs[0][0],outputs[0][1]);
        // The player can briefly stop supplying input during a seek or a
        // graph change. Keep receiving blocks until explicitly disconnected.
        return true;
      }
    }
    registerProcessor('ymc-playback',PlaybackProcessor);
  }

  // The renderer is installed as a single JS file. Load the processor once
  // per context. Use a data URL for opaque origins (including file://).
  const playbackModules=new WeakMap();
  function playbackModule(context) {
    if (!context.audioWorklet || !window.AudioWorkletNode) return null;
    if (playbackModules.has(context)) return playbackModules.get(context);
    const code=PlaybackDSP.toString()+'\n('+registerPlaybackDSP.toString()+')();';
    const module={ready:false};
    module.pending=context.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+encodeURIComponent(code))
      .catch(async ()=>{
        const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
        try { await context.audioWorklet.addModule(url); }
        finally { URL.revokeObjectURL(url); }
      })
      .then(()=>{ module.ready=true; },()=>{ playbackModules.set(context,null); });
    playbackModules.set(context,module);
    return module;
  }

  function createPitchShift(path,ratio,media) {
    const {source,output,dry}=path, context=source.context;
    const input=context.createAnalyser(), processed=context.createAnalyser();
    const samples=new Float32Array(input.fftSize);
    const node=new AudioWorkletNode(context,'ymc-playback',{
      outputChannelCount:[2],processorOptions:PlaybackDSP.tuning(ratio)
    });
    const mix=context.createGain();
    mix.gain.value=0;
    AudioNode.prototype.connect.call(source,input);
    AudioNode.prototype.connect.call(source,node);
    node.connect(processed).connect(mix).connect(output);

    // A worklet can load successfully but never produce audio. Verify its
    // actual output before switching, and compare with the unmodified input
    // so a quiet intro, pause or silence between songs isn't a failure.
    let active=false,stopped=false,misses=0,timer;
    function hasSignal(analyser) {
      analyser.getFloatTimeDomainData(samples);
      for (let i=0;i<samples.length;i++) if (Math.abs(samples[i])>1e-6) return true;
      return false;
    }
    function fallback() {
      if (stopped) return;
      playbackModules.set(context,null);
      dry.gain.setTargetAtTime(1,context.currentTime,.005);
      applyPlayback(media);
    }
    function checkOutput() {
      if (stopped) return;
      if (context.state!=='running' || media.paused || media.seeking) {
        misses=0;
      } else if (hasSignal(processed)) {
        misses=0;
        if (!active) {
          active=true;
          mix.gain.setTargetAtTime(1,context.currentTime,.009);
          dry.gain.setTargetAtTime(0,context.currentTime,.009);
          applyPlayback(media);
          if (stopped) return;
        }
      } else if (hasSignal(input)) {
        if (++misses>=5) return fallback();
      } else {
        misses=0;
      }
      timer=setTimeout(checkOutput,misses ? 85 : active ? 200 : 40);
    }
    node.onprocessorerror=fallback;
    timer=setTimeout(checkOutput,40);
    return {
      get active() { return active; },
      tune(value) { node.port.postMessage(PlaybackDSP.tuning(value)); },
      reset() {
        misses=0;
        node.port.postMessage('reset');
      },
      stop() {
        stopped=true;
        clearTimeout(timer);
        node.onprocessorerror=null;
        mix.gain.setTargetAtTime(0,context.currentTime,.009);
        setTimeout(()=>{
          node.port.postMessage('stop');
          AudioNode.prototype.disconnect.call(source,input);
          AudioNode.prototype.disconnect.call(source,node);
          node.disconnect();
          processed.disconnect();
          mix.disconnect();
          node.port.close();
        },65);
      }
    };
  }

  // Only for clients which cannot load an AudioWorklet. Leave speed to
  // the browser in that case, and retain the original manual pitch control.
  // Two overlapping delay ramps read the same stereo signal at a different
  // rate. Each ramp wraps while its gain is zero. No work runs on the UI thread.
  function createLegacyPitchShift(path,pitch) {
    const {source,output}=path;
    const direction=Math.sign(pitch);
    const context=source.context;
    const windowSeconds=.08;
    const frames=4096;
    const envelope=context.createBuffer(4,frames,context.sampleRate);
    const modulation=context.createBufferSource();
    const channels=context.createChannelSplitter(4);
    const mix=context.createGain();
    const delays=[];
    mix.gain.value=0;
    mix.connect(output);
    for (let voice=0;voice<2;voice++) {
      const ramp=envelope.getChannelData(voice*2);
      const fade=envelope.getChannelData(voice*2+1);
      for (let i=0;i<frames;i++) {
        const phase=(i/frames+voice/2)%1;
        ramp[i]=windowSeconds*(direction>0 ? 1-phase : phase);
        fade[i]=.5-.5*Math.cos(2*Math.PI*phase);
      }
      const delay=context.createDelay(.1);
      const gain=context.createGain();
      gain.gain.value=0;
      channels.connect(delay.delayTime,voice*2);
      channels.connect(gain.gain,voice*2+1);
      AudioNode.prototype.connect.call(source,delay);
      delay.connect(gain).connect(mix);
      delays.push(delay);
    }
    modulation.buffer=envelope;
    modulation.loop=true;
    modulation.connect(channels);
    modulation.onended=()=>{
      for (const delay of delays) AudioNode.prototype.disconnect.call(source,delay);
      modulation.disconnect();
      channels.disconnect();
      mix.disconnect();
    };
    const rate=semitones=>Math.abs(1-2**(semitones/12))*envelope.duration/windowSeconds;
    modulation.playbackRate.value=rate(pitch);
    modulation.start();
    return {
      direction,
      tune(semitones) {
        modulation.playbackRate.setTargetAtTime(rate(semitones),context.currentTime,.008);
        mix.gain.setTargetAtTime(1,context.currentTime,.009);
      },
      stop() {
        mix.gain.setTargetAtTime(0,context.currentTime,.009);
        modulation.stop(context.currentTime+.06);
      }
    };
  }

  function registerAudioSource(media,source) {
    // Keep the host's volume, EQ, destination and analyser downstream of pitch.
    const output=source.context.createGain();
    const dry=source.context.createGain();
    source.connect(dry).connect(output);
    source.connect=output.connect.bind(output);
    source.disconnect=output.disconnect.bind(output);
    playerAudioNodes.set(media,output);
    const path={source,output,dry,ratio:1};
    pitchPaths.set(media,path);
    // Position sync can emit several seeking events on the same stream.
    // Preserve the overlap across these events and flush on source replacement.
    media.addEventListener('emptied',()=>path.shift?.reset?.());
  }

  function hasNativeSpeedControl() {
    // At startup the first play() may precede the regular player-state refresh.
    const entity=discordPlayerState?.entityMeta ??
      playerRootModel(document.querySelector(SELECTOR.player))?.sonataState?.entityMeta;
    return Boolean(entity?.supportsSpeedControl || entity?.isNonMusic || entity?.isTrackPodcast ||
      entity?.mainAlbum?.isNonMusic || entity?.mainAlbum?.isPodcast);
  }

  // The host can reapply its own rate while mounting a section. A ratechange
  // listener runs only after that write has reached the audio thread. Hold the
  // selected rate on this element alone, leaving the native getter intact.
  function holdPlaybackRate(media) {
    const previous={preserve:media.preservesPitch,rate:media.playbackRate};
    adjustedRates.set(media,previous);
    if (Object.hasOwn(media,'playbackRate') || !Object.isExtensible(media) || hasNativeSpeedControl()) return;
    const native=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'playbackRate');
    if (!native?.get || !native.set) return;
    function setRate(value) {
      if (value===playbackSettings.speed/100 || !isStyled() || hasNativeSpeedControl()) {
        native.set.call(this,value);
      }
    }
    Object.defineProperty(media,'playbackRate',{configurable:true,get:native.get,set:setRate});
    previous.release=()=>{
      if (Object.getOwnPropertyDescriptor(media,'playbackRate')?.set===setRate) delete media.playbackRate;
    };
  }

  function applyPlayback(media,allowRouting=true) {
    if (!media || localSounds.has(media)) return;
    const active=isStyled();
    const speed=active ? playbackSettings.speed/100 : 1;
    if (speed!==1 || (active && playbackSettings.pitch && !hasNativeSpeedControl())) {
      if (!adjustedRates.has(media)) holdPlaybackRate(media);
      if (media.playbackRate!==speed) media.playbackRate=speed;
    } else if (adjustedRates.has(media) || (active && !media.paused &&
        (media.playbackRate!==1 || media.defaultPlaybackRate!==1 || !media.preservesPitch))) {
      const previous=adjustedRates.get(media);
      previous?.release?.();
      adjustedRates.delete(media);
      // The client may restore a synchronized speed after startup. Setting only
      // playbackRate leaves defaultPlaybackRate to reapply it on the next load.
      if (active && !hasNativeSpeedControl()) {
        if (media.defaultPlaybackRate!==1) media.defaultPlaybackRate=1;
        if (!media.preservesPitch) media.preservesPitch=true;
        if (media.playbackRate!==1) media.playbackRate=1;
      } else if (previous) {
        media.preservesPitch=previous.preserve;
        if (media.playbackRate!==previous.rate) media.playbackRate=previous.rate;
      }
    }
    // Native resampling supplies the requested speed. Correct its pitch and
    // transpose in one pass so we never stretch the same audio twice.
    let path=pitchPaths.get(media);
    const playing=active && !media.ended && (!media.paused || path?.pauseTimer!=null);
    const ratio=playing ? 2**(playbackSettings.pitch/12)/(playbackSettings.keepPitch ? speed : 1) : 1;
    let nativePitch=playbackSettings.keepPitch && ratio!==1;
    try {
      if ((ratio===1 && !path?.shift) || (!path && !allowRouting)) return;
      if (!path) {
        // A cross-origin media element without CORS becomes silent if routed
        // through Web Audio. Leave its native playback path intact.
        const url=new URL(media.currentSrc || media.src,location.href);
        if (!media.srcObject && !media.crossOrigin && url.origin!==location.origin && url.protocol!=='data:') {
          throw Error('Cross-origin media');
        }
        playbackContext??=new AudioContext();
        const source=playbackContext.createMediaElementSource(media);
        source.connect(playbackContext.destination);
        path=pitchPaths.get(media);
      }
      const context=path.source.context;
      if (context.state==='suspended' && ratio!==1) context.resume().catch(()=>{});
      const module=ratio!==1 && playbackModule(context);
      if (module && !module.ready) {
        if (!path.loading) {
          path.loading=true;
          module.pending.then(()=>{
            path.loading=false;
            applyPlayback(media);
          });
        }
        return;
      }
      const manual=playing ? playbackSettings.pitch : 0;
      const legacy=!module && ratio!==1 && manual!==0;
      const needed=Boolean(module || legacy);
      const direction=legacy ? Math.sign(manual) : undefined;
      if (path.shift && (!needed || path.shift.direction!==direction)) {
        path.shift.stop();
        path.shift=null;
      }
      if (!path.shift && needed) {
        path.shift=legacy ? createLegacyPitchShift(path,manual) : createPitchShift(path,ratio,media);
        if (legacy) path.dry.gain.setTargetAtTime(0,context.currentTime,.009);
      } else if (module && path.ratio!==ratio) {
        path.shift.tune(ratio);
      }
      if (legacy) path.shift.tune(manual);
      if (!needed) path.dry.gain.setTargetAtTime(1,context.currentTime,.009);
      path.ratio=ratio;
      if (module && path.shift.active) nativePitch=false;
      pitchError='';
    } catch {
      path?.shift?.stop();
      if (path) {
        path.shift=null;
        path.dry.gain.setTargetAtTime(1,path.source.context.currentTime,.009);
      }
      pitchError='Для этой записи доступна только скорость.';
    } finally {
      if (speed!==1 && media.preservesPitch!==nativePitch) media.preservesPitch=nativePitch;
    }
  }

  function syncPlaybackSettings() {
    pitchError='';
    const current=currentMedia();
    for (const media of rememberedMedia()) if (media!==current) applyPlayback(media);
    applyPlayback(current);
  }

  function playbackChanged(event) {
    const media=event.currentTarget;
    const path=pitchPaths.get(media);
    if (path && event.type!=='ratechange') {
      clearTimeout(path.pauseTimer);
      path.pauseTimer=null;
      // Reusing the same player after a brief pause should not restart the
      // processor or expose the original pitch during the next crossfade.
      if (event.type==='pause' && media.paused && !media.ended && path.shift) {
        path.pauseTimer=setTimeout(()=>{
          path.pauseTimer=null;
          if (media.paused) applyPlayback(media,false);
        },500);
        return;
      }
    }
    applyPlayback(media,event.type==='playing');
    const status=nativeLyricsMenu?.menu?.querySelector('.ymc-playback[open] [role=status]');
    if (status) setText(status,pitchError);
  }

  const audioEvents = ['playing', 'loadeddata', 'emptied', 'pause', 'ended'];
  let audioRefreshFrame;

  function wakeAudio() {
    if (!shadow || audioRefreshFrame !== undefined || document.hidden) return;
    audioRefreshFrame = requestAnimationFrame(() => {
      audioRefreshFrame = undefined;
      spectrumCheckAt = 0;
      if (editorRefresh===undefined) refresh(false);
    });
  }

  function rememberAudio(media) {
    const ref=audioRefs.get(media);
    if (ref) {
      recentAudio.delete(ref);
      recentAudio.add(ref);
      return;
    }
    const next=new WeakRef(media);
    audioRefs.set(media,next);
    recentAudio.add(next);
    recap?.listen(media);
    for (const event of ['playing','pause','ended','ratechange']) media.addEventListener(event,playbackChanged);
    for (const event of audioEvents) media.addEventListener(event, wakeAudio);
    if (recentAudio.size > 12) {
      const first=recentAudio.values().next().value;
      recentAudio.delete(first);
      const oldest=first.deref();
      if (!oldest) return;
      audioRefs.delete(oldest);
      recap?.listen(oldest,false);
      adjustedRates.get(oldest)?.release?.();
      adjustedRates.delete(oldest);
      for (const event of ['playing','pause','ended','ratechange']) oldest.removeEventListener(event,playbackChanged);
      for (const event of audioEvents) oldest.removeEventListener(event, wakeAudio);
    }
  }

  function observeAudioPlayback() {
    // The desktop player also calls play() on audio elements outside the DOM.
    const nativePlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      const result = Reflect.apply(nativePlay, this, args);
      if (this instanceof HTMLAudioElement && !localSounds.has(this)) {
        rememberAudio(this);
        // Let the player attach its own Web Audio graph before the playing event.
        applyPlayback(this,false);
        wakeAudio();
      }
      return result;
    };
    const audioPrototype = window.AudioContext?.prototype;
    const createSource = audioPrototype?.createMediaElementSource;
    if (createSource) audioPrototype.createMediaElementSource = function (media) {
      const source = Reflect.apply(createSource, this, [media]);
      if (media instanceof HTMLAudioElement && !localSounds.has(media)) {
        registerAudioSource(media,source);
        rememberAudio(media);
        wakeAudio();
      }
      return source;
    };
    // Autoplay and audio already active when the mod loads can bypass play().
    function observePlayingMedia(media) {
      if (!(media instanceof HTMLAudioElement) || localSounds.has(media) || audioRefs.has(media)) return;
      rememberAudio(media);
      applyPlayback(media);
    }
    for (const media of document.querySelectorAll('audio')) if (!media.paused) observePlayingMedia(media);
    for (const event of audioEvents) {
      document.addEventListener(event, ({ target }) => {
        if (event==='playing') observePlayingMedia(target);
        if (target instanceof HTMLAudioElement && !localSounds.has(target)) wakeAudio();
      }, true);
    }
  }

  function audioCandidates() {
    return [...new Set([...rememberedMedia()].reverse().concat([...document.getElementsByTagName('audio')]))]
      .filter(media => !localSounds.has(media) && (media.currentSrc || media.srcObject) && !media.ended);
  }

  function currentMedia() {
    const candidates = audioCandidates();
    const playing = candidates.filter(media => !media.paused);
    return playing.find(media => media.readyState >= 2) ?? playing[0] ?? candidates[0] ?? null;
  }

  function trackInfo(player, sampleCover = false) {
    const session = navigator.mediaSession;
    const metadata = session?.metadata;
    const meta = player?.querySelector(SELECTOR.track);
    const title = metadata?.title || meta?.querySelector('[class*="Meta_title"], [class*="Meta_albumLink"]')?.textContent.trim() || '';
    const artist = metadata?.artist || meta?.querySelector('[class*="Meta_artists"]')?.textContent.trim() || '';
    const art = (metadata?.artwork || []).map(item => artworkUrl(item.src)).filter(Boolean);
    const coverImage = player?.querySelector(SELECTOR.barCover + ' img') ||
      document.querySelector(SELECTOR.barCover + ' img') || meta?.querySelector('img');
    const waveImage = activeHero?.querySelector(VIBE_ALBUM + ' img, img' + VIBE_ALBUM);
    const nativeCover = artworkUrl(coverImage?.currentSrc || coverImage?.src);
    const waveCover = artworkUrl(waveImage?.currentSrc || waveImage?.src);
    const plugin=installedPlugins.get('fckcensor');
    let originalArt='';
    if (plugin?.artwork && (sampleCover || theme.mode==='cover' || activeDialog==='now')) {
      const entity=discordModelTrack(player,title).entity;
      const link=entity ? null : player?.querySelector('a[href*="/track/"],a[href*="trackId="]');
      const id=entity?.id || link?.href.match(/(?:\/track\/|[?&]trackId=)(\d+)/)?.[1];
      originalArt=plugin.artwork(id);
    }
    const cover = originalArt || art.at(-1) || waveCover || nativeCover;
    const toggle = nativeButton(player, 'toggle');
    const playing = toggle ? toggle.matches(testId('PAUSE_BUTTON')) : session?.playbackState === 'playing';
    const samples = sampleCover ? [...new Set([originalArt, art[1], art[0], cover, waveCover, nativeCover].filter(Boolean))].slice(0, 4) : null;
    return { title, artist, cover, playing, ...(sampleCover ? { sampleCovers: samples } : {}) };
  }

  // Layout values are normalized to the hero. The client keeps ownership of every control.
  const coverBlock = VIBE_ALBUM_IMAGE + ', ' + VIBE_ALBUM + ':not(:has(' + VIBE_ALBUM_IMAGE + '))';
  // The property in each row is shared with the main settings panel.
  const HOME_BLOCKS = {
    title: ['Исполнитель', SELECTOR.vibeArtist, 'showArtistName', 'Aa'],
    heading: ['Моя волна', SELECTOR.vibeHeading, 'showVibeHeading', '≋'],
    coverSolo: ['Обложка без артиста', coverBlock, 'showSoloCover', '♫'],
    coverArtist: ['Обложка с артистом', coverBlock, 'showArtistCover', '▣'],
    portrait: ['Портрет', PORTRAIT, 'showVibePortrait', '◉'],
    clock: ['Часы', '[data-ymc-wave-clock]', 'waveClock', '10:09'],
    wheel: ['Колесо', SELECTOR.vibeWheel, 'showVibeWheel', '◌'],
    words: ['Подсказки', SELECTOR.vibeAi, 'aiTrackCards', '“ ”'],
    timeline: ['Строка трека', SELECTOR.vibeTrack, 'hideVibeTrack', '━●─'],
    trackName: ['Название трека', VIBE_TRACK_NAME + ', [data-ymc-wave-track-title]', 'showWaveTrackName', '♪ Aa'],
    trackArtist: ['Автор в строке', VIBE_TRACK_ARTIST + ', [data-ymc-timeline-artist]', 'showWaveTrackArtist', 'Aa'],
    timecode: ['Время трека', VIBE_TIMECODE, 'showWaveTime', '2:48'],
    caption: ['Подпись обложки', '[data-ymc-album-caption]', 'waveAlbumCard', '▤'],
    context: ['Настройки волны', '[data-test-id="VIBE_PAGE_CONTEXT_MENU_BUTTON"]', 'showWaveContext', '☷'],
    lyrics: ['Кнопка текста', '[data-ymc-wave-lyrics-button]', 'waveLyricsButton', '≡'],
    controls: ['Группа кнопок', SELECTOR.vibeControls, 'hideVibeControls', '◂ ▸'],
    play: ['Пуск / пауза', VIBE_PLAY, 'hideVibePlay', '▶'],
    previous: ['Назад', VIBE_VISIBILITY.hideVibePrevious, 'hideVibePrevious', '◀'],
    next: ['Дальше', VIBE_VISIBILITY.hideVibeNext, 'hideVibeNext', '▶▏'],
    like: ['Нравится', VIBE_VISIBILITY.hideVibeLike, 'hideVibeLike', '♡'],
    dislike: ['Не нравится', VIBE_VISIBILITY.hideVibeDislike, 'hideVibeDislike', '⊖'],
    volume: ['Громкость', VIBE_VISIBILITY.hideVibeVolume, 'hideVibeVolume', '◖))'],
    menu: ['Меню', VIBE_VISIBILITY.hideVibeMenu, 'hideVibeMenu', '•••']
  };
  function decodeHomeLayout(raw) {
    if (typeof raw !== 'string' || !raw || raw.length > 4096) return {};
    let parsed;
    try { parsed = JSON.parse(raw); } catch { return {}; }
    const result = {};
    for (const key of Object.keys(HOME_BLOCKS)) {
      const entry = parsed?.[key] ?? (key.startsWith('cover') ? parsed?.cover : null);
      if (Array.isArray(entry) && [3, 4, 5, 6].includes(entry.length) && entry.every(Number.isFinite)) {
        result[key] = entry.map((n, i) => i < 2 ? bounded(n, 0, 1000, 500) : i === 5 ? bounded(n,-48,48,0) : i === 4 ? bounded(n,0,100,100) : bounded(n, 15, 400, 100));
      }
    }
    return result;
  }

  let homeScene, homeDraft, homeFrame, homeResize, homeSaved, homeSource, homeDrag, homeOriginal;
  let homeOwnsInert = false;
  let coverVariant = 'coverSolo';
  const homeBlocks = new Map();
  const homeBounds = new Map();
  const limit = (value, min, max) => Math.max(min, Math.min(max, value));
  const homeEnabled = prop => prop === 'waveClock' ? theme.waveClock !== 'off' :
    prop.startsWith('hide') ? !theme[prop] : theme[prop];
  function queueHomeLayout() {
    if (homeFrame === undefined) homeFrame = requestAnimationFrame(() => {
      homeFrame = undefined;
      placeHomeBlocks();
    });
  }
  function measureHome(key, node) {
    const box = node.getBoundingClientRect();
    if (key === 'title' && node.textContent.trim()) {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
      while (walker.nextNode()) {
        if (!walker.currentNode.textContent.trim()) continue;
        range.selectNodeContents(walker.currentNode);
        const text = range.getBoundingClientRect();
        if (!text.width || !text.height) continue;
        left = Math.min(left, text.left); top = Math.min(top, text.top);
        right = Math.max(right, text.right); bottom = Math.max(bottom, text.bottom);
      }
      if (right > left) return { box, ink: new DOMRect(left, top, right - left, bottom - top) };
    }
    return { box, ink: box };
  }
  function placeHomeBlocks() {
    if (!homeScene) return;
    const field = homeScene.getBoundingClientRect();
    if (!field.width || !field.height) return;
    const layout = homeDraft || homeSaved;
    const picker = $('ymc-builder-block'), frame = $('ymc-builder-frame');
    const edits = [];
    const byNode = new Map([...homeBlocks.values()].map(item => [item.node, item]));
    const parents = new Set();
    homeBounds.clear();
    // Measure the flat layout first, including children of tilted groups.
    for (const item of homeBlocks.values()) if (item.lens) item.lens.currentTime = 0;
    for (const [key, item] of homeBlocks) {
      const { box, ink } = measureHome(key, item.node);
      if (!box.width || !box.height) continue;
      const entry = layout[key];
      const sx = (entry?.[2] ?? 100) / 100, sy = (entry?.[3] ?? entry?.[2] ?? 100) / 100;
      let ax = 1, ay = 1;
      for (let ancestor = item.node.parentElement; ancestor && ancestor !== homeScene; ancestor = ancestor.parentElement) {
        const parent = byNode.get(ancestor);
        if (parent) { ax *= parent.sx; ay *= parent.sy; parents.add(parent); }
      }
      const width = ink.width * sx / item.sx, height = ink.height * sy / item.sy;
      const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
      const naturalX = cx - ax * item.x + (ink.x + ink.width / 2 - cx) * sx / item.sx;
      const naturalY = cy - ay * item.y + (ink.y + ink.height / 2 - cy) * sy / item.sy;
      const x = entry ? field.x + field.width * entry[0] / 1000 : naturalX;
      const y = entry ? field.y + field.height * entry[1] / 1000 : naturalY;
      edits.push({ item, dx: (x - naturalX) / ax, dy: (y - naturalY) / ay, sx, sy, entry });
      if (homeDraft) homeBounds.set(key, { x: x - width / 2, y: y - height / 2, width, height });
    }
    for (const { item, dx, dy, sx, sy, entry } of edits) {
      if (Math.abs(item.x - dx) < .07 && Math.abs(item.y - dy) < .07 && item.sx === sx && item.sy === sy && item.opacity === (entry?.[4] ?? 100) && Boolean(entry) === Boolean(item.effect)) continue;
      Object.assign(item, { x: dx, y: dy, sx, sy, opacity:entry?.[4] ?? 100 });
      if (item.inline && Boolean(entry) !== item.node.hasAttribute('data-ymc-layout-inline')) {
        item.node.toggleAttribute('data-ymc-layout-inline', Boolean(entry));
        queueHomeLayout();
      }
      if (!entry) { item.effect?.cancel(); item.effect = null; }
      else {
        const pose = { translate: dx + 'px ' + dy + 'px', scale: sx + ' ' + sy, composite: 'add' };
        if (item.opacity < 100) pose.filter = 'opacity('+item.opacity+'%)';
        if (item.effect) item.effect.effect.setKeyframes([pose, pose]);
        else { item.effect = item.node.animate([pose, pose], { duration: 1, fill: 'both' }); item.effect.finish(); }
      }
      if (parents.has(item)) queueHomeLayout();
    }
    for (const [key,item] of homeBlocks) {
      const angle = layout[key]?.[5] || 0;
      if (angle !== item.angle) {
        item.lens?.cancel(); item.lens=null; item.angle=angle;
        if (angle) {
          const depth = Math.max(240,item.node.offsetWidth*1.35);
          item.lens=item.node.animate([{transform:'none'},{transform:`perspective(${depth}px) rotateY(${angle}deg)`}],
            {duration:1,fill:'both',composite:'add'});
          item.lens.pause();
        }
      }
      if (item.lens) item.lens.currentTime=1;
    }
    if (homeDraft && [...homeBlocks.values()].some(item=>item.lens)) {
      for (const [key,item] of homeBlocks) if (homeBounds.has(key)) homeBounds.set(key,measureHome(key,item.node).ink);
    }
    if (!homeDraft) return;
    const key = picker.value, rect = homeBounds.get(key);
    frame.hidden = !rect;
    for (const id of ['size', 'width', 'height','opacity','clock-tilt']) $('ymc-builder-' + id).disabled = !rect;
    const warning = $('ymc-builder-warning');
    if (!rect) { setText(warning, 'Блок появится, когда его покажет плеер.'); return; }
    Object.assign(frame.style, { left: rect.x + 'px', top: rect.y + 'px', width: rect.width + 'px', height: rect.height + 'px' });
    frame.setAttribute('aria-label', HOME_BLOCKS[key][0] + ' — переместить стрелками');
    const item = homeBlocks.get(key);
    for (const [id, value] of [['size', item.sx], ['width', item.sx], ['height', item.sy]]) {
      $('ymc-builder-' + id).value = String(Math.round(value * 100));
    }
    $('ymc-builder-clock-tilt').value = key==='clock' ? theme.clockTilt : layout[key]?.[5] || 0;
    $('ymc-builder-opacity').value = String(item.opacity);
    const collisions = [];
    for (const [other, b] of homeBounds) {
      const node = homeBlocks.get(other).node;
      if (node.contains(item.node) || item.node.contains(node)) continue;
      if (Math.min(rect.x + rect.width, b.x + b.width) - Math.max(rect.x, b.x) > 2 &&
        Math.min(rect.y + rect.height, b.y + b.height) - Math.max(rect.y, b.y) > 2) collisions.push(HOME_BLOCKS[other][0]);
    }
    setText(warning, collisions.length ? 'Перекрытие с «' + collisions.join('», «') + '». Можно разнести блоки или оставить так.' : '');
  }
  // Static fallback glyphs from the desktop client's app/icons/sprite.svg.
  const wheelArt = ["<svg viewBox=\"0 0 24 24\" fill=\"none\">\n<path d=\"M23.781 9.35725L23.7157 8.8734L19.7701 7.94806L21.8082 4.90962L21.5673 4.58021L18.3891 6.14249L18.7401 1.89305L18.3891 1.71809L16.4163 5.12968L14.0939 0H13.6558L14.2245 5.02033L8.41633 0.374509L7.91293 0.50709L12.3837 6.14249L3.50748 3.17102L3.09116 3.63301L11.0245 8.14625L0.110204 9.07159L0 9.73176L11.3537 10.9646L1.86395 18.7596L2.30204 19.3542L13.5456 13.1885L11.332 24H12.0109L16.351 13.8281L18.9809 21.7762L19.4408 21.4235L18.4544 13.4536L22.4653 18.0106L22.7075 17.5486L19.7265 11.9118L23.9565 13.4099L24 12.9465L20.4721 10.1063L23.781 9.35725Z\" fill=\"currentColor\" />\n</svg>", "<svg viewBox=\"0 0 24 24\" fill=\"none\">\n<path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M2.2635 19.9911L2.24879 19.9948L1.75168 18.006C2.00239 17.9433 2.11112 17.916 2.21454 17.8875C4.10738 17.3646 5.77327 16.2364 6.96045 14.6803L8.1557 16.4579C6.7377 18.0938 4.86302 19.2827 2.76035 19.8635C2.62985 19.8995 2.49565 19.9331 2.26392 19.991L2.26362 19.9911L2.2635 19.9911ZM12.0518 16.8758C12.4618 17.4213 12.8597 17.8501 13.3473 18.1763C13.6212 18.3596 13.9124 18.5154 14.2168 18.6416C15.1395 19.0243 16.1654 19.0257 17.6312 19.025C17.069 19.7242 16.6353 20.652 16.4827 21.8728L18.5168 22.1271C18.7154 20.5383 19.5677 19.8068 20.374 19.4274C20.7968 19.2285 21.2155 19.1258 21.5327 19.0741C21.6895 19.0485 21.8164 19.0361 21.9 19.0302C21.9416 19.0272 21.972 19.0259 21.9894 19.0254L22.0055 19.0249L22.0038 19.0249L22.0023 19.0249H22.0014C22.0009 19.0249 22.0005 19.0249 22.0005 17.9999C22.0005 16.9749 22.0009 16.9749 22.0014 16.9749L22.0023 16.9749L22.0038 16.9749L22.0055 16.975L21.9894 16.9745C21.972 16.9739 21.9416 16.9726 21.9 16.9697C21.8164 16.9638 21.6895 16.9514 21.5327 16.9258C21.2155 16.8741 20.7968 16.7714 20.374 16.5725C19.5677 16.1931 18.7154 15.4616 18.5168 13.8728L16.4827 14.1271C16.6353 15.3478 17.069 16.2757 17.6312 16.9748C16.0436 16.973 15.4829 16.9474 15.002 16.748C14.8218 16.6733 14.6494 16.581 14.4873 16.4725C14.035 16.1699 13.6923 15.6892 12.7164 14.2253L11.2329 12.0001L12.7163 9.77486C13.6923 8.31082 14.035 7.83007 14.4873 7.52742C14.6495 7.41893 14.8219 7.32665 15.0021 7.25193C15.4829 7.05253 16.0437 7.02697 17.631 7.02518C17.0689 7.72432 16.6353 8.65213 16.4827 9.87281L18.5168 10.1271C18.7155 8.53823 19.5676 7.80671 20.3737 7.42738C20.7964 7.22847 21.215 7.12582 21.5321 7.07405C21.6889 7.04845 21.8158 7.0361 21.8993 7.03019C21.9409 7.02725 21.9713 7.02593 21.9887 7.02535L21.9945 7.0252L21.9951 7.02518L21.996 7.02519L21.9985 7.0252L21.9997 7.0252L22.0007 7.0252L22.0007 7.02503L22.0048 7.02493L22.0031 7.02493L22.0016 7.02494L22.0007 7.02494L22.0008 6.0002L22.0008 5.73998C22.0009 4.9752 22.0014 4.9752 22.0018 4.9752L22.0027 4.9752L22.0042 4.9752L22.0059 4.97521L21.9988 4.97502L21.9987 4.97494L21.9976 4.97494L21.9959 4.97495L21.995 4.97495L21.9898 4.97479C21.9724 4.97421 21.942 4.97289 21.9004 4.96994C21.817 4.96402 21.6901 4.95167 21.5334 4.92607C21.2164 4.87428 20.7979 4.7716 20.3753 4.57269C19.5695 4.19334 18.7174 3.46177 18.5188 1.8728L16.4846 2.12708C16.6372 3.34788 17.0709 4.27577 17.633 4.97498C16.1663 4.9742 15.1399 4.97551 14.2168 5.35829C13.9124 5.48451 13.6212 5.64037 13.3473 5.82361C12.5128 6.38201 11.9408 7.24092 11.1215 8.47119L11.0106 8.63775L10.0009 10.1523L9.14123 8.86273L9.13286 8.85019L9.1328 8.85008L9.1327 8.84994C9.00004 8.65096 8.92325 8.53577 8.84533 8.4249C7.37551 6.33346 5.22461 4.81777 2.76063 4.13713C2.62997 4.10104 2.49561 4.06746 2.26345 4.00943L2.24878 4.00576L1.75166 5.99457C2.00252 6.05728 2.11131 6.08454 2.2148 6.11313C4.22062 6.66721 5.97158 7.90107 7.16809 9.60362C7.22983 9.69146 7.2921 9.78474 7.43554 9.99989L8.25703 11.2321L12.0518 16.8758Z\" fill=\"currentColor\" />\n</svg>", "<svg viewBox=\"0 0 20 20\" fill=\"none\">\n<g clip-path=\"url(#vibe_xxs_clip0_27015_13964)\">\n<path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M12.7576 3.55701C13.2137 3.43232 13.7099 3.2242 14.2108 2.97375C15.4141 2.37206 16.5749 2.29879 17.5177 2.81757C18.4425 3.32642 18.9492 4.29193 19.1053 5.32491C19.4176 7.3905 18.4199 10.0824 15.9039 11.8952L14.9296 10.543C16.997 9.05343 17.666 6.95369 17.4574 5.57404C17.3531 4.88439 17.0525 4.46388 16.7143 4.27779C16.3941 4.10163 15.8361 4.02448 14.9561 4.46446C14.4022 4.74143 13.798 5.0004 13.197 5.16469C12.6043 5.32672 11.9518 5.41435 11.3296 5.28385C10.6719 5.1459 10.0927 4.77147 9.70254 4.11262C9.63227 3.99395 9.56938 3.86822 9.5136 3.73556C8.689 4.52693 7.79955 5.09785 6.79611 5.30561C5.37028 5.60082 3.93202 5.12293 2.42006 4.00296L3.41211 2.6637C4.71265 3.62707 5.67036 3.83668 6.4582 3.67356C7.28573 3.50222 8.14849 2.87805 9.15116 1.67485L9.1668 1.68788L9.16678 1.66675H10.8334C10.8334 2.5082 10.9774 2.99443 11.1366 3.2634C11.2762 3.49913 11.4473 3.60561 11.6717 3.65268C11.9317 3.7072 12.2932 3.68395 12.7576 3.55701ZM16.9987 17.3055C15.6989 16.3426 14.7408 16.1342 13.9522 16.2984C13.1234 16.471 12.2596 17.097 11.2569 18.3003L11.244 18.2896L11.244 18.3025H9.57737C9.57737 17.461 9.43346 16.9748 9.27418 16.7058C9.13459 16.4701 8.96352 16.3636 8.7391 16.3166C8.47915 16.262 8.11766 16.2853 7.65326 16.4122C7.19712 16.5369 6.70094 16.745 6.20005 16.9955C4.99667 17.5972 3.83594 17.6704 2.89309 17.1517C1.96828 16.6428 1.46164 15.6773 1.30548 14.6443C0.993214 12.5787 1.99092 9.88681 4.50688 8.07402L5.48118 9.42625C3.41382 10.9158 2.74485 13.0155 2.95342 14.3952C3.05768 15.0848 3.35833 15.5054 3.69654 15.6914C4.01671 15.8676 4.57473 15.9448 5.45469 15.5048C6.00862 15.2278 6.61278 14.9688 7.21379 14.8045C7.80656 14.6425 8.45904 14.5549 9.08122 14.6854C9.73892 14.8233 10.3181 15.1978 10.7083 15.8566C10.7789 15.9759 10.8421 16.1024 10.8981 16.2359C11.7218 15.4459 12.6103 14.8754 13.6124 14.6667C15.0388 14.3697 16.4781 14.8457 17.9908 15.9662L16.9987 17.3055ZM12.5018 10.3219V9.97479H12.5019V9.62756C9.89769 8.75951 9.02963 7.54423 9.02963 7.54423H8.33519V9.97468H8.33518V12.4052H9.02962C9.02962 12.4052 9.89768 11.19 12.5018 10.3219Z\" fill=\"currentColor\" />\n</g>\n<defs>\n\n</defs>\n</svg>"];
  function previewWheel(preview, target) {
    const rows = [...(target?.querySelectorAll('[data-test-id="WHEEL_ITEM_TITLE"]') || [])].slice(0,3);
    const entries = rows.length ? rows.map(row=>{
      const img=row.closest('[class*="WheelItem_root"]')?.querySelector('img');
      return [row.textContent.trim(), img?.currentSrc || img?.src || ''];
    }) : [['Моя волна',''],['Встряхнуть Мою волну',''],['В стиле артиста','']];
    const signature=JSON.stringify(entries);
    if (preview.dataset.items===signature) return;
    preview.dataset.items=signature; preview.replaceChildren();
    entries.forEach(([label,src],index)=>{
      const row=document.createElement('i');
      if (src) {const image=new Image();image.src=src;row.append(image);}
      else row.innerHTML=wheelArt[index];
      row.append(document.createTextNode(label));preview.append(row);
    });
  }
  function syncHomeLayout(hero) {
    if (homeDraft && hero !== homeScene) { stopHomeEditor(); apply(); }
    const source = theme.homeLayout;
    const changedLayout = source !== homeSource;
    if (changedLayout) { homeSource = source; homeSaved = decodeHomeLayout(source); }
    if (!homeDraft && !source) hero = null;
    if (!hero && !homeScene && !homeBlocks.size) return;
    let changed = homeScene !== hero;
    if (changed) {
      homeResize?.disconnect(); homeScene = hero;
      if (hero) { homeResize ??= new ResizeObserver(queueHomeLayout); homeResize.observe(hero); }
    }
    for (const [key, [, selector]] of Object.entries(HOME_BLOCKS)) {
      const relevant = (!key.startsWith('cover') || key === coverVariant) && (homeDraft || homeSaved[key]);
      const node = hero && relevant ? [...hero.querySelectorAll(selector)].find(el => el.getClientRects().length &&
        !el.closest('[hidden]') && getComputedStyle(el).visibility === 'visible') : null;
      const prev = homeBlocks.get(key);
      if (prev?.node === node || !node && !prev) continue;
      if (prev) { prev.node.removeAttribute('data-ymc-layout-inline'); prev.lens?.cancel(); prev.effect?.cancel(); homeResize.unobserve(prev.node); homeBlocks.delete(key); }
      if (node) { homeBlocks.set(key, { node, x: 0, y: 0, sx: 1, sy: 1, inline: getComputedStyle(node).display === 'inline' }); homeResize.observe(node); }
      changed = true;
    }
    if (homeDraft) {
      const playing = trackInfo(nativePlayer());
      for (const card of $('ymc-builder-cards').children) {
        const key = card.dataset.block;
        card.querySelector('input[type=checkbox]').checked = homeEnabled(HOME_BLOCKS[key][2]);
        card.setAttribute('aria-current', String(key === $('ymc-builder-block').value));
        card.dataset.present = String(homeBlocks.has(key));
        const active = key === $('ymc-builder-block').value;
        const adjust = $('ymc-builder-adjust');
        if (active) {
          $('ymc-builder-clock-tilt').closest('label').hidden = false;
          $('ymc-builder-clock-tilt').value = key === 'clock' ? theme.clockTilt : homeDraft[key]?.[5] || 0;
        }
        if (active && adjust.parentElement !== card) { card.append(adjust); adjust.hidden = false; }
        card.querySelector('button').setAttribute('aria-expanded', String(active && !adjust.hidden));
        const target = homeBlocks.get(key)?.node || hero?.querySelector(HOME_BLOCKS[key][1]), preview = card.querySelector('span');
        if (key==='wheel') previewWheel(preview,target);
        else if (key==='clock') {
          const now=new Date();
          preview.dataset.face=theme.clockStyle;
          if (['analog','orbit'].includes(theme.clockStyle)) {
            setText(preview,'');
            preview.style.setProperty('--hour',((now.getHours()%12+now.getMinutes()/60)*30)+'deg');
            preview.style.setProperty('--minute',now.getMinutes()*6+'deg');
          } else setText(preview,now.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',hour12:theme.clockFormat==='12'}));
        } else if (key.startsWith('cover') || key === 'portrait') {
          const img = target?.matches('img') ? target : target?.querySelector('img');
          const source = img?.currentSrc || img?.src || (key.startsWith('cover') ? playing.cover : '');
          preview.toggleAttribute('data-silhouette',key==='portrait' && !source);
          preview.style.backgroundImage = source ? 'url('+JSON.stringify(source)+')' : '';
          setText(preview, source ? '' : key === 'portrait' ? '' : '♫');
        } else if (['title','heading','trackName','trackArtist','clock','timecode','caption'].includes(key)) {
          const fallback = {title:playing.artist,trackArtist:playing.artist,trackName:playing.title,heading:'Моя волна'};
          setText(preview,target?.textContent.trim() || fallback[key] || '—');
        }
      }
    }
    if (hero && (changed || changedLayout || homeDraft)) queueHomeLayout();
  }
  function stopHomeEditor() {
    if (homeOwnsInert && homeScene) homeScene.inert = false;
    homeOwnsInert = false;
    if (homeOriginal) theme = { ...theme, ...homeOriginal };
    homeOriginal = null; homeDraft = null; homeDrag = null; homeBounds.clear();
    for (const id of ['tools', 'frame', 'area']) $('ymc-builder-' + id).hidden = true;
    window.removeEventListener('scroll', queueHomeLayout, true);
  }
  function wireHomeEditor() {
    const get = id => $('ymc-builder-' + id);
    const picker = get('block'), frame = get('frame'), area = get('area'), cards = get('cards');
    const grip = get('grip'), tools = get('tools');
    const resizePanel = width => {
      width = limit(width, Math.min(290, innerWidth-24), Math.max(290,innerWidth*.7));
      tools.style.setProperty('--widget-width', width+'px');
      localStorage.setItem('ymc-widget-width', String(Math.round(width)));
    };
    if (Number(localStorage.getItem('ymc-widget-width'))) resizePanel(Number(localStorage.getItem('ymc-widget-width')));
    grip.onpointerdown = e => { grip.setPointerCapture(e.pointerId); e.preventDefault(); };
    grip.onpointermove = e => { if (grip.hasPointerCapture(e.pointerId)) resizePanel(tools.getBoundingClientRect().right-e.clientX); };
    grip.onkeydown = e => {
      if (['ArrowLeft','ArrowRight'].includes(e.key)) { e.preventDefault(); resizePanel(tools.offsetWidth + (e.key==='ArrowLeft'?20:-20)); }
    };
    const undos = [], redos = [];
    const capture = () => ({
      layout: { ...homeDraft },
      visibility: Object.fromEntries(Object.keys(homeOriginal).map(key => [key, theme[key]]))
    });
    const syncArrows = () => {
      get('undo').disabled = !undos.length;
      get('redo').disabled = !redos.length;
    };
    const remember = (previous = capture()) => {
      undos.push(previous);
      if (undos.length > 60) undos.shift();
      redos.length = 0;
      syncArrows();
    };
    const travel = (from, to) => {
      if (!from.length || homeDrag) return;
      to.push(capture());
      const next = from.pop();
      homeDraft = next.layout;
      theme = { ...theme, ...homeOriginal, ...next.visibility };
      syncArrows();
      apply();
      refresh();
      syncControls(true);
    };
    get('undo').onclick = () => travel(undos, redos);
    get('redo').onclick = () => travel(redos, undos);
    const select = key => { picker.value = key; syncHomeLayout(homeScene); };
    const setPose = (key, x, y, sx, sy = sx) => {
      const field = homeScene.getBoundingClientRect();
      if (!field.width || !field.height) return;
      const entry = [bounded((x - field.x) * 1000 / field.width, 0, 1000, 500), bounded((y - field.y) * 1000 / field.height, 0, 1000, 500), bounded(sx, 15, 400, 100)];
      if (Math.round(sy) !== entry[2]) entry.push(bounded(sy, 15, 400, 100));
      if (homeDraft[key]?.[4] != null) { entry[3] ??= entry[2]; entry[4] = homeDraft[key][4]; }
      if (homeDraft[key]?.[5]) entry[5] = homeDraft[key][5];
      homeDraft[key] = entry;
      queueHomeLayout();
    };
    const getPose = key => {
      const item = homeBlocks.get(key), rect = homeBounds.get(key);
      if (!item || !rect) return;
      const entry = homeDraft[key];
      const field = homeScene.getBoundingClientRect();
      return {
        key, width: rect.width, height: rect.height,
        x: entry ? field.x + entry[0] * field.width / 1000 : rect.x + rect.width / 2,
        y: entry ? field.y + entry[1] * field.height / 1000 : rect.y + rect.height / 2,
        sx: entry?.[2] ?? 100, sy: entry?.[3] ?? entry?.[2] ?? 100
      };
    };
    const setVisible = (key, on) => {
      const prop = HOME_BLOCKS[key][2];
      const patch = {
        [prop]: prop === 'waveClock' ? (on ? (homeOriginal.waveClock === 'time' ? 'time' : theme.waveClock === 'time' ? 'time' : 'date') : 'off') :
          prop.startsWith('hide') ? !on : on
      };
      if (on && ['previous', 'next', 'play', 'like', 'dislike', 'menu', 'volume'].includes(key)) patch.hideVibeControls = false;
      if (on && ['trackName', 'trackArtist', 'timecode'].includes(key)) patch.hideVibeTrack = false;
      if (on && key === 'coverArtist') patch.vibeHideCoverWithPortrait = false;
      if (on && key === 'title' && theme.vibeTrackLayout === 'noArtist') patch.vibeTrackLayout = 'native';
      for (const k of Object.keys(patch)) if (!(k in homeOriginal)) homeOriginal[k] = theme[k];
      theme = { ...theme, ...patch };
      apply(); refresh(); syncControls(true);
    };
    for (const [key, [name, , , glyph]] of Object.entries(HOME_BLOCKS)) {
      picker.add(new Option(name, key));
      const card = document.createElement('div');
      card.className = 'widget'; card.dataset.block = key; card.draggable = true;
      card.innerHTML = '<button type="button"><b></b><span aria-hidden="true"></span></button><input type="checkbox">';
      card.querySelector('span').textContent = glyph;
      card.querySelector('b').textContent = name;
      const check = card.querySelector('input');
      check.setAttribute('aria-label', 'Показывать · ' + name);
      card.querySelector('button').onclick = () => {
        const expanded = picker.value === key && !get('adjust').hidden;
        select(key); get('adjust').hidden = expanded;
        card.querySelector('button').setAttribute('aria-expanded', String(!expanded));
      };
      check.onchange = () => { remember(); setVisible(key, check.checked); select(key); };
      card.ondragstart = e => { e.dataTransfer.setData('application/x-ymc-widget', key); e.dataTransfer.effectAllowed = 'copyMove'; };
      cards.append(card);
    }
    const dropTarget = el => {
      el.ondragover = e => { if (e.dataTransfer.types.includes('application/x-ymc-widget')) e.preventDefault(); };
      el.ondrop = e => {
        const key = e.dataTransfer.getData('application/x-ymc-widget');
        if (!Object.hasOwn(HOME_BLOCKS, key) || !homeDraft) return;
        e.preventDefault(); remember(); setVisible(key, true); select(key);
        const entry = homeDraft[key];
        setPose(key, e.clientX, e.clientY, entry?.[2] ?? 100, entry?.[3] ?? entry?.[2] ?? 100);
      };
    };
    dropTarget(area); dropTarget(frame);
    get('open').onclick = () => {
      if (!activeHero) return;
      showDialog('');
      if (!activeHero) return;
      homeDraft = decodeHomeLayout(theme.homeLayout); homeOriginal = {};
      undos.length = redos.length = 0;
      syncArrows();
      get('tools').removeAttribute('data-folded');
      get('fold').textContent = 'Свернуть'; get('fold').setAttribute('aria-expanded', 'true');
      for (const id of ['tools', 'area']) get(id).hidden = false;
      syncHomeLayoutOnOpen();
      window.addEventListener('scroll', queueHomeLayout, true);
      get('fold').focus();
    };
    function syncHomeLayoutOnOpen() {
      homeScene = activeHero;
      homeOwnsInert = !homeScene.inert;
      homeScene.inert = true;
      homeResize ??= new ResizeObserver(queueHomeLayout);
      homeResize.observe(homeScene); syncHomeLayout(activeHero);
      if (!homeBlocks.has(picker.value) && homeBlocks.size) select(homeBlocks.keys().next().value);
    }
    const finish = save => {
      const layout = homeDraft, patch = {};
      for (const key of Object.keys(homeOriginal)) patch[key] = theme[key];
      stopHomeEditor();
      if (save) update({ ...patch, homeLayout: Object.keys(layout).length ? JSON.stringify(layout) : '' });
      else { apply(); refresh(); syncControls(true); }
      syncHomeLayout(activeHero); queueHomeLayout();
      showDialog('editor', launcher); get('open').focus();
    };
    get('save').onclick = () => finish(true);
    get('cancel').onclick = () => finish(false);
    get('reset').onclick = () => { if (!Object.keys(homeDraft).length) return; remember(); homeDraft = {}; queueHomeLayout(); };
    get('one-reset').onclick = () => { if (!(picker.value in homeDraft)) return; remember(); delete homeDraft[picker.value]; queueHomeLayout(); };
    get('fold').onclick = () => {
      const folded = get('tools').toggleAttribute('data-folded');
      get('fold').textContent = folded ? 'Развернуть' : 'Свернуть';
      get('fold').setAttribute('aria-expanded', String(!folded));
    };
    picker.onchange = () => select(picker.value);
    for (const axis of ['size', 'width', 'height']) {
      const slider = get(axis);
      let editing = false;
      slider.oninput = () => {
        const pose = getPose(picker.value);
        if (!pose) return;
        if (!editing) remember();
        editing = true;
        const value = Number(slider.value);
        setPose(pose.key, pose.x, pose.y, axis === 'height' ? pose.sx : value, axis === 'width' ? pose.sy : value);
      };
      slider.onchange = () => { editing = false; };
    }
    const tilt = get('clock-tilt');
    let tilting = false;
    tilt.oninput = () => {
      if (!homeDraft) return;
      if (picker.value !== 'clock') {
        const pose=getPose(picker.value);
        if (!pose) return;
        if (!tilting) remember();
        tilting=true;
        setPose(pose.key,pose.x,pose.y,pose.sx,pose.sy);
        const entry=homeDraft[pose.key];
        entry[3] ??= entry[2]; entry[4] ??= 100; entry[5]=Number(tilt.value);
        return;
      }
      if (!tilting) {
        homeOriginal.clockTilt ??= theme.clockTilt;
        remember();
      }
      tilting = true;
      theme = {...theme,clockTilt:Number(tilt.value)};
      apply(); queueHomeLayout();
    };
    tilt.onchange = () => { tilting = false; };
    const opacity = get('opacity');
    let opacityChanging = false;
    opacity.oninput = () => {
      const pose = getPose(picker.value);
      if (!pose) return;
      if (!opacityChanging) remember();
      opacityChanging=true;
      setPose(pose.key,pose.x,pose.y,pose.sx,pose.sy);
      const entry=homeDraft[pose.key];
      entry[3] ??= entry[2]; entry[4]=Number(opacity.value);
    };
    opacity.onchange=()=>{ opacityChanging=false; };
    function beginDrag(e, key, handle) {
      const pose = getPose(key);
      if (!pose || e.button !== 0 || homeDrag) return;
      select(key); frame.focus({ preventScroll: true }); handle.setPointerCapture(e.pointerId);
      homeDrag = { ...pose, id: e.pointerId, startX: e.clientX, startY: e.clientY, resize: e.target.dataset.resize, edge: e.target.dataset.edge };
      e.preventDefault();
    }
    frame.onpointerdown = e => beginDrag(e, picker.value, frame);
    area.onpointerdown = e => {
      const hits = [...homeBounds].filter(([, r]) => e.clientX >= r.x && e.clientX <= r.x + r.width && e.clientY >= r.y && e.clientY <= r.y + r.height);
      hits.sort((a, b) => a[1].width * a[1].height - b[1].width * b[1].height);
      if (hits.length) beginDrag(e, hits[0][0], area);
    };
    frame.onpointermove = area.onpointermove = e => {
      const d = homeDrag;
      if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.startX, dy = e.clientY - d.startY;
      if (!d.changed) {
        if (!dx && !dy) return;
        remember();
        d.changed = true;
      }
      if (d.edge) {
        const horizontal = ['left','right'].includes(d.edge);
        const sign = ['left','top'].includes(d.edge) ? -1 : 1;
        const size = horizontal ? d.width : d.height, scale = horizontal ? d.sx : d.sy;
        const next = limit(scale * (1 + sign * (horizontal ? dx : dy) / size), 15, 400);
        const shift = sign * size * (next / scale - 1) / 2;
        setPose(d.key, d.x + (horizontal ? shift : 0), d.y + (horizontal ? 0 : shift), horizontal ? next : d.sx, horizontal ? d.sy : next);
      } else if (d.resize) {
        const ratio = 1 + 2 * (dx * d.width + dy * d.height) / (d.width ** 2 + d.height ** 2 || 1);
        setPose(d.key, d.x, d.y, d.sx * ratio, d.sy * ratio);
      } else setPose(d.key, d.x + dx, d.y + dy, d.sx, d.sy);
    };
    frame.onlostpointercapture = area.onlostpointercapture = () => { homeDrag = null; };
    frame.onkeydown = e => {
      const p = getPose(picker.value), step = e.shiftKey ? 10 : 1;
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (p && d) { e.preventDefault(); if (!e.repeat) remember(); setPose(p.key, p.x + d[0], p.y + d[1], p.sx, p.sy); }
    };
    window.addEventListener('keydown', e => {
      if (!homeDraft) return;
      if ((e.metaKey || e.ctrlKey) && !e.altKey && (e.code === 'KeyZ' || e.code === 'KeyY')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) (e.shiftKey || e.code === 'KeyY' ? get('redo') : get('undo')).click();
        return;
      }
      const path = e.composedPath();
      if (e.key === 'Tab') {
        const focusable = [frame, ...get('tools').querySelectorAll('button,input,select')].filter(el => !el.disabled && el.getClientRects().length);
        if (focusable.length && ((e.shiftKey && path.includes(focusable[0])) || (!e.shiftKey && path.includes(focusable.at(-1))))) {
          e.preventDefault(); e.stopImmediatePropagation(); focusable[e.shiftKey ? focusable.length - 1 : 0].focus(); return;
        }
      }
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); finish(false); return; }
      if (!path.includes(get('tools')) && !path.includes(frame)) { e.preventDefault(); e.stopImmediatePropagation(); get('fold').focus(); }
    }, true);
    for (const node of [get('tools'), frame, area]) {
      for (const type of ['keydown', 'keyup', 'click', 'dblclick', 'auxclick', 'pointerdown', 'pointerup', 'contextmenu']) {
        node.addEventListener(type, e => { e.stopPropagation(); if (type === 'contextmenu') e.preventDefault(); });
      }
    }
  }
  let theme = readTheme();
  let dynamicColors;
  let smartCovers = [];
  let smartAbort, smartRetryAt = 0, smartFailures = 0;
  let smartTitle = '', smartReady = false;
  let smartPalette;
  let smartDestination;
  let smartRequest = 0;
  let smartStatus = '';
  const coverPalettes = new Map();
  let visualBase, visualColors, visualSnapshot;
  function visualTheme() {
    if (visualBase !== theme || visualColors !== dynamicColors) {
      visualBase = theme;
      visualColors = dynamicColors;
      visualSnapshot = themeForColors(dynamicColors);
    }
    return visualSnapshot;
  }
  function themeForColors(colors) {
    const visualSnapshot = { ...theme, coverColors: Boolean(colors) };
    for (const [group, { fields }] of Object.entries(SMART_GROUPS)) {
      if (smartOn(visualSnapshot, group)) for (const field of fields) visualSnapshot[field] = colors[field];
    }
    if (smartOwnsBackdrop(theme)) {
      visualSnapshot.mode = smartGroupEnabled(theme, 'smartGradient') ? 'gradient' : 'solid';
      visualSnapshot.gradientAngle = DEFAULT.gradientAngle;
      visualSnapshot.appMediaEnabled = false;
    }
    return visualSnapshot;
  }
  const cloneTheme = value => ({ ...value, addonSheets: value.addonSheets.map(sheet => ({ ...sheet })) });
  const undoStack = [];
  const redoStack = [];
  let historyBusy = false;
  let historyWrite = Promise.resolve();
  let historyTimer;
  function queueHistorySave() {
    clearTimeout(historyTimer);
    historyTimer = setTimeout(flushHistory, 200);
  }

  function flushHistory() {
    clearTimeout(historyTimer);
    historyTimer = undefined;
    const journal = { undo: undoStack.slice(), redo: redoStack.slice(), current: snapshot() };
    historyWrite = historyWrite.then(() => localStorageRequest('backgrounds', 'readwrite',
      store => store.put(journal, 'history'))).catch(() => {});
  }

  function sameBackground(a, b) {
    return a === b || Boolean(a && b && a.name === b.name && a.size === b.size &&
      a.type === b.type && a.lastModified === b.lastModified);
  }
  let lastHistoryKey = '';
  let lastHistoryAt = 0;
  const snapshot = () => ({ settings: theme, background: vibeMedia?.file ?? null });
  const sameTheme = (a, b) => Object.keys(DEFAULT).every(key => key === 'addonSheets'
    ? a.addonSheets.length === b.addonSheets.length &&
      a.addonSheets.every((sheet, i) => sheet.name === b.addonSheets[i].name && sheet.css === b.addonSheets[i].css)
    : a[key] === b[key]);
  let compareNative = false;
  const isStyled = () => theme.enabled && !compareNative;
  let host, shadow, launcher, baseStyle, customStyle, nativeStyle, waveFilter, wideLayout;
  const addonStyles = [];
  let cover = '';
  let saveError = '';
  let persistTimer;
  const $ = id => shadow?.getElementById(id);

  const sheetCache = new WeakMap();
  function setSheet(sheet, css) {
    if (sheetCache.get(sheet) === css) return;
    sheet.textContent = css;
    sheetCache.set(sheet, css);
  }
  const paintNames = [];
  let lastPaint = [];
  let paintValues = [];
  const isPaintColor = value => /^(?:#[0-9a-f]{6}|rgba?\([\d.,\s]+\))$/i.test(value);
  function paintToken(value) {
    if (!isPaintColor(value) && !value.startsWith('url(')) return value;
    const index = paintValues.push(value) - 1;
    const name = paintNames[index] ??= '--ymc-paint-' + index;
    return `var(${name})`;
  }
  function syncPaint(style, colorOnly) {
    for (let index = 0; index < paintValues.length; index++) {
      const name = paintNames[index];
      const value = paintValues[index];
      if ((colorOnly ? lastPaint[index] : style.getPropertyValue(name)) !== value) style.setProperty(name, value);
    }
    for (let index = paintValues.length; index < lastPaint.length; index++) style.removeProperty(paintNames[index]);
    lastPaint = paintValues;
    paintValues = [];
  }
  let motionPreference;
  const reducedMotion = () => (motionPreference ??= window.matchMedia('(prefers-reduced-motion: reduce)')).matches;

  // One short OKLCH arc per distinct colour pair in this transition.
  // Shared CSS tokens and the spectrum sample the same path. Do not retain
  // a table of colours from earlier tracks.
  function paletteArcs() {
    const axes=new Map(), pairs=new Map();
    function lab(rgb) {
      if (axes.has(rgb)) return axes.get(rgb);
      const r=linearChannel[rgb>>>16], g=linearChannel[rgb>>8&255], b=linearChannel[rgb&255];
      const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b);
      const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b);
      const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
      const L=.2104542553*l+.793617785*m-.0040720468*s;
      const a=1.9779984951*l-2.428592205*m+.4505937099*s;
      const y=.0259040371*l+.7827717662*m-.808675766*s;
      const point={L,a,b:y,c:Math.hypot(a,y),h:Math.atan2(y,a)};
      axes.set(rgb,point);
      return point;
    }
    return (from,to)=>{
      const key=from*0x1000000+to;
      if (pairs.has(key)) return pairs.get(key);
      const a=lab(from), b=lab(to);
      const turn=b.h-a.h;
      const delta=Math.atan2(Math.sin(turn),Math.cos(turn));
      // Near grey there is no reliable hue. Fade to Cartesian OKLab
      // continuously so slight JPEG noise cannot cause a rainbow flash.
      const weight=Math.min(1,Math.max(0,(Math.min(a.c,b.c)-.006)/.018));
      let last, value;
      function at(t) {
        if (t<=0 || from===to) return from;
        if (t>=1) return to;
        if (t===last) return value;
        const L=a.L+(b.L-a.L)*t;
        const hue=a.h+delta*t, c=a.c+(b.c-a.c)*t;
        const x=(a.a+(b.a-a.a)*t)*(1-weight)+Math.cos(hue)*c*weight;
        const y=(a.b+(b.b-a.b)*t)*(1-weight)+Math.sin(hue)*c*weight;
        value=paletteRGB(L,x,y);
        last=t;
        return value;
      }
      pairs.set(key,at);
      return at;
    };
  }
  function paletteByte(x) {
    return Math.round(255*Math.max(0,Math.min(1,x<=.0031308 ? 12.92*x : 1.055*x**(1/2.4)-.055)));
  }
  function paletteRGB(L,a,b) {
    // When the arc leaves sRGB, reduce only chroma, keeping hue and lightness.
    const dl=.3963377774*a+.2158037573*b;
    const dm=-.1055613458*a-.0638541728*b;
    const ds=-.0894841775*a-1.291485548*b;
    let low=0, high=1, scale=1, r=L**3, g=r, blue=r;
    for (let i=0;i<10;i++) {
      const l=(L+dl*scale)**3, m=(L+dm*scale)**3, s=(L+ds*scale)**3;
      const x=4.0767416621*l-3.3077115913*m+.2309699292*s;
      const y=-1.2684380046*l+2.6097574011*m-.3413193965*s;
      const z=-.0041960863*l-.7034186147*m+1.707614701*s;
      if (Math.min(x,y,z)>=-1e-7 && Math.max(x,y,z)<=1.0000001) {
        r=x; g=y; blue=z;
        if (i===0) break;
        low=scale;
      } else high=scale;
      scale=(low+high)*.5;
    }
    return (paletteByte(r)<<16)|(paletteByte(g)<<8)|paletteByte(blue);
  }

  // Compile the end palette once. Reuse the current stylesheet while the
  // token order and contrast polarity stay compatible. Rebuild on layout
  // changes or a light/dark switch, where intermediate contrast matters.
  function palettePlan(target,arc) {
    const end=themeForColors(target), start=visualTheme();
    if (['background','panel','player','gradientEnd'].some(k=>
        (luminance(start[k])>.18)!==(luminance(end[k])>.18))) return null;
    const css=makeStyles(end,cover,portraitBackgroundColor(),paintToken);
    const values=paintValues;
    paintValues=[];
    if (css!==sheetCache.get(baseStyle) || lastPaint.length!==values.length) return null;
    const moves=[];
    const parse=v=>v.startsWith('#') ? [parseInt(v.slice(1),16),''] :
      /^rgba?\(/.test(v) ? v.slice(v.indexOf('(')+1,-1).split(',') : [];
    const pack=v=>v.length===2 ? v[0] : (v[0]<<16)|(v[1]<<8)|Number(v[2]);
    for (let i=0;i<values.length;i++) {
      const a=lastPaint[i], b=values[i];
      if (a===b) continue;
      const x=parse(a),y=parse(b);
      if (!x.length || x.length!==y.length || x[3]!==y[3]) return null;
      moves.push([i,arc(pack(x),pack(y)),x[3]]);
    }
    return {theme,cover,css,values:lastPaint.slice(),moves};
  }
  let playbackEnabled;
  function apply(colorOnly = false, duration = 0, plan, fraction) {
    const active = isStyled();
    if (!colorOnly && playbackEnabled!==active) {
      playbackEnabled=active;
      if (playbackSettings.pitch || playbackSettings.speed!==100) syncPlaybackSettings();
    }
    if (!active) stopPaletteTransition();
    const styledTheme = visualTheme();
    if (!colorOnly) samplePortraitWallpaper();
    const portraitBackground = portraitBackgroundColor();
    const root = document.documentElement;
    if (!colorOnly) root.setAttribute('data-ymc-active', active ? 'yes' : 'no');
    if (plan && active && plan.theme===theme && plan.cover===cover && plan.css===sheetCache.get(baseStyle)) {
      paintValues=plan.values.slice();
      for (const [i,at,alpha] of plan.moves) {
        const c=at(fraction);
        paintValues[i]=alpha===undefined ? hexRGB(c) : 'rgba('+(c>>>16)+','+(c>>8&255)+','+(c&255)+','+alpha+')';
      }
    } else setSheet(baseStyle, active ? makeStyles(styledTheme, cover, portraitBackground, shadow ? paintToken : literal) : '');
    if (shadow) syncPaint(root.style, colorOnly);
    if (!colorOnly) {
      const sheets = active && styledTheme.addonEnabled ? styledTheme.addonSheets : [];
      while (addonStyles.length > sheets.length) addonStyles.pop().remove();
      for (const [index, sheet] of sheets.entries()) {
        if (!addonStyles[index]) {
          const style = document.createElement('style');
          style.dataset.ymcAddon = String(index);
          customStyle.before(style);
          addonStyles.push(style);
        }
        setSheet(addonStyles[index], sheet.css);
      }
      setSheet(customStyle, active ? styledTheme.customCss : '');
    }
    if (!shadow) return;
    const nativePalette = !active || (styledTheme.addonEnabled && styledTheme.addonPalette);
    const native = nativePalette ? getComputedStyle(document.body) : null;
    const color = (token, fallback) => {
      const value = native?.getPropertyValue(token).trim();
      return value && CSS.supports('color', value) && value !== 'transparent' ? value : fallback;
    };
    const panel = color('--ym-background-color-primary-enabled-popover', styledTheme.panel);
    if (!mac) {
      root.style.setProperty('--ymc-title-bg',panel);
      root.style.setProperty('--ymc-title-fg',color('--ym-controls-color-primary-text-enabled',readableText(styledTheme.text,panel)));
    }
    host.style.setProperty('--bg', panel);
    const distinctPlayer = styledTheme.separateSurfaces || smartOn(styledTheme, 'smartPanels');
    host.style.setProperty('--player-bg', distinctPlayer && !nativePalette ? styledTheme.player : panel);
    host.style.setProperty('--fg', color('--ym-controls-color-primary-text-enabled', readableText(styledTheme.text, styledTheme.panel)));
    host.style.setProperty('--player-fg', nativePalette ? 'var(--fg)' : readableText(styledTheme.text, distinctPlayer ? styledTheme.player : styledTheme.panel));
    host.style.setProperty('--accent', color('--ym-controls-color-primary-default-enabled', styledTheme.accent));
    host.style.setProperty('--store-cta-fg', readableText(styledTheme.background, styledTheme.accent));
    host.style.setProperty('--art-end', styledTheme.gradientEnd);
    host.style.setProperty('--art-start', styledTheme.background);
    if (!colorOnly) {
      root.style.setProperty('--ymc-spectrum-height', styledTheme.spectrumHeight + 'vh');
      root.style.setProperty('--ymc-spectrum-alpha', String(styledTheme.spectrumOpacity / 100));
    }
    if (!colorOnly && active && !theme.aiTrackCards) {
      for (const controller of pendingTrackCards) controller.abort();
    }
    if (appBackdrop) {
      const mediaStyle = appBackdrop.style;
      mediaStyle.setProperty('--ymc-media-dim', rgba(styledTheme.background, styledTheme.backgroundDim));
      if (!colorOnly) {
        mediaStyle.setProperty('--ymc-media-fit', styledTheme.mediaFit);
        mediaStyle.setProperty('--ymc-media-position', `${styledTheme.mediaX}% ${styledTheme.mediaY}%`);
        mediaStyle.setProperty('--ymc-media-blur', `${styledTheme.mediaBlur}px`);
        mediaStyle.setProperty('--ymc-media-opacity', String(styledTheme.mediaOpacity / 100));
      }
    }
    paintCustomWave(styledTheme);
    syncPortraitTint(styledTheme,portraitBackground);
    if (beatPortrait && hasBeatAura(styledTheme)) syncPortraitFilter(styledTheme, portraitEffectColor(styledTheme, portraitBackground));
    // Recolour the SVG pattern once at the destination, instead of
    // invalidating every tile on every intermediate palette.
    if (theme.patternEnabled && (!colorOnly || dynamicColors===smartDestination))
      paintPattern(patternLayer, styledTheme, !colorOnly, 1, duration);
    if (previewSession?.kind === 'pattern') paintPattern($('ymc-pattern-sample'), previewVisual('pattern'), !colorOnly, .56);
    if (!colorOnly) {
      setText($('ymc-status'), compareNative ? 'Показано штатное оформление' : !active ? 'Оформление выключено'
        : theme.addonEnabled && theme.addonPalette ? 'Оформление из CSS-темы' : 'Оформление включено');
      const compare = $('ymc-compare');
      compare.disabled = !theme.enabled;
      compare.setAttribute('aria-pressed', String(compareNative));
      setText(compare, compareNative ? 'Вернуть тему' : 'Оригинал');
    }
    if (!colorOnly || activeDialog === 'editor' && editorTab === 'layout') syncPortraitPreview(portraitBackground, previewVisual('portrait'));
    if (previewSession?.kind === 'playlists') syncPlaylistPreview();
    if (spectrumSignal === 'idle') syncSpectrumAnimation(true);
  }

  function persist() {
    clearTimeout(persistTimer);
    persistTimer = undefined;
    try {
      localStorage.setItem(KEY, JSON.stringify(homeOriginal ? {...theme,...homeOriginal} : theme));
      saveError = '';
    } catch {
      saveError = 'Не удалось сохранить настройки. Экспортируйте тему или освободите место, убрав изображение.';
    }
    if (shadow) $('ymc-save-error').textContent = saveError;
  }

  function recordHistory(previous, key = '') {
    const now = Date.now();
    if (!key || key !== lastHistoryKey || now - lastHistoryAt >= 850) {
      undoStack.push(previous);
      if (undoStack.length > 60) undoStack.shift();
    }
    redoStack.length = 0;
    lastHistoryKey = key;
    lastHistoryAt = now;
    queueHistorySave();
  }

  function setTheme(value, { immediate = true, sync = true, history = true, historyKey = '', previous = snapshot() } = {}) {
    const next = sanitizeTheme(value);
    if (history && (!sameTheme(previous.settings, next) || previous.background !== snapshot().background)) {
      recordHistory(previous, historyKey);
      recap?.edit();
    }
    theme = next;
    if (!theme.smartTheme || !theme.enabled) {
      stopPaletteTransition();
      smartRequest++;
      smartAbort?.abort();
      smartAbort = undefined;
      dynamicColors = undefined;
      smartCovers = [];
      smartRetryAt = smartFailures = 0;
      smartReady = false;
      smartPalette = undefined;
      smartDestination = undefined;
      syncSmartPreview(null);
    } else if (smartPalette) {
      // A settings change already applies the entire theme below.
      const target=smartTarget(smartPalette);
      if (!smartDestination || COLORS.some(key=>smartDestination[key]!==target[key])) {
        stopPaletteTransition();
        smartDestination=dynamicColors=target;
        syncSmartPreview(target);
      }
    }
    if (!theme.enabled) compareNative = false;
    clearTimeout(persistTimer);
    if (immediate) persist();
    else persistTimer = setTimeout(persist, 220);
    // Dragging the FPS control changes only the next paint deadline. Avoid
    // rebuilding the stylesheet and synchronizing every slider on input.
    if (shadow && historyKey==='smartTransitionFps') {
      shadow.querySelector('[data-number="smartTransitionFps"]').value=theme.smartTransitionFps;
      syncHistoryButtons();
      syncSettingsTools?.();
      return;
    }
    apply();
    if (shadow) {
      syncControls(sync);
      refresh();
    }
  }

  function update(partial, options = {}) {
    setTheme({ ...theme, ...partial }, options);
  }

  async function moveHistory(from, to, message) {
    if (historyBusy || vibeBusy || libraryBusy || discordBusy) return;
    if (previewSession) {
      const previewUndo = from === undoStack;
      const source = previewUndo ? previewSession.undo : previewSession.redo;
      const destination = previewUndo ? previewSession.redo : previewSession.undo;
      if (source.length || !previewUndo || Object.keys(previewSession.patch).length) {
        if (!source.length) return;
        destination.push(previewSession.patch);
        previewSession.patch = source.pop();
        previewSession.historyKey = '';
        previewSession.visual = null;
        syncControls(true);
        syncAppearancePreview();
        return;
      }
      finishAppearancePreview();
    }
    const next = from.at(-1);
    if (!next) return;
    const current = snapshot();
    historyBusy = true;
    $('ymc-editor').inert = true;
    syncHistoryButtons();
    try {
      let inverse = current;
      if (next.library) {
        await writeLibraryChanges(next.library, 'before');
        inverse = { library: next.library.map(change => ({ ...change, before: change.after, after: change.before })) };
      } else if (Object.hasOwn(next, 'editorWidth')) {
        inverse = { editorWidth };
        editorWidth = next.editorWidth;
        saveEditorWidth();
        syncEditorWidth();
        queueGuidePosition();
      } else if (next.discord) {
        const prior = await discordBridge?.getState?.();
        if (!prior?.config) throw Error('Не удалось прочитать параметры Discord.');
        inverse = { discord: discordConfig(prior.config) };
        if (!await writeDiscord(next.discord)) throw Error('Не удалось восстановить параметры Discord.');
      } else {
        const restoreMedia = !sameBackground(next.background, current.background);
        if (restoreMedia && !await changeVibeMedia(next.background, false, { history: false, deferPaint:true })) return;
        setTheme(next.settings, { history: false });
      }
      from.pop();
      to.push(inverse);
      lastHistoryKey = '';
      persist();
      queueHistorySave();
      if (next.library) await refreshLibrary();
      notice(message);
    } catch (error) {
      notice(error.message || 'Не удалось восстановить изменение.', true);
    } finally {
      historyBusy = false;
      $('ymc-editor').inert = false;
      syncHistoryButtons();
    }
  }
  const undoTheme = () => moveHistory(undoStack, redoStack, 'Изменение отменено.');
  const redoTheme = () => moveHistory(redoStack, undoStack, 'Изменение возвращено.');

  function setWideLayout(layout) {
    if (wideLayout) {
      wideLayout.removeAttribute('data-ymc-wide');
      wideLayout.style.removeProperty('--ymc-wide-areas');
    }
    wideLayout = layout;
    if (!layout) return false;
    const areas = expandGrid(getComputedStyle(layout).gridTemplateAreas);
    if (!areas) return false;
    layout.style.setProperty('--ymc-wide-areas', areas);
    layout.setAttribute('data-ymc-wide', '');
    return true;
  }

  let checkedLayout;
  let checkedClass;
  function syncLayout(player) {
    const layout = isStyled() && theme.widePlayer && player?.matches(SELECTOR.player)
      ? player.closest(SELECTOR.layout) : null;
    const candidate = layout?.matches('[class*="NewVibe"]') ? null : layout;
    if (checkedLayout !== candidate || checkedClass !== candidate?.className) {
      checkedLayout = candidate;
      checkedClass = candidate?.className;
      setWideLayout(candidate);
    }
    return Boolean(wideLayout?.hasAttribute('data-ymc-wide'));
  }

  function download(name, content, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  async function importTheme(file, isCurrent) {
    if (file.size > 4_000_000) throw Error('Файл темы больше 4 МБ.');
    const source = JSON.parse(await file.text());
    if (!source || ![1, 2].includes(source.version) || Array.isArray(source)) {
      throw Error('Поддерживаются JSON-темы Customizer версии 1 и 2.');
    }
    if (!isCurrent()) return;
    const imported = sanitizeTheme(source);
    if ((imported.customCss.trim() || imported.addonSheets.length) &&
        !confirm('В теме есть пользовательский CSS. Он может менять интерфейс и загружать внешние ресурсы. Доверяете этому файлу?')) return;
    setTheme(imported);
    notice('Тема импортирована.');
  }

  async function importAddon(files, isCurrent) {
    const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name));
    if (sorted.length > 24 || sorted.some(file => !/\.css$/i.test(file.name)) ||
        sorted.reduce((total, file) => total + file.size, 0) > MAX_ADDON) {
      throw Error('Выберите до 24 файлов .css общим размером до 160 КБ.');
    }
    const sheets = await Promise.all(sorted.map(async file => ({ name: file.name, css: await file.text() })));
    if (!isCurrent()) return;
    if (sheets.some(sheet => !sheet.css.trim() || sheet.css.includes('\0'))) throw Error('CSS пуст или повреждён.');
    if (!confirm('CSS дополнения может менять интерфейс и загружать внешние ресурсы. Доверяете выбранным файлам?')) return;
    update({ addonSheets: sheets, addonEnabled: true });
    notice('CSS дополнения подключён.');
  }

  async function imageToDataUrl(file, maxDimension = 1600, preserveAlpha = false) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw Error('Выберите PNG, JPG или WebP.');
    if (file.size > 12_000_000) throw Error('Изображение больше 12 МБ.');
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL(preserveAlpha ? 'image/png' : 'image/jpeg', 0.72);
      if (!isDataImage(data)) throw Error('Изображение не удалось сжать до допустимого размера.');
      return data;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  let vibeMedia;
  let vibeBusy = true;
  let vibeError = '';
  let vibePlayPending = false;

  async function localStorageRequest(storeName, mode, operation) {
    const db = await new Promise((resolve, reject) => {
      const open = indexedDB.open('ymc:local-media', 3);
      open.onupgradeneeded = event => {
        for (const name of ['backgrounds', 'themes', 'files', 'lyrics']) {
          if (!open.result.objectStoreNames.contains(name)) open.result.createObjectStore(name);
        }
        if (event.oldVersion === 1) {
          const active = open.transaction.objectStore('backgrounds').get('vibe');
          active.onsuccess = () => {
            if (!active.result) return;
            const record = { id: libraryId(), file: active.result };
            open.transaction.objectStore('files').put(record, record.id);
          };
        }
      };
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const request = operation(Array.isArray(storeName) ? tx : tx.objectStore(storeName));
        tx.oncomplete = () => resolve(request?.result);
        tx.onabort = () => reject(tx.error ?? Error('Операция с локальным хранилищем прервана.'));
      });
    } finally {
      db.close();
    }
  }

  function vibeMediaStorage(mode, file) {
    // Keep the original slot so existing installs retain their background.
    return localStorageRequest('backgrounds', mode, store =>
      mode === 'readonly' ? store.get('vibe') : file ? store.put(file, 'vibe') : store.delete('vibe'));
  }

  let soundRequest, playingSound, soundTimer, soundInput, soundPhrase;
  const soundKey = sound => 'search-audio:' + sound.id;
  const searchPhrase = input => input.value.trim().toLowerCase().replace(/\s+/g, ' ');
  const normalizeTrackName = value => value.toLowerCase().replaceAll('ё', 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

  function stopLocalSound() {
    if (!playingSound) return;
    const { audio, url } = playingSound;
    playingSound = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    URL.revokeObjectURL(url);
  }

  async function playLocalSound(file) {
    const media = currentMedia();
    stopLocalSound();
    const url = URL.createObjectURL(file);
    const audio = new Audio(url);
    localSounds.add(audio);
    audio.volume = Math.min(.6, media?.volume ?? .6);
    audio.muted = media?.muted ?? false;
    playingSound = { audio, url };
    const cleanup = () => {
      if (playingSound?.audio === audio) stopLocalSound();
    };
    audio.addEventListener('ended', cleanup, { once: true });
    try {
      await audio.play();
    } catch (error) {
      cleanup();
      throw error;
    }
    audio.addEventListener('error', cleanup, { once: true });
  }

  function bundledSearchAudio(sound) {
    const asset = BUNDLED_SEARCH_AUDIO[sound.id];
    if (!asset) return null;
    const data = Uint8Array.from(atob(asset.data), character => character.charCodeAt(0));
    return new Blob([data], { type: asset.type });
  }

  function findSearchTrack(page, sound) {
    for (const row of page.querySelectorAll(SEARCH_TRACK)) {
      if (!row.getClientRects().length || row.closest('[aria-hidden="true"],[hidden]')) continue;
      const title = normalizeTrackName(row.querySelector(SELECTOR.barTitle)?.textContent || '');
      const artist = normalizeTrackName(row.querySelector(SELECTOR.barArtist)?.textContent || '');
      const accessibleName = normalizeTrackName(row.getAttribute('aria-label') || '');
      const exact = sound.titles.some(name => sound.artists.some(author =>
        (title === name && artist === author) || accessibleName === author + ' ' + name));
      if (exact) return row;
    }
    return null;
  }

  async function playNativeSearchResult(input, sound, signal) {
    if (!input.isConnected || !input.closest(SEARCH_PAGE)) return false;
    if (input === soundInput) soundPhrase = '';
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, sound.query);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const end = performance.now() + 6000;
    while (!signal.aborted && performance.now() < end) {
      const page = document.querySelector(SEARCH_PAGE);
      if (!page) return false;
      const row = findSearchTrack(page, sound);
      if (row) {
        const play = row.querySelector('button[data-test-id="PLAY_BUTTON"]:not(:disabled,[aria-disabled="true"])');
        if (play) play.click();
        else row.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 2 }));
        return true;
      }
      await new Promise(resolve => setTimeout(resolve, 160));
    }
    return false;
  }

  async function activateSearchSound(input, sound) {
    stopLocalSound();
    const request = new AbortController();
    soundRequest = request;
    try {
      const file = bundledSearchAudio(sound) || await localStorageRequest('backgrounds', 'readonly', store => store.get(soundKey(sound)))
        .catch(() => null);
      if (request.signal.aborted) return;
      if (file instanceof Blob) {
        try {
          await playLocalSound(file);
          return;
        } catch { /* Try the catalogue if this recording can also play there. */ }
      }
      if (sound.query && !request.signal.aborted) await playNativeSearchResult(input, sound, request.signal);
    } finally {
      if (soundRequest === request) soundRequest = null;
    }
  }

  function queueSearchSound(input) {
    const phrase = searchPhrase(input);
    if (input === soundInput && phrase === soundPhrase) return;
    clearTimeout(soundTimer);
    soundRequest?.abort();
    soundInput = input;
    soundPhrase = phrase;
    const sound = SEARCH_SURPRISES.get(phrase);
    if (!sound) return;
    soundTimer = setTimeout(() => {
      if (!activeDialog && !document.hidden && input.isConnected && searchPhrase(input) === phrase) {
        void activateSearchSound(input, sound);
      }
    }, 500);
  }

  const libraryId = () => [...crypto.getRandomValues(new Uint32Array(4))].join('-');
  let libraryThemes = [], libraryFiles = [], libraryBusy = false;
  let libraryGroup = 'presets', libraryThemeId = '', libraryFileId = '';
  // Presets are immutable. Normalise once, not for each selection,
  // focus change or button state update in the store.
  let builtInThemes;
  const presetLibrary = () => builtInThemes ??= Object.entries(PRESETS).map(([name, values], index) => ({
      id: 'preset-' + index, name,
      settings: sanitizeTheme({ ...BAR_LAYOUT_PROFILES[values.barLayout], navigationFill: values.panel, navigationText: values.text, ...values, name }),
      background: null,
      builtIn: true, category: PRESET_CATEGORIES[name] || 'Другие'
    }));
  const themeLibrary=()=>presetLibrary().concat(libraryThemes);

  async function refreshLibrary() {
    [libraryThemes, libraryFiles] = await Promise.all([
      localStorageRequest('themes', 'readonly', store => store.getAll()),
      localStorageRequest('files', 'readonly', store => store.getAll())
    ]);
    renderThemeStore();
  }

  const selectedTheme = () => themeLibrary().find(item => item.id === libraryThemeId);
  const selectedFile = () => libraryFiles.find(item => item.id === libraryFileId);
  function presetBadges(item) {
    const t = item.settings;
    const badges = [item.category];
    if (t.glowIntensity && item.category !== 'Неон') badges.push('неон');
    if (t.smartTheme) badges.push('по обложке');
    if (t.barSpectrum) badges.push('эквалайзер');
    if (t.likedMotion !== 'off' || (t.motionEnabled && (t.motionAura || t.motionBackground))) badges.push('анимация');
    if (t.portraitEffect !== 'off') badges.push(t.portraitEffect === 'outline' ? 'обводка' : 'аура');
    if (t.likedCustom) badges.push({ star:'звезда', diamond:'ромб', native:'сердечко' }[t.likedShape] || 'лайк');
    return badges;
  }

  function renderThemeStore() {
    const presets = presetLibrary();
    const groups = { presets, saved: libraryThemes, files: libraryFiles };
    const names = { presets: 'Пресеты', saved: 'Мои темы', files: 'Файлы' };
    for (const button of shadow.querySelectorAll('[data-store-group]')) {
      const group = button.dataset.storeGroup;
      setText(button, names[group] + ' · ' + groups[group].length);
      button.setAttribute('aria-pressed', String(group === libraryGroup));
    }
    const isFiles = libraryGroup === 'files';
    const query = normalizeSearch($('ymc-store-search').value);
    const category = $('ymc-store-category').value;
    const records = groups[libraryGroup].filter(item => {
      if (libraryGroup === 'presets' && category !== 'all' && item.category !== category) return false;
      const name = isFiles ? item.file.name : item.name;
      const terms = item.builtIn ? [name, ...presetBadges(item)].join(' ') : name;
      return normalizeSearch(terms).includes(query);
    });
    let selectedId = isFiles ? libraryFileId : libraryThemeId;
    if (!records.some(item => item.id === selectedId)) {
      selectedId = records[0]?.id || '';
      if (isFiles) libraryFileId = selectedId;
      else libraryThemeId = selectedId;
    }
    const grid = $('ymc-store-cards');
    const focused = shadow.activeElement?.dataset.storeCard;
    grid.replaceChildren(...records.map(item => {
      const tile = document.createElement('article');
      tile.className = 'store-card';
      const card = document.createElement('button');
      card.className = 'store-card-pick';
      card.type = 'button';
      card.dataset.storeCard = item.id;
      card.setAttribute('aria-pressed', String(item.id === selectedId));
      const preview = document.createElement('span');
      preview.className = 'store-preview';
      if (isFiles) {
        preview.textContent = item.file.type.startsWith('video/') ? '▶' : '▧';
      } else {
        const { accent, background, gradientEnd, likedCustom, likedShape, likedColor, glowIntensity } = item.settings;
        preview.style.background = `radial-gradient(circle at 80% 16%,${accent},transparent 47%),linear-gradient(140deg,${background},${gradientEnd})`;
        if (likedCustom) {
          preview.textContent = { star:'★', diamond:'◆', native:'♥' }[likedShape] || '♥';
          preview.style.color = likedColor;
          if (glowIntensity) preview.style.textShadow = `0 0 ${Math.round(glowIntensity / 8)}px ${likedColor}`;
        }
      }
      const title = document.createElement('strong');
      title.textContent = isFiles ? item.file.name : item.name;
      const subtitle = document.createElement('small');
      if (isFiles) subtitle.textContent = `${Math.max(.01, item.file.size / 1048576).toFixed(2)} МиБ`;
      else subtitle.textContent = item.builtIn ? presetBadges(item).join(' · ')
        : item.background ? 'Тема с фоном' : 'Сохранённая тема';
      const action = document.createElement('button');
      action.type = 'button';
      action.className = 'store-card-action';
      action.dataset.storeApply = item.id;
      action.textContent = isFiles ? 'Выбрать файл' : 'Применить';
      action.disabled = libraryBusy;
      card.append(preview, title, subtitle);
      tile.append(card, action);
      return tile;
    }));
    if (focused) [...grid.querySelectorAll('[data-store-card]')].find(card => card.dataset.storeCard === focused)?.focus({ preventScroll: true });
    $('ymc-store-empty').hidden = records.length > 0;
    $('ymc-store-empty').textContent = query ? 'По этому запросу ничего нет.' : 'Здесь появятся сохранённые элементы.';
    $('ymc-store-theme-actions').hidden = isFiles;
    $('ymc-store-file-actions').hidden = !isFiles;
    $('ymc-store-category-label').hidden = libraryGroup !== 'presets';
    syncLibraryButtons();
  }

  function selectStoreGroup(group) {
    libraryGroup = group;
    $('ymc-store-search').value = '';
    if (group === 'presets') $('ymc-store-category').value = 'all';
    if (group === 'files' && !selectedFile()) libraryFileId = libraryFiles[0]?.id ?? '';
    if (group === 'presets') libraryThemeId = presetLibrary()[0]?.id ?? '';
    if (group === 'saved' && !libraryThemes.some(item => item.id === libraryThemeId)) libraryThemeId = libraryThemes[0]?.id ?? '';
    renderThemeStore();
  }

  function syncLibraryButtons() {
    const selected = selectedTheme();
    for (const action of shadow.querySelectorAll('[data-store-apply]')) action.disabled = libraryBusy;
    for (const id of ['apply', 'export-selected', 'remove-theme']) {
      $('ymc-library-' + id).disabled = libraryBusy || !selected || (id === 'remove-theme' && selected.builtIn);
    }
    for (const id of ['use-file', 'remove-file']) {
      $('ymc-library-' + id).disabled = libraryBusy || !selectedFile();
    }
    for (const id of ['save', 'export-current', 'import', 'backup', 'restore']) $('ymc-library-' + id).disabled = libraryBusy;
  }

  async function writeLibraryChanges(changes, side) {
    await localStorageRequest(['themes', 'files'], 'readwrite', tx => {
      for (const change of changes) {
        const store = tx.objectStore(change.store);
        const value = change[side];
        if (value) store.put(value, change.id);
        else store.delete(change.id);
      }
    });
  }

  async function editLibrary(changes) {
    await writeLibraryChanges(changes, 'after');
    recordHistory({ library: changes });
    syncHistoryButtons();
    await refreshLibrary();
  }

  function newLibraryFile(file) {
    const existing = libraryFiles.find(item => item.file.name === file.name &&
      item.file.size === file.size && item.file.lastModified === file.lastModified && item.file.type === file.type);
    if (existing) return;
    return { id: libraryId(), file };
  }

  async function rememberFile(file) {
    const record = newLibraryFile(file);
    if (!record) return;
    try {
      await localStorageRequest('files', 'readwrite', store => store.put(record, record.id));
      await refreshLibrary();
    } catch {
      notice('Файл применён, но сохранить его в библиотеке не удалось.', true);
    }
  }

  const MAX_THEME_HEADER = 12 * 1024 * 1024;
  const PACKAGE_MAGIC = 'YMC1';

  function currentThemeRecord(name = theme.name) {
    return { id: libraryId(), name: name.trim().slice(0, 60) || 'Моя тема',
      settings: { ...theme }, background: vibeMedia?.file ?? null };
  }

  function exportThemePackage(record) {
    const type = 'application/octet-stream';
    const media = record.background;
    const metadata = new TextEncoder().encode(JSON.stringify({
      name: record.name, settings: record.settings,
      background: media ? { name: media.name, type: media.type, size: media.size } : null
    }));
    if (metadata.length > MAX_THEME_HEADER) throw Error('Настройки темы слишком велики для экспорта.');
    const prefix = new Uint8Array(8);
    prefix.set(new TextEncoder().encode(PACKAGE_MAGIC));
    new DataView(prefix.buffer).setUint32(4, metadata.length, true);
    const safeName = record.name.replace(/[^\p{L}\p{N} _-]/gu, '_');
    download((safeName || 'ymusic-theme') + '.ymctheme', new Blob(media ? [prefix, metadata, media] : [prefix, metadata], { type }), type);
  }

  async function readThemePackage(file) {
    if (file.size < 8 || file.size > 8 + MAX_THEME_HEADER + MAX_VIBE_MEDIA) throw Error('Недопустимый размер файла темы.');
    const prefix = await file.slice(0, 8).arrayBuffer();
    if (new TextDecoder().decode(prefix.slice(0, 4)) !== PACKAGE_MAGIC) throw Error('Выберите файл темы .ymctheme.');
    const length = new DataView(prefix).getUint32(4, true);
    if (!length || length > MAX_THEME_HEADER || 8 + length > file.size) throw Error('Повреждён заголовок темы.');
    const record = JSON.parse(await file.slice(8, 8 + length).text());
    if (!record || record.settings?.version !== 2 || typeof record.name !== 'string') throw Error('Неизвестный формат темы.');
    const payload = file.slice(8 + length);
    const metadata = record.background;
    let background = null;
    if (metadata) {
      const name = typeof metadata.name === 'string' ? metadata.name.slice(-160) : '';
      if (!name || !payload.size || payload.size !== metadata.size || payload.size > MAX_VIBE_MEDIA) {
        throw Error('Повреждён файл фона в теме.');
      }
      background = new File([payload], name, { type: typeof metadata.type === 'string' ? metadata.type : '' });
      const prepared = await prepareVibeMedia(background);
      releaseVibeMedia(prepared);
    } else if (payload.size) throw Error('Лишние данные в файле темы.');
    return { id: libraryId(), name: record.name.trim().slice(0, 60) || 'Импортированная тема',
      settings: sanitizeTheme(record.settings), background };
  }

  // Portable profile. Only explicitly supported preferences cross machines.
  // Media lives after the JSON header, so videos never become base64 strings.
  const backupKey='ymc:plugins:fckcensor';
  const backupHeaderLimit=64*1024*1024;
  const backupError=()=>Error('Архив повреждён или создан в более новой версии Customizer.');
  const backupHash=async blob=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),
    byte=>byte.toString(16).padStart(2,'0')).join('');

  function pluginPrefs(raw) {
    if (!raw) return null;
    const prefs={};
    for (const key of ['enabled','replace','restore','downloads','search','wave']) {
      if (typeof raw[key]==='boolean') prefs[key]=raw[key];
    }
    prefs.exceptions=Object.fromEntries(Object.entries(raw.exceptions || {}).filter(([id,label])=>
      /^\d{1,24}$/.test(id) && typeof label==='string' && label.length<=1024));
    return prefs;
  }

  async function exportProfile() {
    if (vibeBusy || discordBusy) throw Error('Дождитесь сохранения текущих настроек.');
    const current=currentThemeRecord();
    notice('Собираем архив настроек и тем…');
    const settings={width:editorWidth,widget:Number(localStorage.getItem('ymc-widget-width'))||0,
      offsets:[...lyricOffsets],plugin:pluginPrefs(installedPlugins.get('fckcensor')?.settings ||
        JSON.parse(localStorage.getItem(backupKey)||'null'))};
    if (discordBridge?.getState) {
      const state=await discordBridge.getState();
      if (state?.config) settings.discord=discordConfig(state.config);
    }
    const font=await localStorageRequest('backgrounds','readonly',s=>s.get('lyric-font'));
    await refreshLibrary();
    const assets=[], data=[], seen=new Map();
    async function add(file) {
      if (!file) return null;
      const hash=await backupHash(file);
      const key=JSON.stringify([file.name,file.type,file.lastModified,hash]);
      if (seen.has(key)) return seen.get(key);
      const id=assets.length;
      seen.set(key,id);
      assets.push({name:file.name,type:file.type,modified:file.lastModified,size:file.size,hash});
      data.push(file);
      return id;
    }
    const pack=async row=>({name:row.name,settings:row.settings,background:await add(row.background)});
    const profile={format:1,version,settings,assets,current:await pack(current),themes:[],files:[],font:await add(font)};
    for (const row of libraryThemes) profile.themes.push(await pack(row));
    for (const row of libraryFiles) profile.files.push(await add(row.file));
    const header=new Blob([JSON.stringify(profile)]);
    if (header.size>backupHeaderLimit) throw Error('Метаданные библиотеки превышают 64 МиБ.');
    const prefix=new Uint8Array(8);
    prefix.set(new TextEncoder().encode('YMB1'));
    new DataView(prefix.buffer).setUint32(4,header.size,true);
    const type='application/octet-stream';
    download('YMusic-Customizer-'+version+'.ymcbackup',new Blob([prefix,await backupHash(header),header,...data],{type}),type);
    notice('Архив готов. Сохранено тем — '+profile.themes.length+', файлов — '+profile.files.length+'.');
  }

  async function readProfile(file) {
    const prefix=await file.slice(0,8).arrayBuffer();
    if (new TextDecoder().decode(prefix.slice(0,4))!=='YMB1' || prefix.byteLength!==8) throw backupError();
    const size=new DataView(prefix).getUint32(4,true);
    if (!size || size>backupHeaderLimit || size+72>file.size) throw backupError();
    const header=file.slice(72,size+72);
    if (await backupHash(header)!==await file.slice(8,72).text()) throw backupError();
    const p=JSON.parse(await header.text());
    if (p?.format!==1 || !p.settings || ![p.files,p.assets,p.themes,p.settings.offsets].every(Array.isArray)) throw backupError();
    const {settings}=p;
    if (![settings.width,settings.widget].every(v=>Number.isFinite(v) && v>=0 && v<=30000)) throw backupError();
    const offsets=new Map();
    for (const pair of settings.offsets) {
      if (!Array.isArray(pair) || typeof pair[0]!=='string' || !Number.isFinite(pair[1]) || Math.abs(pair[1])>lyricOffsetLimitMs) throw backupError();
      offsets.set(pair[0],pair[1]);
    }
    const discord=settings.discord ? discordConfig(settings.discord) : null;
    if (discord && (typeof discord.discordClientId!=='string' ||
      (discord.discordRpc || discord.discordClientId) && !/^\d{15,22}$/.test(discord.discordClientId))) throw backupError();
    const assets=[];
    let cursor=72+size;
    for (const entry of p.assets) {
      if (!entry || !Number.isSafeInteger(entry.size) || entry.size<1 || entry.size>MAX_VIBE_MEDIA ||
          typeof entry.name!=='string' || !entry.name || /[\/\\\0]/.test(entry.name) ||
          typeof entry.type!=='string' || !Number.isFinite(entry.modified) || cursor+entry.size>file.size) throw backupError();
      const chunk=file.slice(cursor,cursor+entry.size);
      if (await backupHash(chunk)!==entry.hash) throw backupError();
      assets.push(new File([chunk],entry.name,{type:entry.type,lastModified:entry.modified}));
      cursor+=entry.size;
    }
    if (cursor!==file.size) throw backupError();
    const asset=id=>{
      if (!Number.isInteger(id) || !assets[id]) throw backupError();
      return assets[id];
    };
    const unpack=row=>{
      if (!row || typeof row.name!=='string' || row.settings?.version!==2) throw backupError();
      return {id:libraryId(),name:row.name.trim().slice(0,60)||'Моя тема',
        settings:sanitizeTheme(row.settings),background:row.background===null ? null : asset(row.background)};
    };
    const current=unpack(p.current), themes=p.themes.map(unpack), files=p.files.map(asset);
    const font=p.font===null ? null : asset(p.font);
    const media=new Set([...files,...themes.map(t=>t.background),current.background]);
    media.delete(null);
    if (media.size+Number(Boolean(font))!==assets.length) throw backupError();
    for (const item of media) {
      const prepared=await prepareVibeMedia(item);
      releaseVibeMedia(prepared);
    }
    const face=font ? await prepareLyricFont(font) : null;
    return {current,themes,files,font,face,offsets,discord,plugin:pluginPrefs(settings.plugin),width:settings.width,widget:settings.widget};
  }

  async function importProfile(file,isCurrent) {
    if (vibeBusy || discordBusy) throw Error('Дождитесь сохранения текущих настроек.');
    notice('Проверяем архив…');
    const p=await readProfile(file);
    const css=[p.current,...p.themes].some(row=>row.settings.customCss.trim() || row.settings.addonSheets.length);
    const warning='Применить настройки из архива? Текущие параметры будут заменены. Темы ('+p.themes.length+
      ') и файлы ('+p.files.length+') добавятся к вашим.'+
      (css?' В архиве есть CSS, который может загружать внешние ресурсы. Импортируйте только доверенные файлы.':'')+
      (p.discord?.discordRpc?' Включится показ треков в Discord.':'')+
      (p.plugin?' Настройки F_ckCensor также будут восстановлены.':'');
    if (!isCurrent() || !confirm(warning)) return notice('Импорт отменён.');
    await refreshLibrary();
    const additions=[], records=libraryThemes.slice(), files=libraryFiles.slice();
    const hashes=new WeakMap();
    function hash(item) {
      if (!hashes.has(item)) hashes.set(item,backupHash(item));
      return hashes.get(item);
    }
    async function duplicate(candidates,item) {
      for (const other of candidates) {
        if (other===item || sameBackground(other,item) && await hash(other)===await hash(item)) return true;
      }
      return false;
    }
    for (const item of p.files) {
      if (await duplicate(files.map(r=>r.file),item)) continue;
      const record={id:libraryId(),file:item};
      additions.push(['files',record]);
      files.push(record);
    }
    for (const row of p.themes) {
      if (await duplicate(records.filter(r=>r.name===row.name && sameTheme(r.settings,row.settings)).map(r=>r.background),row.background)) continue;
      additions.push(['themes',row]);
      records.push(row);
    }
    if (!isCurrent() || vibeBusy || discordBusy) return notice('Импорт отменён.');
    const {settings,background}=p.current;
    const previous=snapshot();
    const storage=new Map([[KEY,JSON.stringify(settings)],[EDITOR_WIDTH_KEY,String(p.width)],
      ['ymc-widget-width',String(p.widget)],[lyricOffsetStorage,JSON.stringify(Object.fromEntries(p.offsets))]]);
    if (p.plugin) storage.set(backupKey,JSON.stringify(p.plugin));
    if (persistTimer!==undefined) persist();
    const old=new Map([...storage.keys()].map(k=>[k,localStorage.getItem(k)]));
    let prepared,priorDiscord;
    const editor=$('ymc-editor');
    editor.inert=true;
    vibeBusy=discordBusy=true;
    syncVibeControls();
    try {
      if (background) prepared=await prepareVibeMedia(background);
      if (p.discord && discordBridge?.setConfig && discordBridge?.getState) {
        const state=await discordBridge.getState();
        if (!state?.config) throw Error('Не удалось прочитать параметры Discord.');
        priorDiscord=discordConfig(state.config);
        if (!await writeDiscord(p.discord)) throw Error('Не удалось восстановить параметры Discord.');
      }
      clearTimeout(persistTimer);
      for (const [k,v] of storage) localStorage.setItem(k,v);
      await localStorageRequest(['backgrounds','themes','files'],'readwrite',tx=>{
        try {
          const store=tx.objectStore('backgrounds');
          for (const [k,v] of [['vibe',background],['lyric-font',p.font]]) {
            if (v) store.put(v,k);
            else store.delete(k);
          }
          for (const [name,row] of additions) tx.objectStore(name).add(row,row.id);
          store.delete('before-preset');
        } catch {tx.abort();}
      });
    } catch (error) {
      releaseVibeMedia(prepared);
      for (const [k,v] of old) if (v===null) localStorage.removeItem(k); else localStorage.setItem(k,v);
      if (priorDiscord) await writeDiscord(priorDiscord);
      throw error;
    } finally { editor.inert=false; vibeBusy=discordBusy=false; syncVibeControls(); }
    themeCheckpoint=undefined;
    releaseVibeMedia(vibeMedia);
    vibeMedia=prepared;
    vibeError='';
    applyLyricFont(p.face,p.font);
    lyricOffsets.clear();
    for (const [key,value] of p.offsets) lyricOffsets.set(key,value);
    editorWidth=p.width;
    syncEditorWidth();
    $('ymc-builder-tools').style.setProperty('--widget-width',p.widget ? p.widget+'px' : '');
    const plugin=installedPlugins.get('fckcensor');
    if (p.plugin && plugin) {
      Object.assign(plugin.settings,p.plugin);
      plugin.set('enabled',plugin.settings.enabled);
    }
    compareNative=false;
    showPaletteSuggestion();
    setTheme(settings,{previous});
    syncVibeControls();
    await refreshLibrary();
    selectStoreGroup('saved');
    notice('Настройки восстановлены. Добавлено тем и файлов — '+additions.length+'.'+
      (p.discord && !priorDiscord?' Discord недоступен в этом клиенте.':''));
  }

  async function runLibrary(operation) {
    if (libraryBusy || historyBusy) return;
    libraryBusy = true;
    syncLibraryButtons();
    syncHistoryButtons();
    notice();
    try { await operation(); }
    catch (error) { notice(error.message || 'Не удалось выполнить операцию с библиотекой.', true); }
    finally {
      libraryBusy = false;
      syncLibraryButtons();
      syncHistoryButtons();
    }
  }

  let themeCheckpoint,presetFrame;
  function applyPreset(settings,previous) {
    const editor=$('ymc-editor');
    editor.setAttribute('data-applying-preset','');
    cancelAnimationFrame(presetFrame);
    presetFrame=requestAnimationFrame(()=>{
      presetFrame=requestAnimationFrame(()=>editor.removeAttribute('data-applying-preset'));
    });
    setTheme(settings,{previous});
  }
  async function applyLibraryTheme(record) {
    if (!record) return;
    const settings = sanitizeTheme(record.settings);
    if ((settings.customCss.trim() || settings.addonSheets.length) &&
        !confirm('В этой теме есть пользовательский CSS. Применить его?')) return;
    const previous = snapshot();
    if (sameTheme(settings, previous.settings) && previous.background === record.background) return;
    const checkpoint = { previous, applied: settings };
    editorBusyUntil=Math.max(editorBusyUntil,performance.now()+240);
    await localStorageRequest('backgrounds', 'readwrite', store => store.put(checkpoint,'before-preset'));
    if (!await changeVibeMedia(record.background, false, { history: false, deferPaint:true })) return;
    themeCheckpoint = checkpoint;
    applyPreset(settings,previous);
    notice('Применена тема «' + record.name + '».');
  }

  async function applyLibraryFile(file, target) {
    if (target === 'background') return changeVibeMedia(file);
    if (target === 'liked') {
      const likedImage = await imageToDataUrl(file, 128, true);
      update({ likedImage, likedCustom: true, likedShape: 'image' });
    } else {
      const barWallpaper = await imageToDataUrl(file, 800);
      update({ barWallpaper, barCustom: true });
    }
    return true;
  }

  async function prepareVibeMedia(file) {
    const type = VIBE_MEDIA_TYPES[file.name.split('.').pop().toLowerCase()];
    if (typeof type !== 'string' || !file.size || file.size > MAX_VIBE_MEDIA) {
      throw Error('Выберите PNG, JPG, WebP, GIF, MP4 или WebM размером до 100 МиБ.');
    }
    const isVideo = type.startsWith('video/');
    const element = document.createElement(isVideo ? 'video' : 'img');
    const url = URL.createObjectURL(file.type === type ? file : file.slice(0, file.size, type));
    element.dataset.ymcAppMedia = '';
    element.setAttribute('aria-hidden', 'true');
    if (isVideo) {
      element.muted = true;
      element.loop = true;
      element.playsInline = true;
      element.preload = 'auto';
    } else {
      element.alt = '';
    }
    try {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => finish(false), 12_000);
        const ready = isVideo ? 'loadeddata' : 'load';
        const loaded = () => finish(!isVideo || element.videoWidth > 0);
        const failed = () => finish(false);
        function finish(ok) {
          clearTimeout(timer);
          element.removeEventListener(ready, loaded);
          element.removeEventListener('error', failed);
          if (ok) resolve();
          else reject(Error('Этот файл не удалось открыть. Для видео попробуйте MP4 (H.264) или WebM.'));
        }
        element.addEventListener(ready, loaded);
        element.addEventListener('error', failed);
        element.src = url;
      });
      return { element, url, name: file.name, file };
    } catch (error) {
      element.removeAttribute('src');
      if (isVideo) element.load();
      URL.revokeObjectURL(url);
      throw error;
    }
  }

  function releaseVibeMedia(media) {
    if (!media) return;
    media.element.remove();
    media.element.removeAttribute('src');
    if (media.element.tagName === 'VIDEO') media.element.load();
    URL.revokeObjectURL(media.url);
  }

  function syncVibeControls() {
    const locked = smartOwnsBackdrop(theme);
    $('ymc-vibe-pick').disabled = vibeBusy || locked;
    $('ymc-vibe-clear').disabled = locked || vibeBusy || (!vibeMedia && !vibeError);
    $('ymc-vibe-status').textContent = vibeBusy ? 'Подождите…'
      : vibeError || vibeMedia?.name || 'Файл фона пока не выбран.';
    syncHistoryButtons();
  }

  async function loadVibeMedia() {
    try {
      themeCheckpoint = await localStorageRequest('backgrounds','readonly',store => store.get('before-preset'));
      const file = await vibeMediaStorage('readonly');
      if (file) vibeMedia = await prepareVibeMedia(file);
      const journal = await localStorageRequest('backgrounds', 'readonly', store => store.get('history'));
      if (!undoStack.length && journal && sameTheme(theme, sanitizeTheme(journal.current.settings)) &&
          sameBackground(file ?? null, journal.current.background)) {
        undoStack.push(...journal.undo.slice(-60));
        redoStack.push(...journal.redo.slice(-60));
      } else if (themeCheckpoint && !undoStack.length && sameTheme(theme, sanitizeTheme(themeCheckpoint.applied))) {
        undoStack.push(themeCheckpoint.previous);
      }
      showPaletteSuggestion();
    } catch {
      vibeError = 'Не удалось восстановить сохранённый фон. Выберите файл заново.';
    } finally {
      vibeBusy = false;
      syncVibeControls();
      apply();
      syncControls(false);
      refresh();
    }
  }

  async function changeVibeMedia(file, activate = true, { history = true, deferPaint=false } = {}) {
    if (vibeBusy) return false;
    if ((file ?? null) === snapshot().background && !vibeError) {
      if (file && activate && !theme.appMediaEnabled) update({ appMediaEnabled: true }, { history });
      return true;
    }
    vibeBusy = true;
    vibeError = '';
    syncVibeControls();
    let next;
    try {
      if (file) next = await prepareVibeMedia(file);
      try {
        await vibeMediaStorage('readwrite', file);
      } catch {
        throw Error('Не удалось сохранить фон. Проверьте доступное место.');
      }
      if (history) recordHistory(snapshot());
      releaseVibeMedia(vibeMedia);
      vibeMedia = next;
      showPaletteSuggestion();
      if (file && activate && !theme.appMediaEnabled) update({ appMediaEnabled: true }, { history: false });
      return true;
    } catch (error) {
      releaseVibeMedia(next);
      vibeError = error.message;
      notice(vibeError, true);
      return false;
    } finally {
      vibeBusy = false;
      syncVibeControls();
      if (!deferPaint || vibeError) {
        apply();
        syncControls(false);
        refresh();
      }
    }
  }

  let appBackdrop;
  function syncAppBackground(parent = document.body) {
    const visible = isStyled() && visualTheme().appMediaEnabled && Boolean(vibeMedia);
    if (!visible) appBackdrop.remove();
    else if (appBackdrop.parentElement !== parent) parent.prepend(appBackdrop);
    const element = vibeMedia?.element;
    if (visible && element.parentElement !== appBackdrop) appBackdrop.replaceChildren(element);
    if (element?.tagName !== 'VIDEO') return;
    if (!visible || document.hidden) element.pause();
    else if (element.paused && !vibePlayPending) {
      vibePlayPending = true;
      element.play().catch(() => {}).finally(() => { vibePlayPending = false; });
    }
  }

  const STROKE = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
  const sparkle = '<path d="M0-13Q1-1 11 0Q1 1 0 13Q-1 1-11 0Q-1-1 0-13Z"/>';
  const patternMarks = {
    fries: () => '<g transform="translate(-16,-13)">'+VKUSNO_MARK+'</g>',
    stars: i => i % 7 === 0 ? sparkle : '<circle r="3"/>',
    orbits: i => '<ellipse rx="21" ry="9" ' + STROKE + '/><circle r="' + (i % 2 ? 4.5 : 2.5) +
      '"/><circle cx="15" cy="-6" r="2.3"/>',
    ripples: i => '<circle r="6" ' + STROKE + '/><circle r="12" ' + STROKE +
      ' opacity=".72"/><circle r="19" ' + STROKE + ' opacity=".4"/>' + (i % 2 ? '<circle r="2"/>' : ''),
    snow: i => i % 4 ? '<path d="M-10 0h20M-5-8.7 5 8.7M-5 8.7 5-8.7 M-7-2l2 2-2 2m14-4-2 2 2 2" ' + STROKE + '/>' : '<circle r="2.4"/>',
    petals: i => '<path d="M0 14C-16 6-13-8-3-14Q12-12 10 0 8 8 0 14Z" ' +
      (i % 2 ? STROKE : 'opacity=".7"') + '/><path d="M0 11Q-5 3 1-7" ' + STROKE + '/>',
    bubbles: i => '<circle r="' + (i % 3 ? 12 : 17) + '" ' + STROKE +
      '/><path d="M-7-2q1-4 5-5" ' + STROKE + ' stroke-width="1.5"/><circle cx="13" cy="11" r="1.3"/>',
    notes: i => i % 2 ? '<path d="M-4 8v-19l14-4V4" ' + STROKE +
      ' stroke-width="2"/><ellipse cx="-8" cy="8" rx="5" ry="3"/><ellipse cx="6" cy="4" rx="5" ry="3"/>' :
      '<path d="M1 10v-23q6 7 11 7" ' + STROKE + ' stroke-width="2"/><ellipse cx="-4" cy="10" rx="6" ry="4"/>',
    pixels: i => '<rect x="-6" y="-6" width="12" height="12" rx="1.5"/>' +
      (i % 3 ? '<rect x="8" y="-10" width="5" height="5" rx="1"/>' : '<rect x="-14" y="8" width="6" height="6" rx="1"/>'),
    symbols: (i, glyphs) => '<text text-anchor="middle" dominant-baseline="central" font-family="system-ui,sans-serif" font-size="24">' +
      glyphs[i % glyphs.length] + '</text>'
  };
  const hexagon = x => [[x, -13], [x + 11, -6.5], [x + 11, 6.5], [x, 13], [x - 11, 6.5], [x - 11, -6.5], [x, -13]];
  const patternLines = {
    grid: (i, span) => [
      [[-span, -6], [span, -6]], [[-span * .72, 6], [span * .82, 6]], [[-5, -span * .72], [-5, span]],
      ...(i % 3 ? [[[5, -span], [5, span * .67]]] : [])
    ],
    hexagons: i => i % 3 ? [hexagon(0)] : [hexagon(-11), hexagon(11)],
    circuits: (i, span) => [[[-span, 8], [-6, 8], [4, -5], [span, -5]], ...(i % 2 ? [[[4, -5], [4, -span]]] : [])],
    constellations: i => i % 2 ? [[[-16, 4], [-7, -8], [3, -5], [11, 9], [21, 3]]] :
      [[[-13, -5], [-3, 4], [4, -7], [14, -3]], [[-3, 4], [10, 14]]],
    rain: (_i, span) => [[[-span, span], [span, -span]]],
    diamonds: () => [[[0, -14], [12, 0], [0, 14], [-12, 0], [0, -14]],
      [[-12, 0], [12, 0]], [[0, -14], [5, 0], [0, 14], [-5, 0], [0, -14]]]
  };
  const patternEffects = Object.keys(PATTERN_BEAT_EFFECTS).filter(key => !['off', 'mixed'].includes(key));

  function patternPath(lines, bend = 0) {
    return lines.map(points => 'M' + points[0].join(' ') + points.slice(1).map(([x, y], i) => {
      if (!bend) return `L${x} ${y}`;
      const [px, py] = points[i];
      const cx = (px + x) / 2 - (y - py) * bend;
      const cy = (py + y) / 2 + (x - px) * bend;
      return `Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x} ${y}`;
    }).join('')).join('');
  }

  function patternArtwork(t, width, height, scale, id, sprites) {
    let seed = t.patternSeed;
    const random = () => {
      let bits = seed = (seed + 0x6D2B79F5) >>> 0;
      bits = Math.imul(bits ^ bits >>> 15, bits | 1);
      bits ^= bits + Math.imul(bits ^ bits >>> 7, bits | 61);
      return ((bits ^ bits >>> 14) >>> 0) / 0x100000000;
    };
    const density = t.patternDensity / 100;
    const fine = ['stars', 'rain', 'snow', 'pixels'].includes(t.patternStyle);
    const size = t.patternSize * scale / 100;
    const area = width * height / size ** 2;
    const count = Math.max(2, Math.min(460, Math.round(area * (fine ? .00010 + density * .00058 : .000065 + density * .00027))));
    const clusters = Array.from({ length: 9 }, () => [random() * width, random() * height]);
    const glyphs = Array.from(t.patternSymbols.replace(/\s/gu, '') || DEFAULT.patternSymbols.replaceAll(' ', ''))
      .map(value => '&#x' + value.codePointAt(0).toString(16) + ';');
    const layers = new Map();
    for (let i = 0; i < count; i++) {
      const clustered = random() < .28;
      const center = clusters[Math.floor(random() * clusters.length)];
      const x = (clustered ? (center[0] + (random() + random() - 1) * width * .22 + width) % width : random() * width);
      const y = (clustered ? (center[1] + (random() + random() - 1) * height * .22 + height) % height : random() * height);
      const roll = Math.floor(random() * 0x10000);
      const span = 9 + Math.floor(random() * 13);
      const weight = (.42 + random() ** 1.45 * .78) * size;
      const angle = (random() - .5) * (t.patternStyle === 'rain' ? 42 : 180);
      const opacity = .28 + random() * .70;
      const accent = random() < .32;
      const motion = patternEffects[Math.floor(random() * patternEffects.length)];
      const effect = t.patternBeatEffect === 'mixed' ? motion : t.patternBeatEffect;
      const strength = .30 + random() * .70;
      random(); // Keep the layout of themes saved with the previous generator.
      const turn = (random() - .5) * 40;
      const lines = patternLines[t.patternStyle]?.(roll, span);
      const dots = lines && ['constellations', 'circuits', 'rain'].includes(t.patternStyle) ? lines[0].map(([x, y], j) =>
        `<circle cx="${x}" cy="${y}" r="${(j % 2 ? 1.3 : 2.2) * strength + .4}"/>`).join('') : '';
      const lineArt = bend => `<path d="${patternPath(lines, bend)}" ${STROKE} stroke-width="${(.9 + strength * 1.1).toFixed(2)}"/>${dots}`;
      const art = lines ? lineArt(0) : patternMarks[t.patternStyle](roll, glyphs);
      const margin = weight * 52;
      const xs = x < margin ? [width] : x > width - margin ? [-width] : [];
      const ys = y < margin ? [height] : y > height - margin ? [-height] : [];
      const add = (plane, shape, rotation = angle) => {
        if (sprites) sprites.push({index:sprites.length,plane,x,y,weight,opacity,shape,rotation,
          accented:accent || plane==='reflection'});
        if (!layers.has(plane)) layers.set(plane, []);
        const markup = layers.get(plane);
        const markId = xs.length || ys.length ? `${id}-${plane}-${i}` : '';
        markup.push(`<g ${markId ? 'id="' + markId + '"' : ''} class="ymc-pattern-mark${accent ? ' accent' : ''}" opacity="${opacity.toFixed(2)}"
          transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rotation.toFixed(1)}) scale(${weight.toFixed(3)})">${shape}</g>`);
        for (const offsetX of [0, ...xs]) for (const offsetY of [0, ...ys]) {
          if (offsetX || offsetY) markup.push(`<use href="#${markId}" x="${offsetX}" y="${offsetY}"/>`);
        }
      };
      add(effect, art);
      if (effect === 'echo') add('reflection', art);
      if (effect === 'bend') add('arc', lines ? lineArt(turn / 38 || .2) : art, lines ? angle : angle + turn);
    }
    return layers;
  }

  function patternMarkup(id, effect, marks, width, height) {
    return `<div class="ymc-pattern-plane" data-pattern-plane="${effect}">
      <svg class="ymc-pattern-inner" viewBox="0 0 ${width} ${height}" aria-hidden="true">
        <defs><pattern id="${id}" patternUnits="userSpaceOnUse" width="${width}" height="${height}">${marks.join('')}</pattern></defs>
        <rect class="ymc-pattern-ink" fill="url(#${id})" width="${width}" height="${height}"></rect>
      </svg>
    </div>`;
  }

  const HEX_HEIGHT = Math.sqrt(3) / 2;
  // Each entry describes one repeating tile, using shared vertices for every junction.
  const LINE_TILES = {
    squareGrid: [1, 1, [[0, 0, 1, 0], [0, 0, 0, 1]]],
    honeycombGrid: [3, 2 * HEX_HEIGHT, [
      [.5, -HEX_HEIGHT, 1, 0], [1, 0, .5, HEX_HEIGHT], [.5, HEX_HEIGHT, -.5, HEX_HEIGHT],
      [2, 0, 2.5, HEX_HEIGHT], [2.5, HEX_HEIGHT, 2, 2 * HEX_HEIGHT], [2, 2 * HEX_HEIGHT, 1, 2 * HEX_HEIGHT]
    ]],
    diamondGrid: [2, 2, [[0, 0, 1, 1], [1, 1, 2, 2], [0, 2, 1, 1], [1, 1, 2, 0]]],
    triangleGrid: [1, 2 * HEX_HEIGHT, [
      [0, 0, 1, 0], [0, 0, .5, HEX_HEIGHT], [1, 0, .5, HEX_HEIGHT], [.5, HEX_HEIGHT, 1.5, HEX_HEIGHT],
      [.5, HEX_HEIGHT, 0, 2 * HEX_HEIGHT], [.5, HEX_HEIGHT, 1, 2 * HEX_HEIGHT]
    ]],
    brickGrid: [2, 1.4, [[0, 0, 1, 0], [1, 0, 2, 0], [0, 0, 0, .7],
      [0, .7, 1, .7], [1, .7, 2, .7], [1, .7, 1, 1.4]]],
    diagonalGrid: [1, 1, [[0, 0, 1, 1]]],
    chevronGrid: [2, 1, [[0, 0, 1, .5], [1, .5, 2, 0]]]
  };

  function lineTile(t, id, width, height) {
    const [unitsX, unitsY, edges] = LINE_TILES[t.patternStyle];
    const size = t.patternCell;
    const tileWidth = size * unitsX, tileHeight = size * unitsY;
    const segments = [], anchors = new Map();
    const precision = number => Math.round(number * 100) / 100;
    // Include adjacent copies to keep diagonal strokes and curves continuous at tile seams.
    for (const [index, [x1, y1, x2, y2]] of edges.entries()) {
      for (const dx of [-tileWidth, 0, tileWidth]) for (const dy of [-tileHeight, 0, tileHeight]) {
        const ax = x1 * size + dx, ay = y1 * size + dy, bx = x2 * size + dx, by = y2 * size + dy;
        const margin = size * .28 + t.patternLineWidth;
        if (Math.max(ax, bx) < -margin || Math.min(ax, bx) > tileWidth + margin ||
            Math.max(ay, by) < -margin || Math.min(ay, by) > tileHeight + margin) continue;
        segments.push({
          start: `M${precision(ax)} ${precision(ay)}Q`, end: ` ${precision(bx)} ${precision(by)}`,
          midX: (ax + bx) / 2, midY: (ay + by) / 2, nx: -(by - ay), ny: bx - ax, phase: index * 1.83
        });
        for (const [x, y] of [[ax, ay], [bx, by]]) anchors.set(`${precision(x)}/${precision(y)}`, [precision(x), precision(y)]);
      }
    }
    const path = (bend = 0, phase = 0) => segments.map(edge => {
      const wave = bend * Math.cos(edge.phase + phase);
      return edge.start + precision(edge.midX + edge.nx * wave) + ' ' +
        precision(edge.midY + edge.ny * wave) + edge.end;
    }).join('');
    const radius = Math.max(1.1, t.patternLineWidth * .85) + t.patternJunctions / 55;
    const dots = t.patternJunctions ? [...anchors.values()].map(([x, y]) =>
      `<circle cx="${x}" cy="${y}" r="${radius}"/>`).join('') : '';
    const markup = `<div class="ymc-pattern-plane" data-pattern-plane="lines">
      <svg class="ymc-pattern-inner" viewBox="0 0 ${width} ${height}" aria-hidden="true">
        <defs><pattern id="${id}" patternUnits="userSpaceOnUse" width="${tileWidth}" height="${tileHeight}">
          <path class="ymc-line-stroke" d="${path()}" fill="none" stroke-width="${t.patternLineWidth}"/>
          <path class="ymc-line-echo" d="${path()}" fill="none" stroke-width="${t.patternLineWidth}" opacity="0"/>
          <g class="ymc-line-junctions" opacity="${t.patternJunctions / 100}">${dots}</g>
        </pattern></defs><rect class="ymc-pattern-ink" fill="url(#${id})" width="100%" height="100%"/>
      </svg>
    </div>`;
    return { markup, path };
  }

  function patternRules(layer) {
    return `
      ${layer} .ymc-pattern-plane { position:absolute; inset:0; pointer-events:none; }
      ${layer}[data-batched="pending"] .ymc-pattern-ink { animation-play-state:paused!important; }
      ${layer}[data-batched="ready"] .ymc-pattern-plane { display:none; }
      ${layer}[data-batched] > canvas { display:block;width:100%;height:100%;pointer-events:none; }
      ${layer}[data-batched][data-glow] > canvas {filter:drop-shadow(0 0 var(--ymc-pattern-glow) var(--ymc-pattern-accent));}
      ${layer} .ymc-pattern-inner { display:block; width:100%; height:100%; opacity:var(--ymc-pattern-alpha); }
      ${layer}[data-glow] .ymc-pattern-inner { filter:drop-shadow(0 0 var(--ymc-pattern-glow) var(--ymc-pattern-accent)); }
      ${layer} .ymc-pattern-mark { color:var(--ymc-pattern-color); fill:currentColor; }
      ${layer} .ymc-pattern-mark.accent, ${layer} [data-pattern-plane="reflection"] .ymc-pattern-mark { color:var(--ymc-pattern-accent); }
      ${layer} .ymc-line-stroke { stroke:var(--ymc-pattern-color); stroke-linecap:round; }
      ${layer} .ymc-line-echo { stroke:var(--ymc-pattern-accent); stroke-linecap:round; }
      ${layer} .ymc-line-junctions { fill:var(--ymc-pattern-accent); }
      ${layer} :is([data-pattern-plane="reflection"],[data-pattern-plane="arc"]) { opacity:0; }
      @media (prefers-reduced-motion:no-preference) {
        @keyframes ymc-pattern-travel { to { translate:var(--ymc-pattern-dx) var(--ymc-pattern-dy); } }
        @keyframes ymc-pattern-shimmer {
          0%,100% { opacity:var(--ymc-pattern-alpha); }
          50% { opacity:calc(var(--ymc-pattern-alpha) * .53); }
        }
        ${layer}:not([data-linear]):is([data-motion="drift"],[data-motion="both"]) .ymc-pattern-ink {
          animation:ymc-pattern-travel var(--ymc-pattern-period) linear infinite;
        }
        ${layer}:is([data-motion="shimmer"],[data-motion="both"]) .ymc-pattern-inner {
          animation:ymc-pattern-shimmer var(--ymc-pattern-period) ease-in-out infinite;
        }
        ${layer}[data-paused] :is(.ymc-pattern-ink,.ymc-pattern-inner) { animation-play-state:paused; }
        ${layer} .ymc-pattern-plane:not([data-pattern-plane="off"]) {
          transition:transform 60ms ease-out, opacity 60ms ease-out;
        }
      }
    `;
  }

  // A drifting SVG tile per beat effect can allocate several screens of
  // composited content per layer on HiDPI. Rasterize the small motifs once
  // and wrap their positions inside one bounded viewport instead.
  function releasePatternBatch(surface,state) {
    const b=state?.batch;
    if (!b) return;
    cancelAnimationFrame(b.frame);
    clearTimeout(b.timer);
    if (b.url) URL.revokeObjectURL(b.url);
    if (b.canvas) {
      b.canvas.remove();
      b.canvas.width=b.canvas.height=0;
    }
    if (b.sheet) b.sheet.width=b.sheet.height=0;
    state.batch=null;
    surface.removeAttribute('data-batched');
  }

  function drawPatternBatch(b,now) {
    const {ctx,sheet,marks,cell,cols,width,height,theme:t}=b;
    const phase=b.elapsed/(t.patternPeriod*1000)%1;
    const drift=t.patternMotion==='both' || t.patternMotion==='drift';
    const [dx,dy]=PATTERN_DIRECTIONS[t.patternDirection];
    const left=width*(1+t.patternX/100+(drift ? phase*dx : 0));
    const top=height*(1+t.patternY/100+(drift ? phase*dy : 0));
    const shimmer=t.patternMotion==='both' || t.patternMotion==='shimmer';
    const alpha=t.patternOpacity/100*(shimmer ? .765+.235*Math.cos(phase*Math.PI*2) : 1);
    const beat=b.beat || 0, arc=Math.min(1,beat*1.4);
    ctx.clearRect(0,0,width,height);
    for (const mark of marks) {
      const {plane,index}=mark;
      const opacity=plane==='reflection' ? Math.min(.68,beat*.72) : plane==='arc' ? arc : plane==='bend' ? 1-arc : 1;
      if (!opacity) continue;
      const sx=plane==='pulse' ? 1+beat*.045 : plane==='reflection' ? 1+beat*.068 : 1;
      const sy=plane==='pulse' ? 1+beat*.027 : sx;
      const x=((mark.x+left)%width-width/2)*sx+width/2+(plane==='shake' ? beat*Math.sin(now*.046)*9 : 0);
      const y=((mark.y+top)%height-height/2)*sy+height/2+(plane==='shake' ? beat*Math.cos(now*.057)*6 : 0);
      const side=mark.weight*b.span;
      const w=side*sx, h=side*sy;
      const u=(index%cols)*cell, v=Math.floor(index/cols)*cell;
      ctx.globalAlpha=alpha*opacity*mark.opacity;
      // Only draw neighbours when the mark straddles the wrap seam.
      for (let px=x-(x+w/2>width ? width*sx : 0);px-w/2<width;px+=width*sx) {
        for (let py=y-(y+h/2>height ? height*sy : 0);py-h/2<height;py+=height*sy) {
          ctx.drawImage(sheet,u,v,cell,cell,px-w/2,py-h/2,w,h);
        }
      }
    }
  }

  function animatePatternBatch(b) {
    if (!b?.sheet || b.frame!==undefined || document.hidden || scrolling || !patternLayer.isConnected) return;
    const tick=now=>{
      b.frame=undefined;
      if (document.hidden || scrolling || !patternLayer.isConnected) { b.last=0; return; }
      const elapsed=now-b.last;
      if (!b.last || elapsed>=(secondary ? 64 : now<editorBusyUntil || paletteFrame!==undefined ? 48 : 31)) {
        b.elapsed+=b.last ? Math.min(100,elapsed) : 0;
        b.last=now;
        drawPatternBatch(b,now);
        b.paintedBeat=b.beat;
      }
      if (b.theme.patternMotion!=='still' || b.beat!==b.paintedBeat) b.frame=requestAnimationFrame(tick);
    };
    b.frame=requestAnimationFrame(tick);
  }

  function syncPatternBatch(surface,state) {
    if (surface!==patternLayer || !surface.isConnected || !state?.marks?.length) return;
    const t=state.theme;
    const color=surface.style.getPropertyValue('--ymc-pattern-color');
    const accent=surface.style.getPropertyValue('--ymc-pattern-accent');
    if (!color || !accent) return;
    const key=[state.key,color,accent].join('/');
    if (state.batch?.key===key) {
      state.batch.theme=t;
      return animatePatternBatch(state.batch);
    }
    // Geometry changes release the batch in sizePattern. A colour change
    // can reuse both buffers and the animation clock without showing SVG
    // planes between tracks, even if an earlier recolour is still decoding.
    const b=state.batch ??= {marks:state.marks,width:state.width,height:state.height,
      beat:state.beat,elapsed:0,last:0,generation:0};
    b.theme=t;
    b.key=key;
    const generation=++b.generation;
    clearTimeout(b.timer);
    if (b.url) URL.revokeObjectURL(b.url);
    b.url=null;
    if (!b.canvas) surface.setAttribute('data-batched','pending');
    // Keep the static SVG visible until the rasterized artwork is ready.
    b.timer=setTimeout(()=>{
      if (state.batch!==b || !surface.isConnected) return;
      const count=b.marks.length;
      const cols=b.cols=Math.ceil(Math.sqrt(count));
      const span=b.span=t.patternStyle==='stars' ? 32 : 72;
      const cell=b.cell=Math.min(96,Math.floor(1536/cols),Math.ceil(span*Math.min(devicePixelRatio||1,2)));
      const size=cols*cell;
      const parts=b.marks.map(({shape,rotation,accented,index})=>{
        const ink=accented ? accent : color;
        const x=(index%cols+.5)*cell,y=(Math.floor(index/cols)+.5)*cell;
        return '<g fill="'+ink+'" color="'+ink+'" transform="translate('+x+' '+y+') scale('+(cell/span)+') rotate('+rotation+')">'+shape+'</g>';
      });
      const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'">'+parts.join('')+'</svg>';
      const image=new Image();
      const current=()=>state.batch===b && generation===b.generation;
      const fail=()=>{if (current()) releasePatternBatch(surface,state);};
      image.onerror=fail;
      image.onload=()=>{
        if (!current()) return;
        URL.revokeObjectURL(b.url);
        b.url=null;
        if (!surface.isConnected) return fail();
        try {
          const sheet=b.sheet ??= document.createElement('canvas');
          if (sheet.width!==size || sheet.height!==size) sheet.width=sheet.height=size;
          const draw=sheet.getContext('2d');
          draw.clearRect(0,0,size,size);
          draw.drawImage(image,0,0);
          if (!b.canvas) {
            const canvas=b.canvas=document.createElement('canvas');
            const ratio=Math.min(devicePixelRatio||1,1.5,Math.sqrt(1800000/(b.width*b.height)));
            canvas.width=Math.max(1,Math.round(b.width*ratio));
            canvas.height=Math.max(1,Math.round(b.height*ratio));
            b.ctx=canvas.getContext('2d');
            b.ctx.scale(canvas.width/b.width,canvas.height/b.height);
            surface.append(canvas);
            surface.setAttribute('data-batched','ready');
          }
          drawPatternBatch(b,performance.now());
          animatePatternBatch(b);
        } catch { fail(); }
      };
      image.src=b.url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
    },60);
  }

  let patternLayer, patternObserver;
  const patternStates = new WeakMap();
  const patternVisible = () => isStyled() && theme.patternEnabled && theme.patternOpacity > 0;

  function sizePattern(surface, state) {
    if (!state?.theme) return;
    const { theme: t, scale } = state;
    const { clientWidth: width, clientHeight: height } = surface;
    if (!width || !height) return;
    const linear = isLinePattern(t.patternStyle);
    const drift=!linear && !reducedMotion() && (t.patternMotion==='both' || t.patternMotion==='drift');
    const batch=surface===patternLayer && !linear && !reducedMotion() && (drift || t.patternBeatEffect==='mixed');
    const key = (linear ? [width, height, t.patternStyle, t.patternCell, t.patternLineWidth, t.patternJunctions, t.patternBeatEffect] :
      [width, height, t.patternStyle, t.patternSeed, t.patternDensity, t.patternSymbols, t.patternSize, t.patternBeatEffect, batch]).join('/');
    if (key !== state.key) {
      releasePatternBatch(surface,state);
      state.key = key;
      state.width=width;
      state.height=height;
      state.marks=batch ? [] : null;
      const id = surface.dataset.patternId;
      const tile = linear ? lineTile(t, id + '-lines', width, height) : null;
      surface.toggleAttribute('data-linear', linear);
      surface.innerHTML = tile?.markup || [...patternArtwork(t, width, height, scale, id,state.marks)].map(([effect, marks]) =>
        patternMarkup(id + '-' + effect, effect, marks, width, height)).join('');
      state.line = tile && { path: tile.path, stroke: surface.querySelector('.ymc-line-stroke'),
        echo: surface.querySelector('.ymc-line-echo') };
      state.planes = Object.fromEntries([...surface.children].map(plane => [plane.dataset.patternPlane, plane.style]));
      state.tiles = [...surface.querySelectorAll('pattern')];
      state.beat = 0;
    }
    const [dx, dy] = PATTERN_DIRECTIONS[t.patternDirection];
    for (const tile of state.tiles) {
      // SVG fallback and small settings preview only need one extra
      // repeat on the entering side of a moving axis.
      if (!linear) {
        const rect=tile.parentElement.nextElementSibling;
        rect.setAttribute('x',drift && dx>0 ? -width : 0);
        rect.setAttribute('y',drift && dy>0 ? -height : 0);
        rect.setAttribute('width',drift && dx ? 2*width : width);
        rect.setAttribute('height',drift && dy ? 2*height : height);
      }
      tile.setAttribute('x', Math.round((linear ? Number(tile.getAttribute('width')) : width) * t.patternX / 100));
      tile.setAttribute('y', Math.round((linear ? Number(tile.getAttribute('height')) : height) * t.patternY / 100));
    }
    surface.style.setProperty('--ymc-pattern-dx', dx * width + 'px');
    surface.style.setProperty('--ymc-pattern-dy', dy * height + 'px');
    syncPatternBatch(surface,state);
  }

  function paintPattern(surface, t, geometry, scale = 1, duration = 0) {
    const style = surface.style;
    if (geometry) {
      let state = patternStates.get(surface);
      if (!state) {
        state = { scale };
        patternStates.set(surface, state);
        patternObserver ||= new ResizeObserver(entries => {
          for (const { target } of entries) sizePattern(target, patternStates.get(target));
        });
        patternObserver.observe(surface);
      }
      state.theme = t;
      surface.dataset.motion = t.patternMotion;
      surface.toggleAttribute('data-glow', t.patternGlow > 0);
      style.setProperty('--ymc-pattern-period', t.patternPeriod + 's');
      style.setProperty('--ymc-pattern-glow', t.patternGlow + 'px');
      style.setProperty('--ymc-pattern-alpha', String(t.patternOpacity / 100));
      sizePattern(surface, state);
    }
    const color = t.patternPalette === 'custom' ? t.patternPrimary : mixHex(t.accent, t.text, .43);
    const accent = t.patternPalette === 'custom' ? t.patternSecondary : t.accent;
    const state = patternStates.get(surface);
    clearTimeout(state?.colorTimer);
    state?.colorFade?.cancel();
    const previousColor = style.getPropertyValue('--ymc-pattern-color');
    const previousAccent = style.getPropertyValue('--ymc-pattern-accent');
    if (previousColor === color && previousAccent === accent) return;
    const setColors = () => {
      style.setProperty('--ymc-pattern-color', color);
      style.setProperty('--ymc-pattern-accent', accent);
      syncPatternBatch(surface,state);
    };
    if (duration && state && surface.isConnected && previousColor) {
      const time = Math.min(460, duration);
      // Fade the cached pattern once; animating its inherited fill rerasterizes every mark.
      state.colorFade = surface.animate([{ opacity: 1 }, { opacity: .15, offset: .46 }, { opacity: 1 }],
        { duration: time, easing: 'ease-in-out' });
      state.colorTimer = setTimeout(setColors, time * .46);
    } else setColors();
  }

  function paintPatternBeat(surface, level, now = 0) {
    const state = patternStates.get(surface);
    if (!state?.planes || !level && !state.beat) return;
    if (level && now - (state.paintedAt ?? -Infinity) < (state.line ? 48 : 31)) return;
    const beat = Math.round(Math.min(2, level) * 32) / 32;
    if (state.batch) {
      if (state.beat!==beat) {
        state.beat=state.batch.beat=beat;
        state.paintedAt=now;
        animatePatternBatch(state.batch);
      }
      return;
    }
    if (state.line) {
      const effect = state.theme.patternBeatEffect;
      const vibrates = effect === 'shake' || effect === 'mixed';
      if (beat === state.beat && (!vibrates || !beat)) return;
      state.paintedAt = now;
      state.beat = beat;
      const { path, stroke, echo } = state.line;
      const bend = Math.min(.30, beat * .22);
      if (effect === 'pulse') {
        stroke.style.strokeWidth = beat ? state.theme.patternLineWidth * (1 + beat * .55) + 'px' : '';
      } else {
        stroke.setAttribute('d', path(bend, vibrates ? now * .012 : 0));
      }
      if (effect === 'echo' || effect === 'mixed') {
        echo.setAttribute('d', path(-bend * .7, vibrates ? now * .012 : 0));
        echo.style.opacity = String(Math.min(.6, beat * .5));
      }
      return;
    }
    const { pulse, shake, reflection, bend, arc } = state.planes;
    if (beat === state.beat && (!shake || !beat)) return;
    state.paintedAt = now;
    state.beat = beat;
    if (pulse) pulse.transform = beat ? `scale(${1 + beat * .045},${1 + beat * .027})` : '';
    if (shake) shake.transform = beat ? `translate3d(${(beat * Math.sin(now * .046) * 9).toFixed(1)}px,${(beat * Math.cos(now * .057) * 6).toFixed(1)}px,0)` : '';
    if (reflection) {
      reflection.transform = beat ? `scale(${1 + beat * .068})` : '';
      reflection.opacity = beat ? String(Math.min(.68, beat * .72)) : '';
    }
    if (arc) {
      const share = Math.min(1, beat * 1.4);
      bend.opacity = beat ? String(1 - share) : '';
      arc.opacity = beat ? String(share) : '';
    }
  }

  function syncPatternMount(fullscreen, stage) {
    if ((fullscreen && !stage) || !patternVisible() || (!stage && theme.patternScope === 'wave' && !activeHero)) {
      if (patternLayer.isConnected || patternLayer.childElementCount) {
        const state=patternStates.get(patternLayer);
        releasePatternBatch(patternLayer,state);
        clearTimeout(state?.colorTimer);
        state?.colorFade?.cancel();
        patternObserver?.unobserve(patternLayer);
        patternStates.delete(patternLayer);
        patternLayer.replaceChildren();
        patternLayer.remove();
      }
      return;
    }
    const wasMounted = patternLayer.isConnected;
    const parent = stage || document.body;
    if (appBackdrop.parentElement === parent) {
      if (appBackdrop.nextElementSibling !== patternLayer) appBackdrop.after(patternLayer);
    } else if (patternLayer.parentElement !== parent) parent.prepend(patternLayer);
    if (!wasMounted) paintPattern(patternLayer, visualTheme(), true);
    patternLayer.toggleAttribute('data-paused', document.hidden || scrolling);
  }

  const wrapHue = hue => (hue + 360) % 360;
  const hueDistance = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

  function hueOf(red, green, blue) {
    const r = red / 255, g = green / 255, b = blue / 255;
    const high = Math.max(r, g, b), low = Math.min(r, g, b);
    const chroma = high - low, light = (high + low) / 2;
    if (!chroma) return { hue: 0, saturation: 0, chroma, light };
    const hue = high === r ? (g - b) / chroma : high === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
    return { hue: wrapHue(hue * 60), saturation: chroma / (1 - Math.abs(2 * light - 1)), chroma, light };
  }

  function coverTone(color, saturation, light) {
    const s = Math.min(.99, saturation * (.60 + color.saturation * .45));
    const l = Math.max(.025, Math.min(.965, light));
    const a = s * Math.min(l, 1 - l);
    const channel = shift => {
      const k = (shift + color.hue / 30) % 12;
      return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
    };
    return ('#' + [0, 8, 4].map(channel).join('')).toUpperCase();
  }

  function extractCoverColors(pixels, width, height) {
    // Surface votes describe the frame. Accent votes describe visible ink and
    // retain its location so that a small printed mark can beat scattered noise.
    const bands = 36, grid = 6;
    const bins = Array.from({ length: bands + 1 }, () => ({
      frame: 0, surfaceArea: 0, red: 0, green: 0, blue: 0, light: 0,
      ink: 0, inkRed: 0, inkGreen: 0, inkBlue: 0, area: 0, top: 0, aboveFooter: 0
    }));
    const neutral = bins[bands];
    const lights = new Float64Array(64);
    const cellSizes = new Uint32Array(grid * grid);
    const inkCells = new Uint32Array(bands * cellSizes.length);
    let count = 0, frameTotal = 0, topCount = 0, bottomCount = 0;
    let lightSum = 0, squared = 0, bottomSum = 0, paper = 0;
    let upperFrame = 0, paleFrame = 0, shadow = 0, paperLight = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 140) continue;
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      const x = (i / 4 % width + .5) / width, y = (Math.floor(i / (4 * width)) + .5) / height;
      const cell = Math.floor(y * grid) * grid + Math.floor(x * grid);
      const level = (.2126 * r + .7152 * g + .0722 * b) / 255;
      const { hue, chroma, saturation } = hueOf(r, g, b);
      const band = Math.round(hue / 10) % bands;
      const frame = Math.min(x, y, 1 - x, 1 - y) < .16 ? 1.65 : 1;
      const surface = chroma < .042 + .08 * (2 * level - 1) ** 2 ? neutral : bins[band];
      surface.frame += frame;
      surface.surfaceArea++;
      surface.red += frame * r;
      surface.green += frame * g;
      surface.blue += frame * b;
      surface.light += frame * level;
      frameTotal += frame;
      lights[Math.min(63, Math.floor(level * 64))] += frame;
      const pale = level >= .72 && chroma < .13;
      if (pale) { paper += frame; paperLight += level * frame; }
      if (surface === neutral && level < .23) shadow += frame;
      if (y < .60 && Math.min(x, 1 - x, y) < .16) {
        upperFrame += frame;
        if (pale) paleFrame += frame;
      }
      count++;
      lightSum += level;
      squared += level * level;
      if (y > .65) { bottomSum += level; bottomCount++; }
      const topCenter = y < .34 && x > .30 && x < .70;
      if (topCenter) topCount++;
      cellSizes[cell]++;
      if (chroma < .06 + .08 * (2 * level - 1) ** 2) continue;
      const bin = bins[band];
      const weight = chroma * (.5 + saturation) * (.5 + chroma);
      bin.ink += weight;
      bin.inkRed += r * weight;
      bin.inkGreen += g * weight;
      bin.inkBlue += b * weight;
      bin.area++;
      inkCells[band * cellSizes.length + cell]++;
      if (topCenter) bin.top++;
      if (y < .91) bin.aboveFooter++;
    }
    if (!count) return null;
    const field = [], inks = [];
    for (let i = 0; i < bands; i++) {
      const current = bins[i];
      if (!current.frame && !current.ink) continue;
      const left = (i + bands - 1) % bands, right = (i + 1) % bands;
      const sum = key => bins[left][key] + current[key] + bins[right][key];
      const frame = sum('frame');
      if (current.frame) {
        field.push({ ...hueOf(sum('red') / frame, sum('green') / frame, sum('blue') / frame),
          share: frame / frameTotal, coverage: sum('surfaceArea') / count, level: sum('light') / frame });
      }
      const area = sum('area');
      if (!current.ink || area < Math.max(2, count * .004)) continue;
      let density = 0;
      for (let j = 0; j < cellSizes.length; j++) {
        const hits = inkCells[left * cellSizes.length + j] + inkCells[i * cellSizes.length + j]
          + inkCells[right * cellSizes.length + j];
        if (hits >= Math.max(2, count * .002)) density = Math.max(density, hits / cellSizes[j]);
      }
      const ink = sum('ink');
      const color = hueOf(sum('inkRed') / ink, sum('inkGreen') / ink, sum('inkBlue') / ink);
      const share = area / count, top = sum('top') / (topCount || 1);
      if (share < .08 && (density < .17 || !sum('aboveFooter'))) continue;
      // A concentrated burst of color (lettering, a stripe, a seal) can carry
      // the identity of an otherwise neutral cover. Coverage quickly saturates.
      const score = color.chroma * (.50 + .50 * color.saturation)
        * (.48 + .52 * Math.sqrt(Math.min(1, share / .18))) * (.60 + .40 * density);
      inks.push({ ...color, share, score, top });
    }
    field.sort((a, b) => b.share - a.share);
    const leading = field[0];
    const neutralShare = neutral.frame / frameTotal;
    const paperFrame = paper / frameTotal >= .24 && paleFrame >= upperFrame * .54 && upperFrame > 0;
    const neutralBackdrop = !leading || neutralShare >= .58 || leading.share < .17
      || paperFrame || shadow / frameTotal > .52;
    const backdrop = neutralBackdrop ? undefined : leading;
    const backdropEnd = backdrop && field.find(color => color.coverage >= Math.max(.19, backdrop.coverage * .60)
      && hueDistance(color.hue, backdrop.hue) >= 42);
    // Give a distinct color some extra weight when it sits on a large uniform field.
    for (const ink of inks) {
      if (backdrop) {
        ink.score *= 1 + .65 * backdrop.share * Math.min(1, hueDistance(ink.hue, backdrop.hue) / 60);
      }
    }
    inks.sort((a, b) => b.score - a.score);
    const colors = [];
    for (const ink of inks) {
      if (colors.every(other => hueDistance(other.hue, ink.hue) >= 24)) colors.push(ink);
      if (colors.length === 5) break;
    }
    if (!colors.length && backdrop) colors.push(backdrop);
    const strongest = inks[0];
    const vivid = inks.find(ink => ink.chroma > Math.max(.32, strongest.chroma * 1.22) && ink.score >= strongest.score * .56
      && hueDistance(ink.hue, strongest.hue) >= 16) || strongest;
    const top = inks.find(ink => ink.top >= .32 && ink.share >= .08 && ink.chroma >= vivid.chroma * .76
      && ink.score >= vivid.score * .67 && (vivid === strongest || hueDistance(ink.hue, vivid.hue) < 16));
    const mean = lightSum / count;
    const neutralMean = neutral.frame ? (neutral.red + neutral.green + neutral.blue) / (3 * neutral.frame) : 0;
    const neutralBias = [neutral.red, neutral.green, neutral.blue].map(sum =>
      neutral.frame ? Math.max(-4, Math.min(4, (sum / neutral.frame - neutralMean) * .32)) : 0);
    let cumulative = 0, median = 0;
    for (; median < 63; median++) {
      cumulative += lights[median];
      if (cumulative >= frameTotal * .5) break;
    }
    const backdropLight = neutralBackdrop && neutral.frame ? neutral.light / neutral.frame : backdrop?.level ?? mean;
    const frameMedian = (median + .5) / 64;
    const fieldLight = paperFrame || paper / frameTotal >= .45 ? .82 * paperLight / paper + .18 * frameMedian
      : .62 * frameMedian + .38 * backdropLight;
    const brightBackdrop = paperFrame || paper / frameTotal >= .45 || fieldLight >= .59;
    return {
      colors, achromatic: !colors.length, neutralBackdrop, brightBackdrop, neutralBias, backdrop, backdropEnd,
      backdropLight, fieldLight, top, vivid, mean, bottomLight: bottomCount ? bottomSum / bottomCount : mean,
      detail: Math.sqrt(Math.max(0, squared / count - mean * mean))
    };
  }

  // Each style sets independent surface, accent, text and spectrum tones.
  const PALETTE_RECIPES = {
    balanced: { surface: .17, depth: .13, highlight: .48, saturation: .72, accent: .63, vivid: .86, text: .86, spectrum: .64 },
    calm: { surface: .24, depth: .09, saturation: .36, accent: .75, vivid: .51, text: .92, spectrum: .73 },
    contrast: { surface: .08, depth: .13, highlight: .56, saturation: .62, accent: .71, vivid: .94, text: .89, spectrum: .71 },
    dark: { surface: .075, depth: .065, saturation: .75, accent: .56, vivid: .72, text: .81, spectrum: .56 },
    light: { surface: .965, depth: -.067, saturation: .60, accent: .42, vivid: .83, text: .16, spectrum: .38 },
    neon: { surface: .105, depth: .17, highlight: .59, saturation: .91, accent: .64, vivid: .99, text: .84, spectrum: .65 }
  };

  const NEUTRAL_SURFACES = {
    balanced: { bright: [.955, -.06], dim: [.16, .13] },
    calm: { bright: [.962, -.045], dim: [.23, .11] },
    contrast: { bright: [.946, -.09], dim: [.075, .11] },
    dark: { bright: [.16, .09], dim: [.065, .08] },
    light: { bright: [.965, -.045], dim: [.95, -.06] },
    neon: { bright: [.14, .16], dim: [.10, .13] }
  };

  function neutralTone(bias, light) {
    const gray = 255 * Math.max(.025, Math.min(.965, light));
    return '#' + bias.map(offset => Math.max(0, Math.min(255, Math.round(gray + offset)))
      .toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  function coverGradient(color, recipe, baseLight) {
    if (!recipe.highlight) return coverTone(color, recipe.saturation, baseLight);
    const prominence = Math.max(0, Math.min(1, (color.chroma - .16) / .38));
    const strength = recipe.saturation + (Math.max(recipe.saturation, color.saturation) - recipe.saturation) * prominence;
    let low = .025;
    let high = baseLight + (Math.max(recipe.highlight, Math.min(color.light, .65)) - baseLight) * prominence;
    let highlight = coverTone(color, strength, high);
    const maximumLuminance = .158;
    if (luminance(highlight) <= maximumLuminance) return highlight;
    // Leave room for tinted text to meet contrast without becoming white.
    highlight = coverTone(color, strength, low);
    for (let step = 0; step < 9; step++) {
      const middle = (low + high) / 2;
      const candidate = coverTone(color, strength, middle);
      if (luminance(candidate) <= maximumLuminance) {
        highlight = candidate;
        low = middle;
      } else high = middle;
    }
    return highlight;
  }

  function coverAccentTone(color, light, vivid, lightSurface) {
    const prominence = Math.max(color.chroma, color.saturation * .85);
    const boost = Math.max(0, Math.min(1, (prominence - .18) / .36));
    const saturation = Math.min(.98, color.saturation + boost * .44 * vivid);
    const sourceLight = Math.max(.46, Math.min(.76, color.light));
    const brightness = lightSurface ? light : light + (sourceLight - light) * .72;
    return coverTone(color, saturation / (.60 + color.saturation * .45), brightness);
  }

  function spectrumTones(color) {
    return {
      spectrumStart: mixHex(color, '#000000', .25),
      spectrumMid: color,
      spectrumEnd: mixHex(color, '#FFFFFF', .17)
    };
  }

  function paletteFromSample(sample, style) {
    const recipe = PALETTE_RECIPES[style] || PALETTE_RECIPES.balanced;
    const { saturation, vivid } = recipe;
    const achromatic = sample.achromatic || !sample.colors.length;
    const neutralBackdrop = achromatic || sample.neutralBackdrop || !sample.backdrop;
    const neutralRecipe = NEUTRAL_SURFACES[style] || NEUTRAL_SURFACES.balanced;
    const automatic = style === 'balanced' || style === 'calm' || style === 'contrast';
    const lightSurface = style === 'light' || automatic && sample.brightBackdrop;
    const [base, recipeDepth] = neutralBackdrop || lightSurface
      ? neutralRecipe[lightSurface ? 'bright' : 'dim'] : [recipe.surface, recipe.depth];
    // Map the image's exposure into a readable UI range, keeping a black sleeve,
    // a mid-grey photograph and bright paper at different depths.
    const exposure = sample.fieldLight;
    let surface = base;
    if (automatic) {
      surface = lightSurface ? base - .55 * Math.max(0, .90 - exposure)
        : Math.max(.030, Math.min(.32, base - .12 + exposure * .36));
    }
    const depth = neutralBackdrop && automatic && !lightSurface ? recipeDepth * (.46 + Math.min(.95, sample.detail * 2.8)) : recipeDepth;
    const dominant = sample.colors[0];
    const feature = sample.top || sample.vivid || dominant;
    const alternate = !achromatic && sample.colors.find(color => hueDistance(color.hue, feature.hue) >= 22);
    const backdrop = sample.backdrop;
    const backdropEnd = sample.backdropEnd || backdrop;
    const secondary = alternate || feature;
    const neutral = light => neutralTone(sample.neutralBias, light);
    const tone = (color, light, strength = saturation) => achromatic ? neutral(light) : coverTone(color, strength, light);
    const safeSurface = color => lightSurface || luminance(color) <= .158 ? color : tintedInk(color, ['#FFFFFF'], 5.05);
    const surfaceTone = (color, light) => safeSurface(neutralBackdrop ? neutral(light) :
      tone(color, light, Math.min(saturation, color.saturation * (lightSurface ? .92 : 1.2))));
    const background = surfaceTone(backdrop, surface);
    const gradientEnd = neutralBackdrop || lightSurface ? surfaceTone(backdropEnd, surface + depth)
      : safeSurface(coverGradient(backdropEnd, { ...recipe, saturation: Math.min(saturation, backdropEnd.saturation * 1.28) }, surface + depth));
    const panel = surfaceTone(backdrop, surface + depth * .5);
    const accentLight = lightSurface ? Math.min(recipe.accent, .44) : recipe.accent;
    const textLight = lightSurface ? Math.min(recipe.text, .16) : recipe.text;
    const spectrumLight = lightSurface ? Math.min(recipe.spectrum, .40) : recipe.spectrum;
    const featuredTone = (color, light) => achromatic ? neutral(light) : coverAccentTone(color, light, vivid, lightSurface);
    const accent = tintedInk(featuredTone(feature, accentLight), [background, panel], 3);
    const ink = !achromatic && (sample.top || sample.vivid) && !lightSurface
      ? featuredTone(feature, textLight) : tone(feature, textLight, vivid * .85);
    const textInk = !achromatic && feature.share < .08 ? mixHex(ink, neutral(textLight), .58) : ink;
    const text = tintedInk(textInk, [background, gradientEnd, panel], lightSurface ? 6 : 4.5);
    const secondaryTint = mixHex(text, tone(secondary, textLight + (lightSurface ? .08 : -.09), vivid * .71), .52);
    const textSecondary = tintedInk(secondaryTint, [background, gradientEnd, panel], 4.5);
    const range = lightSurface ? -.07 : .07;
    // Keep the spectrum in the background family, lifting its brightness.
    // Avoid a grey RGB midpoint when the foreground and background are complementary.
    const spectrumColor = !neutralBackdrop && hueDistance(backdrop.hue, feature.hue) > 24 ? backdrop : feature;
    const auraColor = feature;
    return {
      sample,
      accent, background, gradientEnd, panel, text, textSecondary,
      sidebar: surfaceTone(backdrop, surface + depth * .36), sidebarEnd: surfaceTone(backdropEnd, surface + depth * .77),
      player: surfaceTone(backdrop, surface + depth * .43),
      portraitAccent: tintedInk(featuredTone(auraColor, accentLight + range), [background], 2.8),
      likedColor: featuredTone(feature, accentLight + range),
      playlistStart: surfaceTone(backdrop, surface + depth * .86), playlistEnd: surfaceTone(backdropEnd, surface + depth * .27),
      vibeIcon: tintedInk(textSecondary, [panel]), vibeTransport: tintedInk(text, [accent]),
      ...spectrumTones(featuredTone(spectrumColor, spectrumLight + range)),
      panelOpacity: Math.round(60 + sample.mean * 20 + sample.detail * 20),
      barOpacity: Math.round(53 + sample.bottomLight * 22 + sample.detail * 21),
      backgroundDim: Math.round(15 + sample.mean * 23 + sample.detail * 20),
      vibeTrackOpacity: Math.round(41 + sample.mean * 28 + sample.detail * 28),
      vibeControlsOpacity: Math.round(52 + sample.mean * 23 + sample.detail * 24),
      playlistOpacity: Math.round(48 + sample.mean * 23 + sample.detail * 25),
      spectrumOpacity: Math.round(69 + sample.detail * 28)
    };
  }

  function suggestPalette(media) {
    if (!media) return null;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 48;
      const draw = canvas.getContext('2d', { willReadFrequently: true });
      draw.imageSmoothingQuality = 'high';
      draw.drawImage(media.element, 0, 0, 48, 48);
      const sample = extractCoverColors(draw.getImageData(0, 0, 48, 48).data, 48, 48);
      return sample ? paletteFromSample(sample, 'balanced') : null;
    } catch {
      return null;
    }
  }

  let portraitWallpaper = { source: '', color: '' };

  function samplePortraitWallpaper() {
    const visible = visualTheme().mode === 'image' && !(visualTheme().appMediaEnabled && vibeMedia) &&
      !(theme.addonEnabled && theme.addonPalette);
    const forAura = theme.portraitEffect !== 'off' && theme.portraitColorSource === 'background';
    const forWave = waveUsesTint(theme) && waveNeedsCover(theme);
    const source = visible && (forAura || forWave) ? theme.wallpaper : '';
    if (source === portraitWallpaper.source) return;
    const sample = { source, color: '' };
    portraitWallpaper = sample;
    if (!source) return;
    const element = new Image();
    element.src = source;
    element.decode().then(() => {
      if (portraitWallpaper !== sample) return;
      const palette = suggestPalette({ element });
      sample.color = palette?.portraitAccent || '';
      sample.sample = palette?.sample;
      if (smartPalette) animateSmartTheme(smartTarget(smartPalette));
      apply();
    }).catch(() => {});
  }

  function portraitBackgroundColor() {
    return theme.appMediaEnabled && vibeMedia ? suggestedPalette?.portraitAccent : portraitWallpaper.color;
  }

  function smartBaseColors(t = theme) {
    const playlist = playlistColors({ ...t, contrastGuard: false });
    return {
      ...Object.fromEntries(COLORS.map(key => [key, t[key]])),
      accentHover: t.customAccentStates ? t.accentHover : t.accent,
      accentPress: t.customAccentStates ? t.accentPress : t.accent,
      sidebar: t.separateSurfaces ? t.sidebar : t.panel,
      player: t.separateSurfaces ? t.player : t.panel,
      portraitColor: portraitEffectColor(t, portraitBackgroundColor()),
      clockColor: t.clockCustom ? t.clockColor : t.text,
      clockFill: t.clockCustom ? t.clockFill : t.panel,
      clockAccent: t.clockCustom ? t.clockAccent : t.accent,
      edgeGlowStart: t.edgeGlowCustom ? t.edgeGlowStart : t.accent,
      edgeGlowEnd: t.edgeGlowCustom ? t.edgeGlowEnd : t.textSecondary,
      playlistStart: t.playlistGradient === 'palette' ? t.panel : t.playlistStart,
      playlistEnd: t.playlistGradient === 'palette' ? t.background : t.playlistEnd,
      playlistPrimary: playlist.primary, playlistPrimaryText: playlist.primaryText,
      playlistSecondary: playlist.secondary, playlistSecondaryText: playlist.secondaryText,
      playlistFilter: playlist.filter, playlistFilterText: playlist.filterText,
      playlistSelected: playlist.selected, playlistButtonHover: playlist.hover,
      vibeIcon: t.customVibeIcons ? t.vibeIcon : t.text,
      vibeTransport: t.customVibeIcons ? t.vibeTransport : readableText(t.background, t.accent),
      vibeFill: t.customVibeButtons ? t.vibeFill : t.panel,
      vibeHover: t.customVibeButtons ? t.vibeHover : t.gradientEnd,
      vibePlayFill: t.customVibeButtons ? t.vibePlayFill : t.accent
    };
  }

  function smartTarget(sample, t = theme) {
    const target = smartBaseColors(t);
    const palette = makePaletteVariant(sample, t.smartPaletteStyle);
    const derived = {
      ...palette,
      accentHover: mixHex(palette.accent, '#FFFFFF', .15),
      accentPress: mixHex(palette.accent, '#000000', .2),
      portraitColor: palette.portraitAccent,
      clockColor: palette.text, clockFill: palette.panel, clockAccent: palette.accent,
      edgeGlowStart: palette.accent, edgeGlowEnd: palette.portraitAccent,
      vibeIcon: palette.vibeIcon, vibeTransport: palette.vibeTransport,
      vibeFill: palette.panel, vibeHover: palette.gradientEnd, vibePlayFill: palette.accent,
      barButtonFill: palette.player, barButtonText: palette.text, barButtonHover: palette.gradientEnd,
      playlistPrimary: palette.accent, playlistPrimaryText: palette.vibeTransport,
      playlistSecondary: palette.panel, playlistSecondaryText: palette.text,
      playlistFilter: palette.panel, playlistFilterText: palette.textSecondary,
      playlistFilterBorder: mixHex(palette.panel, palette.text, .36),
      playlistSelected: palette.accent, playlistButtonHover: palette.gradientEnd,
      playlistSearchFill: palette.panel, playlistSearchText: palette.text,
      navigationFill: palette.panel, navigationText: palette.text
    };
    const keepLightSurfaces = palette.sample.neutralBackdrop || palette.sample.brightBackdrop || t.smartPaletteStyle === 'light';
    for (const [toggle, { fields }] of Object.entries(SMART_GROUPS)) {
      const strength = t[toggle] ? t.smartStrength * t[toggle + 'Amount'] / 10_000 : 0;
      if (!strength) continue;
      const faithful = ['smartGradient', 'smartPortrait', 'smartSpectrum', 'smartAccent', 'smartHeart', 'smartButtons', 'smartText'].includes(toggle)
        || palette.sample.achromatic
        || keepLightSurfaces && ['smartBackground', 'smartPanels', 'smartPlaylist'].includes(toggle);
      const amount = faithful ? strength + strength ** 2 * (1 - strength) : strength;
      if (toggle === 'smartSpectrum') {
        const { light } = hueOf(...rgb(palette.spectrumMid).split(',').map(Number));
        const base = neutralTone([0, 0, 0], light);
        Object.assign(target, spectrumTones(mixHex(base, palette.spectrumMid, amount)));
        continue;
      }
      for (const field of fields) {
        target[field] = mixHex(target[field], derived[field], amount);
      }
    }
    return target;
  }

  // Keep the decorative layers out of the scroll path. Do not pause audio,
  // playback controls, media events or lyric timing when the window loses focus.
  let editorBusyUntil=0, editorRefresh;
  let scrolling=false, scrollEnd, secondary=document.hasFocus?.()===false;
  function noteScroll(event) {
    if (!isStyled() || event.target===shadow || event.target?.closest?.('[data-ymc-wave-lyrics],[data-ymc-managed-full-lyrics]')) return;
    if (!scrolling) {
      scrolling=true;
      patternLayer?.toggleAttribute('data-paused',true);
    }
    clearTimeout(scrollEnd);
    scrollEnd=setTimeout(()=>{
      scrolling=false;
      patternLayer?.toggleAttribute('data-paused',document.hidden);
      animatePatternBatch(patternStates.get(patternLayer)?.batch);
    },135);
  }
  // Paint only the smooth gradient between document-wide colour commits.
  // Never snapshot the player, playlist, text or a high-DPI window.
  let paletteSurface;
  function clearPaletteSurface() {
    if (!paletteSurface) return;
    const {canvas}=paletteSurface;
    canvas.remove();
    canvas.width=canvas.height=0;
    paletteSurface=null;
  }

  function paintPaletteSurface(t) {
    if (!paletteSurface) {
      const canvas=document.createElement('canvas');
      canvas.dataset.ymcGradient='';
      canvas.setAttribute('aria-hidden','true');
      const ctx=canvas.getContext('2d',{alpha:false});
      if (!ctx) return false;
      paletteSurface={canvas,ctx};
      document.body.prepend(canvas);
    }
    const {canvas,ctx}=paletteSurface;
    const ratio=256/Math.max(1,innerWidth,innerHeight);
    const w=Math.max(1,Math.round(innerWidth*ratio)), h=Math.max(1,Math.round(innerHeight*ratio));
    const paint=[w,h,t.mode,t.background,t.gradientEnd,t.gradientAngle].join('/');
    if (paint===paletteSurface.paint) return true;
    paletteSurface.paint=paint;
    if (canvas.width!==w || canvas.height!==h) {canvas.width=w;canvas.height=h;}
    if (t.mode==='solid') ctx.fillStyle=t.background;
    else {
      const rad=t.gradientAngle*Math.PI/180;
      const dx=Math.sin(rad),dy=-Math.cos(rad);
      const half=(Math.abs(dx)*w+Math.abs(dy)*h)/2;
      const gradient=ctx.createLinearGradient(w/2-dx*half,h/2-dy*half,w/2+dx*half,h/2+dy*half);
      gradient.addColorStop(0,t.background);
      gradient.addColorStop(1,t.gradientEnd);
      ctx.fillStyle=gradient;
    }
    ctx.fillRect(0,0,w,h);
    return true;
  }
  let paletteTimer, paletteFrame;
  function stopPaletteTransition(finish = false) {
    clearTimeout(paletteTimer);
    clearPaletteSurface();
    cancelAnimationFrame(paletteFrame);
    paletteFrame=undefined;
    paletteTimer = undefined;
    if (finish && smartDestination && dynamicColors !== smartDestination) {
      dynamicColors = smartDestination;
      apply(true);
    }
  }

  function animateSmartTheme(target, trackChange = false) {
    if (smartDestination && COLORS.every(key => smartDestination[key] === target[key])) return;
    if (trackChange && smartDestination && isStyled()) recap?.smartChange();
    stopPaletteTransition();
    smartDestination = target;
    syncSmartPreview(target);
    const duration = trackChange && !reducedMotion() && !document.hidden && isStyled() ? theme.smartTransition : 0;
    const from = dynamicColors || smartBaseColors();
    const fields = COLORS.filter(key => from[key] !== target[key]);
    const arc=paletteArcs();
    const paths=duration ? fields.map(key=>[key,arc(parseInt(from[key].slice(1),16),parseInt(target[key].slice(1),16))]) : [];
    let start=performance.now(), suspendedAt, plan, commitAt=0;
    let lastStep=start, nextPaint=0, interval=0;
    const changesBackdrop=fields.some(key=>key==='background' || key==='gradientEnd');
    function paintStep(now=performance.now()) {
      // The background follows the display clock without a competing timeout.
      // Keep inherited CSS writes on their own slower schedule.
      now=Math.max(start,now);
      // Read the limit live. The display supplies at most one frame per refresh.
      // Keep time-based easing even after a rate change or a missed frame.
      const period=1000/(secondary ? 15 : theme.smartTransitionFps);
      if (interval!==period) {
        if (interval) nextPaint=lastStep+period;
        interval=period;
      }
      if (now+Math.min(.8,interval*.08)<nextPaint && now<start+duration) {
        paletteFrame=requestAnimationFrame(paintStep);
        return;
      }
      if (scrolling && duration && !document.hidden && isStyled()) {
        suspendedAt ??= now;
        paletteTimer=setTimeout(paintStep,145);
        return;
      }
      if (suspendedAt!==undefined) {
        start+=now-suspendedAt;
        suspendedAt=undefined;
      }
      const progress = duration && fields.length ? Math.min(1,(now-start)/duration) : 1;
      const eased = (1-Math.cos(progress*Math.PI))/2;
      if (progress === 1 || document.hidden || !isStyled()) {
        dynamicColors = target;
        paletteTimer=paletteFrame=undefined;
      } else {
        if (plan===undefined && dynamicColors) plan=palettePlan(target,arc);
        dynamicColors = {...from};
        for (const [key,at] of paths) dynamicColors[key]=hexRGB(at(eased));
      }
      const finished=dynamicColors===target;
      const smooth=!finished && changesBackdrop && !lyricsStage && smartOwnsBackdrop(theme) &&
        !theme.customCss && !theme.addonEnabled && !(theme.motionEnabled && theme.motionBackground) &&
        paintPaletteSurface(visualTheme());
      if (!smooth) clearPaletteSurface();
      if (finished || now>=commitAt) {
        apply(true,0,finished ? null : plan,eased);
        // Inherited custom properties invalidate the whole playlist. Limit
        // those passes independently of the background and spectrum.
        commitAt=now+(secondary ? 200 : smooth ? 146 : 96);
      }
      if (!finished) {
        lastStep=now;
        nextPaint=frameDeadline(now,nextPaint,interval);
        paletteFrame=requestAnimationFrame(paintStep);
      }
    }
    paintStep();
  }

  async function loadCoverPalette(source, signal) {
    if (signal.aborted) return null;
    if (coverPalettes.has(source)) return coverPalettes.get(source);
    const image = new Image();
    if (source.startsWith('https:')) {
      image.crossOrigin = 'anonymous';
      image.referrerPolicy = 'no-referrer';
    }
    let deadline;
    const cancel = () => image.removeAttribute('src');
    signal.addEventListener('abort', cancel, { once: true });
    try {
      image.src = source;
      await Promise.race([image.decode(), new Promise((_, reject) => {
        deadline = setTimeout(() => reject(Error('cover timeout')), 1800);
      })]);
      if (signal.aborted) return null;
      const palette = suggestPalette({ element: image });
      if (!palette) return null;
      if (source.startsWith('https:')) {
        coverPalettes.set(source, palette);
        if (coverPalettes.size > 20) coverPalettes.delete(coverPalettes.keys().next().value);
      }
      return palette;
    } catch {
      image.removeAttribute('src');
      return null;
    } finally {
      clearTimeout(deadline);
      signal.removeEventListener('abort', cancel);
      image.removeAttribute('src');
    }
  }

  async function syncSmartTheme(track) {
    const candidates = track.sampleCovers || [track.cover].filter(Boolean);
    smartTitle = track.title ? '«' + track.title + '»' : 'текущего трека';
    const changed = candidates.length !== smartCovers.length || candidates.some((candidate, i) => candidate !== smartCovers[i]);
    if (changed) {
      smartCovers = candidates;
      smartAbort?.abort();
      smartAbort = undefined;
      smartRequest++;
      smartFailures = smartRetryAt = 0;
      smartReady = false;
    }
    if (!candidates.length) {
      setText($('ymc-smart-status'), 'Ожидание обложки текущего трека.');
      return;
    }
    if (!changed && (smartReady || smartAbort || smartFailures >= 3 || performance.now() < smartRetryAt)) {
      setText($('ymc-smart-status'), smartReady ? 'Используется палитра обложки ' + smartTitle + '.' : smartStatus);
      return;
    }
    const controller = new AbortController();
    smartAbort = controller;
    const request = ++smartRequest;
    smartStatus = 'Подбор цветов по обложке ' + smartTitle + '…';
    setText($('ymc-smart-status'), smartStatus);
    // MediaSession, the mini-player and the main view publish artwork on
    // different frames. Drop intermediate images during a burst of skips.
    const delay=Math.max(editorBusyUntil-performance.now(), smartPalette && changed && !coverPalettes.has(candidates[0]) ? 90 : 0);
    if (delay>0) {
      await new Promise(resolve=>setTimeout(resolve,delay));
      if (request!==smartRequest || controller.signal.aborted) return;
    }
    for (const candidate of candidates) {
      const palette = await loadCoverPalette(candidate, controller.signal);
      if (request !== smartRequest || !theme.smartTheme) return;
      if (!palette) continue;
      smartPalette = palette;
      smartReady = true;
      smartAbort = undefined;
      animateSmartTheme(smartTarget(palette),true);
      smartStatus = 'Используется палитра обложки ' + smartTitle + '.';
      setText($('ymc-smart-status'), smartStatus);
      return;
    }
    smartAbort = undefined;
    smartRetryAt = performance.now() + 900 * ++smartFailures;
    smartStatus = smartFailures < 3 ? 'Не удалось прочитать обложку. Повторяем попытку…'
      : 'Цвета этой обложки недоступны. Текущее оформление сохранено.';
    setText($('ymc-smart-status'), smartStatus);
  }

  let suggestedPalette, paletteUsesSeparateSurfaces, paletteVariant = 'balanced';

  const paletteVariants=new WeakMap();
  function makePaletteVariant(base, variant) {
    if (!base || variant==='balanced') return base;
    let variants=paletteVariants.get(base);
    if (!variants) paletteVariants.set(base,variants=new Map());
    if (!variants.has(variant)) variants.set(variant,paletteFromSample(base.sample,variant));
    return variants.get(variant);
  }

  function syncSmartPreview(target) {
    const preview = $('ymc-smart-preview');
    if (!preview) return;
    preview.hidden = !target;
    if (!target) return;
    for (const tile of preview.querySelectorAll('[data-role]')) {
      const role = tile.dataset.role;
      const color = target[role];
      tile.style.setProperty('--role-color', color);
      tile.querySelector('code').textContent = color;
    }
    preview.style.setProperty('--role-spectrum', `linear-gradient(90deg,${target.spectrumStart},${target.spectrumMid},${target.spectrumEnd})`);
  }
  function showPaletteSuggestion(resample = true) {
    if (resample) {
      suggestedPalette = suggestPalette(vibeMedia);
      if (smartPalette) animateSmartTheme(smartTarget(smartPalette));
    }
    else if (paletteUsesSeparateSurfaces === theme.separateSurfaces) return;
    paletteUsesSeparateSurfaces = theme.separateSurfaces;
    $('ymc-palette').hidden = !suggestedPalette;
    const variantPalette = makePaletteVariant(suggestedPalette, paletteVariant);
    if (variantPalette) {
      const color = variantPalette;
      $('ymc-palette-spectrum').style.background = `linear-gradient(90deg,${color.spectrumStart},${color.spectrumMid},${color.spectrumEnd})`;
      $('ymc-palette-spectrum').style.color = readableText(theme.text, color.spectrumStart);
      $('ymc-palette-sidebar').hidden = !theme.separateSurfaces;
      $('ymc-palette-sidebar').style.background = `linear-gradient(90deg,${color.sidebar},${color.sidebarEnd})`;
      $('ymc-palette-sidebar').style.color = readableText(theme.text, color.sidebar);
    }
    const colors = Object.entries(variantPalette ?? {}).filter(([key, value]) =>
      typeof value === 'string' && (theme.separateSurfaces || !['sidebar', 'sidebarEnd', 'player'].includes(key)));
    $('ymc-palette-opacity').textContent = suggestedPalette
      ? `Вариант «${PALETTE_VARIANTS[paletteVariant]}» · панели ${variantPalette.panelOpacity}% · плеер ${variantPalette.barOpacity}% · затемнение ${variantPalette.backgroundDim}% · строка ${variantPalette.vibeTrackOpacity}% · кнопки ${variantPalette.vibeControlsOpacity}% · плейлист ${variantPalette.playlistOpacity}% · эквалайзер ${variantPalette.spectrumOpacity}%` : '';
    $('ymc-palette-swatches').replaceChildren(...colors.map(([name, hex]) => {
      const chip = document.createElement('span');
      chip.style.backgroundColor = hex;
      const labels = { spectrumStart: 'Эквалайзер · начало', spectrumMid: 'Эквалайзер · середина', spectrumEnd: 'Эквалайзер · конец',
        sidebar: 'Начало боковой панели', sidebarEnd: 'Конец боковой панели', likedColor: 'Лайки',
        portraitAccent: 'Аура портрета',
        panel: 'Панели', text: 'Текст', textSecondary: 'Подписи', accent: 'Акцент', background: 'Фон', gradientEnd: 'Градиент фона',
        player: 'Плеер', vibeIcon: 'Иконки волны', vibeTransport: 'Кнопки воспроизведения',
        playlistStart: 'Плейлист · верх', playlistEnd: 'Плейлист · низ' };
      chip.dataset.paletteColor = name;
      chip.title = (labels[name] ?? name) + ' ' + hex;
      chip.setAttribute('aria-label', chip.title);
      return chip;
    }));
    for (const button of shadow.querySelectorAll('[data-palette-variant]')) {
      button.setAttribute('aria-pressed', String(button.dataset.paletteVariant === paletteVariant));
    }
  }

  let barBackdrop, barCanvas, pageSpectrum;
  let spectrumInput, spectrumContext, spectrumFrame, spectrumCheckAt = 0;
  let spectrumPreferred, spectrumSource, spectrumRetryAt = 0, spectrumFailures = 0;
  let rejectedNative = new WeakSet();
  let spectrumSignal = 'idle', overlaySpectrum = false;
  let lastSpectrumFrame = 0, nextSpectrumFrame = 0, spectrumInterval = 0;
  // Retain sub-frame remainder on 75/90/144 Hz displays without drawing
  // a burst of catch-up frames after a long task or a tab suspension.
  function frameDeadline(now,deadline,interval) {
    return (!deadline || now-deadline>=interval ? now : deadline)+interval;
  }
  const spectrumSurfaces = new WeakMap();
  const spectrumLevels = new Float32Array(120);
  const spectrumPeaks = new Float32Array(120);
  const previewLevels = new Float32Array(120);
  const previewPeaks = new Float32Array(120);
  const demoLevels = new Float32Array(120);
  let beatPortrait, beatFilter, beatFlood, beatBlur, beatShape, beatValue = 0, waveBeatValue = 0;

  function syncPortraitFilter(t, color) {
    const shape = [t.portraitEffect, t.portraitSpread, t.portraitOutline, t.portraitIntensity].join('/');
    if (shape !== beatShape || !beatFilter?.isConnected) {
      beatFilter?.remove();
      const defs = waveFilter.firstElementChild;
      defs.insertAdjacentHTML('beforeend', portraitFilterMarkup('ymc-portrait-beat', t, color));
      beatFilter = defs.lastElementChild;
      beatFlood = beatFilter.querySelector('[result="auraPaint"]');
      beatBlur = beatFilter.querySelector('feGaussianBlur');
      beatShape = shape;
      renderPortraitBeat(t, beatValue);
    }
    for (const paint of beatFilter.querySelectorAll('feFlood')) {
      if (paint.getAttribute('flood-color') !== color) paint.setAttribute('flood-color', color);
    }
  }

  function renderPortraitBeat(t, value) {
    if (!beatFlood || !beatBlur) return;
    const bloom = t.portraitEffect === 'bloom';
    const beat = 1 - Math.exp(-value / 80);
    const intensity = t.portraitIntensity / 100;
    const width = t.portraitSpread / (bloom ? 2.25 : 3);
    beatFlood.setAttribute('flood-opacity', Math.min(1, intensity * (1 + beat * .8)).toFixed(2));
    beatBlur.setAttribute('stdDeviation', (width * (1 + beat * .65)).toFixed(2));
  }

  const beatEnvelope = () => ({ source: undefined, average: 0, recent: 0, impulse: 0, level: 0, cooldown: 0 });
  const portraitBeatState = beatEnvelope(), patternBeatState = beatEnvelope(), waveBeatState = beatEnvelope();
  const patternPreviewBeatState = beatEnvelope(), particleBeatState = beatEnvelope();

  function resetBeatEnvelope(state) {
    state.source = undefined;
    state.average = state.recent = state.impulse = state.level = state.cooldown = 0;
  }

  function bassEnvelope(bins, sampleRate) {
    if (!bins) return 0;
    const binHz = sampleRate / (bins.length * 2);
    const from = Math.max(1, Math.ceil(35 / binHz));
    const to = Math.min(bins.length, Math.max(from + 1, Math.ceil(185 / binHz)));
    let peak = 0, power = 0;
    for (let bin = from; bin < to; bin++) {
      const energy = Math.min(1, Math.max(0, (bins[bin] + 79) / 59));
      peak = Math.max(peak, energy);
      power += energy ** 2;
    }
    return to > from ? peak * .67 + Math.sqrt(power / (to - from)) * .33 : 0;
  }

  function stepBeat(state, bass, dt, sensitivity, decay) {
    const threshold = .035 + (1 - sensitivity / 100) * .10;
    const prominence = bass - state.average;
    state.cooldown = Math.max(0, state.cooldown - dt);
    // Follow low-frequency onsets above a rolling average, without flashing for a steady tone.
    if (!state.cooldown && prominence > threshold && bass - state.recent > threshold * .5) {
      state.impulse = Math.max(state.impulse, Math.min(1, (prominence - threshold * .5) * (2.4 + sensitivity / 62)));
      state.cooldown = 115;
    }
    state.average += (bass - state.average) * (1 - Math.exp(-dt / 480));
    state.recent += (bass - state.recent) * (1 - Math.exp(-dt / 78));
    state.level += (state.impulse - state.level) * (1 - Math.exp(-dt / (state.impulse > state.level ? 30 : 75)));
    state.impulse *= Math.exp(-dt / decay);
    if (state.level < .004 && state.impulse < .004) state.level = state.impulse = 0;
    return state.level;
  }

  function followBeat(state, source, bass, dt, sensitivity, decay) {
    if (source !== state.source) {
      state.average = state.recent = state.cooldown = 0;
      state.source = source;
    }
    return stepBeat(state, bass, dt, sensitivity, decay);
  }

  function resetBeat() {
    if (beatValue) {
      beatValue = 0;
      renderPortraitBeat(theme, 0);
    }
    resetBeatEnvelope(portraitBeatState);
  }

  function syncBeatPortrait(fullscreen) {
    const enabled = !fullscreen && !document.hidden && isStyled() && hasBeatAura(theme) && !reducedMotion();
    const next = enabled ? portraitNode : undefined;
    if (next !== beatPortrait) {
      resetBeat();
      beatPortrait?.removeAttribute('data-ymc-beat-portrait');
      beatPortrait = next;
      if (next) {
        const t = visualTheme();
        syncPortraitFilter(t, portraitEffectColor(t, portraitBackgroundColor()));
        next.setAttribute('data-ymc-beat-portrait', '');
      } else {
        beatFilter?.remove();
        beatFilter = beatFlood = beatBlur = null;
      }
      spectrumCheckAt = 0;
    }
  }

  function paintBeat(t, input, bass, dt) {
    const level = followBeat(portraitBeatState, input, bass, dt, t.portraitBeatSensitivity, t.portraitBeatRelease);
    const value = Math.round(level * t.portraitBeatStrength);
    if (value !== beatValue) {
      beatValue = value;
      renderPortraitBeat(t, value);
    }
    return level > 0;
  }

  function paintWaveBeat(level) {
    const value = Math.round(level * 100);
    if (value === waveBeatValue) return;
    waveBeatValue = value;
    if (value) waveBeatCanvas?.style.setProperty('--ymc-wave-beat', String(value / 100));
    else waveBeatCanvas?.style.removeProperty('--ymc-wave-beat');
  }

  function clearVisualBeats() {
    resetBeat();
    resetBeatEnvelope(patternBeatState);
    resetBeatEnvelope(waveBeatState);
    resetBeatEnvelope(patternPreviewBeatState);
    resetBeatEnvelope(particleBeatState);
    particleLayer?.style.removeProperty('--sky-beat');
    paintPatternBeat(patternLayer, 0);
    paintPatternBeat($('ymc-pattern-sample'), 0);
    paintWaveBeat(0);
  }

  function releaseSpectrumInput() {
    const input = spectrumInput;
    spectrumInput = undefined;
    if (!input) return;
    // For a native Web Audio graph, disconnect only our analyser branch.
    if (input.node && input.analyser) {
      try { input.node.disconnect(input.analyser); } catch { /* The player already disconnected this node. */ }
    }
    input.stream?.getTracks().forEach(track => track.stop());
  }

  // A short, K-weighted loudness estimate controls only the visual analyser.
  function normalizeVisualBins(input, bins, dt) {
    if (!input.loudnessWeights) {
      const rate = input.analyser.context.sampleRate;
      input.loudnessWeights = Float32Array.from(bins, (_, i) => {
        const hz = i * rate / (2*bins.length);
        const highPass = hz*hz / (hz*hz + 38*38);
        return highPass ** 2 * (1 + 1.51 * hz*hz / (hz*hz + 1500*1500));
      });
    }
    let energy = 0;
    for (let i=0; i<bins.length; i++) energy += input.loudnessWeights[i] * 10 ** (bins[i]/10);
    if (energy < 1e-7) return;
    const alpha = 1 - Math.exp(-dt / 400);
    input.visualPower = (input.visualPower ?? energy) * (1-alpha) + energy*alpha;
    const gain = Math.max(-12, Math.min(12, -21 - 10*Math.log10(input.visualPower)));
    for (let i=0; i<bins.length; i++) bins[i] += gain;
  }

  function connectSpectrumInput(input, node) {
    const analyser = node.context.createAnalyser();
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = .12;
    node.connect(analyser);
    Object.assign(input, { node, analyser, bins: new Float32Array(analyser.frequencyBinCount) });
  }

  function retrySpectrum() {
    spectrumFailures = 0;
    rejectedNative = new WeakSet();
    spectrumRetryAt = spectrumCheckAt = 0;
    releaseSpectrumInput();
    if (spectrumContext?.state === 'suspended') spectrumContext.resume().catch(() => {});
    wakeAudio();
  }

  function syncSpectrumInput(now,lyricsMedia) {
    const playing = (lyricsMedia ? [lyricsMedia] : audioCandidates()).filter(media => !media.paused && media.readyState >= 2);
    const preferred = playing[0];
    const source = preferred?.currentSrc || preferred?.srcObject;
    if (preferred !== spectrumPreferred || source !== spectrumSource) {
      spectrumPreferred = preferred;
      spectrumSource = source;
      spectrumFailures = 0;
      spectrumRetryAt = 0;
      rejectedNative = new WeakSet();
      releaseSpectrumInput();
    }
    if (!preferred) return 'idle';
    if (!window.AudioContext) return 'unavailable';
    const available = playing.filter(media => media.captureStream || playerAudioNodes.get(media)?.context.state === 'running');
    if (!available.length) {
      releaseSpectrumInput();
      return playing.some(media => playerAudioNodes.get(media)?.context.state === 'suspended') ? 'connecting' : 'unavailable';
    }
    const media = available[spectrumFailures % available.length];
    const native = playerAudioNodes.get(media);
    const nativeSource = native?.context.state === 'running' && !rejectedNative.has(media) ? native : null;
    const mediaSource = media.currentSrc || media.srcObject;
    if (spectrumInput && (spectrumInput.media !== media || spectrumInput.source !== mediaSource)) releaseSpectrumInput();
    if (spectrumInput && !spectrumInput.stream && !nativeSource && media.captureStream) releaseSpectrumInput();
    if (!spectrumInput && now >= spectrumRetryAt) {
      const input = { media, source: mediaSource, signalAt: now };
      try {
        if (nativeSource) {
          connectSpectrumInput(input, nativeSource);
        } else {
          if (!media.captureStream) return 'unavailable';
          if (!navigator.userActivation?.hasBeenActive && !spectrumContext) return 'activation';
          if (!spectrumContext || spectrumContext.state === 'closed') {
            spectrumContext = new AudioContext();
            spectrumContext.resume().catch(() => {});
          }
          input.stream = media.captureStream();
        }
        spectrumInput = input;
      } catch {
        input.stream?.getTracks().forEach(track => track.stop());
        if (nativeSource && media.captureStream) {
          rejectedNative.add(media);
          spectrumRetryAt = now + 120;
        } else {
          spectrumFailures++;
          spectrumRetryAt = now + Math.min(3500, 200 * 2 ** Math.min(spectrumFailures, 5));
        }
      }
    }
    const input = spectrumInput;
    if (!input) return 'retry';
    if (input.stream) {
      const track = input.stream.getAudioTracks().find(item => item.readyState === 'live');
      if (track && track !== input.track) {
        try {
          if (input.node) input.node.disconnect(input.analyser);
          connectSpectrumInput(input, spectrumContext.createMediaStreamSource(new MediaStream([track])));
          input.track = track;
          input.signalAt = now;
        } catch { input.signalAt = Math.min(input.signalAt, now - 1100); }
      }
      if (spectrumContext.state === 'suspended') return 'activation';
    }
    const fallbackReady = input.stream && input.track?.readyState === 'live' && input.heard;
    const silentFor = input.heard ? 8000 : input.analyser ? 1600 : 750;
    if (!fallbackReady && now - input.signalAt > silentFor) {
      releaseSpectrumInput();
      if (!input.stream && media.captureStream) {
        rejectedNative.add(media);
        spectrumRetryAt = now + 120;
      } else {
        // A native branch may recover after the fallback has failed.
        if (input.stream) rejectedNative.delete(media);
        spectrumFailures++;
        spectrumRetryAt = now + Math.min(3500, 180 * 2 ** Math.min(spectrumFailures, 5));
      }
      return 'retry';
    }
    return 'connecting';
  }

  function mountSpectrumCanvas() {
    barCanvas = document.createElement('canvas');
    barCanvas.dataset.ymcSpectrum = '';
    barCanvas.setAttribute('aria-hidden', 'true');
    pageSpectrum = document.createElement('div');
    pageSpectrum.dataset.ymcPageSpectrum = '';
    pageSpectrum.setAttribute('aria-hidden', 'true');
  }

  // Hidden previews and detached players keep their canvas elements. Drop
  // the backing stores as soon as the corresponding surface leaves the UI.
  function releaseSpectrumSurface(canvas) {
    const surface=canvas && spectrumSurfaces.get(canvas);
    if (!surface) return;
    surface.observer.disconnect();
    spectrumSurfaces.delete(canvas);
    canvas.width=surface.originalWidth;
    canvas.height=surface.originalHeight;
  }

  function spectrumSurface(canvas) {
    let surface = spectrumSurfaces.get(canvas);
    if (surface) return surface;
    surface = { draw: canvas.getContext('2d'), width: canvas.clientWidth, height: canvas.clientHeight,
      originalWidth:canvas.width, originalHeight:canvas.height };
    surface.observer=new ResizeObserver(([entry]) => {
      surface.width = entry.contentRect.width;
      surface.height = entry.contentRect.height;
      if (surface.width && surface.height) syncSpectrumAnimation(true);
    });
    surface.observer.observe(canvas);
    spectrumSurfaces.set(canvas, surface);
    return surface;
  }

  let bandKey = '', bandMap = [];
  function spectrumBands(count, sampleRate, length) {
    const key = `${count}/${sampleRate}/${length}`;
    if (key === bandKey) return bandMap;
    bandKey = key;
    const topHz = Math.min(16000, sampleRate * .46);
    const binHz = sampleRate / (2 * length);
    bandMap = Array.from({ length: count }, (_, i) => {
      const low = 32 * (topHz / 32) ** (i / count) / binHz;
      const high = 32 * (topHz / 32) ** ((i + 1) / count) / binHz;
      const middle = (low + high) * .5, index = Math.floor(middle);
      return { index, fraction: middle - index, from: Math.ceil(low), to: high - low > 1.25 ? Math.ceil(high) : 0 };
    });
    return bandMap;
  }

  function updateSpectrumLevels(t, bins, sampleRate, dt, levels = spectrumLevels, peaks = spectrumPeaks) {
    const count = t.spectrumBands, response = t.spectrumResponse / 100;
    const attack = 1 - Math.exp(-dt / (12 + (1 - response) * 155));
    const release = 1 - Math.exp(-dt / (72 + (1 - response) * 350));
    const bands = bins && spectrumBands(count, sampleRate, bins.length);
    const curve = t.spectrumDynamics === 'punch' ? 1.9 : t.spectrumDynamics === 'soft' ? 1.05 : 1.4;
    const gain = t.spectrumGain * .0142;
    for (let i = 0; i < count; i++) {
      let target = 0;
      if (bins) {
        const { index, fraction, from, to } = bands[i];
        const a = Math.max(-110, bins[index]), b = Math.max(-110, bins[index + 1]);
        let energy = a + (b - a) * fraction;
        for (let bin = from; bin < to; bin++) energy = Math.max(energy, bins[bin] - 3);
        const norm = Math.max(0, (energy + 83 + i / count * 9) / 62);
        target = 1 - Math.exp(-(norm ** curve) * gain);
      }
      const previous = levels[i];
      const level = previous + (target - previous) * (target > previous ? attack : release);
      levels[i] = level < .001 ? 0 : level;
      peaks[i] = Math.max(level, peaks[i] - dt / (370 + (1 - response) * 480));
    }
  }

  function spectrumGradient(draw, width, base, crest, t, coverColors) {
    if (t.spectrumGradient === 'solid') return coverColors ? t.spectrumMid : t.spectrumStart;
    const horizontal = t.spectrumGradient === 'horizontal';
    const startY = horizontal ? 0 : base;
    const endX = t.spectrumGradient === 'vertical' ? 0 : width;
    const fill = draw.createLinearGradient(0, startY, endX, horizontal ? 0 : crest);
    fill.addColorStop(0, t.spectrumStart);
    fill.addColorStop(.5, t.spectrumMid);
    fill.addColorStop(1, t.spectrumEnd);
    return fill;
  }

  function spectrumCurve(points, width, base, share = 1) {
    const path = new Path2D();
    const y = point => base + (point.y - base) * share;
    path.moveTo(0, y(points[0]));
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      path.quadraticCurveTo(a.x, y(a), (a.x + b.x) / 2, (y(a) + y(b)) / 2);
    }
    path.quadraticCurveTo(points.at(-1).x, y(points.at(-1)), width, y(points.at(-1)));
    return path;
  }

  function paintSpectrum(canvas, t, levels, peaks, signal) {
    const surface = spectrumSurface(canvas);
    const { draw, width, height } = surface;
    if (!width || !height || !draw) return;
    // Resolve narrow controls at full density. Limit high-DPI background
    // fill, blur and alpha passes independently of the size of the window.
    const page=canvas===barCanvas && t.spectrumPlacement==='page';
    const budget=secondary ? 310000 : page ? 540000 : 660000;
    const ratio=Math.min(devicePixelRatio || 1, secondary ? 1 : page ? 1.35 : 2, Math.sqrt(budget/(width*height)));
    const pixelWidth = Math.max(1, Math.round(width * ratio)), pixelHeight = Math.max(1, Math.round(height * ratio));
    const resized = canvas.width !== pixelWidth || canvas.height !== pixelHeight;
    if (resized) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    if (resized || width !== surface.scaledWidth || height !== surface.scaledHeight) {
      draw.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
      surface.scaledWidth = width;
      surface.scaledHeight = height;
    }
    const base = height;
    const count = t.spectrumBands, step = width / count;
    const coverColors = smartOn(t, 'smartSpectrum');
    let highest = base;
    // Geometry changes on resize or layout edits, not on every audio frame.
    if (signal && (surface.points?.length!==count || surface.pointWidth!==width ||
        surface.pointHeight!==height || surface.layout!==t.spectrumLayout || surface.taper!==t.spectrumTaper)) {
      surface.pointWidth=width;
      surface.pointHeight=height;
      surface.layout=t.spectrumLayout;
      surface.taper=t.spectrumTaper;
      surface.points=Array.from({length:count},(_,i)=>{
        const fraction=(i+.5)/count;
        const index=t.spectrumLayout==='mirror' ? Math.floor(Math.abs(2*fraction-1)*count) : i;
        const taper=1-t.spectrumTaper/100*(1-Math.sin(Math.PI*fraction)**.65);
        return {index,extent:(height-Math.max(9,height*.09))*taper,x:step*(i+.5),y:base,peak:base};
      });
    }
    const points=surface.points;
    if (signal) for (const point of points) {
      point.y=base-levels[point.index]*point.extent;
      point.peak=base-peaks[point.index]*point.extent;
      highest=Math.min(highest,point.y);
    }
    const fitGradient = coverColors && signal && (t.spectrumGradient === 'vertical' || t.spectrumGradient === 'diagonal');
    if (fitGradient) {
      const previousCrest = resized ? highest : surface.crest ?? highest;
      surface.crest = previousCrest + (highest - previousCrest) * .25;
    } else surface.crest = undefined;
    const fillCrest = fitGradient ? Math.max(0, Math.min(base - 1, Math.round(surface.crest / 8) * 8)) : 0;
    const key = [width, base, fillCrest, ratio, coverColors, t.spectrumGradient, t.spectrumStart, t.spectrumMid, t.spectrumEnd].join('/');
    const idleKey = signal ? '' : key + '/' + t.spectrumIdle + '/' + t.spectrumLineWidth;
    if (idleKey && surface.idleKey === idleKey && !resized) return;
    surface.idleKey = idleKey;
    if (surface.colorKey !== key) {
      surface.colorKey = key;
      surface.fill = spectrumGradient(draw, width, base, fillCrest, t, coverColors);
    }
    const fadeKey = [height, ratio, coverColors].join('/');
    if (surface.fadeKey !== fadeKey) {
      surface.fadeKey = fadeKey;
      const fade = draw.createLinearGradient(0, height, 0, 0);
      fade.addColorStop(0, coverColors ? '#0009' : '#0005');
      fade.addColorStop(.44, coverColors ? '#000F' : '#000D');
      fade.addColorStop(1, '#000');
      surface.fade = fade;
    }
    draw.clearRect(0, 0, width, height);
    draw.save();
    const barWidth = Math.max(1, step * t.spectrumWidth / 100);
    const overlay = t.spectrumOverlayAmount / 100;
    const fill = surface.fill;
    draw.fillStyle = draw.strokeStyle = fill;
    draw.lineWidth = t.spectrumLineWidth;
    draw.lineJoin = draw.lineCap = 'round';
    if (!signal) {
      if (t.spectrumIdle === 'line') {
        draw.globalAlpha = .33;
        const line = Math.max(1, t.spectrumLineWidth * .55);
        draw.fillRect(0, base - line, width, line);
      }
      draw.restore();
      return;
    }
    if (t.spectrumOverlay === 'grid' && overlay) {
      draw.globalAlpha = overlay * .52;
      draw.lineWidth = 1;
      draw.beginPath();
      for (let row = 1; row <= 4; row++) {
        const y = Math.round(base * row / 5) + .5;
        draw.moveTo(0, y);
        draw.lineTo(width, y);
      }
      draw.stroke();
    }
    if (t.spectrumOverlay === 'echo' && overlay) {
      draw.globalAlpha = overlay * .56;
      draw.lineWidth = Math.max(1, t.spectrumLineWidth * .7);
      draw.stroke(spectrumCurve(points, width, base, .58));
    }
    draw.globalAlpha = .95;
    draw.lineWidth = t.spectrumLineWidth;
    draw.shadowColor = rgba(t.spectrumMid, 70);
    draw.shadowBlur = t.spectrumGlow * (secondary || scrolling || activeDialog==='editor' ? .11 : .21) * ratio;
    if (t.spectrumStyle === 'wave' || t.spectrumStyle === 'line') {
      const crest = spectrumCurve(points, width, base);
      if (t.spectrumStyle === 'wave') {
        const ribbon = new Path2D(crest);
        ribbon.lineTo(width, base);
        ribbon.lineTo(0, base);
        ribbon.closePath();
        // Only the crest needs a halo. Blurring the whole translucent
        // area under it duplicates the full-width shadow pass.
        const blur=draw.shadowBlur;
        draw.shadowBlur=0;
        draw.globalAlpha = .42;
        draw.fill(ribbon);
        draw.shadowBlur=blur;
        draw.globalAlpha = .97;
      }
      draw.stroke(crest);
    } else {
      const shape = new Path2D(), tips = new Path2D();
      const segmentHeight = Math.max(2, height / 18);
      for (const { x, y, peak } of points) {
        const length = base - y;
        if (length < 1) continue;
        const left = x - barWidth / 2;
        const round = Math.min(t.spectrumRound, barWidth / 2);
        if (t.spectrumStyle === 'dots') {
          const radius = Math.min(barWidth * .45, 1.8 + length * .055);
          shape.moveTo(x + radius, y);
          shape.arc(x, y, radius, 0, 2 * Math.PI);
        } else if (t.spectrumStyle === 'segments') {
          for (let offset = 0; offset < length; offset += segmentHeight + 2) {
            const size = Math.min(segmentHeight, length - offset);
            if (size > 1) shape.roundRect(left, base - offset - size, barWidth, size, Math.min(round, size / 2));
          }
        } else {
          shape.roundRect(left, y, barWidth, length, [Math.min(round, length / 2), Math.min(round, length / 2), 0, 0]);
        }
        if (t.spectrumPeaks && t.spectrumStyle !== 'dots' && base - peak > 4) {
          tips.roundRect(left, Math.max(1, peak - 3), barWidth, 1.6, .8);
        }
      }
      draw.fill(shape);
      draw.shadowBlur = 0;
      draw.fill(tips);
    }
    draw.shadowBlur = 0;
    draw.globalAlpha = 1;
    draw.globalCompositeOperation = 'destination-in';
    draw.fillStyle = surface.fade;
    draw.fillRect(0, 0, width, height);
    draw.restore();
  }

  function syncBottomBar(fullscreen) {
    const enabled = isStyled() && !fullscreen;
    const show=enabled && theme.barSpectrum && theme.spectrumOpacity>0;
    const onPage = show && theme.spectrumPlacement === 'page';
    const inBar = show && theme.spectrumPlacement === 'bar';
    const player = enabled && (theme.barCustom || inBar)
      ? [...document.querySelectorAll(SELECTOR.player)].find(el => el.getClientRects().length && getComputedStyle(el).visibility === 'visible') : null;
    if (player && !barBackdrop) {
      barBackdrop = document.createElement('div');
      barBackdrop.dataset.ymcBarBackdrop = '';
      barBackdrop.setAttribute('aria-hidden', 'true');
    }
    if (player && barBackdrop.parentElement !== player) player.prepend(barBackdrop);
    if (!player) barBackdrop?.remove();
    if ((onPage || (inBar && player)) && !barCanvas) mountSpectrumCanvas();
    if (onPage && !pageSpectrum.isConnected) document.body.append(pageSpectrum);
    if (!onPage) pageSpectrum?.remove();
    const spectrumParent = onPage ? pageSpectrum : inBar && player ? barBackdrop : null;
    if (spectrumParent && barCanvas.parentElement !== spectrumParent) spectrumParent.append(barCanvas);
    if (!spectrumParent && barCanvas) {
      barCanvas.remove();
      releaseSpectrumSurface(barCanvas);
    }
    const status = $('ymc-bar-status');
    if (!show) setText(status, '');
    else if (!spectrumParent) setText(status, 'Эквалайзер появится, когда откроется выбранная область.');
    syncSpectrumAnimation();
  }

  const SPECTRUM_STATUS = {
    idle: 'Запустите трек, чтобы увидеть реакцию на звук.',
    connecting: 'Подключаемся к звуку. В тишине рисунок плавно затихает.',
    activation: 'Нажмите «Подключить звук» или запустите трек кнопкой плеера.',
    retry: 'Сигнал пока недоступен. Подключение повторится автоматически.',
    unavailable: 'У этого источника нет доступного аудиопотока.',
    live: 'Эквалайзер реагирует на звук.'
  };
  let spectrumConnection = 'idle';
  const previewActive = () => previewSession?.kind === 'spectrum' && activeDialog === 'editor' &&
    editorTab === 'theme' && !$('ymc-spectrum-preview').closest('.settings-content')?.inert;
  const backgroundSpectrumActive = () => Boolean(barCanvas?.isConnected);
  const patternReacts = t => t.patternBeatEffect !== 'off' && t.patternBeatStrength > 0 && t.patternOpacity > 0;

  function activeAudioEffects() {
    if (reducedMotion()) return [];
    const sample = $('ymc-pattern-sample');
    const preview = previewSession?.kind === 'pattern' && activeDialog === 'editor' && editorTab === 'theme' &&
      !sample.hidden && !sample.closest('.settings-content')?.inert && patternReacts(editorTheme());
    return [beatPortrait?.isConnected, patternLayer?.isConnected && patternReacts(theme),
      waveBeatCanvas?.isConnected && !fluidWave?.outside, preview, particleLayer?.isConnected && theme.particleBeat > 0, Boolean(winWave?.engine && winWave.playing)];
  }

  function paintAudioEffects([portrait, pattern, wave, preview, particles], t, input, bins, dt, now) {
    const bass = portrait || pattern || wave || preview || particles ? bassEnvelope(bins, input?.analyser?.context.sampleRate || 48000) : 0;
    const patternLevel = (state, settings, signal) => followBeat(state, input, signal, dt,
      settings.patternBeatSensitivity, settings.patternBeatRelease) * settings.patternBeatStrength / 100;
    const portraitFading = portrait && paintBeat(t, input, bass, dt);
    const livePattern = pattern ? patternLevel(patternBeatState, t, bass) : 0;
    const liveWave = wave ? followBeat(waveBeatState, input, bass, dt, t.waveSensitivity, t.waveRelease) * t.waveBeat / 100 : 0;
    const particlePulse = particles ? followBeat(particleBeatState,input,bass,dt,70,260) * theme.particleBeat / 100 : 0;
    if (particles) {
      const value=String(Math.round(particlePulse*32)/32);
      if (particleLayer.style.getPropertyValue('--sky-beat')!==value) particleLayer.style.setProperty('--sky-beat',value);
    }
    else resetBeatEnvelope(particleBeatState);
    if (!pattern) resetBeatEnvelope(patternBeatState);
    if (!wave) resetBeatEnvelope(waveBeatState);
    paintPatternBeat(patternLayer, livePattern, now);
    paintWaveBeat(liveWave);
    if (preview) {
      const pulse = bins ? bass : Math.exp(-8 * (now / 720 % 1));
      paintPatternBeat($('ymc-pattern-sample'), patternLevel(patternPreviewBeatState, editorTheme(), pulse), now);
    } else {
      resetBeatEnvelope(patternPreviewBeatState);
      paintPatternBeat($('ymc-pattern-sample'), 0);
    }
    return portraitFading || livePattern > 0 || liveWave > 0 || particlePulse > 0 || preview;
  }

  function spectrumTick(now) {
    spectrumFrame = undefined;
    const background = backgroundSpectrumActive();
    const overlay = overlaySpectrum && theme.visualizer && activeDialog === 'now';
    const preview = previewActive();
    const effects = activeAudioEffects();
    const visual=background || overlay || preview || effects.some(Boolean);
    if (document.hidden || !(visual || analysingLyrics())) {
      clearVisualBeats();
      releaseSpectrumInput();
      spectrumSignal = 'idle';
      return;
    }
    // A track change must not change the equalizer cadence. Throttle only
    // auxiliary effects during editor work, never an active spectrum.
    const page=background && theme.spectrumPlacement==='page';
    const busy=scrolling || !background && !overlay && (now<editorBusyUntil || activeDialog==='editor' && editorTab==='library');
    const fps=busy ? 15 : secondary ? 18 : page || overlay || activeDialog==='editor' ? 30 :
      background || preview ? 60 : 36;
    const interval=1000/fps;
    if (spectrumInterval!==interval) {
      spectrumInterval=interval;
      nextSpectrumFrame=lastSpectrumFrame+interval;
    }
    if (now+.8 < nextSpectrumFrame) {
      spectrumFrame = requestAnimationFrame(spectrumTick);
      return;
    }
    nextSpectrumFrame=frameDeadline(now,nextSpectrumFrame,interval);
    if (now >= spectrumCheckAt) {
      spectrumCheckAt = now + (spectrumInput?.heard && !spectrumInput.media.paused ? 450 : 120);
      if (isStyled()) spectrumConnection = syncSpectrumInput(now,visual ? null : lyricView?.analyseMedia);
      else {
        releaseSpectrumInput();
        spectrumConnection = 'idle';
      }
    }
    const input = spectrumInput;
    let bins;
    if (input?.analyser?.context.state === 'running' && !input.media.paused) {
      input.analyser.getFloatFrequencyData(input.bins);
      if (input.bins.some(value => value > -88)) {
        bins = input.bins;
        input.signalAt = now;
        input.heard = true;
      }
    }
    spectrumSignal = bins ? 'live' : spectrumConnection;
    if (!visual) {
      // Lyrics only need the raw FFT. Skip normalization and all canvas work.
      lastSpectrumFrame=now;
      if (bins) spectrumFrame=requestAnimationFrame(spectrumTick);
      else spectrumCheckAt=now+350;
      return;
    }
    const t = visualTheme();
    const dt = Math.min(70, now - (lastSpectrumFrame || now - 16));
    lastSpectrumFrame = now;
    if (bins && t.normalizeEffects) {
      // The lyric detector needs the unmodified spectrum even when the
      // visualizer is compensating for changes in volume.
      if (analysingLyrics()) {
        input.visualBins??=new Float32Array(bins.length);
        input.visualBins.set(bins);
        bins=input.visualBins;
      }
      normalizeVisualBins(input, bins, dt);
    }
    if (winWave?.engine) feedWinWave(winWave,bins,input?.analyser?.context.sampleRate || 48000,now);
    const drawSpectrum = background || overlay;
    if (drawSpectrum) updateSpectrumLevels(t, bins, input?.analyser?.context.sampleRate || 48000, dt);
    const fading = drawSpectrum && spectrumLevels.subarray(0, t.spectrumBands).some(level => level > .004);
    const beatFading = paintAudioEffects(effects, t, input, bins, dt, now);
    const spectrumTheme = t;
    if (background && activeDialog !== 'now') {
      if (barCanvas.dataset.signal !== spectrumSignal) barCanvas.dataset.signal = spectrumSignal;
      setText($('ymc-bar-status'), SPECTRUM_STATUS[spectrumSignal]);
      paintSpectrum(barCanvas, spectrumTheme, spectrumLevels, spectrumPeaks, fading);
    }
    if (overlay) paintSpectrum($('ymc-spectrum'), spectrumTheme, spectrumLevels, spectrumPeaks, fading);
    if (preview) {
      const sample = previewVisual('spectrum');
      if (bins) updateSpectrumLevels(sample, bins, input.analyser.context.sampleRate, dt, previewLevels, previewPeaks);
      else {
        const time = reducedMotion() ? 0 : now / 900;
        for (let i = 0; i < sample.spectrumBands; i++) {
          const position = i / sample.spectrumBands;
          const envelope = .65 * Math.exp(-position * 2.4) + .20;
          const signal = envelope * (.56 + .22 * Math.cos(position * 25 + time) + .16 * Math.sin(position * 52 - time * 1.4));
          demoLevels[i] = Math.min(1, signal * sample.spectrumGain / 125);
        }
      }
      const previewCanvas = $('ymc-spectrum-preview');
      previewCanvas.style.opacity = String(sample.spectrumOpacity / 100);
      paintSpectrum(previewCanvas, sample, bins ? previewLevels : demoLevels, bins ? previewPeaks : demoLevels, true);
      setText($('ymc-spectrum-preview-label'), bins ? 'Сигнал текущего трека' : 'Макет без звука');
    }
    if (bins || fading || beatFading || preview && !reducedMotion()) {
      spectrumFrame = requestAnimationFrame(spectrumTick);
    } else {
      // Refresh and media events wake the canvas; a paused track needs no frame loop.
      spectrumCheckAt = now + 350;
    }
  }

  function syncSpectrumAnimation(force = false) {
    if (!shadow) return;
    if (!overlaySpectrum) releaseSpectrumSurface($('ymc-spectrum'));
    if (!previewActive()) releaseSpectrumSurface($('ymc-spectrum-preview'));
    if (!document.hidden && (backgroundSpectrumActive() || overlaySpectrum || previewActive() || activeAudioEffects().some(Boolean) || analysingLyrics())) {
      if (spectrumFrame === undefined && (force || performance.now() >= spectrumCheckAt)) {
        if (force) spectrumCheckAt = 0;
        spectrumFrame = requestAnimationFrame(spectrumTick);
      }
      return;
    }
    if (spectrumFrame !== undefined) cancelAnimationFrame(spectrumFrame);
    spectrumFrame = undefined;
    spectrumSignal = 'idle';
    clearVisualBeats();
    releaseSpectrumInput();
    spectrumCheckAt = lastSpectrumFrame = 0;
    spectrumPreferred = spectrumSource = undefined;
  }

  function stopSpectrum() {
    overlaySpectrum = false;
    syncSpectrumAnimation();
  }

  const STYLE = `
    :host{all:initial;color-scheme:dark;--bg:#15131c;--player-bg:var(--bg);--fg:#f6f1ff;--accent:#bd8cff;--art-start:var(--bg);--art-end:var(--accent);--muted:color-mix(in srgb,var(--fg) 78%,var(--bg));--border:color-mix(in srgb,var(--fg) 18%,var(--bg));--control:color-mix(in srgb,var(--fg) 7%,var(--bg));--hover:color-mix(in srgb,var(--accent) 24%,var(--bg));font:14px/1.45 system-ui,"Segoe UI",sans-serif;color:var(--fg)}
    *,*::before,*::after{box-sizing:border-box}
    [hidden]{display:none!important}
    button,input,select,textarea{font:inherit}
    button{cursor:pointer}
    button:disabled{opacity:.45;cursor:default}
    :focus-visible{outline:2px solid var(--accent);outline-offset:3px}
    .btn{padding:8px 12px;border:1px solid var(--border);border-radius:9px;background:var(--control);color:var(--fg);font-weight:600}
    .btn:hover:not(:disabled){background:var(--hover)}
    #ymc-builder-area,#ymc-builder-frame{position:fixed;pointer-events:none}
    #ymc-builder-area{box-shadow:inset 0 0 0 1px var(--accent)}
    #ymc-builder-frame{pointer-events:auto;touch-action:none;cursor:move;border:2px solid var(--accent);border-radius:8px;background:color-mix(in srgb,var(--accent) 9%,transparent)}
    #ymc-builder-frame [data-resize]{position:absolute;right:-7px;bottom:-7px;width:18px;height:18px;border:2px solid var(--bg);border-radius:50%;background:var(--accent);cursor:nwse-resize}
    #ymc-builder-area{inset:0;pointer-events:auto;touch-action:none;cursor:crosshair}
    #ymc-builder-frame{min-height:0;min-width:0}
    #ymc-builder-tools{position:fixed;right:12px;top:clamp(12px,5vh,54px);max-height:90dvh;width:min(var(--widget-width,clamp(340px,31vw,560px)),calc(100vw - 24px));pointer-events:auto;display:flex;flex-direction:column;overflow:hidden;border:1px solid var(--border);border-radius:20px;background:var(--bg);color:var(--fg);box-shadow:0 12px 44px #0004}
    #ymc-builder-tools header,#ymc-builder-tools footer{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px}
    #ymc-builder-tools header strong{font-size:18px}
    #ymc-builder-tools footer{border-top:1px solid var(--border)}
    #ymc-builder-tools[data-folded]{width:auto}
    #ymc-builder-tools[data-folded] :is(.widget-scroll,footer,#ymc-builder-warning){display:none}
    .widget-scroll{padding:0 14px 12px;overflow:auto;overscroll-behavior:contain}
    .widget-scroll>label{display:grid;grid-template-columns:6em 1fr;align-items:center;margin:8px 0}
    .widget-scroll :is(input,select){min-width:0}
    #ymc-builder-cards{max-height:clamp(116px,32vh,390px);overflow:auto;overscroll-behavior:contain;padding:3px;display:grid;grid-template-columns:1fr 1fr;gap:6px}
    .widget{position:relative;border:1px solid var(--border);border-radius:12px;background:var(--control)}
    .widget[aria-current=true]{border-color:var(--accent);background:var(--hover)}
    .widget button{display:grid;gap:3px;padding:8px;width:100%;text-align:left;border:0;background:none;color:var(--fg);cursor:grab}
    .widget span{font:650 18px/1.25 ui-rounded,system-ui;color:var(--accent)}
    .widget[data-present=false] span{color:var(--muted)}
    .widget[data-block^=cover] span,.widget[data-block=portrait] span{width:27px;height:25px;display:grid;place-items:center;background:linear-gradient(135deg,var(--accent),var(--art-end));color:var(--bg);border-radius:5px}
    .widget[data-block=portrait] span{border-radius:50%}
    .line>input[type=checkbox]{appearance:none;position:relative;flex:none;width:32px;height:19px;border:1px solid var(--border);border-radius:20px;background:var(--control);cursor:pointer}
    .line>input[type=checkbox]::after{content:"";position:absolute;top:3px;left:3px;width:11px;height:11px;border-radius:50%;background:var(--muted)}
    .line>input[type=checkbox]:checked{background:var(--accent)}
    .line>input[type=checkbox]:checked::after{translate:13px 0;background:var(--store-cta-fg)}
    @media(prefers-reduced-motion:no-preference){.line>input[type=checkbox],.line>input[type=checkbox]::after{transition:translate .2s cubic-bezier(.2,.8,.25,1),background-color .18s}}
    @media(forced-colors:active){.line>input[type=checkbox]{appearance:auto}.line>input[type=checkbox]::after{display:none}}
    #ymc-builder-frame [data-edge]{position:absolute}
    [data-edge=left],[data-edge=right]{top:8%;height:84%;width:12px;cursor:ew-resize}
    [data-edge=left]{left:-6px}[data-edge=right]{right:-6px}
    [data-edge=top],[data-edge=bottom]{left:8%;width:84%;height:12px;cursor:ns-resize}
    [data-edge=top]{top:-6px}[data-edge=bottom]{bottom:-6px}
    #ymc-builder-grip{position:absolute;inset:0 auto 0 0;width:10px;cursor:ew-resize;touch-action:none;z-index:2}
    #ymc-builder-cards{display:flex;flex-direction:column;max-height:none;overflow:visible;gap:12px}
    #ymc-builder-tools footer{flex-wrap:wrap}
    #ymc-builder-cards .widget>button{padding:16px;min-height:110px;gap:10px;overflow:hidden}
    #ymc-builder-cards .widget>button b{font-size:14px}
    #ymc-builder-cards .widget>button span{font-size:clamp(20px,2vw,32px);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #ymc-builder-cards .widget:is([data-block^=cover],[data-block=portrait]) span{width:76px;height:76px;background:#888 center/cover no-repeat;color:#ddd}
    #ymc-builder-cards .widget span[data-silhouette]{background:radial-gradient(circle at 50% 34%,#afb1b4 0 17%,transparent 18%),radial-gradient(ellipse at 50% 100%,#afb1b4 0 37%,transparent 38%),#5c6065}
    .widget[data-block=wheel] span i{display:flex;gap:8px;align-items:center;font:550 14px/1.5 system-ui;color:var(--fg)}
    .widget[data-block=wheel] span i:not(:nth-child(2)){opacity:.72;margin-left:10px}
    .widget[data-block=wheel] span :is(svg,img){width:23px;height:23px;fill:currentColor;object-fit:cover}
    .widget span:is([data-face=analog],[data-face=orbit]){position:relative;width:64px;height:64px;border:2px solid currentColor;border-radius:50%;background:var(--control)}
    .widget span:is([data-face=analog],[data-face=orbit])::before,.widget span:is([data-face=analog],[data-face=orbit])::after{content:"";position:absolute;bottom:50%;left:49%;width:3px;height:30%;border-radius:4px;background:currentColor;transform-origin:bottom;transform:rotate(var(--hour))}
    .widget span:is([data-face=analog],[data-face=orbit])::after{height:40%;width:2px;transform:rotate(var(--minute))}
    .widget span[data-face=folio]{font-family:Georgia,serif!important;font-style:italic}
    .widget input[type=range]{position:static;width:100%}
    #ymc-builder-adjust{padding:0 16px 14px;display:grid;grid-template-columns:max-content minmax(0,1fr);column-gap:8px}
    #ymc-builder-adjust>label{grid-column:1/-1;grid-template-columns:subgrid}
    #ymc-builder-adjust>button{grid-column:1/-1;justify-self:start}
    #ymc-builder-adjust label{display:grid;align-items:center;margin-bottom:8px}
    @media(prefers-reduced-motion:no-preference){#ymc-builder-adjust:not([hidden]){animation:ymc-panel-enter .2s ease-out}}
    .widget b{font-size:11px;font-weight:560}
    .widget input{position:absolute;right:6px;top:6px;accent-color:var(--accent)}
    #ymc-builder-warning{margin:4px 14px;font-size:12px;color:var(--fg);border-inline-start:2px solid var(--accent);padding-inline-start:8px}
    #ymc-builder-warning:empty{display:none}
    @media(prefers-reduced-motion:no-preference){
      .btn,.widget,.section-switch input{transition:background-color .18s,border-color .18s,box-shadow .18s}
      /* Avoid starting hundreds of per-control transitions while a preset
         already changes the whole editor palette. */
      #ymc-editor[data-applying-preset] :is(.btn,.widget,.section-switch input){transition:none}
      input[type=range]::-webkit-slider-thumb{transition:scale .16s ease-out}
      input[type=range]:active::-webkit-slider-thumb{scale:1.12}
      [data-pane]:not([hidden]),.guide-card,#ymc-builder-tools:not([hidden]){animation:ymc-panel-enter .22s cubic-bezier(.22,1,.36,1)}
      @keyframes ymc-panel-enter{from{opacity:.4;translate:0 4px}to{opacity:1;translate:0}}
    }
    .head-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
    .btn.primary{background:var(--hover);border-color:var(--accent)}
    .shade{position:fixed;inset:0;background:#090610ad;pointer-events:auto}
    #ymc-pick-surface{position:fixed;inset:0 var(--ymc-dock) 0 0;pointer-events:auto;cursor:crosshair;-webkit-app-region:no-drag;touch-action:none}
    #ymc-pick-outline{position:fixed;pointer-events:none;outline:2px solid var(--accent);outline-offset:-2px;border-radius:4px;background:color-mix(in srgb,var(--accent) 10%,transparent)}
    #ymc-editor[data-pick-filter] :is(#ymc-guide-offer,#ymc-shop-nav,[data-pick-omit]){display:none!important}
    .pick-caption{display:flex;align-items:center;justify-content:space-between;gap:4px 10px;flex-wrap:wrap}
    #ymc-pick-hint{margin:8px 0 2px}
    #ymc-pick-related{font-size:12px;padding:5px 8px;margin-top:6px}
    [data-pick-focus]{position:relative;isolation:isolate;border-radius:9px;
      --pick-ink:color-mix(in oklab,var(--accent) 72%,var(--fg));
      background:color-mix(in srgb,var(--accent) 8%,transparent);
      box-shadow:0 0 14px color-mix(in srgb,var(--accent) 16%,transparent)}
    [data-pick-focus]::after{content:"";position:absolute;inset:-3px;border-radius:12px;pointer-events:none;z-index:1;
      padding:2px;background:linear-gradient(112deg,var(--pick-ink) 10%,var(--accent) 31%,
        color-mix(in oklab,var(--fg) 83%,var(--accent)) 48%,var(--pick-ink) 65%,var(--accent) 92%) 0% 50% / 245% 100%;
      mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude}
    @media(prefers-reduced-motion:no-preference){
      [data-pick-focus]::after{animation:ymc-setting-glint 1.65s ease-in-out 2 alternate}
      @keyframes ymc-setting-glint{to{background-position:100% 50%}}
    }
    @media(forced-colors:active){[data-pick-focus]{outline:2px solid Highlight;outline-offset:2px}}

    #ymc-editor{position:fixed;inset:0 0 0 auto;width:var(--ymc-dock);pointer-events:auto;display:flex;flex-direction:column;-webkit-app-region:no-drag}
    .panel{position:relative;flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;background:var(--bg);border-left:1px solid var(--border);padding:0 clamp(10px,2vw,20px) 24px}
    #ymc-resize{position:absolute;inset:0 auto 0 -6px;width:12px;z-index:5;cursor:ew-resize;touch-action:none;user-select:none}
    #ymc-resize::after{content:"";position:absolute;top:50%;left:4px;width:4px;height:44px;translate:0 -50%;border-radius:6px;background:var(--muted);opacity:.45}
    #ymc-resize:is(:hover,:focus-visible)::after,#ymc-editor[data-resizing] #ymc-resize::after{height:58px;background:var(--accent);opacity:1}
    .editor-footer{position:relative;z-index:4;flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;
      padding:8px clamp(10px,2vw,20px);background:var(--bg);border-top:1px solid var(--border);border-left:1px solid var(--border)}
    .editor-footer .muted{margin:0;font-variant-numeric:tabular-nums}
    .update-trigger{display:inline-flex;align-items:center;gap:6px;padding:5px 8px;font-size:12px}
    .update-trigger svg{width:15px;height:15px}
    .update-trigger[data-available]{border-color:var(--accent)}
    .update-card{position:absolute;inset:auto 10px calc(100% + 8px);padding:12px;max-height:min(54vh,440px);
      overflow:auto;overscroll-behavior:contain;background:var(--bg);border:1px solid var(--border);
      border-radius:13px;box-shadow:0 8px 28px #0007}
    .update-card .buttons{margin-bottom:0}
    #ymc-update-notes{white-space:pre-wrap}
    .update-toast{position:fixed;top:36px;right:clamp(12px,calc(var(--ymc-reserved-width) + 12px),max(12px,calc(100vw - 354px)));
      z-index:8;width:min(342px,calc(100vw - 24px));padding:12px;pointer-events:auto;touch-action:pan-y;
      background:var(--bg);border:1px solid var(--accent);border-radius:13px;box-shadow:0 8px 26px #0006}
    .update-toast-head{display:flex;align-items:flex-start;justify-content:space-between;gap:6px}
    .update-toast-head strong{font-size:13px}
    .update-toast .muted{margin:2px 0 0}
    .update-toast .btn{padding:5px 9px;font-size:12px}
    #ymc-update-toast-open{margin-top:8px}
    .head{position:sticky;top:0;background:var(--bg);padding:calc(14px + var(--ymc-editor-top,0px)) 0 9px;border-bottom:1px solid var(--border);z-index:2}
    .headrow,.line,.tabs{display:flex;align-items:center;gap:10px}
    .headrow,.line{justify-content:space-between}
    .head .headrow{flex-wrap:wrap;row-gap:6px}
    .tabs,.shop-nav,.editor-tools{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
    .tabs{padding:8px 0;margin-top:6px;border-radius:11px}
    .tabs button,.shop-nav button,.editor-tools button{white-space:nowrap;font-size:12px;padding:6px 8px}
    .tabs [aria-pressed=true],.shop-nav [aria-pressed=true],.editor-tools [aria-pressed=true]{border-color:var(--accent);background:var(--hover)}
    .head-actions button{display:inline-grid;place-items:center;min-width:36px;min-height:36px;-webkit-app-region:no-drag}
    .head-actions button:is(#ymc-undo,#ymc-redo){padding:5px 10px;font-size:17px;line-height:1.2}
    .head-actions .head-icon{padding:5px 8px;font-size:16px;line-height:1.25}
    .editor-tools input{flex:1 1 120px;min-width:100px;font-size:12px}
    .shop-nav{margin-top:8px}
    .settings-results{max-height:25vh;overflow:auto;overscroll-behavior:contain;margin-top:7px;padding:6px;border:1px solid var(--border);border-radius:9px;background:var(--control)}
    .settings-results button{display:block;width:100%;text-align:start;padding:6px 8px;border:0;border-radius:6px;background:transparent;color:var(--fg);font-size:12px}
    .settings-results button:hover,.settings-results button:focus-visible{background:var(--hover)}
    .settings-results small{display:block;color:var(--muted);font-size:11px}
    .settings-results p{margin:4px 8px}
    .pane-intro{padding:15px 0 6px;color:var(--muted)}
    .pane-intro h2{color:var(--fg);font-size:16px;letter-spacing:0}
    .pane-intro p{font-size:12px}
    .section-label{font-size:11px;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);margin:18px 0 7px}
    #ymc-editor[data-pick-filter] [data-pane]{display:block!important}
    #ymc-editor[data-pick-filter] [data-pane] :is(section:not([data-picked]),.section-label,.pane-intro),
    #ymc-editor[data-pick-filter] [data-pane] > :not(section,.settings-group),
    #ymc-editor[data-pick-filter] .settings-group:not(:has([data-picked])){display:none!important}
    .tabs{flex-wrap:wrap}
    #ymc-plugins>.plugin-card{margin-bottom:12px}
    .plugin-card{padding:16px;border:1px solid var(--border);border-radius:16px;background:var(--control)}
    .plugin-card .line>h3{font-size:16px;text-transform:none;color:inherit;letter-spacing:normal}
    .plugin-card .line>h3,.plugin-card .line>span{margin:0 auto 0 0;overflow-wrap:anywhere}
    .plugin-card [data-settings],.plugin-card [data-info]{border-top:1px solid var(--border);padding-top:12px;margin-top:12px}
    .plugin-card [data-exceptions]{margin:8px 0 16px}
    .plugin-card [data-plugin-action="remove"]{color:var(--fg);background:color-mix(in srgb,#d94444 17%,transparent)}
    .plugin-card [data-check]:empty{display:none}
    .settings-section{border:1px solid var(--border);border-radius:12px;background:var(--control);margin:7px 0;padding:0;overflow:clip}
    .settings-section[data-feature]{border-color:color-mix(in srgb,var(--accent) 33%,var(--border))}
    .settings-heading{display:flex;align-items:center;gap:10px;padding-inline-end:12px}
    .settings-heading h3{flex:1;min-width:0;margin:0;text-transform:none;letter-spacing:0}
    .section-toggle{width:100%;display:flex;align-items:center;gap:10px;justify-content:space-between;text-align:start;
      background:transparent;color:var(--fg);border:0;padding:10px 12px;border-radius:10px}
    .section-toggle:hover{background:var(--hover)}
    .section-toggle strong,.section-toggle small{display:block;overflow-wrap:anywhere}
    .section-toggle strong{font-size:13px;font-weight:675}
    .section-toggle small{font-size:11px;font-weight:400;color:var(--muted);margin-top:1px}
    .section-arrow{flex:none;font-size:16px;line-height:1;transition:rotate .18s ease;color:var(--muted)}
    .section-toggle[aria-expanded=true] .section-arrow{rotate:90deg}
    .section-switch{margin:0!important}
    .section-switch label{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
    .section-switch input{appearance:none;margin:0;width:34px;height:20px;border:1px solid var(--border);
      border-radius:14px;background:var(--bg);display:grid;align-items:center;padding:2px;cursor:pointer}
    .section-switch input::before{content:"";width:14px;height:14px;border-radius:50%;background:var(--muted);transition:translate .17s ease}
    .section-switch input:checked{background:var(--accent);border-color:var(--accent)}
    .section-switch input:checked::before{translate:13px;background:var(--store-cta-fg,var(--bg))}
    .settings-fold{--fold-duration:205ms;--fold-easing:cubic-bezier(.22,.7,.25,1);display:grid;grid-template-rows:1fr;opacity:1;visibility:visible;
      transition:grid-template-rows var(--fold-duration) var(--fold-easing),opacity 155ms ease;min-width:0}
    .settings-fold[inert]{grid-template-rows:0fr;opacity:0;pointer-events:none;visibility:hidden;
      transition:grid-template-rows var(--fold-duration) var(--fold-easing),opacity 155ms ease,visibility 0s var(--fold-duration)}
    .settings-fold[data-jump],.settings-fold[data-jump] .settings-fold{transition:none}
    .settings-inner{min-height:0;overflow:hidden;min-width:0}
    .settings-fold[data-resting][inert]>.settings-inner{content-visibility:hidden}
    .settings-content>.settings-inner>.settings-pad{padding:7px 12px 12px}
    .settings-content>.settings-inner>.settings-pad::after{content:"";display:block;clear:both}
    .settings-section :is(input[type=color],input[type=text],select,textarea){background:var(--bg)}
    .settings-section .block-reset{float:none;margin:10px 0 0}
    .settings-more{border:1px solid var(--border);border-radius:9px;margin:10px 0 0;padding:8px 10px}
    .settings-more summary{cursor:pointer;color:var(--fg);font-size:12px;font-weight:650}
    .settings-more[open] summary{margin-bottom:8px}
    .settings-more .grid{margin-bottom:7px}
    #ymc-theme-status{padding:9px 0 6px;border:0}
    #ymc-theme-status h3{display:none}
    #ymc-theme-status .line{margin:0 0 7px}
    #ymc-smart-preview{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin:8px 0}
    #ymc-smart-preview span{min-width:0;display:grid;gap:2px;padding:4px 5px;border:1px solid var(--border);
      border-radius:6px;color:var(--muted);font-size:10px}
    #ymc-smart-preview span::before{content:"";height:10px;background:var(--role-color);border-radius:4px}
    #ymc-smart-preview span[data-role=spectrumMid]::before{background:var(--role-spectrum)}
    #ymc-smart-preview code{font-size:10px;overflow:hidden;text-overflow:ellipsis}
    .spectrum-sample{margin:7px 0;border:1px solid var(--border);border-radius:9px;overflow:hidden;background:linear-gradient(155deg,var(--art-start),var(--art-end))}
    #ymc-spectrum-preview{display:block;width:100%;height:112px;margin:0;opacity:var(--ymc-spectrum-alpha,1)}
    .spectrum-sample p{margin:0;padding:4px 7px;background:var(--bg)}
    @media(prefers-reduced-motion:reduce){.settings-fold,.settings-fold[inert],.section-arrow,.section-switch input::before{transition:none}}
    .guide-offer{margin-top:12px;padding:12px;border:1px solid var(--accent);border-radius:12px;background:var(--hover);color:var(--fg)}
    .guide-offer p{font-size:12px}
    .guide-offer .buttons{margin-bottom:0}
    h2{font-size:20px;letter-spacing:-.4px;margin:0}
    h3{font-size:12px;text-transform:uppercase;letter-spacing:1px;color:var(--muted);margin:0 0 12px}
    p{margin:6px 0}
    section{padding:16px 0;border-bottom:1px solid var(--border)}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:11px}
    label{display:flex;flex-direction:column;gap:5px;color:var(--muted);font-size:12px}
    input[type=color]{width:100%;height:34px;padding:3px;background:var(--control);border:1px solid var(--border);border-radius:8px;cursor:pointer}
    input[type=range],input[type=checkbox]{accent-color:var(--accent)}
    .line{margin:8px 0}.line input[type=range]{width:min(40%,200px)}.line label{flex:1}
    .range-value{display:flex;align-items:center;min-width:59px;gap:3px;font-size:11px;color:var(--muted)}
    .range-value input{width:53px;padding:3px 4px;border:1px solid var(--border);border-radius:6px;background:var(--control);color:var(--fg);font-size:12px;font-variant-numeric:tabular-nums}
    input:disabled,select:disabled{opacity:.48;cursor:default}
    .block-reset{float:right;font-size:11px;padding:3px 7px;margin:-4px 0 3px 8px}
    input[type=text],input[type=search],select,textarea{width:100%;padding:8px;background:var(--control);color:var(--fg);border:1px solid var(--border);border-radius:9px}
    textarea{min-height:150px;resize:vertical;font:12px/1.4 Consolas,monospace}
    .buttons{display:flex;flex-wrap:wrap;gap:7px;margin:9px 0}
    .muted,.notice,.error{font-size:12px;color:var(--muted);overflow-wrap:anywhere}
    .error{color:#ffb4b4}.error:empty,.notice:empty{display:none}
    .pill{font-size:11px;color:var(--fg);background:var(--control);border-radius:99px;padding:4px 8px;display:inline-block}
    .preview-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:7px;padding:6px 8px;border:1px solid var(--accent);
      border-radius:9px;background:var(--control)}
    .preview-toolbar p{flex:1 1 130px;margin:0}
    .preview-toolbar .btn{padding:5px 8px;font-size:12px}
    .pattern-sample{position:relative;height:110px;isolation:isolate;overflow:hidden;margin:9px 0;border:1px solid var(--border);
      border-radius:10px;background:linear-gradient(145deg,var(--art-start),var(--art-end))}
    ${patternRules('.pattern-sample')}
    .pattern-seed{display:flex;align-items:end;gap:8px;flex-wrap:wrap;margin:8px 0}
    .pattern-seed input{padding:5px;max-width:98px;border:1px solid var(--border);border-radius:7px;background:var(--bg);color:var(--fg)}
    .portrait-preview{display:flex;align-items:center;gap:10px;min-height:116px;margin:9px 0 12px;padding:4px 12px;border:1px solid var(--border);border-radius:12px;background:linear-gradient(135deg,var(--art-start),var(--art-end));overflow:hidden}
    .portrait-preview svg{flex:none;width:108px;height:108px}
    .portrait-preview-label{padding:5px 8px;border-radius:8px;background:var(--bg);color:var(--fg);font-size:12px}
    .portrait-chip{display:inline-block;width:10px;height:10px;margin-inline-end:5px;border:1px solid var(--fg);border-radius:50%}
    .playlist-preview{display:grid;gap:9px;padding:13px;margin:10px 0 12px;border:1px solid var(--border);border-radius:12px;color:var(--playlist-ink)}
    .playlist-preview-nav{display:flex;gap:6px}
    .playlist-preview-nav span{display:grid;place-items:center;width:25px;height:25px;font-size:18px;line-height:1;background:var(--playlist-nav);color:var(--playlist-nav-ink);border-radius:var(--playlist-nav-round)}
    .playlist-preview-title,.playlist-preview-controls{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
    .playlist-preview-title small,.playlist-preview-title strong{display:block}
    .playlist-preview-title strong{font-size:16px}
    .playlist-preview-cover{width:42px;height:42px;display:grid;place-items:center;border-radius:var(--playlist-cover,9px);background:linear-gradient(135deg,#ef795e,#9d2334);color:#ffe2da;font-size:21px}
    .playlist-preview-controls span{padding:5px 9px;border-radius:var(--playlist-round,20px);background:var(--button-fill);color:var(--button-ink);font-size:11px;font-weight:700}
    .playlist-preview-controls span:hover{background:var(--button-hover);color:var(--button-hover-ink)}
    .playlist-preview-controls [data-preview=filter]{box-shadow:inset 0 0 0 1px var(--playlist-filter-border)}
    .playlist-preview-controls [data-selected]{box-shadow:inset 0 0 0 1px var(--playlist-selected)}
    .playlist-preview-search{border-radius:var(--playlist-search-round);padding:5px 9px;background:var(--playlist-search);color:var(--playlist-search-ink);font-size:11px}
    .swatches{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 10px}
    #ymc-smart-groups .range-value input{width:62px}
    #ymc-smart-groups h4{margin:14px 0 0;padding-top:12px;border-top:1px solid var(--border);font-size:13px}
    .smart-group+.smart-group{border-top:1px solid var(--border)}
    #ymc-contrast-issues{padding-inline-start:18px;margin-block:6px}
    #ymc-palette-variants .btn{padding:4px 7px;font-size:11px}
    #ymc-palette-variants [aria-pressed=true]{background:var(--hover);border-color:var(--accent)}
    .store-backup{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:15px 0;padding:14px;
      border:1px solid var(--border);border-radius:14px;background:color-mix(in srgb,var(--accent) 6%,transparent)}
    .store-backup>div:first-child{flex:1 1 270px}.store-backup .muted{margin:4px 0 0}
    .store-backup .buttons{margin:0;flex-wrap:wrap}
    .store-heading,.store-tools,.store-save{display:flex;gap:10px;justify-content:space-between;align-items:center;flex-wrap:wrap}
    .store-heading h2{font-size:24px}.store-heading h2 span{color:var(--accent)}
    .store-tools{margin:9px 0 15px}
    .store-groups{display:flex;gap:5px;flex-wrap:wrap}
    .store-groups button{padding:6px 9px;border-radius:20px}
    .store-groups [aria-pressed=true]{border-color:var(--accent);background:var(--hover)}
    #ymc-store-search{width:min(240px,100%)}
    .store-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,145px),1fr));gap:9px}
    .store-card{display:grid;gap:6px;min-width:0;padding:7px;border:1px solid var(--border);border-radius:10px;background:var(--control);color:var(--fg)}
    .store-card:hover,.store-card:has([aria-pressed=true]){border-color:var(--accent);background:var(--hover)}
    .store-card-pick{display:grid;grid-template-rows:54px auto auto;gap:4px;text-align:left;padding:0;border:0;background:none;color:inherit;min-width:0}
    .store-card-action{border:0;border-radius:20px;background:var(--accent);color:var(--store-cta-fg);font-weight:700;padding:4px 8px;font-size:11px}
    .store-card-action:hover:not(:disabled){filter:brightness(1.1)}
    .store-card strong,.store-card small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-inline:3px}
    .store-card small{color:var(--muted);white-space:normal;font-size:11px;line-height:1.2}
    .store-preview{display:grid;place-items:center;border-radius:6px;background:linear-gradient(140deg,var(--hover),var(--bg));font-size:22px;color:var(--accent)}
    .palette-gradients{display:flex;flex-wrap:wrap;gap:6px}
    .palette-gradients span{border:1px solid var(--border);border-radius:6px;padding:4px 8px;font-size:11px;font-weight:700}
    .store-empty{padding:14px 0}
    .store-save label{flex:1;min-width:min(100%,210px)}
    .head-actions .btn{text-decoration:none}
    .buttons a.btn{text-decoration:none}
    .portrait-preview-art{position:relative;isolation:isolate;flex:none;width:108px;height:108px}
    .sidebar-items{display:grid;gap:6px;list-style:none;padding:0;margin:10px 0}
    .sidebar-items li{display:grid;grid-template-columns:minmax(0,1fr) auto auto auto;align-items:center;gap:5px}
    .sidebar-items li span{overflow-wrap:anywhere}
    .sidebar-items .btn{padding:5px 8px;min-height:32px}
    [data-auto-locked]{opacity:.60;filter:grayscale(.85)}
    .settings-group + .settings-group{margin-top:18px}
    .settings-group > .section-label{margin:0 0 6px 4px}
    #ymc-lyric-source-order{margin:4px 0;padding-inline-start:24px}
    #ymc-lyric-source-order li{padding:7px 0;border-bottom:1px solid var(--border)}
    #ymc-lyric-source-order li:last-child{border-bottom:0}
    #ymc-lyric-source-order li > div{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:6px;align-items:center}
    #ymc-lyric-source-order button{min-inline-size:34px;padding:4px 8px}
    [data-section-lock] .section-toggle{opacity:1}
    [data-section-lock] .section-toggle small{display:none}
    [data-section-lock] .section-toggle strong::after{content:"Умная тема";margin-inline-start:8px;font-size:10px;color:var(--muted);font-weight:500}
    .release-dialog{pointer-events:auto;box-sizing:border-box;width:min(510px,calc(100vw - 32px));max-height:calc(100dvh - 40px);
      border:1px solid var(--border,#8887);border-radius:22px;padding:24px;color:var(--fg,#f8f6ff);background:var(--bg,#21182e);
      box-shadow:0 20px 80px #0006;}
    #ymc-story{margin:auto;pointer-events:auto;background:#100e12;color:#fff5df;border:1px solid #ffffff28;
      width:min(1180px,96vw,calc(151dvh - 209px));min-width:min(460px,93vw);max-width:96vw;max-height:96dvh;
      border-radius:18px;padding:0;overflow:auto;box-sizing:border-box;box-shadow:0 22px 100px #0009}
    #ymc-story::backdrop{background:#070609dc}
    #ymc-story-card{width:100%;height:auto;display:block;touch-action:pan-y pinch-zoom;cursor:grab;user-select:none}
    #ymc-story-card:active{cursor:grabbing}
    #ymc-story{overscroll-behavior:contain}
    #ymc-story footer{padding:10px 18px 14px}
    #ymc-story .buttons{align-items:center;margin:5px 0;gap:6px}
    #ymc-story .btn{font:600 13px Arial;color:#fff5df;background:#2d2930;border:0;border-radius:12px;padding:9px 13px}
    #ymc-story .btn:hover{background:#514a55}
    #ymc-story #ymc-story-next:not(:disabled){background:#d5ff49;color:#100e12}
    #ymc-story .btn:disabled{opacity:.38;cursor:default}
    #ymc-story #ymc-story-back,#ymc-story #ymc-story-next{font:600 20px/1 Arial;padding:8px 16px}
    #ymc-story button:focus-visible{outline:2px solid #d5ff49;outline-offset:2px}
    #ymc-story-info{margin-right:auto;font:500 13px Arial}
    #ymc-story-nav{display:flex;gap:5px;align-items:center}
    #ymc-story-nav button{display:block;flex:1;height:23px;padding:0;border:0;background:transparent;cursor:pointer}
    #ymc-story-nav button::after{content:'';display:block;height:4px;border-radius:5px;background:#ffffff42;transition:background .16s}
    #ymc-story-nav button:hover::after{background:#fff5df}
    #ymc-story-nav button[aria-current=true]::after{background:#d5ff49}
    #ymc-story details{margin-top:9px;font:14px Arial;color:#e4dfd7}
    #ymc-story summary{cursor:pointer}
    #ymc-story-slots{display:grid;gap:10px;padding:8px 0;overflow-wrap:anywhere}
    #ymc-story-slots input{display:block;margin-top:5px}
    #ymc-admin-notice{overflow-wrap:anywhere}
    #ymc-admin-body{white-space:pre-wrap;line-height:1.5;max-height:48vh;overflow:auto;user-select:text}
    #ymc-admin-close{min-width:145px;font-variant-numeric:tabular-nums}
    #ymc-recap input[type=date]{min-width:0;width:100%;font:inherit;background:var(--control);color:var(--fg);border:1px solid var(--border);border-radius:7px;padding:6px}
    .release-dialog::backdrop{background:#08061177}
    .release-dialog h2{margin:6px 0;font-size:24px}
    .release-dialog li+li{margin-top:8px}
    .release-dialog header{display:flex;align-items:center;justify-content:space-between;gap:12px}
    @media (prefers-reduced-motion:no-preference){
      .release-dialog[open]{animation:ymc-release-in .22s ease-out both}
      @keyframes ymc-release-in{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}
    }
    .guide-layer{position:fixed;inset:0;z-index:3;pointer-events:none}
    .guide-spot{position:fixed;top:0;left:0;border:2px solid var(--accent);border-radius:12px;box-shadow:0 0 12px var(--hover)}
    .guide-card{position:fixed;top:0;left:0;width:min(316px,calc(100vw - 24px));max-height:min(62dvh,calc(100dvh - 20px));
      overflow:auto;overscroll-behavior:contain;padding:15px;pointer-events:auto;border:1px solid var(--accent);
      border-radius:14px;background:var(--bg);color:var(--fg);box-shadow:0 12px 36px #0008}
    .guide-card h3{font-size:14px;letter-spacing:0;text-transform:none;color:var(--fg);margin:4px 0}
    .guide-card .buttons{margin-bottom:0}
    .guide-all{margin-top:8px;font-size:12px}
    .guide-example{height:49px;display:flex;align-items:center;justify-content:center;gap:5px;overflow:hidden;border:1px solid var(--border);border-radius:8px;margin-top:9px;background:var(--control)}
    .guide-example i{display:block;width:16px;height:23px;border-radius:4px;background:var(--accent);animation:ymc-guide-pulse 1.45s ease-in-out infinite alternate}
    .guide-example i:nth-child(2){animation-delay:-.8s}
    .guide-example i:nth-child(3){animation-delay:-.25s}
    .guide-example i:nth-child(4){animation-delay:-1s}
    .guide-example[data-demo="theme"]{background:linear-gradient(115deg,var(--art-start),var(--art-end),var(--accent))}
    .guide-example[data-demo="cover"]{background:linear-gradient(110deg,#203D32,#394423,#54552A)}
    .guide-example[data-demo="cover"] i{width:27px;height:26px;background:#EFD475;animation:none}
    .guide-example[data-demo="cover"] i:nth-child(1){background:#588D62}
    .guide-example[data-demo="cover"] i:nth-child(3){background:#FBE8AE}
    .guide-example[data-demo="cover"] i:nth-child(4){background:linear-gradient(90deg,#64B97F,#F2D75D,#F3945A)}
    .guide-example[data-demo="spectrum"] i{width:7px;height:28px;background:linear-gradient(var(--accent),#21B3C4);border-radius:8px}
    .guide-example[data-demo="layout"] i{width:32px;border-radius:50%}
    .guide-example[data-demo="library"] i{height:30px;width:44px;background:linear-gradient(140deg,var(--accent),var(--art-end))}
    .guide-example[data-demo="discord"] i{width:26px;height:26px;border-radius:6px}
    .guide-example[data-demo="discord"] b{font-size:11px;margin-left:5px}
    .discord-preview{display:grid;gap:10px;padding:12px;border:1px solid #51525d;border-radius:13px;background:#393a43;color:#f2f3f5}
    .discord-preview-head{font-size:13px;line-height:1.35}
    .discord-preview-body{display:grid;grid-template-columns:62px minmax(0,1fr);gap:10px;align-items:center}
    .discord-art{display:grid;place-items:center;position:relative;width:62px;aspect-ratio:1;border-radius:9px;overflow:hidden;background:#2b2d36;color:#d2d4e0;font-size:24px}
    .discord-art img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    .discord-preview-meta{display:grid;gap:4px;min-width:0;font-size:13px;line-height:1.35}
    .discord-preview-meta>span,.discord-preview-meta>strong{overflow-wrap:anywhere}
    .discord-preview-state{color:#dbdce3}
    .discord-preview-time{display:flex;gap:6px;align-items:center;margin-top:3px;font:11px/1.4 monospace}
    .discord-preview-time progress{flex:1 1 0;min-width:20px;height:5px;accent-color:#f2f3f5}
    .discord-preview .btn{justify-self:start;background:#535563;color:#f2f3f5;border-color:#686a77}
    @keyframes ymc-guide-pulse{from{transform:scaleY(.5);opacity:.65}to{transform:scaleY(1.18);opacity:1}}
    @media(prefers-reduced-motion:reduce){.guide-example i{animation:none}}
    .swatches span{width:25px;height:25px;border:1px solid var(--border);border-radius:5px}
    .focus{display:grid;place-items:center;overflow:auto;padding:18px}
    .now{width:min(500px,100%);max-height:100%;overflow:auto;overscroll-behavior:contain;background:var(--player-bg);--fg:var(--player-fg);color:var(--fg);border:1px solid var(--border);border-radius:20px;padding:18px;box-shadow:0 14px 55px #000a}
    .art{aspect-ratio:1;width:min(44vh,100%);margin:12px auto;border-radius:15px;background:linear-gradient(140deg,var(--art-end),var(--art-start));overflow:hidden;display:grid;place-items:center;color:var(--muted);font-size:44px}
    .art img{width:100%;height:100%;object-fit:cover;grid-area:1/1}.art span{grid-area:1/1}
    .track{text-align:center;overflow-wrap:anywhere}.track h3{font-size:20px;text-transform:none;letter-spacing:0;color:var(--fg);margin:0}
    .controls{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin:12px 0}
    .controls svg{display:block;width:16px;height:16px;fill:currentColor}
    #ymc-now[data-design]:not([data-design="classic"]){background:radial-gradient(ellipse at 75% 100%,var(--art-end),transparent 80%),var(--bg)}
    #ymc-now[data-design]:not([data-design="classic"]) .now{width:min(480px,95vw);background:var(--player-bg);box-shadow:0 20px 60px #0004}
    #ymc-now[data-design="cards"] .art{width:100%;aspect-ratio:1.85;max-height:45dvh}
    #ymc-now[data-design]:not([data-design="classic"]) .track{text-align:start}
    #ymc-now[data-design="disc"] .art{position:relative;display:block;isolation:isolate;width:min(100%,52dvh);aspect-ratio:1.32;background:none}
    #ymc-now[data-design="disc"] .art img{position:absolute;inset:0 auto 0 0;width:auto;aspect-ratio:1;border-radius:12px}
    #ymc-now[data-design="disc"] .art::after{content:"";position:absolute;right:0;top:3%;height:94%;aspect-ratio:1;border-radius:50%;z-index:-1;
      background:radial-gradient(circle,#111 0 4%,transparent 5%),repeating-radial-gradient(circle,transparent 0 3px,#1113 4px),var(--ymc-scene-art,linear-gradient(140deg,#999,#333)) center/cover}
    @media(prefers-reduced-motion:no-preference){#ymc-now[data-design="disc"] .art::after{animation:ymc-now-spin 22s linear infinite paused}
      #ymc-now[data-playing][data-design="disc"] .art::after{animation-play-state:running}}
    @keyframes ymc-now-spin{to{transform:rotate(1turn)}}
    .controls [aria-pressed=true]{border-color:var(--accent);color:var(--accent)}
    .timeline{display:flex;align-items:center;gap:9px;font-size:12px;font-variant-numeric:tabular-nums}
    .timeline input,.timeline progress{flex:1;min-width:0}
    canvas{width:100%;height:48px;display:block;margin-top:8px}
  `;

  const range = (key, label) => {
    const [min, max, unit] = RANGES[key];
    const factor = key === 'contrastLevel' ? 10 : 1;
    return `<div class="line"><label for="p-${key}">${label}</label><input type="range" id="p-${key}" data-prop="${key}" min="${min}" max="${max}">
      <span class="range-value"><input type="number" data-number="${key}" min="${min / factor}" max="${max / factor}" step="${1 / factor}" aria-label="${label}, точное значение${unit ? ' (' + unit + ')' : ''}"><span aria-hidden="true">${unit}</span></span></div>`;
  };
  const check = (key, label) => `<div class="line"><label for="p-${key}">${label}</label><input type="checkbox" id="p-${key}" data-prop="${key}"></div>`;
  const swatch = (key, label) => `<label>${label}<input type="color" data-prop="${key}"></label>`;
  const lyricOptions = (key,label,options) => `<label>${label}<select data-prop="${key}">${Object.entries(options)
    .map(([value,text])=>`<option value="${value}">${text}</option>`).join('')}</select></label>`;
  function lyricAppearance(wave = false) {
    const key = name => wave ? 'waveLyric'+name : 'lyric'+name;
    return [
      lyricOptions(key('Font'),'Шрифт',{system:'Системный',serif:'С засечками',rounded:'Скруглённый',mono:'Моноширинный',condensed:'Узкий',custom:'Загруженный'}),
      range(key('Size'),'Размер текста'),range(key('Weight'),'Толщина шрифта'),range(key('ContextOpacity'),'Яркость соседних строк'),range(key('Width'),'Ширина строк'),range(key('Spacing'),'Межстрочный интервал'),
      lyricOptions(key('Align'),'Выравнивание',{start:'Слева',center:'По центру',end:'Справа'}),
      range(key('Tilt'),'Перспектива текста'),range(key('FadeTop'),'Затухание сверху'),range(key('FadeBottom'),'Затухание снизу'),
      range(key('TopBlur'),'Размытие спетых строк'),range(key('BottomBlur'),'Размытие следующих строк'),
      lyricOptions(key('Paint'),'Подсветка',{sweep:'Плавно по слову',word:'Целое слово',line:'Целая строка',none:'Без подсветки'}),
      lyricOptions(key('Past'),'Спетые строки',{muted:'Приглушать',normal:'Оставлять яркими',accent:'Окрашивать акцентом'}),
      lyricOptions(key('Effect'),'Появление букв',{flow:'Плавный подъём',highlight:'Без движения',drop:'Падение',glide:'Скольжение',type:'Печать'}),
      lyricOptions(key('Motion'),'Движение текущего слова',{none:'Выключено',pulse:'Пульсация',tremble:'Дрожание',lift:'Подъём',tilt:'Наклон',stretch:'Растяжение',focus:'Фокус'}),
      range(key('MotionAmount'),'Сила движения'),
      check(key('CustomColors'),'Свои цвета текста'),
      swatch(key('Ink'),'Непроизнесённый текст'),swatch(key('SungInk'),'Произнесённый текст'),swatch(key('AccentInk'),'Выделенные слова')
    ].join('');
  }
  const whenAvailable = (key, enable, content) => `<div class="settings-fold" data-available="${key}" data-enable="${enable}">
    <div class="settings-inner">${content}</div></div>`;
  const PANES = {
    plugins: ['Плагины', 'Дополнительные возможности для этого устройства.'],
    fullscreen: ['Полный экран', 'Оформление полноэкранного плеера.'],
    lyrics: ['Текст трека', 'Источники, синхронизация и оформление текста.'],
    theme: ['Тема', 'Цвета по обложке, эквалайзер и узоры на фоне.'],
    layout: ['Главная', 'Всё, что видно на экране «Моей волны».'],
    player: ['Плеер', 'Статистика, нижняя панель, расширенное окно и Discord.'],
    playlists: ['Плейлисты', 'Шапка, кнопки и поиск. Настройки действуют и на «Мне нравится».'],
    library: ['Магазин и CSS', 'Готовые темы, ваши сохранения и файлы. Редактор CSS находится в соседнем разделе этой вкладки.'],
    files: ['CSS и файлы', 'Свои правила, совместимый CSS Next Music и обмен файлами темы.']
  };
  const mainPane = pane => pane === 'files' ? 'library' : pane;
  const paneIntro = key => `<div class="pane-intro"><h2>${PANES[key][0]}</h2><p>${PANES[key][1]}</p></div>`;
  const previewButton = (kind, sample, id = '') => `<button ${id ? `id="${id}"` : ''} class="btn" type="button"
    data-appearance-preview="${kind}" aria-controls="${sample}" aria-pressed="false">Предпросмотр</button>`;
  const MARKUP = `
    <div id="ymc-builder-area" hidden aria-hidden="true"></div>
    <div id="ymc-builder-frame" hidden role="group" tabindex="0"><span data-resize="both" title="Пропорциональный размер"></span>${['left','right','top','bottom'].map(side => '<i data-edge="'+side+'"></i>').join('')}</div>
    <aside id="ymc-builder-tools" hidden aria-label="Конструктор главного экрана">
      <div id="ymc-builder-grip" role="separator" aria-label="Ширина панели виджетов" tabindex="0"></div><header><strong>Виджеты</strong><button class="btn" id="ymc-builder-fold" aria-expanded="true">Свернуть</button></header>
      <div class="widget-scroll">
        <p class="muted">Перетащите блок на «Мою волну». Галочка управляет его видимостью.</p>
        <div id="ymc-builder-cards"></div>
        <label hidden>Выбранный блок <select id="ymc-builder-block"></select></label>
        <div id="ymc-builder-adjust">${[['size','Размер'],['width','Ширина'],['height','Высота']].map(([id,label])=>
          '<label>'+label+' <input id="ymc-builder-'+id+'" type="range" min="15" max="400" step="1"></label>').join('')}

        <label hidden>Перспектива <input id="ymc-builder-clock-tilt" type="range" min="-48" max="48"></label>
        <label>Непрозрачность <input id="ymc-builder-opacity" type="range" min="0" max="100"></label>
        <button class="btn" id="ymc-builder-one-reset">Вернуть блок на место</button></div>
        <button class="btn" id="ymc-builder-reset">Сбросить раскладку</button>
      </div>
      <p id="ymc-builder-warning" role="status"></p>
      <footer><button class="btn" id="ymc-builder-undo" aria-label="Отменить действие">↶</button><button class="btn" id="ymc-builder-redo" aria-label="Вернуть действие">↷</button><button class="btn" id="ymc-builder-cancel">Отмена</button><button class="btn primary" id="ymc-builder-save">Сохранить</button></footer>
    </aside>
    <div id="ymc-pick-surface" hidden></div><div id="ymc-pick-outline" hidden></div>
    <div id="ymc-editor" hidden>
      <div id="ymc-resize" role="separator" aria-orientation="vertical" aria-label="Ширина редактора" aria-controls="ymc-panel"
        tabindex="0" title="Перетащите край. Стрелки меняют ширину, двойной щелчок возвращает минимум."></div>
      <aside id="ymc-panel" class="panel" aria-labelledby="ymc-editor-title">
        <header class="head">
          <div class="headrow"><h2 id="ymc-editor-title">YMusic Customizer</h2>
          <div class="head-actions"><button id="ymc-undo" class="btn" title="Отменить изменение (${mac ? '⌘Z' : 'Ctrl+Z'})" aria-label="Отменить изменение">↶</button><button id="ymc-redo" class="btn" title="Вернуть изменение (${mac ? '⌘⇧Z' : 'Ctrl+Y'})" aria-label="Вернуть изменение">↷</button><button id="ymc-guide-open" class="btn head-icon" title="Обучение по текущей вкладке" aria-label="Обучение">?</button><button id="ymc-player-open" class="btn head-icon" title="Открыть расширенный плеер" aria-label="Плеер" hidden>♪</button>
          <button id="ymc-close" class="btn head-icon" aria-label="Закрыть редактор">✕</button></div></div>
          <nav class="tabs" aria-label="Вкладки Customizer">
            <button class="btn" data-tab="theme">Тема</button><button class="btn" data-tab="layout">Главная</button>
            <button class="btn" data-tab="player">Плеер</button><button class="btn" data-tab="playlists">Плейлисты</button>
            <button class="btn" data-tab="fullscreen">Полный экран</button><button class="btn" data-tab="lyrics">Текст трека</button><button class="btn" data-tab="library">Магазин и CSS</button><button class="btn" data-tab="plugins">Плагины</button>
          </nav>
          <div class="editor-tools">
            <input id="ymc-settings-search" type="search" aria-label="Поиск настроек" placeholder="Найти настройку">
            <button class="btn" id="ymc-pick-setting" aria-pressed="false" title="Выбрать элемент на экране">⌖</button><button class="btn" id="ymc-clear-pick" aria-label="Выйти из выбора элемента" hidden>×</button>
            <button id="ymc-settings-changed" class="btn" aria-pressed="false" title="Показать настройки, которые отличаются от стандартной темы">Изменённые</button>
            <button id="ymc-compare" class="btn" aria-pressed="false" title="Сравнить свою тему со штатным оформлением">Оригинал</button>
          </div>
          <div id="ymc-settings-results" class="settings-results" hidden></div>
          <div class="pick-caption"><p id="ymc-pick-hint" class="muted" role="status" hidden></p>
            <button type="button" class="btn" id="ymc-pick-related" aria-expanded="false" hidden>Связанные настройки</button>
          </div>
          <div id="ymc-preview-toolbar" class="preview-toolbar" hidden>
            <p id="ymc-preview-message" class="muted" role="status"></p>
            <button id="ymc-preview-apply" class="btn primary" type="button">Применить</button>
            <button id="ymc-preview-cancel" class="btn" type="button">Отмена</button>
          </div>
          <nav id="ymc-shop-nav" class="shop-nav" aria-label="Магазин и CSS" hidden>
            <button class="btn" id="ymc-show-catalog">Магазин тем</button><button class="btn" data-tab="files">CSS и файлы</button>
          </nav>
          <p id="ymc-notice" class="notice" role="status"></p><p id="ymc-save-error" class="error" role="alert"></p>
        </header>
        <div id="ymc-guide-offer" class="guide-offer" hidden>
          <div><strong id="ymc-guide-offer-title">Знакомство с Customizer</strong><p id="ymc-guide-offer-text">Пройдите все вкладки и посмотрите, где находятся настройки.</p></div>
          <div class="buttons"><button class="btn primary" id="ymc-guide-start">Начать обучение</button>
            <button class="btn" id="ymc-guide-dismiss">Позже</button></div>
        </div>
        <div data-pane="theme">
          ${paneIntro('theme')}
          <section id="ymc-theme-status"><h3>Текущая тема</h3>${check('enabled', 'Включить Customizer')}<span class="pill" id="ymc-status"></span>
            <label>Название темы<input type="text" data-prop="name" maxlength="60"></label>
            <div class="buttons"><button class="btn" id="ymc-open-store">Открыть магазин тем</button></div>
          </section>
          <section id="ymc-theme-palette"><h3>Палитра</h3><div class="grid">
              ${swatch('accent', 'Акцент')}${swatch('text', 'Заголовки и текст')}${swatch('textSecondary', 'Подписи')}${swatch('background', 'Фон')}${swatch('gradientEnd', 'Конец градиента')}
            </div>
            ${check('customAccentStates', 'Свои оттенки акцента для наведения и нажатия')}
            ${whenAvailable('accentHover', 'customAccentStates', `<div class="grid">${swatch('accentHover', 'При наведении')}${swatch('accentPress', 'При нажатии')}</div>`)}
          </section>
          <section id="ymc-theme-background"><h3>Фон</h3><label>Тип фона<select data-prop="mode">
            <option value="gradient">Градиент</option><option value="solid">Сплошной</option>
            <option value="image">Локальное изображение</option><option value="cover">Обложка текущего трека</option>
            </select></label>
            <div id="ymc-image-options" hidden><div class="buttons">
              <button class="btn" id="ymc-image" data-setting="wallpaper" data-find="Локальная картинка фона">Выбрать изображение</button><button class="btn" id="ymc-image-clear">Убрать изображение</button>
              <input type="file" accept="image/png,image/jpeg,image/webp" id="ymc-file" hidden></div>
              <p id="ymc-image-status" class="muted"></p>
            </div>
            <p id="ymc-cover-status" class="muted" hidden></p>
            ${range('gradientAngle', 'Угол градиента')}${range('backgroundDim', 'Затемнение изображения')}
          </section>
          <section id="ymc-theme-media"><h3>Фон всего приложения</h3>
            ${check('appMediaEnabled', 'Показывать свой фон')}
            ${whenAvailable('appMediaFile', 'appMediaEnabled', `
            <div class="buttons"><button class="btn" id="ymc-vibe-pick" data-setting="vibeMedia" data-find="Выбрать картинку, GIF или видео">Выбрать файл</button>
              <button class="btn" id="ymc-vibe-clear">Убрать файл</button>
              <input type="file" id="ymc-vibe-file" accept=".png,.jpg,.jpeg,.webp,.gif,.mp4,.webm" hidden></div>
            <p class="muted">PNG, JPG, WebP, GIF, MP4 или WebM до 100 МиБ. Видео повторяется без звука.</p>
            <p id="ymc-vibe-status" class="muted" role="status"></p>`)}
            ${whenAvailable('mediaFit', 'appMediaEnabled', `
            <label>Заполнение фото и видео<select data-prop="mediaFit"><option value="cover">Заполнить экран</option><option value="contain">Уместить целиком</option></select></label>
            ${range('mediaX', 'Положение по горизонтали')}${range('mediaY', 'Положение по вертикали')}`)}
            ${whenAvailable('mediaBlur', 'appMediaEnabled', `
              ${range('mediaBlur', 'Размытие файла фона')}${range('mediaOpacity', 'Непрозрачность файла фона')}`)}
            ${whenAvailable('appMediaFile', 'appMediaEnabled', `<div id="ymc-palette" hidden>
              <p class="muted">Палитра из первого кадра</p><div id="ymc-palette-swatches" class="swatches"></div>
              <div class="palette-gradients">
                <span id="ymc-palette-spectrum">Эквалайзер</span><span id="ymc-palette-sidebar" hidden>Боковая панель</span>
              </div>
              <div id="ymc-palette-variants" class="buttons" role="group" aria-label="Вариант палитры">
                ${Object.entries(PALETTE_VARIANTS).map(([key, label]) => `<button class="btn" type="button" data-palette-variant="${key}">${label}</button>`).join('')}
              </div>
              <p class="muted" id="ymc-palette-opacity"></p>
              <button class="btn" id="ymc-apply-palette">Применить палитру и прозрачность</button>
            </div>`)}
          </section>
          <section id="ymc-theme-smart"><h3>Умная тема по обложке</h3>
            ${check('smartTheme', 'Подстраивать оформление под текущий трек')}
            ${whenAvailable('smartStrength', 'smartTheme', `
            <label>Стиль палитры<select data-prop="smartPaletteStyle">
              ${Object.entries(PALETTE_VARIANTS).map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}
            </select></label>
            <p class="muted">Стиль «Светлая» сохраняет светлый фон даже у тёмных обложек.</p>
            ${range('smartStrength', 'Общая сила подстройки')}
            <p id="ymc-smart-status" class="muted" role="status"></p>
            <div id="ymc-smart-preview" aria-label="Цвета, рассчитанные для активной умной темы" hidden>${Object.entries({
              background: 'Фон', gradientEnd: 'Градиент', text: 'Текст', vibePlayFill: 'Кнопки',
              portraitColor: 'Аура', spectrumMid: 'Эквалайзер'
            }).map(([role, label]) => `<span data-role="${role}">${label}<code></code></span>`).join('')}</div>
            <details id="ymc-smart-groups" class="settings-more"><summary>Переход и отдельные цвета</summary>
              ${range('smartTransition', 'Длительность перехода')}
              ${range('smartTransitionFps', 'Частота кадров перехода')}
              <p class="muted">15–500 FPS, по умолчанию 30. Предел задаёт частота экрана, в неактивном окне — 15 FPS. Чем выше частота, тем больше нагрузка. Эквалайзер работает независимо.</p>
              <h4>Цвета по обложке</h4>
              <p class="muted">Чтобы вернуть свои цвета, выключите нужную группу или поставьте её силу на 0%. Ручные настройки сохранятся.</p>
              <p class="muted">Эквалайзер берёт один оттенок обложки и меняет его яркость. Для трёх своих цветов отключите группу «Эквалайзер».</p>
              ${Object.entries(SMART_GROUPS).map(([key, { label }]) => `<div class="smart-group">
                ${check(key, label)}${whenAvailable(key + 'Amount', key, range(key + 'Amount', 'Сила · ' + label.toLowerCase()))}
              </div>`).join('')}
            </details>`)}
          </section>
          <section id="ymc-theme-pattern"><h3>Узоры на фоне</h3>
            ${check('patternEnabled', 'Показывать узор')}
            <div class="buttons">${previewButton('pattern', 'ymc-pattern-sample')}</div>
            <div id="ymc-pattern-sample" class="pattern-sample" data-pattern-id="ymc-pattern-preview-tile" aria-hidden="true" hidden></div>
            ${whenAvailable('patternStyle', 'patternEnabled', `
              <div class="grid">
                <label>Рисунок<select data-prop="patternStyle">
                  <optgroup label="Значки и фигуры">${Object.entries(PATTERNS).map(([key, label]) =>
                    `<option value="${key}">${label}</option>`).join('')}</optgroup>
                  <optgroup label="Сплошные линейные фоны">${Object.entries(LINE_PATTERNS).map(([key, label]) =>
                    `<option value="${key}">${label}</option>`).join('')}</optgroup>
                </select></label>
                <label>Где показывать<select data-prop="patternScope"><option value="app">Во всём приложении</option><option value="wave">Только «Моя волна»</option></select></label>
              </div>
              ${whenAvailable('patternSymbols', 'patternStyle', `<label>Свои символы<input type="text" data-prop="patternSymbols" maxlength="32" placeholder="✦ ◇ ♪"></label>`)}
              ${range('patternOpacity', 'Видимость узора')}
              ${whenAvailable('patternDensity', 'patternStyle', range('patternDensity', 'Плотность рисунка') + range('patternSize', 'Масштаб рисунка'))}
              ${whenAvailable('patternCell', 'patternStyle', `
                ${range('patternCell', 'Размер ячейки')}${range('patternLineWidth', 'Толщина линий')}
                ${range('patternJunctions', 'Видимость узлов')}
                <p class="muted">Для волн выберите «Изгиб линий» или «Вибрация». Узлы остаются на месте.</p>
              `)}
              <label>Цвета узора<select data-prop="patternPalette"><option value="theme">Из текущей темы</option><option value="custom">Два своих цвета</option></select></label>
              ${whenAvailable('patternPrimary', 'patternPalette', `<div class="grid">${swatch('patternPrimary', 'Основной цвет')}${swatch('patternSecondary', 'Цвет деталей')}</div>`)}
              <details class="settings-more"><summary>Реакция на музыку</summary>
                <label>Эффект на бас<select data-prop="patternBeatEffect">${Object.entries(PATTERN_BEAT_EFFECTS)
                  .map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}</select></label>
                ${whenAvailable('patternBeatStrength', 'patternBeatEffect', `
                  ${range('patternBeatStrength', 'Сила реакции')}${range('patternBeatSensitivity', 'Чувствительность к басу')}
                  ${range('patternBeatRelease', 'Затухание эффекта')}`)}
                <p class="muted">В смешанном режиме значки по-разному реагируют на один удар. В предпросмотре без музыки работает пробный ритм.</p>
              </details>
              <details class="settings-more"><summary>Движение, свечение и положение</summary>
                <label>Анимация<select data-prop="patternMotion"><option value="still">Неподвижно</option><option value="drift">Дрейф</option><option value="shimmer">Мягкое мерцание</option><option value="both">Дрейф и мерцание</option></select></label>
                ${whenAvailable('patternDirection', 'patternMotion', `<label>Направление<select data-prop="patternDirection">${Object.entries(PATTERN_DIRECTIONS).map(([key, [,, label]]) =>
                  `<option value="${key}">${label}</option>`).join('')}</select></label>`)}
                ${whenAvailable('patternPeriod', 'patternMotion', range('patternPeriod', 'Длительность цикла'))}
                ${range('patternGlow', 'Свечение')}${range('patternX', 'Сдвиг по горизонтали')}${range('patternY', 'Сдвиг по вертикали')}
                ${whenAvailable('patternSeed', 'patternStyle', `<div class="pattern-seed"><label>Номер раскладки<input type="number" min="1" max="65535" step="1" data-number="patternSeed"></label>
                  <button class="btn" id="ymc-pattern-shuffle" type="button" data-setting="patternSeed" data-find="Перемешать узор">Перемешать</button></div>`)}
              </details>
              <p class="muted">Узор рисуется поверх вашего фона, за текстом и кнопками.</p>
            `)}
          </section>
          <section id="ymc-theme-surfaces"><h3>Панели и карточки</h3>
            ${swatch('panel', 'Общий цвет панелей')}
            ${check('separateSurfaces','Отдельный цвет плеера')}
            ${whenAvailable('player','separateSurfaces',swatch('player','Цвет плеера'))}
            ${range('panelOpacity', 'Непрозрачность панелей')}${range('blur', 'Размытие панелей')}
            ${range('round', 'Скругление панелей')}${range('cardRound', 'Скругление карточек')}
            ${range('glowIntensity', 'Свечение акцентных кнопок')}
            <details class="settings-more"><summary>Светящаяся рамка</summary>
              <label>Где показывать<select data-prop="edgeGlow">
                <option value="off">Выключена</option><option value="app">Во всём приложении</option>
                <option value="wave">Только в «Моей волне»</option>
              </select></label>
              ${whenAvailable('edgeGlowStrength', 'edgeGlow', `
                <label>Вид рамки<select data-prop="edgeGlowStyle"><option value="full">Весь контур</option>
                  <option value="horizontal">Верх и низ</option><option value="vertical">Боковые края</option><option value="corners">Углы</option></select></label>
                ${range('edgeGlowStrength', 'Яркость рамки')}${range('edgeGlowWidth', 'Толщина линии')}
                ${range('edgeGlowHalo', 'Сила рассеянного света')}${range('edgeGlowSpread', 'Ширина рассеянного света')}
                ${range('edgeGlowInset', 'Отступ от края окна')}${range('edgeGlowRadius', 'Скругление рамки')}
                ${range('edgeGlowAngle', 'Угол градиента рамки')}${check('edgeGlowCustom', 'Свои цвета рамки')}
                ${whenAvailable('edgeGlowStart', 'edgeGlowCustom', `<div class="grid">${swatch('edgeGlowStart', 'Первый цвет рамки')}${swatch('edgeGlowEnd', 'Второй цвет рамки')}</div>`)}
              `)}
            </details>
          </section>
          <section id="ymc-theme-contrast"><h3>Читаемость и скрытые элементы</h3>
            ${check('contrastGuard', 'Автоматически защищать контраст текста и иконок')}
            ${whenAvailable('contrastThreshold', 'contrastGuard', range('contrastLevel', 'Минимальный контраст'))}
            <p class="muted">Проверка сравнивает цвета темы и учитывает прозрачность подложек. Для фото и видео контраст зависит от кадра.</p>
            <p id="ymc-contrast-report" class="muted" role="status"></p>
            <ul id="ymc-contrast-issues" class="muted" hidden></ul>
            <div class="buttons"><button class="btn" id="ymc-contrast-fix">Исправить слабый контраст</button>
              <button class="btn" id="ymc-nav-link">Настроить стрелки</button></div>
          </section>
          <section id="ymc-theme-fonts"><h3>Шрифты и масштаб</h3>
            <label>Шрифт<select data-prop="font"><option value="native">Как в приложении</option><option value="system">Системный</option>
              <option value="segui">${mac ? 'Helvetica Neue' : 'Segoe UI'}</option><option value="georgia">Georgia</option><option value="mono">${mac ? 'Menlo' : 'Consolas'}</option><option value="arial">Arial</option><option value="verdana">Verdana</option></select></label>
            ${check('manualScale', 'Ручной масштаб вместо автоматического')}${whenAvailable('scale', 'manualScale', range('scale', 'Масштаб интерфейса'))}
          </section>
          <section id="ymc-theme-heart"><h3>Отметка «Нравится»</h3>
            ${check('likedCustom', 'Оформлять закрашенное сердечко')}
            ${whenAvailable('likedColor', 'likedCustom', `
            ${swatch('likedColor', 'Цвет лайка')}
            ${range('likedOpacity', 'Непрозрачность отметки')}${range('likedScale', 'Размер отметки')}
            <label>Иконка<select data-prop="likedShape"><option value="native">Сердце</option><option value="star">Звезда</option><option value="diamond">Ромб</option><option value="image">Своя картинка</option></select></label>
            <label>Анимация отметки<select data-prop="likedMotion"><option value="off">Выключена</option><option value="pulse">Пульс</option><option value="sparkle">Мерцание</option></select></label>
            ${whenAvailable('likedMotionSpeed', 'likedMotion', range('likedMotionSpeed', 'Длительность цикла отметки'))}
            ${whenAvailable('likedTintImage', 'likedShape', check('likedTintImage', 'Перекрасить свою иконку цветом лайка'))}
            <div class="buttons"><button class="btn" id="ymc-liked-pick" data-setting="likedImage" data-find="Картинка сердечка">Выбрать картинку</button>
              <button class="btn" id="ymc-liked-clear">Убрать картинку</button><input type="file" accept="image/png,image/jpeg,image/webp" id="ymc-liked-file" hidden></div>`)}
          </section>
          <section id="ymc-theme-bar"><h3>Фон нижнего плеера</h3>
            ${check('barCustom', 'Настроить фон нижнего плеера')}
            ${whenAvailable('barOpacity', 'barCustom', `
            ${range('barOpacity', 'Непрозрачность фона')}
            <div class="buttons">
              <button class="btn" id="ymc-bar-pick" data-setting="barWallpaper" data-find="Картинка нижнего плеера">Выбрать картинку</button>
              <button class="btn" id="ymc-bar-clear">Убрать картинку</button>
              <input type="file" accept="image/png,image/jpeg,image/webp" id="ymc-bar-file" hidden>
            </div>
            ${whenAvailable('barFit', 'barCustom', `<div class="grid">
              <label>Заполнение картинки<select data-prop="barFit"><option value="cover">Заполнить панель</option><option value="contain">Уместить целиком</option></select></label>
              <label>Положение<select data-prop="barImagePosition"><option value="center">Центр</option><option value="top">Верх</option><option value="bottom">Низ</option></select></label>
            </div>`)}`)}
          </section>
          <section id="ymc-theme-spectrum"><h3>Эквалайзер</h3>
            ${check('normalizeEffects','Выравнивать реакцию эффектов на громкость')}
            ${check('barSpectrum', 'Показывать эквалайзер')}
            <div class="buttons">${previewButton('spectrum', 'ymc-spectrum-sample', 'ymc-spectrum-show-preview')}</div>
            <div id="ymc-spectrum-sample" class="spectrum-sample" hidden><canvas id="ymc-spectrum-preview" aria-hidden="true"></canvas>
              <p id="ymc-spectrum-preview-label" class="muted">Макет без звука</p></div>
            ${whenAvailable('spectrumPlacement', 'barSpectrum', `
            <label>Готовый вид<select id="ymc-spectrum-profile" data-find="Готовый вид эквалайзера"><option value="">Свой вариант</option>
              ${Object.entries(SPECTRUM_PROFILES).map(([value, { label }]) => `<option value="${value}">${label}</option>`).join('')}
            </select></label>
            <div class="grid">
              <label>Где показывать<select data-prop="spectrumPlacement"><option value="page">На фоне</option><option value="bar">В плеере</option></select></label>
              <label>Форма<select data-prop="spectrumStyle"><option value="wave">Лента</option><option value="line">Контур</option><option value="bars">Столбцы</option><option value="segments">Сегменты</option><option value="dots">Точки</option></select></label>
            </div>
            ${range('spectrumOpacity', 'Яркость рисунка')}${range('spectrumGain', 'Чувствительность к звуку')}
            <div class="buttons"><button class="btn" id="ymc-spectrum-retry" type="button">Подключить звук</button></div>
            <p id="ymc-bar-status" class="muted" role="status"></p>
            <details class="settings-more" id="ymc-spectrum-colors"><summary>Цвета и слои</summary>
              <label>Заливка<select data-prop="spectrumGradient"><option value="solid">Один цвет</option><option value="vertical">Снизу вверх</option><option value="horizontal">Слева направо</option><option value="diagonal">По диагонали</option></select></label>
              <div class="grid">${swatch('spectrumStart', 'Первый цвет')}
                ${whenAvailable('spectrumMid', 'spectrumGradient', `${swatch('spectrumMid', 'Средний цвет')}`)}
                ${whenAvailable('spectrumEnd', 'spectrumGradient', `${swatch('spectrumEnd', 'Третий цвет')}`)}</div>
              ${range('spectrumGlow', 'Свечение')}
              <label>Дополнительный слой<select data-prop="spectrumOverlay"><option value="none">Без слоя</option><option value="grid">Сетка</option><option value="echo">Второй контур</option></select></label>
              ${whenAvailable('spectrumOverlayAmount', 'spectrumOverlay', range('spectrumOverlayAmount', 'Видимость слоя'))}
            </details>
            <details class="settings-more" id="ymc-spectrum-response"><summary>Форма и отклик</summary>
              <div class="grid"><label>Распределение частот<select data-prop="spectrumLayout"><option value="flow">Слева направо</option><option value="mirror">Зеркально от центра</option></select></label>
              <label>Динамика<select data-prop="spectrumDynamics"><option value="balanced">Ровная</option><option value="soft">Мягкая</option><option value="punch">Резкая</option></select></label></div>
              ${range('spectrumBands', 'Число полос')}${range('spectrumResponse', 'Скорость реакции')}${range('spectrumTaper', 'Затухание к краям')}
              ${whenAvailable('spectrumHeight', 'spectrumPlacement', range('spectrumHeight', 'Высота на фоне'))}
              ${whenAvailable('spectrumWidth', 'spectrumStyle', range('spectrumWidth', 'Ширина элементов'))}
              ${whenAvailable('spectrumRound', 'spectrumStyle', range('spectrumRound', 'Скругление элементов'))}
              ${whenAvailable('spectrumLineWidth', 'spectrumStyle', range('spectrumLineWidth', 'Толщина контура'))}
              ${whenAvailable('spectrumPeaks', 'spectrumStyle', check('spectrumPeaks', 'Показывать пиковые отметки'))}
              <label>Когда звука нет<select data-prop="spectrumIdle"><option value="line">Тихая линия</option><option value="hide">Скрывать рисунок</option></select></label>
            </details>`)}
            ${check('visualizer', 'Визуализатор в расширенном плеере')}
          </section>
        </div>
        <div data-pane="layout" hidden>
          ${paneIntro('layout')}
          <section id="ymc-home-builder"><h3>Конструктор главного экрана</h3>
            <button class="btn" id="ymc-builder-open">Редактировать раскладку</button>
            <p class="muted" id="ymc-builder-help"></p>
          </section>
          <section id="ymc-home-hero"><h3>Фото и заголовок «Моя волна»</h3>
            ${check('showVibePortrait', 'Показывать фото исполнителя')}
            ${check('showVibeHeading', 'Показывать надпись «Моя волна»')}
            </section>
          <section id="ymc-home-clock"><h3>Часы</h3>
              <label>Часы на «Моей волне»<select data-prop="waveClock">
                <option value="off">Выключены</option><option value="time">Только время</option>
                <option value="date">Время и дата</option>
              </select></label>
              ${whenAvailable('waveClockSize', 'waveClock', `
                <div class="grid">
                  <label>Вид часов<select data-prop="clockStyle"><option value="folio">Альманах · антиква</option><option value="metro">Метро · световые метки</option><option value="editorial">Акцент · крупные цифры</option><option value="digital">Цифровые</option>
                    <option value="tiles">Табло с секциями</option><option value="stacked">Цифры в столбик</option>
                    <option value="outline">Контурные цифры</option><option value="analog">Стрелочные</option><option value="orbit">Орбита · минутное кольцо</option></select></label>
                  <label>Положение<select data-prop="clockPosition"><option value="topLeft">Сверху слева</option>
                    <option value="topCenter">Сверху по центру</option><option value="topRight">Сверху справа</option>
                    <option value="bottomLeft">Снизу слева</option><option value="bottomCenter">Снизу по центру</option>
                    <option value="bottomRight">Снизу справа</option></select></label>
                  <label>Шрифт<select data-prop="clockFont"><option value="system">Системный</option>
                    <option value="rounded">Скруглённый</option><option value="mono">Моноширинный</option><option value="serif">С засечками</option></select></label>
                  <label>Формат<select data-prop="clockFormat"><option value="24">24 часа</option><option value="12">12 часов</option></select></label>
                </div>
                ${range('clockTilt','Поворот в перспективе')}${whenAvailable('clockMarks', 'clockStyle', `<label>Деления на циферблате<select data-prop="clockMarks">
                  <option value="none">Без делений</option><option value="hours">Часовые</option>
                  <option value="minutes">Минутные</option></select></label>`)}
                ${check('clockSeconds', 'Показывать секунды')}
                ${range('waveClockSize', 'Размер часов')}
                ${whenAvailable('clockWeight', 'clockStyle', range('clockWeight', 'Толщина цифр') + range('clockSpacing', 'Расстояние между цифрами'))}
                ${range('clockX', 'Отступ по горизонтали')}${range('clockY', 'Отступ по вертикали')}
                ${whenAvailable('clockDatePosition', 'waveClock', `<label>Положение даты<select data-prop="clockDatePosition">
                  <option value="above">Над часами</option><option value="below">Под часами</option></select></label>
                  ${range('clockDateSize', 'Размер даты')}`)}
                ${range('clockOpacity', 'Непрозрачность часов')}${range('clockGlow', 'Свечение цифр')}
                ${range('clockPlate', 'Непрозрачность подложки')}
                ${whenAvailable('clockRadius', 'clockPlate', range('clockRadius', 'Скругление подложки'))}
                ${check('clockCustom', 'Свои цвета часов')}
                ${whenAvailable('clockColor', 'clockCustom', `<div class="grid">${swatch('clockColor', 'Цвет часов')}
                  ${whenAvailable('clockAccent', 'clockStyle', swatch('clockAccent', 'Цвет деталей часов'))}
                  ${whenAvailable('clockFill', 'clockPlate', swatch('clockFill', 'Цвет подложки часов'))}</div>`)}
              `)}
          </section>
          <section id="ymc-home-buttons"><h3>Оформление кнопок «Моей волны»</h3>
            ${check('customVibeIcons', 'Свои цвета иконок')}
            ${whenAvailable('vibeIcon', 'customVibeIcons', `<div class="grid">${swatch('vibeIcon', 'Лайк, громкость и меню')}${swatch('vibeTransport', 'Играть, пауза и переключение')}</div>`)}
            ${check('customVibeButtons', 'Свои подложки и скругление')}
            ${whenAvailable('vibeFill', 'customVibeButtons', `
              <div class="grid">${swatch('vibeFill', 'Обычные кнопки')}${swatch('vibePlayFill', 'Кнопка воспроизведения')}${swatch('vibeHover', 'При наведении')}</div>
              ${range('vibeButtonRound', 'Скругление кнопок')}`)}
            ${range('vibeControlsOpacity', 'Общая непрозрачность подложек')}
            ${waveKeys.map(key=>{
              const k='wave'+key;
              return `<details class="settings-more"><summary>${waveButtonLabels[key]}</summary>${check(k+'Custom','Отдельное оформление')}
                ${whenAvailable(k+'Opacity',k+'Custom',swatch(k+'Fill','Цвет подложки')+range(k+'Opacity','Непрозрачность')+range(k+'Blur','Размытие фона')+range(k+'Round','Скругление'))}</details>`;
            }).join('')}
          </section>
          <section id="ymc-home-visibility"><h3>Видимость кнопок</h3>
            ${check('hideWaveLyricsWithoutText', 'Скрывать кнопку текста, если у трека нет слов')}
            <p class="muted">Если в Яндекс Музыке нет текста, Customizer заранее проверит импортированные файлы и другие источники. Для поиска им передаются данные о треке.</p>
            ${check('hideVibeControls', 'Скрыть все кнопки «Моей волны»')}
            ${whenAvailable('hideVibePlay', 'hideVibeControls', `
              ${check('hideVibePlay', 'Скрыть воспроизведение и паузу')}
              ${check('hideVibePrevious', 'Скрыть предыдущий трек')}
              ${check('hideVibeNext', 'Скрыть следующий трек')}
              ${check('hideVibeLike', 'Скрыть лайк')}${check('hideVibeDislike', 'Скрыть дизлайк')}${check('hideVibeRepeat','Скрыть повтор трека')}
              ${check('hideVibeVolume', 'Скрыть громкость')}${check('hideVibeMenu', 'Скрыть контекстное меню')}`)}
          </section>
          <section id="ymc-home-sidebar"><h3>Панель навигации</h3>
            ${check('navCustomColor','Свой цвет панели навигации')}
            ${whenAvailable('sidebar', 'navCustomColor', `
              <div class="grid">${swatch('sidebar', 'Боковая панель')}</div>
              ${check('sidebarGradient', 'Градиент боковой панели')}
              ${whenAvailable('sidebarAngle', 'sidebarGradient', `${swatch('sidebarEnd', 'Конец градиента панели')}${range('sidebarAngle', 'Угол градиента панели')}`)}
            `)}
            ${range('navOpacity','Непрозрачность панели')}${range('navBlur','Размытие панели')}${range('navRound','Скругление панели')}
            ${check('navSeparateHome','Отдельное оформление на «Моей волне»')}
            ${whenAvailable('waveClearRail','navSeparateHome',check('waveClearRail','Прозрачная панель поверх волны')+whenAvailable('navHomeOpacity','waveClearRail',range('navHomeOpacity','Непрозрачность на главном экране')))}
            <div class="buttons"><button class="btn" id="ymc-logo-pick">Загрузить логотип</button>
              <button class="btn" id="ymc-logo-clear">Вернуть штатный</button>
              <input type="file" accept="image/png,image/jpeg,image/webp" id="ymc-logo-file" hidden></div>
            <p class="muted">PNG, JPG или WebP до 2 МБ. Длинная сторона будет уменьшена до 256 пикселей.</p>
            <label>Расположение<select data-prop="sidebarDock"><option value="native">Как в Яндекс Музыке</option>
              <option value="left">Слева</option><option value="right">Справа</option><option value="top">Сверху, горизонтально</option>
              <option value="bottom">Снизу, горизонтально</option></select></label>
            ${whenAvailable('sidebarAlign', 'sidebarDock', `
              <label>Привязка к краю<select data-prop="sidebarAlign"><option value="start">В начале</option><option value="center">По центру</option>
                <option value="end">В конце</option></select></label>
              ${check('sidebarCompact', 'Только значки, без подписей')}${range('sidebarSize', 'Размер панели')}
              ${range('sidebarGap', 'Расстояние между пунктами')}${range('sidebarInset', 'Отступ от края')}`)}
            ${range('sidebarIconSize', 'Размер значков')}
            ${check('sidebarCollapsed', 'Свернуть панель целиком')}
            ${check('sidebarEdgeHint', 'Показывать полоску у края после сворачивания')}
            ${whenAvailable('sidebarEdgeCustom', 'sidebarEdgeHint', `
              ${check('sidebarEdgeCustom', 'Свой цвет полоски')}
              ${whenAvailable('sidebarEdgeColor', 'sidebarEdgeCustom', swatch('sidebarEdgeColor', 'Цвет полоски'))}`)}
            <p class="muted">Стрелка рядом с профилем прячет панель целиком. Наведите указатель на край, чтобы вернуть её. По полоске также можно нажать.</p>
            <p id="ymc-sidebar-status" class="muted" aria-live="polite"></p>
            <ul id="ymc-sidebar-items" class="sidebar-items" aria-label="Пункты панели"></ul>
            <button class="btn" id="ymc-sidebar-reset" type="button">Вернуть штатную панель</button>
          </section>
          <section id="ymc-home-animation"><h3>Анимация «Моей волны»</h3>
            ${check('vibeAnimation', 'Показывать анимацию «Моей волны»')}
            ${whenAvailable('waveStyle', 'vibeAnimation', `
              <p class="muted" id="ymc-wave-recovery-status" hidden></p>
              <label>Вид анимации<select data-prop="waveStyle"><option value="native">Штатная</option>
                <option value="custom">Кастомная · цвета темы</option><option value="rings">Кольца</option></select></label>

              ${whenAvailable('wavePalette', 'waveStyle', `
                <label>Цвет анимации<select data-prop="wavePalette"><option value="auto">Авто · цвета темы</option>
                  <option value="cover">Всегда из обложки</option><option value="custom">Свой цвет</option></select></label>
                ${whenAvailable('waveTint', 'wavePalette', swatch('waveTint', 'Цвет волны'))}
                ${whenAvailable('waveOpacity','waveStyle', `${range('waveOpacity', 'Видимость колец')}${range('waveTone', 'Контраст колец')}
                ${range('waveBeat', 'Реакция колец на бас')}${range('waveSensitivity','Чувствительность к ударам')}${range('waveRelease','Затухание пульса')}`)}`)}`)}
          </section>
          <section id="ymc-home-wave"><h3>Колесо и подсказки</h3>
            ${check('showVibeWheel', 'Показывать колесо «Моей волны»')}
            ${whenAvailable('vibeWheelOpacity', 'showVibeWheel', range('vibeWheelOpacity', 'Непрозрачность колеса'))}
            ${check('aiTrackCards', 'Показывать AI-факты о треках')}
            ${whenAvailable('vibeAiOpacity', 'aiTrackCards', range('vibeAiOpacity', 'Непрозрачность подсказок'))}
          </section>
          <section id="ymc-home-motion"><h3>Редактор анимаций</h3>
            ${check('motionEnabled', 'Включить плавные переходы')}
            ${whenAvailable('motionDuration', 'motionEnabled', `
            ${range('motionDuration', 'Длительность перехода')}
            <label>Характер движения<select data-prop="motionCurve"><option value="smooth">Плавный</option><option value="soft">Мягкий</option><option value="snappy">Пружинистый</option><option value="linear">Равномерный</option></select></label>
            ${check('motionCards', 'Анимировать карточки при наведении')}
            ${whenAvailable('motionCardScale', 'motionCards', range('motionCardScale', 'Увеличение карточки') + range('motionCardLift', 'Подъём карточки'))}
            ${whenAvailable('motionAura', 'portraitEffect', `
              ${check('motionAura', 'Равномерное дыхание ауры')}
              ${whenAvailable('motionAuraSpeed', 'motionAura', range('motionAuraSpeed', 'Скорость дыхания'))}`)}
            ${whenAvailable('motionBackground', 'mode', `
              ${check('motionBackground', 'Медленное движение градиента')}
              ${whenAvailable('motionBackgroundSpeed', 'motionBackground', range('motionBackgroundSpeed', 'Скорость движения фона'))}`)}`)}
          </section>
          <section id="ymc-home-portrait"><h3>Портрет артиста</h3>
            <p class="muted">Эффект появляется, когда «Моя волна» показывает вырезанный портрет.</p>
            <div class="buttons">${previewButton('portrait', 'ymc-portrait-sample')}</div>
            <div id="ymc-portrait-sample" class="portrait-preview" hidden>
              <div class="portrait-preview-art">
              <svg id="ymc-portrait-preview" viewBox="0 0 108 108" aria-hidden="true">
                <path fill="#bdc6d7" d="M54 20c-11 0-19 9-19 21 0 9 4 16 10 20v7c-11 4-22 9-25 24h68c-3-15-14-20-25-24v-7c6-4 10-11 10-20 0-12-8-21-19-21Z"/>
                <path fill="#7886a0" d="M20 92c2-11 10-17 21-22l13 11 13-11c11 5 19 11 21 22Z"/>
              </svg></div>
              <div class="portrait-preview-label"><strong>Образец</strong><br><span class="portrait-chip" id="ymc-portrait-chip"></span><span id="ymc-portrait-color"></span></div>
            </div>
            <div class="grid">
              <label>Эффект портрета<select data-prop="portraitEffect">
                <option value="off">Выключен</option><option value="glow">Мягкая аура</option>
                <option value="outline">Обводка</option><option value="both">Аура и обводка</option><option value="bloom">Плотное свечение</option>
              </select></label>
              ${whenAvailable('portraitColorSource', 'portraitEffect', `<label>Источник цвета<select data-prop="portraitColorSource">
                <option value="theme">Акцент темы</option><option value="background">Подобрать по фону</option><option value="custom">Свой цвет</option>
              </select></label>`)}
            </div>
            <p id="ymc-portrait-hint" class="muted"></p>
            ${whenAvailable('portraitColor', 'portraitColorSource', swatch('portraitColor', 'Свой цвет ауры и обводки'))}
            ${whenAvailable('portraitSpread', 'portraitEffect', range('portraitSpread', 'Радиус ауры'))}
            ${whenAvailable('portraitOutline', 'portraitEffect', range('portraitOutline', 'Толщина обводки'))}
            ${whenAvailable('portraitIntensity', 'portraitEffect', range('portraitIntensity', 'Интенсивность эффекта'))}
            ${whenAvailable('portraitBeat', 'portraitEffect', `
              ${check('portraitBeat', 'Пульсировать в такт музыке')}
              ${whenAvailable('portraitBeatStrength', 'portraitBeat', range('portraitBeatStrength', 'Сила пульсации') +
                range('portraitBeatSensitivity', 'Чувствительность к басу') + range('portraitBeatRelease', 'Затухание пульсации'))}
              <p class="muted">На басовых ударах свечение вокруг силуэта становится шире и ярче. Эквалайзер можно оставить скрытым.</p>`)}
          </section>
          <section id="ymc-home-track"><h3>Обложка и строка трека</h3>
            ${check('showWaveTrackName', 'Показывать название трека')}
            ${check('showWaveTrackArtist', 'Показывать автора в строке')}
            ${check('showWaveTime', 'Показывать время трека')}
            ${check('showWaveContext', 'Показывать настройки волны')}
            ${check('showArtistName', 'Показывать имя исполнителя')}
            ${check('showSoloCover', 'Обложка без артиста')}
            ${check('showArtistCover', 'Обложка с артистом')}
            ${check('waveAlbumCard', 'Показывать обложку как карточку трека')}
            <label>Название трека и имя исполнителя<select data-prop="vibeTrackLayout">
              <option value="native">Как в Яндекс Музыке</option>
              <option value="noArtist">Убрать имя исполнителя сверху</option>
              <option value="artist">Поменять местами название и исполнителя</option>
              <option value="time">Название сверху, пустая строка</option>
            </select></label>
            <p class="muted">В двух последних режимах время появляется при наведении на строку или при фокусе с клавиатуры.</p>
            ${check('vibeAdaptiveCover', 'Увеличивать обложку, когда портрет не виден')}
            ${whenAvailable('vibeAdaptiveCoverSize', 'vibeAdaptiveCover', range('vibeAdaptiveCoverSize', 'Размер крупной обложки'))}
            ${whenAvailable('vibeHideCoverWithPortrait', 'showVibePortrait', check('vibeHideCoverWithPortrait', 'Скрывать обложку, когда виден портрет'))}
            ${range('vibeCoverOpacity', 'Непрозрачность обложки трека')}
            ${check('hideVibeTrack', 'Скрыть строку трека целиком')}
            ${whenAvailable('vibeTrackOpacity', 'hideVibeTrack', range('vibeTrackOpacity', 'Подложка строки трека'))}
          </section>
          <section id="ymc-home-badges"><h3>Уведомления и значки</h3>
            ${check('hideCornerPromo','Скрыть уведомления и промо в правом верхнем углу')}
            ${check('showCornerAppVersion', 'Показывать версию Яндекс Музыки')}
            ${check('showCornerLoaderVersion', 'Показывать версию загрузчика мода')}
            ${check('showCornerAudioFormat', 'Показывать формат аудио (FLAC, AAC, MP3)')}
            <p class="muted">Показываются только значки, которые доступны в вашей версии клиента или загрузчика.</p>
          </section>
        </div>
        <div data-pane="fullscreen" hidden>
          ${paneIntro('fullscreen')}
          <section id="ymc-full-stage"><h3>Оформление плеера</h3>
            <label>Вид экрана<select data-prop="fullscreenDesign"><option value="cards">Обложка и текст</option><option value="disc">Диск</option><option value="classic">Классический</option></select></label>
            ${lyricOptions('fullscreenCover','Форма обложки',{auto:'По оформлению',square:'Квадрат',landscape:'Широкая',circle:'Круг',frame:'В рамке',none:'Скрыть'})}
            ${check('fullscreenTheme','Фон, узоры и палитра темы')}
            <label>Частицы на фоне<select data-prop="fullscreenParticles"><option value="none">Выключены</option><option value="snow">Снежинки</option><option value="stars">Звёзды</option><option value="comets">Кометы</option><option value="rain">Дождь</option><option value="hearts">Сердца</option><option value="mix">Звёзды, кометы и сердца</option></select></label>
            ${range('particleBrightness','Яркость частиц')}${range('particleDensity','Количество частиц')}
            ${range('particleBeat','Реакция частиц на бас')}
            ${check('fullscreenGlass','Liquid Glass · стеклянные кнопки управления')}
            <label>Раскладка<select data-prop="fullscreenLayout"><option value="native">Штатная</option><option value="auto">По размеру окна</option><option value="compact">Компактная</option><option value="wide">Широкая</option><option value="theater">Большой экран</option></select></label>
          </section>
          <section id="ymc-full-controls"><h3>Кнопки полного экрана</h3>
            ${Object.entries(FULLSCREEN_BUTTONS).filter(([key])=>key!=='fullLyrics').map(([key,[label]])=>check(key,label)).join('')}
          </section>
        </div>
        <div data-pane="lyrics" hidden>
          ${paneIntro('lyrics')}
          <section id="ymc-lyric-providers"><h3>Порядок источников</h3>
            <p class="muted">Customizer ищет метки отдельных слов по порядку. Если их нет, показывает построчный результат или обычный текст. Источник можно сменить в меню трека «⋯».</p>
            <ol id="ymc-lyric-source-order"></ol>
          </section>
          <section id="ymc-full-lyrics"><h3>Синхронизация и полный экран</h3>
            ${check('fullLyrics','Кнопка текста в полном экране')}
            ${check('lyricOffsetButton','Разрешить смещение текста')}
            ${lyricOptions('lyricSide','Сторона текста',{right:'Справа',left:'Слева'})}
            ${check('wordSync','Подсвечивать слова в такт вокалу')}
            ${check('lyricPredict','Предсказывать длительность слов по строкам и темпу песни')}
            ${check('lyricLookahead','Заранее анализировать локальное аудио (эксперимент)')}
            <p class="muted">Для треков до 5 минут и 12 МБ, если плеер уже открыл весь аудиофайл в памяти. При потоковом воспроизведении работает анализ в реальном времени.</p>
            ${check('lyricAttribution','Показывать источник текста и тип синхронизации')}
            ${check('lyricNotice','Показывать панель поиска и импорта, если текста нет')}
            ${check('lyricPauseSync','Пересинхронизировать при паузе и продолжении')}
            ${check('lyricSkipSync','Пересинхронизировать при смене трека')}
            ${check('lyricHold','Свечение на протяжных словах')}
            ${check('lyricPauseDots','Три точки в паузах внутри трека (вступление показывается всегда)')}
            ${check('lyricKeywords','Выделять слова названия и повторяющихся строк')}
            ${check('lyricAccentOutline','Мягкая тень выделенных слов')}
            ${check('lyricDepth','Уход строк вверх и мягкое размытие по краям')}
            ${lyricAppearance()}
            <div class="line"><button id="ymc-lyric-font-pick" type="button">Загрузить шрифт</button><span id="ymc-lyric-font-name" class="muted"></span><input id="ymc-lyric-font-file" type="file" accept=".ttf,.otf,.woff,.woff2" hidden></div>
            <p id="ymc-lyric-source" class="muted" role="status"></p>
          </section>
          <section id="ymc-home-lyrics"><h3>Текст на Моей волне</h3>
            ${check('waveLyricsButton','Кнопка текста на Моей волне')}
            ${check('waveOffsetButtonSame','Синхронизировать смещение с полным экраном')}
            ${check('waveLyricOffsetButton','Разрешить смещение текста')}
            ${lyricOptions('waveLyricSide','Сторона текста',{right:'Справа',left:'Слева'})}
            ${check('waveLyricsSame','Использовать оформление полного экрана')}
            ${lyricAppearance(true)}
          </section>
        </div>
        <div data-pane="player" hidden>
          ${paneIntro('player')}
          <section id="ymc-player-layout"><h3>Конструктор нижнего плеера</h3>${check('widePlayer', 'Расширить плеер на всю ширину')}
            <label>Компоновка<select data-prop="barLayout"><option value="native">Как в приложении</option><option value="compact">Компактная</option><option value="center">Управление по центру</option><option value="spacious">Просторная</option><option value="floating">Плавающая</option></select></label>
            ${whenAvailable('barHeight', 'barLayout', `${range('barHeight', 'Высота панели')}${range('barCoverSize', 'Размер обложки')}
            ${range('barControlsSize', 'Размер управления')}${range('barTextScale', 'Масштаб названия и исполнителя')}
            ${range('barGap', 'Расстояние между блоками')}`)}
            <label>Видимость полосы прогресса<select data-prop="barProgressMode"><option value="native">Как в приложении</option><option value="always">Всегда видна</option><option value="minimal">Только при фокусе на плеере</option></select></label>
            ${whenAvailable('barProgressSize', 'barProgressMode', range('barProgressSize', 'Толщина прогресса'))}
            <p id="ymc-layout-status" class="muted"></p>
          </section>
          <section id="ymc-player-buttons"><h3>Элементы нижнего плеера</h3>
            ${check('hideBarCover', 'Скрыть обложку')}${check('hideBarVolume', 'Скрыть громкость')}${check('hideBarQueue', 'Скрыть кнопку очереди')}${check('hideBarRepeat','Скрыть повтор трека')}
            ${check('hideBarTitle', 'Скрыть название трека')}${check('hideBarArtist', 'Скрыть исполнителя')}
            ${check('barButtonsCustom', 'Свои цвета и форма кнопок плеера')}
            ${whenAvailable('barButtonFill', 'barButtonsCustom', `
              <div class="grid">${swatch('barButtonFill', 'Подложка кнопок')}${swatch('barButtonText', 'Цвет иконок')}${swatch('barButtonHover', 'При наведении')}</div>
              ${range('barButtonOpacity', 'Непрозрачность кнопок')}${range('barButtonRound', 'Скругление кнопок')}`)}
          </section>
          <section id="ymc-player-overlay"><h3>Расширенный плеер</h3>${check('playerOverlay', 'Разрешить расширенный плеер')}
            ${whenAvailable('playerOverlayDetails', 'playerOverlay', `
            <p class="muted">Обложка и кнопки управления используют текущий трек и штатные элементы Яндекс Музыки. Визуализатор включается во вкладке «Тема».</p>
            <button class="btn primary" id="ymc-player-preview">Открыть плеер</button>
            <p id="ymc-player-status" class="muted"></p>`)}
          </section>
          <section id="ymc-recap"><h3>Статистика прослушиваний</h3>
            <div class="line"><label for="ymc-recap-enabled">Собирать статистику на устройстве</label>
              <input type="checkbox" id="ymc-recap-enabled" data-find="Итоги года · статистика прослушиваний" disabled></div>
            <p class="muted">С 1 января 2027 года Customizer учитывает время воспроизведения, треки, реакции и оформление. История общая для профиля приложения. На сервер она не отправляется.</p>
            <div class="grid"><label>С<input type="date" id="ymc-recap-from" min="2027-01-01"></label>
              <label>По<input type="date" id="ymc-recap-to" min="2027-01-01"></label></div>
            <div class="buttons"><button class="btn" data-recap="story" disabled>Смотреть итоги</button>
              <button class="btn" id="ymc-story-demo">Посмотреть пример</button></div>
            <div class="buttons"><button class="btn" data-recap="report" disabled>Сохранить отчёт за период</button></div>
            <p class="muted">Резервная копия содержит всю историю в открытом виде. При импорте записи объединяются. Удаление истории отключит сбор.</p>
            <div class="buttons"><button class="btn" data-recap="export" disabled>Создать копию</button>
              <button class="btn" data-recap="import" disabled>Объединить с копией</button>
              <button class="btn" data-recap="clear" disabled>Удалить историю</button></div>
            <p class="muted" role="status" id="ymc-recap-status"></p>
          </section>
          <section id="ymc-discord"><h3>Discord Rich Presence</h3>
            <p class="muted">Показывает текущий трек в Discord. Кнопка ведёт на этот трек в Яндекс Музыке и видна посетителям профиля.</p>
            <label>Application ID<input type="text" id="ymc-discord-id" data-find="Discord Application ID" inputmode="numeric" maxlength="22" autocomplete="off" placeholder="123456789012345678"></label>
            <div class="line"><label for="ymc-discord-enabled">Показывать активность</label><input type="checkbox" id="ymc-discord-enabled"></div>
            <div class="line"><label for="ymc-discord-album">Показывать название альбома</label><input type="checkbox" id="ymc-discord-album"></div>
            <div class="line"><label for="ymc-discord-paused">Оставлять статус на паузе</label><input type="checkbox" id="ymc-discord-paused"></div>
            <div class="buttons"><button class="btn primary" id="ymc-discord-save">Сохранить подключение</button>
              <a class="btn" href="https://discord.com/developers/applications" target="_blank" rel="noopener noreferrer">Создать приложение Discord</a></div>
            <p id="ymc-discord-status" class="muted" role="status"></p>
            <p class="muted">Предпросмотр карточки</p>
            <div id="ymc-discord-preview" class="discord-preview">
              <strong class="discord-preview-head">Слушает ${discordName}</strong>
              <div class="discord-preview-body">
                <div class="discord-art"><span aria-hidden="true">♪</span><img id="ymc-discord-cover" alt="" hidden></div>
                <div class="discord-preview-meta">
                  <strong id="ymc-discord-track"></strong>
                  <span class="discord-preview-state" id="ymc-discord-details" hidden></span>
                  <div id="ymc-discord-time" class="discord-preview-time" hidden>
                    <span id="ymc-discord-elapsed"></span><progress id="ymc-discord-progress" aria-label="Прогресс трека"></progress><span id="ymc-discord-duration"></span>
                  </div>
                </div>
              </div>
              <a class="btn" id="ymc-discord-open-track" target="_blank" rel="noopener noreferrer" hidden>Открыть трек</a>
            </div>
            <p id="ymc-discord-preview-note" class="muted" hidden></p>
          </section>
        </div>
        <div data-pane="playlists" hidden>
          ${paneIntro('playlists')}
          <div class="buttons">${previewButton('playlists', 'ymc-playlist-preview')}</div>
          <div id="ymc-playlist-preview" class="playlist-preview" aria-hidden="true" hidden>
              <div class="playlist-preview-nav"><span>‹</span><span>›</span></div>
              <div class="playlist-preview-title"><span class="playlist-preview-cover">♥</span><div><small>Плейлист</small><strong>Мне нравится</strong></div></div>
              <div class="playlist-preview-controls"><span data-preview="primary">▶ Слушать</span><span data-preview="secondary">•••</span>
                <span data-preview="filter" data-selected>Всё</span><span data-preview="filter">Спокойное</span></div>
              <div data-preview="search" class="playlist-preview-search">⌕ Поиск трека</div>
          </div>
          <section id="ymc-playlists-gradient"><h3>Фон шапки плейлиста</h3>
            <p class="muted">Действует и на странице «Мне нравится».</p>
            <label>Фон плейлиста<select data-prop="playlistGradient">
              <option value="palette">Из палитры темы</option><option value="theme">Свой градиент</option>
              <option value="solid">Сплошная заливка</option><option value="off">Без заливки</option><option value="native">Цвет обложки от Яндекса</option>
            </select></label>
            <p id="ymc-playlist-hint" class="muted"></p>
            <div class="buttons"><button class="btn" id="ymc-playlist-palette" data-find="Взять цвета темы для шапки">Взять цвета темы</button></div>
            <div class="grid">${swatch('playlistStart', 'Начальный цвет или заливка')}${swatch('playlistEnd', 'Второй цвет')}</div>
            ${range('playlistOpacity', 'Непрозрачность')}${range('playlistAngle', 'Угол градиента')}
            ${range('playlistDepth', 'Насыщенность второго цвета')}${range('playlistFade', 'Длина затухания')}
          </section>
          <section id="ymc-playlists-buttons"><h3>Кнопки и фильтры</h3>
            ${check('playlistButtons', 'Оформлять кнопки плейлистов')}
            ${whenAvailable('playlistCustomButtons', 'playlistButtons', `
            ${check('playlistCustomButtons', 'Задать свои цвета для групп кнопок')}
            ${whenAvailable('playlistPrimary', 'playlistCustomButtons', `
            <div class="grid">
              ${swatch('playlistPrimary', 'Кнопка «Слушать»')}${swatch('playlistPrimaryText', 'Текст кнопки «Слушать»')}
              ${swatch('playlistSecondary', 'Закрепление, меню, скачивание')}${swatch('playlistSecondaryText', 'Иконки остальных кнопок')}
              ${swatch('playlistFilter', 'Фон фильтров')}${swatch('playlistFilterText', 'Текст фильтров')}
              ${swatch('playlistFilterBorder', 'Рамка обычного фильтра')}${swatch('playlistSelected', 'Рамка выбранного фильтра')}
              ${swatch('playlistButtonHover', 'При наведении')}
            </div>
            ${range('playlistButtonOpacity', 'Непрозрачность подложек')}${range('playlistButtonRound', 'Скругление кнопок')}`)}`)}
          </section>
          <section id="ymc-playlists-navigation"><h3>Стрелки назад и вперёд</h3>
            <p class="muted">Эти настройки действуют на верхние стрелки навигации во всём приложении.</p>
            ${check('navigationCustom', 'Оформлять стрелки назад и вперёд')}
            ${whenAvailable('navigationFill', 'navigationCustom', `
              <div class="grid">${swatch('navigationFill', 'Подложка стрелок')}${swatch('navigationText', 'Цвет стрелок')}</div>
              ${range('navigationOpacity', 'Непрозрачность подложки стрелок')}${range('navigationRound', 'Скругление стрелок')}`)}
          </section>
          <section id="ymc-playlists-details"><h3>Обложка и поиск трека</h3>
            ${check('playlistCoverCustom', 'Настроить скругление обложки')}
            ${whenAvailable('playlistCoverRound', 'playlistCoverCustom', range('playlistCoverRound', 'Скругление обложки'))}
            ${check('playlistSearchCustom', 'Оформлять строку поиска')}
            ${whenAvailable('playlistSearchFill', 'playlistSearchCustom', `
              <div class="grid">${swatch('playlistSearchFill', 'Подложка поиска')}${swatch('playlistSearchText', 'Текст поиска')}</div>
              ${range('playlistSearchOpacity', 'Непрозрачность подложки')}${range('playlistSearchRound', 'Скругление поиска')}`)}
          </section>
        </div>
        <div data-pane="plugins" hidden>
          ${paneIntro('plugins')}
          <div id="ymc-plugins"></div>
          <section class="plugin-card" id="ymc-lyric-mornye">
            <div class="line"><h3>Mornye</h3>
              <button type="button" class="btn" id="ymc-mornye-info" aria-label="О плагине Mornye" aria-expanded="false" aria-controls="ymc-mornye-description">ⓘ</button>
              <button type="button" class="btn" id="ymc-mornye-save">Подключить Mornye</button>
            </div>
            <p class="muted" id="ymc-mornye-status" role="status">Модуль устанавливается один раз из Customizer.</p>
            <p id="ymc-mornye-description" hidden>Дополнительный модуль поиска синхронизированного текста. Устанавливается на устройство и обращается к внешним источникам по данным трека. Приоритет меняется в разделе «Текст трека».</p>
          </section>
        </div>
        <div data-pane="library" hidden>
          ${paneIntro('library')}
          <section id="ymc-shop-catalog" class="store">
            <div class="store-heading"><div><h2>Магазин <span>тем</span></h2><p class="muted">Локальный каталог Customizer</p></div>
              <div class="buttons">
                <button class="btn" id="ymc-library-import" data-find="Импорт темы .ymctheme">Импорт</button>
                <button class="btn" id="ymc-library-export-current" data-find="Экспорт темы с фоном .ymctheme">Экспорт текущей</button>
                <input type="file" id="ymc-library-import-file" accept=".ymctheme" hidden>
              </div>
            </div>
            <div class="store-backup">
              <div><strong>Все настройки и темы</strong>
                <p class="muted">Текущий профиль, мои темы, фоны, файлы и шрифт в одном архиве .ymcbackup</p></div>
              <div class="buttons">
                <button type="button" class="btn" id="ymc-library-backup" data-find="Экспорт всех настроек и тем">Экспорт всего</button>
                <button type="button" class="btn" id="ymc-library-restore" data-find="Импорт всех настроек и тем">Импорт архива</button>
                <input type="file" id="ymc-library-restore-file" accept=".ymcbackup" hidden>
              </div>
            </div>
            <div class="store-tools">
              <div class="store-groups" role="group" aria-label="Категории магазина">
                <button class="btn" data-store-group="presets">Пресеты</button>
                <button class="btn" data-store-group="saved">Мои темы</button>
                <button class="btn" data-store-group="files">Файлы</button>
              </div>
              <label id="ymc-store-category-label">Стиль<select id="ymc-store-category"><option value="all">Все стили</option>${[...new Set(Object.values(PRESET_CATEGORIES))].sort().map(name => `<option value="${name}">${name}</option>`).join('')}</select></label>
              <input type="search" id="ymc-store-search" aria-label="Поиск в магазине" placeholder="Найти в каталоге">
            </div>
            <div class="store-cards" id="ymc-store-cards"></div>
            <p class="muted store-empty" id="ymc-store-empty" hidden></p>
            <div class="buttons" id="ymc-store-theme-actions">
              <button class="btn primary" id="ymc-library-apply">Применить выбранную</button>
              <button class="btn" id="ymc-revert-preset" hidden>Вернуть тему до применения</button>
              <button class="btn" id="ymc-library-export-selected">Экспорт выбранной</button>
              <button class="btn" id="ymc-library-remove-theme">Удалить</button>
            </div>
            <div id="ymc-store-file-actions" hidden>
              <label>Использовать как<select id="ymc-library-target">
                <option value="background">Общий фон</option><option value="bar">Картинка нижнего плеера</option><option value="liked">Иконка лайка</option>
              </select></label>
              <div class="buttons"><button class="btn primary" id="ymc-library-use-file">Применить файл</button>
                <button class="btn" id="ymc-library-remove-file">Удалить из библиотеки</button></div>
            </div>
          </section>
          <section id="ymc-shop-save" class="store-save">
            <label>Название новой темы<input type="text" id="ymc-library-name" maxlength="60" placeholder="Название текущей темы"></label>
            <button class="btn" id="ymc-library-save" data-find="Сохранить тему">Сохранить текущую как новую</button>
          </section>
        </div>
        <div data-pane="files" hidden>
          ${paneIntro('files')}
          <section id="ymc-shop-css"><h3>Свой CSS</h3><textarea id="ymc-css" data-setting="customCss" data-find="Редактор CSS" aria-label="Свой CSS" spellcheck="false" maxlength="20000" placeholder="/* Ваши CSS-правила */"></textarea>
            <p class="muted">Применяйте CSS, которому доверяете. Он может загружать внешние ресурсы.</p>
            <button class="btn" id="ymc-css-apply">Применить CSS</button>
          </section>
          <section id="ymc-shop-addon"><h3>Тема Next Music</h3>
            <p class="muted">Выберите CSS из распакованной темы. JavaScript, сервер ресурсов и API дополнений Next Music здесь недоступны.</p>
            <div class="buttons"><button class="btn" id="ymc-addon-import" data-setting="addonSheets" data-find="Импорт CSS Next Music">Выбрать CSS</button><button class="btn" id="ymc-addon-clear">Убрать CSS</button>
            <input type="file" accept=".css,text/css" id="ymc-addon-file" multiple hidden></div>
            <p class="muted" id="ymc-addon-name"></p>${check('addonEnabled', 'Включить импортированный CSS')}
            ${check('addonPalette', 'Использовать оформление CSS-темы вместо палитры Customizer')}
          </section>
          <section id="ymc-shop-files"><h3>Файлы темы</h3><div class="buttons">
            <button class="btn primary" id="ymc-export" data-find="Экспорт JSON">Экспорт JSON</button><button class="btn" id="ymc-css-export" data-find="Экспорт CSS">Экспорт CSS</button>
            <button class="btn" id="ymc-import" data-find="Импорт JSON">Импорт JSON</button><button class="btn" id="ymc-reset">Сбросить</button>
            <input type="file" accept=".json,application/json" id="ymc-theme-file" hidden>
          </div></section>
        </div>
      </aside>
      <footer class="editor-footer">
        <button id="ymc-update-summary" type="button" class="btn update-trigger" aria-expanded="false" aria-controls="ymc-update-card" hidden>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11a8 8 0 1 1 2 6m-2-6V5m0 6h6"/></svg>
          <span id="ymc-update-label">Обновления</span>
        </button>
        <button id="ymc-release-open" type="button" class="btn update-trigger" aria-haspopup="dialog">Что нового</button>
        <p class="muted">v${version} · ${mac ? 'macOS' : 'Windows'}</p>
        <div id="ymc-update-card" class="update-card" role="region" aria-labelledby="ymc-update-summary" hidden>
          <strong>Обновления Customizer</strong>
          <p id="ymc-update-status" class="muted" role="status">Проверка обновлений…</p>
          <p id="ymc-update-notes" class="muted" hidden></p>
          <div class="buttons">
            <button type="button" id="ymc-update-check" class="btn">Проверить</button>
            <button type="button" id="ymc-update-install" class="btn primary" hidden>Обновить и перезапустить</button>
          </div>
        </div>
      </footer>
    </div>
    <div id="ymc-update-toast" class="update-toast" role="group" aria-label="Уведомление об обновлении" hidden>
      <div class="update-toast-head">
        <div role="status"><strong id="ymc-update-toast-title"></strong><p class="muted">Обновите Customizer, чтобы получить новые настройки.</p></div>
        <button id="ymc-update-toast-close" class="btn" type="button" aria-label="Закрыть уведомление об обновлении">✕</button>
      </div>
      <button id="ymc-update-toast-open" class="btn primary" type="button">Посмотреть обновление</button>
    </div>
    <dialog id="ymc-story" aria-label="Музыкальные итоги">
      <canvas id="ymc-story-card" width="1280" height="800" aria-label="Итоги прослушиваний"></canvas>
      <footer>
        <nav id="ymc-story-nav" aria-label="Карточки итогов"></nav>
        <div class="buttons">
          <button class="btn" id="ymc-story-back" aria-label="Предыдущая карточка">←</button>
          <button class="btn" id="ymc-story-next" aria-label="Следующая карточка">→</button>
          <span id="ymc-story-info" aria-live="polite"></span>
          <button class="btn" id="ymc-story-sound">Звук</button>
          <button class="btn" id="ymc-story-save" title="Сохранить итоговую карточку в PNG">Сохранить итог</button>
          <button class="btn" id="ymc-story-close">Закрыть</button>
        </div>
        <details id="ymc-story-mix"><summary>Музыка из моего топа</summary>
          <p id="ymc-story-help">Выберите свои аудиофайлы для трёх частей по 20 секунд. Остальное заполнит встроенная музыка. Файлы остаются на устройстве до закрытия итогов.</p>
          <div id="ymc-story-slots"></div>
        </details>
      </footer>
    </dialog>
    <dialog id="ymc-admin-notice" class="release-dialog" aria-labelledby="ymc-admin-title" aria-describedby="ymc-admin-body" closedby="none">
      <strong>YMusic Customizer · Сообщение администратора</strong>
      <h2 id="ymc-admin-title"></h2>
      <p id="ymc-admin-body"></p>
      <button class="btn primary" type="button" id="ymc-admin-close" disabled>Закрыть через 5 с</button>
    </dialog>
    <dialog id="ymc-whats-new" class="release-dialog" aria-labelledby="ymc-release-title">
      <header><span class="pill" id="ymc-release-version"></span><button id="ymc-release-close" class="btn" type="button" aria-label="Закрыть">×</button></header>
      <h2 id="ymc-release-title">Что нового</h2>
      <p id="ymc-release-range" class="muted"></p>
      <ul id="ymc-release-notes"></ul>
      <div class="buttons"><button class="btn primary" id="ymc-release-guide" type="button">Посмотреть настройки</button>
        <button class="btn" id="ymc-release-later" type="button">Позже</button></div>
    </dialog>
    <div class="guide-layer" id="ymc-guide" hidden>
      <div id="ymc-guide-spot" class="guide-spot" aria-hidden="true"></div>
      <div id="ymc-guide-card" class="guide-card" role="dialog" aria-labelledby="ymc-guide-title" aria-describedby="ymc-guide-text">
        <div id="ymc-guide-content">
          <div role="status" aria-atomic="true"><span id="ymc-guide-progress" class="muted"></span>
            <h3 id="ymc-guide-title"></h3></div>
          <p id="ymc-guide-text"></p>
          <div id="ymc-guide-demo" class="guide-example" aria-hidden="true"></div>
        </div>
        <div class="buttons"><button class="btn" id="ymc-guide-back">Назад</button>
          <button class="btn primary" id="ymc-guide-next">Далее</button>
          <button class="btn" id="ymc-guide-close">Закрыть</button></div>
        <button class="btn guide-all" id="ymc-guide-all">Подробно по всем блокам</button>
      </div>
    </div>
    <div class="shade focus" id="ymc-now" hidden>
      <div class="now" role="dialog" aria-modal="true" aria-labelledby="ymc-now-title">
        <div class="headrow"><h2 id="ymc-now-title">Сейчас играет</h2><button id="ymc-now-close" class="btn" aria-label="Закрыть плеер">✕</button></div>
        <div class="art"><span aria-hidden="true">♫</span><img id="ymc-now-cover" alt="" hidden></div>
        <div class="track"><h3 id="ymc-now-track"></h3><p id="ymc-now-artist" class="muted"></p></div>
        <div class="controls">
          <button class="btn" data-action="prev" aria-label="Предыдущий трек"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 4h2v12H3zM16 4v12L6 10z"/></svg></button>
          <button class="btn primary" data-action="toggle">Играть</button>
          <button class="btn" data-action="next" aria-label="Следующий трек"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M15 4h2v12h-2zM4 4l10 6L4 16z"/></svg></button>
          <button class="btn" data-action="like" aria-label="Нравится">♡</button>
          <button class="btn" data-action="queue">Очередь</button>
        </div>
        <div class="timeline" id="ymc-timeline" hidden><span id="ymc-time"></span>
          <input type="range" min="0" max="1000" aria-label="Позиция воспроизведения" id="ymc-seek" hidden>
          <progress id="ymc-progress" max="1000" aria-label="Позиция воспроизведения" hidden></progress><span id="ymc-duration"></span>
        </div>
        <div class="buttons" id="ymc-spectrum-controls" hidden><button class="btn" id="ymc-spectrum-start">Запустить визуализатор</button></div>
        <canvas id="ymc-spectrum" width="432" height="60" aria-label="Спектр аудиосигнала" hidden></canvas>
      </div>
    </div>
  `;

  function notice(message = '', error = false) {
    $('ymc-notice').classList.toggle('error', error);
    $('ymc-notice').textContent = message;
  }

  const PLAYLIST_HINT = {
    palette: 'Берёт цвета «Общий цвет панелей» и «Фон» из вашей темы. Угол и затухание настраиваются ниже.',
    theme: 'Выберите два цвета. Насыщенность второго цвета и длину затухания можно изменить отдельно.',
    solid: 'Вся шапка использует начальный цвет с выбранной непрозрачностью.',
    off: 'Заливка шапки скрыта. Через неё виден общий фон приложения.',
    native: 'Цвет вычисляет Яндекс Музыка по обложке. В образце показан пример.'
  };

  function syncPlaylistPreview(t = previewVisual('playlists')) {
    const preview = $('ymc-playlist-preview');
    const backdrop = playlistBackground(t);
    const solid = t.playlistGradient === 'solid';
    preview.style.backgroundImage = solid ? `linear-gradient(${backdrop},${backdrop})`
      : backdrop || (t.playlistGradient === 'off' ? 'none' : 'linear-gradient(180deg,#8a8a8a,transparent)');
    preview.style.backgroundColor = t.background;
    const custom = t.playlistButtons && (!(t.addonEnabled && t.addonPalette) || t.playlistCustomButtons);
    const c = custom ? playlistColors(t) : {
      primary: '#e4e4e4', primaryText: '#202022', secondary: '#39363d', secondaryText: '#faf6ff',
      filter: '#27242d', filterText: '#faf6ff', selected: '#b8b4bf', hover: '#666169', opacity: 100, radius: null
    };
    const styles = {
      ink: readableText(t.text, t.background), selected: c.selected, round: (c.radius ?? 20) + 'px',
      'filter-border': c.filterBorder || '#c8c4d3',
      nav: t.navigationCustom ? rgba(t.navigationFill, t.navigationOpacity) : '#ffffff1a',
      'nav-ink': guardedInk(t, t.navigationCustom ? t.navigationText : t.text, navigationFill(t)),
      'nav-round': (t.navigationCustom ? t.navigationRound : 24) + 'px',
      cover: (t.playlistCoverCustom ? t.playlistCoverRound : 9) + 'px',
      search: t.playlistSearchCustom ? rgba(t.playlistSearchFill, t.playlistSearchOpacity) : '#16121880',
      'search-ink': t.playlistSearchCustom
        ? guardedInk(t, t.playlistSearchText, blendedFill(t.playlistSearchFill, t.playlistSearchOpacity, t.background)) : '#fff',
      'search-round': (t.playlistSearchCustom ? t.playlistSearchRound : 8) + 'px'
    };
    for (const [name, value] of Object.entries(styles)) preview.style.setProperty('--playlist-' + name, value);
    for (const button of preview.querySelectorAll('.playlist-preview-controls [data-preview]')) {
      const key = button.dataset.preview;
      const opacity = key === 'primary' && c.radius === null ? 100 : c.opacity;
      button.style.setProperty('--button-fill', rgba(c[key], opacity));
      button.style.setProperty('--button-ink', c[key + 'Text']);
      button.style.setProperty('--button-hover', rgba(c.hover, opacity));
      button.style.setProperty('--button-hover-ink', readableText(c[key + 'Text'], c.hover));
    }
    setText($('ymc-playlist-hint'), PLAYLIST_HINT[t.playlistGradient]);
  }

  let syncSettingsTools;

  const SECTION_SUMMARIES = {
    'ymc-full-stage': ['Фон, стекло и раскладка'],
    'ymc-home-lyrics': ['Текст, караоке, кнопка и настройки Моей волны'],
    'ymc-full-controls': ['Нижний бар, воспроизведение и кнопки в полном экране'],
    'ymc-full-lyrics': ['Синхронизация и движение текста'],
    'ymc-theme-smart': ['Цвета трека для фона, текста и акцентов', 'smartTheme'],
    'ymc-theme-spectrum': ['Рисунок, который реагирует на музыку', 'barSpectrum'],
    'ymc-theme-palette': ['Основные цвета интерфейса'],
    'ymc-theme-background': ['Градиент, сплошной цвет или обложка'],
    'ymc-theme-media': ['Свои фото, GIF и видео', 'appMediaEnabled'],
    'ymc-theme-pattern': ['Звёзды, геометрия, ноты и свои символы', 'patternEnabled'],
    'ymc-theme-surfaces': ['Прозрачность, форма и светящаяся рамка'],
    'ymc-theme-contrast': ['Проверка текста и иконок', 'contrastGuard'],
    'ymc-theme-fonts': ['Шрифт и размер интерфейса'],
    'ymc-theme-heart': ['Цвет, форма и анимация лайка', 'likedCustom'],
    'ymc-theme-bar': ['Цвет или фото для нижней панели', 'barCustom'],
    'ymc-home-buttons': ['Цвета и форма кнопок'],
    'ymc-home-builder': ['Положение и размер блоков на экране'],
    'ymc-home-clock': ['Циферблат, дата и оформление'],
    'ymc-home-hero': ['Портрет и верхняя надпись'],
    'ymc-home-visibility': ['Выбор кнопок на главном экране'],
    'ymc-home-sidebar': ['Расположение, порядок и видимость пунктов'],
    'ymc-home-animation': ['Вид анимации, настройка цвета и реакции на бас', 'vibeAnimation'],
    'ymc-home-wave': ['Колесо выбора волны и ИИ-подсказки'],
    'ymc-home-motion': ['Скорость, карточки, аура и фон', 'motionEnabled'],
    'ymc-home-portrait': ['Мягкая аура, обводка и плотное свечение в такт'],
    'ymc-home-track': ['Карточка трека, размер обложки и расположение названий'],
    'ymc-home-badges': ['Угловые промо, версии приложения и мода, формат аудио'],
    'ymc-player-layout': ['Размер, расположение и полоса прогресса'],
    'ymc-player-buttons': ['Видимые элементы и их цвета'],
    'ymc-player-overlay': ['Отдельное окно управления', 'playerOverlay'],
    'ymc-recap': ['Итоги года, локальная история и резервные копии'],
    'ymc-discord': ['Показывать трек в профиле Discord'],
    'ymc-playlists-gradient': ['Цвет за обложкой и заголовком'],
    'ymc-playlists-buttons': ['Воспроизведение, меню и фильтры', 'playlistButtons'],
    'ymc-playlists-navigation': ['Цвет и подложка верхних стрелок', 'navigationCustom'],
    'ymc-playlists-details': ['Форма обложки и стиль поиска'],
    'ymc-shop-css': ['Правила оформления вручную'],
    'ymc-shop-addon': ['Подключение CSS-файлов'],
    'ymc-shop-files': ['Импорт, экспорт и сброс']
  };

  const jumpedFolds = new Set();
  let foldJumpFrame;

  function finishFoldJumps() {
    foldJumpFrame = undefined;
    for (const node of jumpedFolds) node.removeAttribute('data-jump');
    jumpedFolds.clear();
  }

  function setFold(node, open, immediate = false) {
    if (!node || (node.hasAttribute('aria-hidden') && node.inert === !open)) return false;
    if (immediate) {
      node.setAttribute('data-jump', '');
      jumpedFolds.add(node);
      if (foldJumpFrame !== undefined) cancelAnimationFrame(foldJumpFrame);
      // Keep the jump through a render before restoring normal transitions.
      foldJumpFrame = requestAnimationFrame(() => {
        foldJumpFrame = requestAnimationFrame(finishFoldJumps);
      });
    } else if (jumpedFolds.delete(node)) {
      node.removeAttribute('data-jump');
    }
    if (!open && node.contains(shadow.activeElement)) {
      const switcher = node.dataset.enable && shadow.querySelector(`[data-prop="${node.dataset.enable}"]`);
      const fallback = node.closest('.settings-section')?.querySelector('.section-toggle');
      const control = switcher && !switcher.disabled && !switcher.closest('[inert]') ? switcher : fallback;
      control?.focus({ preventScroll: true });
    }
    // A collapsed group may contain hundreds of controls. Leave them out
    // of layout until it opens, but allow a closing transition to finish.
    clearTimeout(node.ymcFoldTimer);
    const rest=!open && (immediate || reducedMotion() || activeDialog!=='editor');
    node.toggleAttribute('data-resting',rest);
    if (!open && !rest) node.ymcFoldTimer=setTimeout(()=>{
      if (node.inert) node.toggleAttribute('data-resting',true);
    },230);
    node.inert = !open;
    node.setAttribute('aria-hidden', String(!open));
    return true;
  }

  function setSettingsSection(section, open, immediate = false) {
    const button = section?.querySelector('.section-toggle');
    if (!button) return;
    if (button.getAttribute('aria-expanded') !== String(open)) button.setAttribute('aria-expanded', String(open));
    if (setFold($(button.getAttribute('aria-controls')), open, immediate)) syncSpectrumAnimation();
  }

  function setupEditorSections() {
    const smart = $('ymc-theme-smart'), spectrumSection = $('ymc-theme-spectrum');
    smart.dataset.feature = '';
    for (const [id, [description, switchKey]] of Object.entries(SECTION_SUMMARIES)) {
      const section = $(id);
      const heading = section.querySelector('h3');
      const headingText = heading.textContent;
      const toggleRow = switchKey ? $('p-' + switchKey).closest('.line') : null;
      const rest = [...section.childNodes].filter(node => node !== heading && node !== toggleRow);
      section.classList.add('settings-section');
      section.dataset.sectionTitle = headingText;
      const header = document.createElement('div');
      header.className = 'settings-heading';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'section-toggle';
      const text = document.createElement('span');
      const strong = document.createElement('strong'), small = document.createElement('small');
      strong.textContent = headingText;
      small.textContent = description;
      text.append(strong, small);
      const arrow = document.createElement('span');
      arrow.className = 'section-arrow';
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = '›';
      button.append(text, arrow);
      heading.replaceChildren(button);
      header.append(heading);
      if (toggleRow) {
        toggleRow.classList.add('section-switch');
        header.append(toggleRow);
        const control = toggleRow.querySelector('input');
        control.addEventListener('change', () => {
          if (control.checked) setSettingsSection(section, true);
        });
      }
      const content = document.createElement('div');
      content.className = 'settings-fold settings-content';
      content.id = id + '-content';
      button.setAttribute('aria-controls', content.id);
      const inner = document.createElement('div'), pad = document.createElement('div');
      inner.className = 'settings-inner';
      pad.className = 'settings-pad';
      pad.append(...rest);
      inner.append(pad);
      content.append(inner);
      section.append(header, content);
      button.setAttribute('aria-expanded', 'false');
      setFold(content, false, true);
      button.addEventListener('click', () => setSettingsSection(section, content.inert));
    }
    const groups = {
      theme: {
        'Автоматические цвета': ['theme-smart'],
        'Цвета и фон': ['theme-palette', 'theme-background', 'theme-media'],
        'Визуальные эффекты': ['theme-spectrum', 'theme-pattern', 'theme-heart'],
        'Интерфейс': ['theme-surfaces', 'theme-fonts', 'theme-contrast']
      },
      layout: {
        'Раскладка и виджеты': ['home-builder','home-clock','home-wave'],
        'Исполнитель и трек': ['home-hero','home-portrait','home-track'],
        'Кнопки волны': ['home-buttons','home-visibility'],
        'Движение': ['home-animation','home-motion'],
        'Навигация и значки': ['home-sidebar','home-badges']
      },
      player: {
        'Нижний плеер': ['player-layout', 'player-buttons', 'theme-bar'],
        'Дополнительно': ['player-overlay', 'discord']
      },
      playlists: {
        'Оформление': ['playlists-gradient', 'playlists-buttons'],
        'Навигация и поиск': ['playlists-navigation', 'playlists-details']
      }
    };
    for (const [pane, sections] of Object.entries(groups)) {
      const page = shadow.querySelector('[data-pane="' + pane + '"]');
      for (const [label, ids] of Object.entries(sections)) {
        const group = document.createElement('div');
        group.className = 'settings-group';
        const title = document.createElement('h3');
        title.className = 'section-label';
        title.textContent = label;
        group.append(title, ...ids.map(id => $('ymc-' + id)));
        page.append(group);
      }
    }
    if (theme.smartTheme) setSettingsSection(smart, true, true);
    else if (theme.barSpectrum) setSettingsSection(spectrumSection, true, true);
  }

  function contrastPairs(t) {
    const playerSurface = panelFill(t, t.separateSurfaces ? t.player : t.panel);
    const fill = (key, opacity) => blendedFill(t[key], t[opacity], t.background);
    const customPlaylist = t.playlistButtons && t.playlistCustomButtons;
    return [
      ['Основной текст на фоне', 'text', t.background],
      ['Текст на боковой панели', 'text', panelFill(t, t.separateSurfaces ? t.sidebar : t.panel)],
      ['Текст на нижнем плеере', 'text', playerSurface],
      ['Стрелки навигации', t.navigationCustom ? 'navigationText' : 'text', navigationFill(t)],
      ['Кнопки нижнего плеера', 'barButtonText', blendedFill(t.barButtonFill, t.barButtonOpacity, playerSurface), t.barButtonsCustom],
      ['Обычные кнопки «Моей волны»', 'vibeIcon', t.customVibeButtons ? fill('vibeFill', 'vibeControlsOpacity') : t.background, t.customVibeIcons],
      ['Воспроизведение «Моей волны»', 'vibeTransport', t.customVibeButtons ? fill('vibePlayFill', 'vibeControlsOpacity') : t.accent, t.customVibeIcons],
      ['Кнопка «Слушать»', 'playlistPrimaryText', fill('playlistPrimary', 'playlistButtonOpacity'), customPlaylist],
      ['Кнопки плейлиста', 'playlistSecondaryText', fill('playlistSecondary', 'playlistButtonOpacity'), customPlaylist],
      ['Фильтры плейлиста', 'playlistFilterText', fill('playlistFilter', 'playlistButtonOpacity'), customPlaylist],
      ['Поиск в плейлисте', 'playlistSearchText', fill('playlistSearchFill', 'playlistSearchOpacity'), t.playlistSearchCustom]
    ].filter(([, , , enabled = true]) => enabled).map(([label, ink, surface]) => ({
      label, ink, surface, ratio: contrastRatio(t[ink], surface)
    }));
  }

  function contrastFixes(pairs, issues) {
    const changes = {};
    for (const key of new Set(issues.map(({ ink }) => ink))) {
      const surfaces = pairs.filter(pair => pair.ink === key);
      const score = color => Math.min(...surfaces.map(pair => contrastRatio(color, pair.surface)));
      const best = score('#000000') > score('#FFFFFF') ? '#000000' : '#FFFFFF';
      if (score(best) > score(theme[key]) + .01) changes[key] = best;
    }
    return changes;
  }

  function syncContrastReport(applyFixes = false) {
    const pairs = contrastPairs(theme);
    const minimum = theme.contrastLevel / 10;
    const issues = pairs.filter(pair => pair.ratio < minimum);
    const fixes = contrastFixes(pairs, issues);
    if (applyFixes && Object.keys(fixes).length) {
      update(fixes);
      notice('Цвета с низким контрастом обновлены. Изменение можно отменить стрелкой сверху.');
      return;
    }
    setText($('ymc-contrast-report'), issues.length
      ? `Ниже порога ${minimum.toFixed(1)}:1 — ${issues.length} из ${pairs.length}.`
      : `Все проверяемые сочетания проходят порог ${minimum.toFixed(1)}:1.`);
    const list = $('ymc-contrast-issues');
    list.hidden = !issues.length;
    list.replaceChildren(...issues.map(({ label, ratio }) => {
      const item = document.createElement('li');
      item.textContent = `${label} · ${ratio.toFixed(1)}:1`;
      return item;
    }));
    $('ymc-contrast-fix').disabled = !Object.keys(fixes).length;
  }

  function syncHistoryButtons() {
    const busy = historyBusy || vibeBusy || libraryBusy || discordBusy;
    $('ymc-undo').disabled = busy || !(previewSession?.undo.length || undoStack.length);
    $('ymc-redo').disabled = busy || !(previewSession ? previewSession.redo.length : redoStack.length);
    $('ymc-revert-preset').hidden = !themeCheckpoint || theme.name !== themeCheckpoint.applied.name;
    $('ymc-revert-preset').disabled = busy || Boolean(previewSession);
  }

  function syncPortraitPreview(backgroundColor, displayTheme = theme) {
    const color = portraitEffectColor(displayTheme, backgroundColor);
    $('ymc-portrait-preview').style.filter = portraitFilter(displayTheme, color);
    $('ymc-portrait-chip').style.backgroundColor = color;
    setText($('ymc-portrait-color'), color.toUpperCase());
    const hint = displayTheme.portraitEffect === 'off' ? 'Выберите эффект, чтобы настроить цвет и силу свечения.'
      : displayTheme.coverColors && theme.smartPortrait && theme.smartPortraitAmount && theme.smartStrength
        ? 'Цвет ауры подстраивается под обложку трека.'
      : displayTheme.portraitColorSource === 'background' ? backgroundColor
        ? 'Цвет подобран по яркости и палитре текущего фона.'
        : 'Используется акцент темы. Для подбора загрузите картинку или видео фона.'
      : displayTheme.portraitColorSource === 'custom' ? 'Эффект использует выбранный вами цвет.'
      : 'Цвет следует за акцентом темы Customizer.';
    setText($('ymc-portrait-hint'), hint);
  }

  let lockedManualFields = new Set();

  function syncSmartLocks(t) {
    lockedManualFields = new Set();
    for (const [group, { fields }] of Object.entries(SMART_GROUPS)) {
      if (smartGroupEnabled(t, group)) for (const key of fields) lockedManualFields.add(key);
    }
    if (t.smartTheme) for (const field of ['lyricInk','lyricSungInk','lyricAccentInk','waveLyricInk','waveLyricSungInk','waveLyricAccentInk','lyricCustomColors','waveLyricCustomColors']) lockedManualFields.add(field);
    if (smartGroupEnabled(t,'smartButtons')) {
      for (const key of waveKeys) lockedManualFields.add('wave'+key+'Fill');
      lockedManualFields.add('customVibeIcons');
    }
    if (smartGroupEnabled(t, 'smartAccent')) lockedManualFields.add('customAccentStates');
    if (smartGroupEnabled(t, 'smartPortrait')) lockedManualFields.add('portraitColorSource');
    for (const [group, toggle] of [['smartClock','clockCustom'], ['smartFrame','edgeGlowCustom']]) {
      if (smartGroupEnabled(t, group)) lockedManualFields.add(toggle);
    }
    if (smartOwnsBackdrop(t)) {
      for (const key of ['mode','wallpaper','gradientAngle','backgroundDim','appMediaEnabled','vibeMedia',
        'appMediaFile','mediaFit','mediaX','mediaY','mediaBlur','mediaOpacity']) lockedManualFields.add(key);
    }
    const sections = {
      'ymc-theme-palette': ['accent', 'text', 'textSecondary', 'background', 'gradientEnd']
        .every(key => lockedManualFields.has(key)),
      'ymc-theme-background': smartOwnsBackdrop(t),
      'ymc-theme-media': smartOwnsBackdrop(t)
    };
    for (const [id, locked] of Object.entries(sections)) {
      const section = $(id);
      const toggle = section.querySelector('.section-toggle');
      section.toggleAttribute('data-section-lock',locked);
      toggle.title = locked ? 'Управляется умной темой' : '';
    }
  }

  function syncLyricSourceOrder(order) {
    const list=$('ymc-lyric-source-order');
    if (list.dataset.order===order) return;
    list.dataset.order=order;
    const sources=order.split(',');
    list.innerHTML=sources.map((id,index)=>'<li><div><span>'+lyricSourceNames[id]+'</span>'+
      '<button class="btn" type="button" data-lyric-source="'+id+'" data-direction="-1" aria-label="Поднять '+lyricSourceNames[id]+'"'+(index===0?' disabled':'')+'>↑</button>'+
      '<button class="btn" type="button" data-lyric-source="'+id+'" data-direction="1" aria-label="Опустить '+lyricSourceNames[id]+'"'+(index===sources.length-1?' disabled':'')+'>↓</button></div></li>').join('');
  }
  function syncControls(resetDraft, syncCss = resetDraft) {
    const t = editorTheme();
    syncLyricSourceOrder(t.lyricSources);
    const withMedia = Boolean(vibeMedia && t.appMediaEnabled);
    const photoMode = ['image', 'cover'].includes(t.mode);
    const playlistGradient = ['palette', 'theme'].includes(t.playlistGradient);
    const portraitOff = t.portraitEffect === 'off';
    const bloom = t.portraitEffect === 'bloom';
    const customWave = waveUsesTint(t);
    const rings = t.vibeAnimation && t.waveStyle==='rings';
    const auraMotionUnavailable = !t.motionEnabled || !hasPortraitAura(t) || hasBeatAura(t);
    const backgroundMotionUnavailable = !t.motionEnabled || t.mode !== 'gradient' || (t.addonEnabled && t.addonPalette);
    const unavailable = {
      scale: !t.manualScale, addonEnabled: !t.addonSheets.length, addonPalette: !t.addonEnabled,
      accentHover: !t.customAccentStates, accentPress: !t.customAccentStates,
      appMediaFile: !t.appMediaEnabled,
      gradientAngle: t.mode === 'solid', backgroundDim: !withMedia && !photoMode,
      mediaFit: !withMedia && !photoMode, mediaX: !withMedia && !photoMode, mediaY: !withMedia && !photoMode,
      mediaBlur: !withMedia, mediaOpacity: !withMedia,
      patternStyle: !t.patternEnabled && previewSession?.kind !== 'pattern', patternSymbols: t.patternStyle !== 'symbols',
      patternDensity: isLinePattern(t.patternStyle), patternSize: isLinePattern(t.patternStyle),
      patternSeed: isLinePattern(t.patternStyle), patternCell: !isLinePattern(t.patternStyle),
      patternLineWidth: !isLinePattern(t.patternStyle), patternJunctions: !isLinePattern(t.patternStyle),
      patternPrimary: t.patternPalette !== 'custom', patternSecondary: t.patternPalette !== 'custom',
      patternDirection: isLinePattern(t.patternStyle) || !['drift', 'both'].includes(t.patternMotion),
      patternPeriod: t.patternMotion === 'still' || isLinePattern(t.patternStyle) && t.patternMotion === 'drift',
      patternBeatStrength: t.patternBeatEffect === 'off', patternBeatSensitivity: t.patternBeatEffect === 'off',
      patternBeatRelease: t.patternBeatEffect === 'off',
      waveStyle: !t.vibeAnimation, waveClearRail: !t.navSeparateHome, navHomeOpacity: !t.navSeparateHome || t.waveClearRail,
      wavePalette: !customWave, waveTint: !customWave || t.wavePalette !== 'custom',
      waveOpacity: !rings, waveTone: !rings, waveBeat: !rings, waveSensitivity: !rings || !t.waveBeat, waveRelease: !rings || !t.waveBeat,
      sidebarAlign: t.sidebarDock === 'native', sidebarSize: t.sidebarDock === 'native',
      sidebarGap: t.sidebarDock === 'native', sidebarInset: t.sidebarDock === 'native', sidebarCompact: t.sidebarDock === 'native',
      sidebarEdgeCustom: !t.sidebarEdgeHint, sidebarEdgeColor: !t.sidebarEdgeHint || !t.sidebarEdgeCustom,
      vibeAdaptiveCoverSize: !t.vibeAdaptiveCover, vibeHideCoverWithPortrait: !t.showVibePortrait,
      vibeTrackOpacity: t.hideVibeTrack,
      hideWaveLyricsWithoutText: !t.waveLyricsButton,
      hideVibePlay: t.hideVibeControls, hideVibePrevious: t.hideVibeControls, hideVibeNext: t.hideVibeControls,
      hideVibeLike: t.hideVibeControls, hideVibeDislike: t.hideVibeControls, hideVibeRepeat:t.hideVibeControls,
      hideVibeVolume: t.hideVibeControls, hideVibeMenu: t.hideVibeControls,
      sidebar: !t.navCustomColor, player: !t.separateSurfaces,
      sidebarEnd: !t.sidebarGradient, sidebarAngle: !(t.navCustomColor && t.sidebarGradient),
      barOpacity: !t.barCustom, barFit: !t.barWallpaper, barImagePosition: !t.barWallpaper,
      barButtonFill: !t.barButtonsCustom, barButtonText: !t.barButtonsCustom,
      barButtonHover: !t.barButtonsCustom, barButtonOpacity: !t.barButtonsCustom,
      barButtonRound: !t.barButtonsCustom,
      spectrumHeight: t.spectrumPlacement !== 'page', spectrumMid: t.spectrumGradient === 'solid',
      spectrumEnd: t.spectrumGradient === 'solid', spectrumOverlayAmount: t.spectrumOverlay === 'none',
      spectrumWidth: !['bars', 'segments', 'dots'].includes(t.spectrumStyle),
      spectrumRound: !['bars', 'segments'].includes(t.spectrumStyle),
      spectrumLineWidth: !['line', 'wave'].includes(t.spectrumStyle),
      spectrumPeaks: !['bars', 'segments'].includes(t.spectrumStyle),
      likedTintImage: t.likedShape !== 'image' || !t.likedCustom,
      likedColor: !t.likedCustom, likedShape: !t.likedCustom, likedScale: !t.likedCustom, likedOpacity: !t.likedCustom,
      likedMotion: !t.likedCustom, likedMotionSpeed: !t.likedCustom || t.likedMotion === 'off',
      vibeIcon: !t.customVibeIcons, vibeTransport: !t.customVibeIcons,
      vibeFill: !t.customVibeButtons, vibePlayFill: !t.customVibeButtons,
      vibeHover: !t.customVibeButtons, vibeButtonRound: !t.customVibeButtons,
      vibeWheelOpacity: !t.showVibeWheel, vibeAiOpacity: !t.aiTrackCards,
      portraitColorSource: portraitOff, portraitColor: portraitOff || t.portraitColorSource !== 'custom',
      portraitOutline: portraitOff || t.portraitEffect === 'glow' || bloom,
      portraitSpread: portraitOff || t.portraitEffect === 'outline', portraitIntensity: portraitOff,
      portraitBeat: !hasPortraitAura(t), portraitBeatStrength: !hasPortraitAura(t) || !t.portraitBeat,
      portraitBeatSensitivity: !hasPortraitAura(t) || !t.portraitBeat,
      portraitBeatRelease: !hasPortraitAura(t) || !t.portraitBeat,
      waveLyricOffsetButton:t.waveOffsetButtonSame,
      waveLyricWeight:t.waveLyricsSame,waveLyricContextOpacity:t.waveLyricsSame,waveLyricTopBlur:t.waveLyricsSame,waveLyricBottomBlur:t.waveLyricsSame,
      waveLyricFont:t.waveLyricsSame,waveLyricSize:t.waveLyricsSame,waveLyricAlign:t.waveLyricsSame,
      waveLyricTilt:t.waveLyricsSame,waveLyricWidth:t.waveLyricsSame,
      waveLyricSpacing:t.waveLyricsSame,waveLyricFadeTop:t.waveLyricsSame,waveLyricFadeBottom:t.waveLyricsSame,
      waveLyricEffect:t.waveLyricsSame,waveLyricMotion:t.waveLyricsSame,waveLyricMotionAmount:t.waveLyricsSame,
      waveLyricPaint:t.waveLyricsSame,waveLyricPast:t.waveLyricsSame,waveLyricCustomColors:t.waveLyricsSame,
      lyricInk:!t.lyricCustomColors,lyricSungInk:!t.lyricCustomColors,lyricAccentInk:!t.lyricCustomColors,
      waveLyricInk:t.waveLyricsSame||!t.waveLyricCustomColors,waveLyricSungInk:t.waveLyricsSame||!t.waveLyricCustomColors,
      waveLyricAccentInk:t.waveLyricsSame||!t.waveLyricCustomColors,
      smartTransition: !t.smartTheme, smartTransitionFps: !t.smartTheme, smartStrength: !t.smartTheme, smartPaletteStyle: !t.smartTheme,
      motionDuration: !t.motionEnabled, motionCurve: !t.motionEnabled,
      motionCards: !t.motionEnabled, motionCardScale: !t.motionEnabled || !t.motionCards,
      motionCardLift: !t.motionEnabled || !t.motionCards,
      motionAura: auraMotionUnavailable, motionAuraSpeed: auraMotionUnavailable || !t.motionAura,
      motionBackground: backgroundMotionUnavailable, motionBackgroundSpeed: backgroundMotionUnavailable || !t.motionBackground,
      playerOverlayDetails: !t.playerOverlay,
      contrastThreshold: !t.contrastGuard,
      edgeGlowStrength: t.edgeGlow === 'off', edgeGlowStart: t.edgeGlow === 'off' || !t.edgeGlowCustom,
      waveClockSize: t.waveClock === 'off', clockX: t.clockPosition.endsWith('Center'),
      clockMarks: !['analog','orbit'].includes(t.clockStyle), clockWeight: ['analog','orbit'].includes(t.clockStyle),
      clockAccent: !['editorial','tiles', 'stacked', 'analog','orbit'].includes(t.clockStyle),
      clockDatePosition: t.waveClock !== 'date', clockRadius: !t.clockPlate,
      clockColor: !t.clockCustom, clockFill: !t.clockCustom || !t.clockPlate,
      barHeight: t.barLayout === 'native', barCoverSize: t.barLayout === 'native',
      barControlsSize: t.barLayout === 'native', barTextScale: t.barLayout === 'native',
      barGap: t.barLayout === 'native', barProgressSize: t.barLayout === 'native' && t.barProgressMode === 'native',
      navigationFill: !t.navigationCustom, navigationText: !t.navigationCustom,
      navigationOpacity: !t.navigationCustom, navigationRound: !t.navigationCustom,
      playlistAngle: !playlistGradient, playlistDepth: !playlistGradient, playlistFade: !playlistGradient,
      playlistStart: !['theme', 'solid'].includes(t.playlistGradient), playlistEnd: t.playlistGradient !== 'theme',
      playlistOpacity: !playlistGradient && t.playlistGradient !== 'solid',
      playlistCustomButtons: !t.playlistButtons,
      playlistCoverRound: !t.playlistCoverCustom,
      playlistSearchFill: !t.playlistSearchCustom, playlistSearchText: !t.playlistSearchCustom,
      playlistSearchOpacity: !t.playlistSearchCustom, playlistSearchRound: !t.playlistSearchCustom
    };
    if (!t.barSpectrum && previewSession?.kind !== 'spectrum') {
      for (const key of Object.keys(DEFAULT)) {
        if (key.startsWith('spectrum')) unavailable[key] = true;
      }
    }
    for (const key of smartGroups) {
      unavailable[key] = !t.smartTheme;
      unavailable[key + 'Amount'] = !t.smartTheme || !t[key];
    }
    for (const key of ['Primary', 'PrimaryText', 'Secondary', 'SecondaryText', 'Filter', 'FilterText', 'FilterBorder',
      'Selected', 'ButtonHover', 'ButtonOpacity', 'ButtonRound']) {
      unavailable['playlist' + key] = !t.playlistButtons || !t.playlistCustomButtons;
    }
    for (const key of waveKeys) unavailable['wave'+key+'Opacity'] = !t['wave'+key+'Custom'];
    syncSmartLocks(t);
    for (const el of shadow.querySelectorAll('[data-prop], [data-number], [data-setting]')) {
      const key = el.dataset.prop || el.dataset.number || el.dataset.setting;
      const locked = lockedManualFields.has(key);
      const row = el.closest('.line') || el.closest('label');
      if (row && !el.dataset.number) {
        row.toggleAttribute('data-auto-locked', locked);
        if (locked) row.title='Цветом управляет умная тема';
        else if (row.title==='Цветом управляет умная тема') row.removeAttribute('title');
      }
      if (el.dataset.setting) {
        if (locked) el.disabled = true;
        else if (el.hasAttribute('data-smart-locked')) el.disabled = false;
        el.toggleAttribute('data-smart-locked', locked);
        continue;
      }
      const value = t[key];
      if (el.dataset.number) {
        const numeric=value/(key==='contrastLevel' ? 10 : 1);
        if ((el!==shadow.activeElement || el.disabled || resetDraft) && el.valueAsNumber!==numeric) el.value=numeric;
      } else if (el.type==='checkbox') {
        if (el.checked!==value) el.checked=value;
      } else if (el.value!==String(value)) el.value=value;
      const disabled=Boolean(unavailable[key] || locked);
      if (el.disabled!==disabled) el.disabled=disabled;
    }
    if (suggestedPalette) showPaletteSuggestion(false);
    $('ymc-addon-clear').disabled = !t.addonSheets.length;
    $('ymc-addon-name').textContent = t.addonSheets.map(sheet => sheet.name).join(', ') || 'CSS дополнения не выбран.';
    for (const group of shadow.querySelectorAll('[data-available]')) {
      setFold(group, (!unavailable[group.dataset.available] || lockedManualFields.has(group.dataset.available) && group.querySelector('[data-prop]')), !group.hasAttribute('aria-hidden'));
    }
    const spectrumProfile = Object.entries(SPECTRUM_PROFILES).find(([, { settings }]) =>
      Object.entries(settings).every(([key, value]) => t[key] === value));
    $('ymc-spectrum-profile').value = spectrumProfile?.[0] || '';
    $('ymc-spectrum-retry').disabled = previewSession?.kind === 'spectrum';
    $('ymc-image-options').hidden = t.mode !== 'image' || smartOwnsBackdrop(t);
    $('ymc-apply-palette').disabled = [...lockedManualFields].some(key => COLORS.includes(key));
    syncVibeControls();
    $('ymc-image-status').textContent = t.wallpaper ? 'Локальное изображение загружено.' : 'Выберите PNG, JPG или WebP. Пока используется градиент.';
    $('ymc-bar-clear').disabled = !t.barWallpaper;
    $('ymc-liked-clear').disabled = !t.likedImage;
    if (syncCss) $('ymc-css').value = t.customCss;
    syncPlaylistPreview();
    syncContrastReport();
    syncHistoryButtons();
    syncSettingsTools?.();
  }

  const settingKey = control => control.dataset.prop || control.dataset.setting;

  const APPEARANCE_PREVIEWS = {
    spectrum: { title: 'Эквалайзер', sections: ['ymc-theme-spectrum'] },
    pattern: { title: 'Узоры', sections: ['ymc-theme-pattern'] },
    portrait: { title: 'Портрет артиста', sections: ['ymc-home-portrait'] },
    playlists: { title: 'Плейлисты', sections: [
      'ymc-playlists-gradient', 'ymc-playlists-buttons', 'ymc-playlists-navigation', 'ymc-playlists-details'
    ] }
  };
  let previewSession;

  function editorTheme() {
    return previewSession ? { ...theme, ...previewSession.patch } : theme;
  }

  function previewVisual(kind) {
    const session = previewSession;
    if (session?.kind !== kind || !Object.keys(session.patch).length) return visualTheme();
    const background = portraitBackgroundColor();
    if (session.theme !== theme || session.palette !== smartPalette || session.background !== background || !session.visual) {
      session.theme = theme;
      session.palette = smartPalette;
      session.background = background;
      const draft = editorTheme();
      session.visual = draft.smartTheme && smartPalette
        ? { ...draft, ...smartTarget(smartPalette, draft), coverColors: true } : draft;
    }
    return session.visual;
  }

  function syncAppearancePreview() {
    const kind = previewSession?.kind;
    syncControls(true, false);
    if (kind === 'pattern') paintPattern($('ymc-pattern-sample'), previewVisual(kind), true, .56);
    syncPortraitPreview(portraitBackgroundColor(), previewVisual('portrait'));
    $('ymc-preview-apply').disabled = !kind || !Object.keys(previewSession.patch).length;
    syncSpectrumAnimation(true);
  }

  function editorUpdate(partial, options) {
    const keys = Object.keys(partial);
    if (!previewSession || !keys.every(key => previewSession.keys.has(key))) {
      update(partial, options);
      return false;
    }
    const current = editorTheme();
    const draft = sanitizeTheme({ ...current, ...partial });
    if (keys.every(key => current[key] === draft[key])) return true;
    const historyKey = options?.historyKey;
    if (!historyKey || historyKey !== previewSession.historyKey) {
      previewSession.undo.push({ ...previewSession.patch });
    }
    previewSession.historyKey = historyKey;
    previewSession.redo.length = 0;
    for (const key of keys) {
      if (draft[key] === theme[key]) delete previewSession.patch[key];
      else previewSession.patch[key] = draft[key];
    }
    previewSession.visual = null;
    syncAppearancePreview();
    syncHistoryButtons();
    return true;
  }

  function finishAppearancePreview(applyDraft = false, focus = false) {
    if (!previewSession) return;
    const { button, patch } = previewSession;
    previewSession = undefined;
    $(button.getAttribute('aria-controls')).hidden = true;
    button.setAttribute('aria-pressed', 'false');
    setText(button, 'Предпросмотр');
    $('ymc-preview-toolbar').hidden = true;
    if (applyDraft && Object.keys(patch).length) {
      update(patch, { sync: false });
      notice('Настройки из предпросмотра применены.');
    }
    syncAppearancePreview();
    if (focus) button.focus({ preventScroll: true });
  }

  function startAppearancePreview(button) {
    const kind = button.dataset.appearancePreview;
    const close = previewSession?.button === button;
    finishAppearancePreview();
    if (close) return;
    const { title, sections } = APPEARANCE_PREVIEWS[kind];
    const keys = new Set(sections.flatMap(id => [...$(id).querySelectorAll('[data-prop], [data-setting]')].map(settingKey)));
    previewSession = { kind, keys, button, patch: {}, undo: [], redo: [] };
    button.setAttribute('aria-pressed', 'true');
    setText(button, 'Закрыть предпросмотр');
    const sample = $(button.getAttribute('aria-controls'));
    sample.hidden = false;
    $('ymc-preview-toolbar').hidden = false;
    setText($('ymc-preview-message'), title + ' · настройки меняют только образец');
    if (kind === 'spectrum') {
      previewLevels.fill(0);
      previewPeaks.fill(0);
    }
    syncAppearancePreview();
    sample.scrollIntoView({ block: 'nearest' });
  }

  const isChanged = key => {
    if (key === 'vibeMedia') return Boolean(vibeMedia || vibeError);
    if (key === 'addonSheets') return theme.addonSheets.length > 0;
    return Object.hasOwn(DEFAULT, key) && (previewSession?.patch[key] ?? theme[key]) !== DEFAULT[key];
  };

  const normalizeSearch = value => value.trim().toLowerCase().replaceAll('ё', 'е');
  const settingAliases = {
    'ymc-playlists-gradient': 'Мне нравится обложка шапка градиент',
    'ymc-playlists-navigation': 'назад вперед невидимые стрелочки навигация',
    'ymc-theme-heart': 'лайк сердечко сердце',
    'ymc-theme-smart': 'умная тема по треку обложка хамелеон характер палитры',
    'ymc-theme-spectrum': 'эквалайзер на фоне визуализатор музыка спектр',
    'ymc-theme-pattern': 'узоры фон символы звезды звездное небо геометрия частицы',
    'ymc-theme-contrast': 'невидимый черный белый читаемость',
    'ymc-home-portrait': 'человек силуэт портрет обводка аура свечение бит бас пульсация',
    'ymc-home-builder': 'переместить блок размер раскладка конструктор',
    'ymc-home-clock': 'время часы циферблат дата',
    'ymc-home-hero': 'заголовок моя волна скрыть артист фотография',
    'ymc-home-track': 'имя артист исполнитель таймлайн прогресс время текст название песня',
    'ymc-home-badges': 'версия FLAC AAC MP3 качество правый нижний угол'
  };
  function settingsTools(selectTab, resetBlock) {
    const search = $('ymc-settings-search');
    const changed = $('ymc-settings-changed');
    const results = $('ymc-settings-results');
    const index = [];
    let pickedSections = null, picking = false;
    const pick = $('ymc-pick-setting'), clear = $('ymc-clear-pick');
    const surface = $('ymc-pick-surface'), outline = $('ymc-pick-outline'), hint = $('ymc-pick-hint');
    const endPick = () => {
      picking = false;
      surface.hidden = outline.hidden = true;
      pick.setAttribute('aria-pressed','false');
    };
    const openedForPick=new Set();
    const related=$('ymc-pick-related');
    let selection, highlighted;
    function highlightSetting(control) {
      highlighted?.removeAttribute('data-pick-focus');
      highlighted=control?.closest('details.settings-more,.line,label,li[data-nav-key]') || null;
      if (control?.matches('[data-prop^="wave"][data-prop$="Custom"]')) {
        highlighted=control.closest('details.settings-more') || highlighted;
      }
      if (highlighted?.classList.contains('section-switch')) highlighted=highlighted.closest('.settings-heading');
      highlighted?.setAttribute('data-pick-focus','');
      return highlighted;
    }
    function restorePickRows() {
      highlightSetting(null);
      for (const row of shadow.querySelectorAll('[data-pick-omit]')) row.removeAttribute('data-pick-omit');
      for (const details of openedForPick) details.open=false;
      openedForPick.clear();
    }
    const resetPick = () => {
      endPick();
      restorePickRows();
      pickedSections=selection=null;
      related.hidden=clear.hidden=hint.hidden=true;
      render();
    };
    pick.onclick = () => {
      if (picking) return resetPick();
      picking = true;
      related.hidden=true;
      surface.hidden = clear.hidden = hint.hidden = false;
      hint.textContent = 'Наведите прицел на элемент Яндекс Музыки и нажмите. Esc — отмена.';
      pick.setAttribute('aria-pressed','true');
    };
    clear.onclick = resetPick;
    const groups = [
      [NAV_AVATAR + ',' + NAV_ENTRY + ',[data-ymc-nav-cell]','home-sidebar'],
      ['[data-test-id="MAIN_PAGE_ENTRY_POINT_BUTTON"],[class*="MainPageEntryPointButton_root__"],[class*="NotificationsInitializer_notificationContainer__"]','home-badges'],
      ['[data-test-id="SYNC_LYRICS_LINE"]','full-lyrics'],[SELECTOR.fullscreen,'full-stage full-lyrics'],
      [PORTRAIT,'home-portrait home-hero home-builder','portraitEffect'],[SELECTOR.vibeArtist,'home-track home-hero home-builder','showArtistName'],
      ['[data-ymc-wave-clock]','home-clock home-builder','waveClock'],[coverBlock,'home-track home-builder'],
      [VIBE_TRANSPORT,'home-buttons home-visibility home-track home-builder','hideVibeControls'],[SELECTOR.vibeWheel,'home-wave home-builder','showVibeWheel'],
      [SELECTOR.sidebar,'home-sidebar'],[SELECTOR.navigation,'playlists-navigation','navigationCustom'],[SELECTOR.liked,'theme-heart','likedCustom'],
      [SELECTOR.playlistPlay,'playlists-buttons','playlistPrimary'],[SELECTOR.playlistSecondary,'playlists-buttons','playlistSecondary'],
      [PLAYLIST_FILTER,'playlists-buttons','playlistFilter'],[SELECTOR.playlistCover,'playlists-details','playlistCoverCustom'],
      [SELECTOR.playlistSearch,'playlists-details','playlistSearchCustom'],
      [VIBE_TRACK_NAME + ',' + VIBE_TIMECODE,'home-track'],[VIBE_HERO,'home-hero home-builder'],
      [SELECTOR.player,'player-buttons player-layout theme-bar theme-surfaces theme-spectrum'],
      [SELECTOR.vibe,'home-animation home-builder home-hero'],[PLAYLIST,'playlists-gradient playlists-buttons playlists-details'],
      [SELECTOR.cards,'theme-surfaces theme-fonts home-motion']
    ];
    const waveTargets=waveKeys.map(key=>[key,key==='Lyrics' ? VIBE_LYRICS_BUTTON : VIBE_VISIBILITY['hideVibe'+key]]);
    const textSections=['home-lyrics','full-lyrics','lyric-providers'];
    const sharedLyrics=[...$('ymc-full-lyrics').querySelectorAll('[data-prop]')]
      .map(control=>control.dataset.prop).filter(key=>!['fullLyrics','lyricSide'].includes(key));
    const trackFields=['hideVibeTrack','vibeTrackOpacity','vibeTrackLayout'];
    const trackParts=[
      ['context',[]],['trackArtist',trackFields],['trackName',trackFields],['timecode',trackFields],
      ['timeline',[...trackFields,'showWaveTrackName','showWaveTrackArtist','showWaveTime']]
    ];
    function waveTarget(node) {
      if (!node.closest(VIBE_HERO+','+VIBE_TRANSPORT)) return;
      const offset=node.closest('.ymc-lyrics-offset');
      if (offset) return {node:offset.querySelector('summary'),label:'Смещение текста',focus:'waveOffsetButtonSame',ids:['home-lyrics','full-lyrics'],
        fields:{'home-lyrics':['waveOffsetButtonSame','waveLyricOffsetButton'],'full-lyrics':['lyricOffsetButton']}};
      if (node.closest('[data-ymc-wave-lyrics]')) return {node:node.closest('[data-ymc-wave-lyrics]'),label:'Текст трека',ids:textSections,fields:{'full-lyrics':sharedLyrics}};
      const button=node.closest('button,[role="button"]') || node.closest(VIBE_VISIBILITY.hideVibeVolume);
      if (button && !button.matches(HOME_BLOCKS.context[1])) {
        const match=waveTargets.find(([,selector])=>button.matches(selector));
        const key=match?.[0] || (button.closest(VIBE_VISIBILITY.hideVibeVolume) ? 'Volume' : null);
        if (key) {
          const ids=['home-buttons','home-visibility','home-builder'];
          if (key==='Like') ids.push('theme-heart');
          if (key==='Play') ids.push('theme-surfaces');
          if (key==='Lyrics') ids.push(...textSections);
          const own=['Custom','Fill','Opacity','Blur','Round'].map(suffix=>'wave'+key+suffix);
          const visibility=key==='Lyrics' ? 'hideWaveLyricsWithoutText' : 'hideVibe'+key;
          const direct={'home-buttons':own,'home-visibility':[visibility]};
          const fields={
            'theme-surfaces':['glowIntensity'],
            'home-buttons':['customVibeIcons',['Play','Next','Previous'].includes(key) ? 'vibeTransport' : 'vibeIcon',
              'customVibeButtons',key==='Play' ? 'vibePlayFill' : 'vibeFill','vibeHover','vibeButtonRound','vibeControlsOpacity',...own],
            'home-visibility':['hideVibeControls',visibility]
          };
          if (key==='Lyrics') {
            fields['full-lyrics']=sharedLyrics;
            direct['home-lyrics']=['waveLyricsButton'];
          }
          return {node:button,label:waveButtonLabels[key],ids,fields,direct,focus:own[0]};
        }
      }
      for (const [part,shared] of trackParts) {
        const [label,selector,field]=HOME_BLOCKS[part];
        const target=node.closest(selector);
        if (target) return {node:target,label,focus:field,ids:['home-track','home-builder'],fields:{'home-track':[field,...shared]}};
      }
    }
    const barParts=Object.entries(BAR_VISIBILITY);
    const barStyle=['barButtonsCustom','barButtonFill','barButtonText','barButtonHover','barButtonOpacity','barButtonRound'];
    function playerTarget(node) {
      if (!node.closest(SELECTOR.player)) return;
      for (const [field,selector] of barParts) {
        const part=node.closest(selector);
        if (!part) continue;
        const text=$('p-'+field).labels[0].textContent.replace(/^Скрыть /,'');
        const fields={'player-buttons':[field,...barStyle]};
        return {node:part,label:'Нижний плеер · '+text,focus:field,ids:['player-buttons','player-layout'],
          fields,direct:{'player-buttons':[field]}};
      }
      const button=node.closest('button,[role=button]');
      if (!button) return;
      if (button.matches(SELECTOR.liked) || button.querySelector(SELECTOR.liked) || button.matches(VIBE_VISIBILITY.hideVibeLike)) {
        return {node:button,label:'Нравится',ids:['theme-heart'],focus:'likedCustom'};
      }
      return {node:button,label:'Кнопки нижнего плеера',focus:'barButtonsCustom',
        ids:['player-buttons'],fields:{'player-buttons':barStyle}};
    }
    function filterPickRows(fields={}) {
      restorePickRows();
      // Keep the original connected controls, dependencies and event handlers.
      for (const [id,keys] of Object.entries(fields)) {
        const section=$('ymc-'+id);
        if (!pickedSections.has(section.id)) continue;
        for (const row of section.querySelectorAll('.line,label:not(.line label),details,.grid,[data-available],p,.block-reset')) {
          const keep=[...row.querySelectorAll('[data-prop]')].some(control=>keys.includes(control.dataset.prop));
          if (!keep && !row.querySelector('#ymc-lyric-font-pick')) row.dataset.pickOmit='';
          else if (row instanceof HTMLDetailsElement && !row.open) {
            openedForPick.add(row);
            row.open=true;
          }
        }
      }
    }
    const pickTarget = event => {
      for (let node of document.elementsFromPoint(event.clientX,event.clientY)) {
        if (node === host || node === document.body || node === document.documentElement) continue;
        const target=waveTarget(node) || playerTarget(node);
        if (target) return target;
        for (let parent = node; parent && parent !== document.body; parent = parent.parentElement) {
          const group = groups.find(([selector]) => parent.matches(selector));
          if (group) return {node:parent, ids:group[1].split(' '),focus:group[2]};
        }
      }
      return {node:null, ids:['theme-smart','theme-background','theme-pattern']};
    };
    surface.onpointermove = event => {
      const {node,ids,label} = pickTarget(event);
      outline.hidden = !node;
      if (node) {
        const {x,y,width,height} = node.getBoundingClientRect();
        Object.assign(outline.style,{left:x+'px',top:y+'px',width:width+'px',height:height+'px'});
      }
      setText(hint, label || ids.map(id => $('ymc-'+id)?.dataset.sectionTitle).filter(Boolean).join(' · '));
    };
    surface.onpointerleave = () => { outline.hidden = true; };
    function displayPick(expanded) {
      const {ids,label,fields,direct,focus}=selection;
      const only=direct && !expanded;
      pickedSections=new Set((only ? Object.keys(direct) : ids).map(id=>'ymc-'+id));
      filterPickRows(only ? direct : fields);
      render();
      if (pickedSections.has('ymc-home-sidebar')) syncSidebar(desktopNavbar(), Boolean(document.fullscreenElement));
      for (const section of shadow.querySelectorAll('[data-picked]')) setSettingsSection(section, true, true);
      related.hidden=!direct;
      related.setAttribute('aria-expanded',String(expanded));
      setText(related,expanded ? 'Только выбранное' : 'Связанные настройки');
      setText(hint,label || 'Настройки выбранного элемента');
      let control=focus && shadow.querySelector('[data-prop="'+focus+'"]');
      if (selection.navKey) control=[...$('ymc-sidebar-items').children].find(row=>row.dataset.navKey===selection.navKey);
      // If the field is locked behind a switch, guide the user to the
      // visible prerequisite. Do not silently enable extra customization.
      for (let parent=control?.parentElement;parent;parent=parent.parentElement) {
        if (parent.inert && parent.dataset.enable) control=shadow.querySelector('[data-prop="'+parent.dataset.enable+'"]') || control;
      }
      const target=highlightSetting(control);
      if (target?.getClientRects().length) scrollToSetting(target);
      else editorPanel().scrollTop=0;
    }
    surface.onclick = event => {
      const {node,...target}=pickTarget(event);
      if (target.ids.includes('home-sidebar') && node) {
        const nav=node.closest(SELECTOR.sidebar);
        target.navKey=node.closest(NAV_AVATAR) ? 'profile-avatar' : nav && discoverNav(nav).find(item=>item.node.contains(node))?.key;
      }
      selection=target;
      search.value='';
      changed.setAttribute('aria-pressed','false');
      endPick();
      displayPick(false);
    };
    related.onclick=()=>displayPick(related.getAttribute('aria-expanded')!=='true');
    window.addEventListener('keydown',e=>{ if (e.key==='Escape' && (picking || pickedSections)) {e.preventDefault();e.stopImmediatePropagation();resetPick();} },true);
    const resetButtons = [];
    const sections=shadow.querySelectorAll('[data-pane] section[id]');
    for (const section of sections) {
      const pane = section.closest('[data-pane]').dataset.pane;
      const heading = section.querySelector('h3, h2') || section;
      const title = section.id === 'ymc-shop-save' ? 'Сохранение темы' : section.dataset.sectionTitle || heading.textContent.trim();
      heading.tabIndex = -1;
      const controls = [...section.querySelectorAll('[data-prop], [data-setting], [data-find]')];
      const keys = [...new Set(controls.map(settingKey).filter(Boolean))];
      for (const control of controls) {
        const label = control.labels?.[0];
        const labelText = label && [...label.childNodes].filter(node => node.nodeType === Node.TEXT_NODE)
          .map(node => node.textContent).join('').trim();
        const name = control.dataset.find || labelText || control.getAttribute('aria-label') || control.textContent.trim();
        const context = `${PANES[mainPane(pane)][0]} · ${title}`;
        index.push({ section, control, pane, heading, name, context, key: settingKey(control),
          searchable: normalizeSearch([name, context, settingAliases[section.id], RANGES[settingKey(control)]?.[2]].join(' ')) });
      }
      if (!keys.length) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn block-reset';
      button.textContent = 'Сбросить блок';
      button.setAttribute('aria-label', 'Сбросить блок «' + title + '»');
      button.addEventListener('click', () => resetBlock(keys, title));
      const content = section.querySelector('.settings-pad');
      if (content) content.append(button);
      else section.prepend(button);
      resetButtons.push({ button, keys });
    }

    const render = () => {
      const tokens = normalizeSearch(search.value).split(/\s+/).filter(Boolean);
      const changedOnly = changed.getAttribute('aria-pressed') === 'true';
      const panel = $('ymc-editor');
      panel.toggleAttribute('data-pick-filter', Boolean(pickedSections));
      for (const section of sections) {
        section.toggleAttribute('data-picked', Boolean(pickedSections?.has(section.id)));
      }
      results.hidden = Boolean(pickedSections) || !tokens.length && !changedOnly;
      if (results.hidden) {
        results.replaceChildren();
        return;
      }
      const fragment = document.createDocumentFragment();
      for (const entry of index) {
        if (changedOnly && !isChanged(entry.key)) continue;
        if (!tokens.every(token => entry.searchable.includes(token))) continue;
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = entry.name;
        const context = document.createElement('small');
        context.textContent = entry.context;
        button.append(context);
        button.addEventListener('click', () => {
          search.value = ''; changed.setAttribute('aria-pressed', 'false');
          render();
          selectTab(entry.pane);
          const control = entry.control;
          const section = control.closest('section');
          setSettingsSection(section, true, true);
          let prerequisite;
          for (let ancestor = control.parentElement; ancestor; ancestor = ancestor.parentElement) {
            if (ancestor instanceof HTMLDetailsElement) ancestor.open = true;
            if (ancestor.inert && ancestor.dataset.enable) prerequisite = shadow.querySelector(`[data-prop="${ancestor.dataset.enable}"]`);
          }
          const target = prerequisite || (control.getClientRects().length && !control.disabled ? control :
            section.querySelector('.section-toggle') || entry.heading);
          scrollToSetting(target);
          target.focus({ preventScroll: true });
        });
        fragment.append(button);
      }
      if (!fragment.childElementCount) {
        const message = document.createElement('p');
        message.className = 'muted';
        message.setAttribute('role', 'status');
        message.textContent = tokens.length ? 'Ничего не найдено. Попробуйте другое слово.' : 'Значения совпадают со стандартной темой.';
        fragment.append(message);
      }
      results.replaceChildren(fragment);
    };

    search.addEventListener('input', () => { if (pickedSections || picking) resetPick(); else render(); });
    shadow.querySelector('.tabs').addEventListener('click', () => { if (pickedSections || picking) resetPick(); }, true);
    changed.addEventListener('click', () => {
      if (pickedSections || picking) resetPick();
      changed.setAttribute('aria-pressed', String(changed.getAttribute('aria-pressed') !== 'true'));
      render();
    });
    return () => {
      for (const { button, keys } of resetButtons) {
        button.disabled = !keys.some(key => !lockedManualFields.has(key) && isChanged(key)) || (keys.includes('vibeMedia') && vibeBusy);
      }
      if (search.value || changed.getAttribute('aria-pressed') === 'true') render();
    };
  }

  const timeLabel = value => {
    const n = Math.floor(value);
    return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
  };
  const setText = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  const discordStates = {
    off: 'Статус выключен.', connecting: 'Подключение к Discord…', connected: 'Discord подключён.',
    'no-discord': 'Ожидаю запуска настольного Discord.', error: 'Не удалось подключиться. Проверьте Application ID.'
  };
  let discordReady = false, discordBusy = false, discordPollBusy = false;
  async function refreshDiscord() {
    if (discordBusy || discordPollBusy) return;
    if (!discordBridge?.getState || !discordBridge?.setConfig) {
      $('ymc-discord-save').disabled = true;
      setText($('ymc-discord-status'), 'Подключение доступно в Яндекс Музыке с Customizer.');
      return;
    }
    discordPollBusy = true;
    try {
      const state = await discordBridge.getState();
      if (!state?.config || discordBusy) return;
      if (!discordReady) {
        $('ymc-discord-id').value = state.config.discordClientId ?? '';
        $('ymc-discord-enabled').checked = Boolean(state.config.discordRpc);
        $('ymc-discord-paused').checked = Boolean(state.config.discordShowPaused);
        $('ymc-discord-album').checked = state.config.discordShowAlbum === true;
        discordReady = true;
      }
      const albumSupported = typeof state.config.discordShowAlbum === 'boolean';
      $('ymc-discord-album').disabled = !albumSupported;
      setText($('ymc-discord-status'), albumSupported ? discordStates[state.discord] ?? discordStates.off
        : 'Переустановите обновление Customizer, чтобы подключить новые настройки карточки.');
    } catch {
      setText($('ymc-discord-status'), 'Связь с загрузчиком пока недоступна.');
    } finally {
      discordPollBusy = false;
    }
  }

  const discordConfig = config => ({
    discordClientId: config.discordClientId ?? '',
    discordRpc: Boolean(config.discordRpc),
    discordShowPaused: Boolean(config.discordShowPaused),
    discordShowAlbum: Boolean(config.discordShowAlbum)
  });

  async function writeDiscord(config) {
    const result = await discordBridge?.setConfig?.(config);
    if (!result?.ok) return false;
    $('ymc-discord-id').value = config.discordClientId;
    $('ymc-discord-enabled').checked = config.discordRpc;
    $('ymc-discord-paused').checked = config.discordShowPaused;
    $('ymc-discord-album').checked = config.discordShowAlbum;
    discordReady = true;
    setText($('ymc-discord-status'), discordStates[result.discord] ?? (config.discordRpc ? discordStates.connecting : discordStates.off));
    return true;
  }

  async function saveDiscord() {
    if (discordBusy || historyBusy || !discordBridge?.setConfig) return;
    const discordClientId = $('ymc-discord-id').value.trim();
    const discordRpc = $('ymc-discord-enabled').checked;
    if ((discordRpc || discordClientId) && !/^\d{15,22}$/.test(discordClientId)) {
      setText($('ymc-discord-status'), 'Введите Application ID из Discord Developer Portal.');
      return;
    }
    const discordShowPaused = $('ymc-discord-paused').checked;
    const discordShowAlbum = $('ymc-discord-album').checked;
    discordBusy = true;
    $('ymc-discord-save').disabled = true;
    syncHistoryButtons();
    try {
      const state = await discordBridge.getState();
      const next = { discordClientId, discordRpc, discordShowPaused, discordShowAlbum };
      if (!state?.config) throw Error();
      const previous = discordConfig(state.config);
      if (!await writeDiscord(next)) throw Error();
      if (Object.keys(next).some(key => next[key] !== previous[key])) recordHistory({ discord: previous });
    } catch {
      setText($('ymc-discord-status'), 'Не удалось сохранить параметры Discord.');
    } finally {
      discordBusy = false;
      $('ymc-discord-save').disabled = false;
      syncHistoryButtons();
    }
  }

  let discordModelNode, discordPlayerState, clientModel;
  function playerRootModel(node) {
    const key=node && Object.keys(node).find(key=>key.startsWith('__reactFiber$'));
    for (let fiber=key && node[key],depth=0;fiber && depth<250;fiber=fiber.return,depth++) {
      const model=fiber.memoizedProps?.value;
      if (model?.isRootModel && model.sonataState) return model;
    }
  }
  function discordModelTrack(player, title) {
    const node = player || document.querySelector(SELECTOR.vibe);
    try {
      if (discordModelNode !== node || !discordPlayerState) {
        discordModelNode = node;
        discordPlayerState = clientModel = undefined;
        clientModel=playerRootModel(node);
        discordPlayerState=clientModel?.sonataState;
      }
      const state = discordPlayerState;
      const entity = state?.entityMeta;
      if (!entity || entity.title !== title) return {};
      return { entity, position: state.position, duration: Number(state.duration) || Number(entity.durationMs) / 1000 };
    } catch { return {}; }
  }

  function discordTrack(player, modelNode = player) {
    const track = trackInfo(player);
    const session = navigator.mediaSession;
    const model = discordModelTrack(modelNode, track.title);
    const id = value => /^[1-9]\d{0,19}$/.test(String(value)) ? String(value) : '';
    let trackId = id(model.entity?.id);
    let albumId = id(model.entity?.albumId) || id(model.entity?.albums?.[0]?.id);
    if (!trackId && track.title) {
      const link = player?.querySelector('a[class*="Meta_title"][href], a[class*="Meta_trackTitle"][href], [class*="Meta_title"] a[href]');
      if (link?.textContent.trim() === track.title) {
        try {
          const url = new URL(link.href);
          if (url.origin === 'https://music.yandex.ru' || (url.protocol === 'music-application:' && url.host === 'desktop')) {
            const match = url.pathname.match(/^\/(?:album\/([1-9]\d{0,19})\/)?track\/([1-9]\d{0,19})\/?$/);
            if (match) [, albumId = '', trackId] = match;
            else if (url.pathname==='/album/track') {
              trackId=id(url.searchParams.get('trackId'));
              albumId=id(url.searchParams.get('albumId'));
            }
          }
        } catch { /* Tracks without a stable URL can still be displayed. */ }
      }
    }
    const media = currentMedia();
    const range = nativeRange(player);
    const min = Number(range?.min || 0);
    const useMedia = Number.isFinite(media?.duration) && media.duration > 0;
    const useModel = model.duration > 0 && Number.isFinite(model.position);
    return {
      ...track, trackId, albumId, recording: installedPlugins.get('fckcensor')?.recording(trackId), album: session?.metadata?.album || model.entity?.albums?.[0]?.title || '',
      playing: session?.playbackState === 'playing' || (session?.playbackState !== 'paused' && track.playing),
      position: useModel ? model.position : useMedia ? media.currentTime : range?.valueAsNumber - min,
      duration: useModel ? model.duration : useMedia ? media.duration : Number(range?.max) - min
    };
  }

  function syncDiscordPreview(player) {
    if (activeDialog !== 'editor' || editorTab !== 'player' || $('ymc-discord-preview').closest('[inert]')) return;
    const current = discordTrack(player ?? nativePlayer());
    const demo = !current.title;
    const track = demo ? { title: 'Пример трека', artist: 'Исполнитель', album: 'Название альбома',
      cover: '', playing: true, position: 27, duration: 99 } : current;
    const paused = !track.playing && !$('ymc-discord-paused').checked;
    $('ymc-discord-preview').hidden = paused;
    const note = $('ymc-discord-preview-note');
    note.hidden = !demo && !paused;
    setText(note, paused ? 'Карточка скрыта на паузе.' : demo ? 'Запустите трек, чтобы увидеть его карточку.' : '');
    if (paused) return;

    const clean = value => typeof value === 'string' ? value.trim().replace(/\s+/gu, ' ') : '';
    const key = value => value.normalize('NFKC').toLowerCase();
    const title = clean(track.title);
    const seen = new Set([key(title)]);
    const state = track.playing ? [] : ['На паузе'];
    for (const value of [track.artist, $('ymc-discord-album').checked ? track.album : '']) {
      const label = clean(value), name = key(label);
      if (!label || seen.has(name)) continue;
      seen.add(name);
      state.push(label);
    }
    setText($('ymc-discord-track'), title);
    const details = $('ymc-discord-details');
    details.hidden = !state.length;
    setText(details, state.join(' · '));

    const cover = $('ymc-discord-cover');
    if ((cover.getAttribute('src') || '') !== track.cover) {
      cover.hidden = !track.cover;
      if (track.cover) cover.src = track.cover;
      else cover.removeAttribute('src');
    }
    const showTime = track.playing && Number.isFinite(track.duration) && Number.isFinite(track.position) &&
      track.duration > 0 && track.position >= 0 && track.position < track.duration;
    $('ymc-discord-time').hidden = !showTime;
    if (showTime) {
      $('ymc-discord-progress').max = track.duration;
      $('ymc-discord-progress').value = track.position;
      setText($('ymc-discord-elapsed'), timeLabel(track.position));
      setText($('ymc-discord-duration'), timeLabel(track.duration));
    }
    const button = $('ymc-discord-open-track');
    button.hidden = !track.trackId;
    if (track.trackId) {
      const href = 'https://music.yandex.ru' + (track.albumId ? '/album/' + track.albumId : '') + '/track/' + track.trackId;
      if (button.getAttribute('href') !== href) button.href = href;
    } else button.removeAttribute('href');
  }

  function reportDiscordTrack() {
    const track = discordTrack(nativePlayer());
    discordBridge.reportTrack({ ...track, cover: track.cover.startsWith('https:') ? track.cover : '' });
  }

  let activeDialog = '';
  let editorTab = 'theme';
  let guideIndex = -1;
  let guideSteps = [];
  let guideMode = 'tab';
  let guidePositionFrame, guideAnimation, guideObserver, guideScrollPanel, guideTrigger;
  const GUIDE = [
    ['fullscreen','ymc-full-stage','Оформление полного экрана','Выберите раскладку, включите фон темы и стеклянные кнопки.'],
    ['lyrics','ymc-full-lyrics','Текст трека','Включите поиск меток слов и выберите эффект появления. Откройте текст в полноэкранном плеере.'],
    ['theme', 'ymc-theme-status', 'Применение темы',
      'Откройте карточку по её заголовку или найдите настройку поиском. «Оригинал» временно возвращает штатный вид, а ↶ и ↷ отменяют и возвращают изменения. Потяните левую границу редактора, чтобы изменить ширину. Внизу находится кнопка «Обновления»; о новой версии сообщит плашка справа сверху.', 'theme'],
    ['theme', 'ymc-theme-spectrum', 'Эквалайзер на фоне',
      'Включите эквалайзер и выберите готовый вид или форму. «Предпросмотр» показывает рисунок даже без музыки. Изменения остаются в образце до нажатия «Применить». Автоподбор даёт один оттенок. Для трёх ручных цветов отключите группу «Эквалайзер» в умной теме и откройте «Цвета и слои». Там же регулируются свечение, сетка и второй контур. Если сигнал запаздывает, нажмите «Подключить звук».', 'spectrum'],
    ['theme', 'ymc-theme-smart', 'Умная тема по треку',
      'Основной фон берёт цвет крупного участка обложки. У преимущественно белой обложки он остаётся светлым, а цветные детали идут в акценты. Стиль «Светлая» сохраняет светлый фон и для тёмных обложек. Эквалайзер использует один оттенок с переходом по яркости. В «Переход и отдельные цвета» можно изменить силу или отключить каждую группу. Выключите группу, чтобы вернуть её ручные настройки.', 'cover'],
    ['theme', 'ymc-theme-palette', 'Палитра',
      'Акцент красит основные действия, а «Текст» меняет надписи. «Фон» и «Конец градиента» задают общую заливку. Включите свои оттенки акцента, чтобы выбрать цвета при наведении и нажатии. Название видно в магазине при сохранении.', 'theme'],
    ['theme', 'ymc-theme-background', 'Тип фона',
      'Выберите сплошной цвет, градиент, локальную картинку или обложку трека. Для градиента задайте угол, а для изображения измените затемнение. Точное число можно ввести справа от ползунка.'],
    ['theme', 'ymc-theme-media', 'Фото, GIF и видео',
      'Загрузите файл для общего фона и включите его показ. «Заполнить экран» обрезает края, а «Уместить целиком» сохраняет весь кадр. Двигайте кадр по двум осям и меняйте размытие и непрозрачность. Из первого кадра можно выбрать один из шести вариантов палитры.'],
    ['theme', 'ymc-theme-pattern', 'Узоры на фоне',
      'Выберите звёзды, геометрию, ноты или свои символы. Размер, поворот и положение значков случайны, а «Перемешать» создаёт новую раскладку. Цвета, плотность, дрейф и мерцание настраиваются отдельно. В «Реакции на музыку» есть пульс, вибрация, эхо и изгиб линий. Настройте силу, чувствительность и затухание. Предпросмотр без трека использует пробный ритм.'],
    ['theme', 'ymc-theme-surfaces', 'Панели и карточки',
      'Прицел рядом с поиском находит настройки по щелчку на элементе. Крестик завершает выбор. Здесь меняются форма и плотность поверхностей. Непрозрачность и размытие регулируются отдельно. Светящуюся рамку можно включить во всём окне или только в «Моей волне».'],
    ['theme', 'ymc-theme-contrast', 'Читаемость и стрелки',
      'Выберите порог и посмотрите, какие пары цветов не проходят проверку. Автозащита подбирает видимый цвет во время оформления. «Исправить слабый контраст» записывает улучшенные цвета в тему. Настройки стрелок находятся во вкладке «Плейлисты».'],
    ['theme', 'ymc-theme-fonts', 'Шрифты и масштаб',
      'Выберите шрифт приложения или один из системных. Включите ручной масштаб и задайте процент. При 100% размер соответствует базовому, а отключение ручного масштаба возвращает автоматику.'],
    ['theme', 'ymc-theme-heart', 'Отметка «Нравится»',
      'Включите оформление закрашенной отметки. Выберите цвет, размер, непрозрачность и форму. Настройте пульс или мерцание и длительность цикла. Можно загрузить картинку и оставить её цвета или перекрасить цветом лайка.'],
    ['layout', 'ymc-home-builder', 'Конструктор главного экрана',
      'Перетащите виджет из правой панели на «Мою волну». Галочка меняет его видимость. Нажмите карточку для настройки. Тяните за угол для общего масштаба или за сторону для ширины и высоты. Левый край панели меняет её ширину. Пересечения подсвечиваются подсказкой. Сохраните раскладку или отмените правки.'],
    ['layout', 'ymc-home-clock', 'Часы',
      'Выберите «Альманах», «Метро» или циферблат. Поворот в перспективе приближает один край часов. У «Орбиты» кольцо показывает прошедшую часть часа. Цвет деталей можно связать с обложкой в умной теме.'],
    ['layout', 'ymc-home-hero', 'Фото и заголовок «Моя волна»',
      'Здесь можно по отдельности скрыть портрет и верхнюю надпись «Моя волна».'],
    ['layout', 'ymc-home-buttons', 'Оформление кнопок «Моей волны»',
      'Раскройте нужную кнопку для отдельной настройки подложки, прозрачности и размытия. При включённой группе умных цветов ручной цвет заблокирован. Цвет запуска, паузы и переключения треков теперь следует настройкам транспорта. На светлом фоне умная тема приглушает штатную анимацию, чтобы она не мешала тексту и кнопкам. Своими подложками можно настроить обычные кнопки, кнопку запуска и наведение, а затем изменить непрозрачность и скругление.', 'layout'],
    ['layout', 'ymc-home-visibility', 'Видимость кнопок',
      'Скройте весь ряд или отдельные кнопки воспроизведения, переключения, лайка, дизлайка, громкости и меню. Кнопку текста можно скрывать только у треков без слов. Включите саму кнопку в разделе «Текст трека».'],
    ['layout', 'ymc-home-sidebar', 'Панель навигации',
      'Включите отдельное оформление главной страницы или используйте общую панель. Выберите край окна, выравнивание и размер значков. В узком окне горизонтальная панель прокручивается колесом. Значок внутри панели переключает подписи. Стрелки в списке меняют порядок. Кнопка у профиля сворачивает панель. Наведите на полоску у края или нажмите на неё, чтобы вернуть панель. Цвет полоски можно настроить, а саму полоску скрыть.'],
    ['layout', 'ymc-home-animation', 'Анимация «Моей волны»',
      'Штатная волна сохраняет исходные цвета и движение Яндекс Музыки. Кастомная меняет только цвета этой же анимации. В режиме «Авто» используется палитра темы. Для отдельной анимации выберите «Кольца» и настройте контраст, видимость и реакцию на бас.'],
    ['layout', 'ymc-home-wave', 'Колесо и подсказки',
      'Колесо выбора волны можно скрыть или сделать полупрозрачным. ИИ-подсказки о треках можно выключить целиком или приглушить ползунком.'],
    ['layout', 'ymc-home-motion', 'Редактор анимаций',
      'Главный переключатель включает плавные переходы. Карточки можно слегка поднять и увеличить при наведении. Равномерное дыхание ауры и движение градиента включаются отдельно. Пульсация по музыке находится в карточке «Портрет артиста». Системное уменьшение движения отключает анимации.'],
    ['layout', 'ymc-home-portrait', 'Портрет артиста',
      'Выберите мягкую ауру, обводку или плотное свечение. У плотного свечения мягкие края, а пульс заметнее. Цвет можно взять из темы, подобрать по фону или задать вручную. «Пульсировать в такт музыке» усиливает ауру на басовых ударах. Настройте силу, чувствительность и затухание. Силу можно поднять до 250%. Пульсация работает даже при скрытом эквалайзере.'],
    ['layout', 'ymc-home-track', 'Обложка и строка трека',
      'Выберите, где показывать название и исполнителя. При перестановке название будет сверху, а исполнитель в строке. В режиме пустой строки сверху тоже будет название. В обоих режимах время видно при наведении и фокусе с клавиатуры. Карточка добавляет к обложке название и исполнителя. Она совместима с адаптивным размером.'],
    ['layout', 'ymc-home-badges', 'Уведомления и значки',
      'Здесь можно по отдельности убрать номер версии Яндекс Музыки, версию загрузчика и формат аудио, например FLAC. Показать можно только значки, которые предоставляет клиент или загрузчик.'],
    ['player', 'ymc-player-layout', 'Конструктор нижнего плеера',
      'Плавающая компоновка даёт плееру боковые отступы и скруглённую подложку. Подстройте высоту, размеры обложки и управления, текст и интервалы. Полосу прогресса можно сделать постоянно видимой или показывать при фокусе. На узкой панели центральный режим использует обычный ряд.'],
    ['player', 'ymc-player-buttons', 'Элементы нижнего плеера',
      'Можно отдельно убрать обложку, название, исполнителя, громкость и кнопку очереди. Включите свои цвета и форму, чтобы задать подложку, иконки, наведение, прозрачность и скругление кнопок.'],
    ['player', 'ymc-theme-bar', 'Фон нижнего плеера',
      'Включите фон нижнего плеера. Задайте непрозрачность или загрузите картинку. «Уместить целиком» показывает её полностью, а положение выбирает, какую часть показывать при обрезке.'],
    ['player', 'ymc-player-overlay', 'Расширенный плеер',
      'Галочка разрешает открыть окно с обложкой, названием, перемоткой и управлением текущим треком. Его можно открыть здесь или кнопкой «Плеер» вверху. Настройки визуализатора находятся во вкладке «Тема».'],
    ['player', 'ymc-recap', 'Статистика прослушиваний',
      'История с 1 января 2027 года хранится на устройстве. Выберите даты для отчёта. Чтобы объединить историю с другого устройства, сначала сохраните там копию, затем откройте её здесь. Отключение учёта сохранит уже собранные записи.'],
    ['player', 'ymc-discord', 'Статус в Discord',
      'Вставьте Application ID из своего приложения на портале Discord и включите активность. Альбом появляется, если у него отдельное название. Выберите поведение на паузе и проверьте карточку ниже. Кнопка открывает текущий трек, когда известна его ссылка. Сохраните подключение.', 'discord'],
    ['playlists', 'ymc-playlists-gradient', 'Фон шапки плейлиста',
      'Это фон за обложкой и заголовком, в том числе в «Мне нравится». Возьмите цвета темы, задайте два своих, выберите заливку или уберите фон. Угол задаёт направление, насыщенность усиливает второй цвет, длина затухания показывает, где градиент исчезает.', 'theme'],
    ['playlists', 'ymc-playlists-buttons', 'Кнопки и фильтры',
      'Включите оформление кнопок, а для ручных цветов включите вторую галочку. Настройте отдельно «Слушать», меню, скачивание, фильтры и рамку выбранного фильтра. Цвет наведения, скругление и непрозрачность действуют на группы вместе. Образец находится выше.', 'layout'],
    ['playlists', 'ymc-playlists-navigation', 'Стрелки назад и вперёд',
      'Выберите цвет стрелок и подложки, её прозрачность и скругление. Настройка действует во всём приложении, включая «Мне нравится». Защита во вкладке «Тема» помогает, если стрелки сливаются с фоном.'],
    ['playlists', 'ymc-playlists-details', 'Обложка и поиск трека',
      'Включите скругление обложки или оформление поиска. Для строки поиска отдельно настраиваются заливка, текст, непрозрачность и форма. Изменения сразу видны в образце выше.'],
    ['library', 'ymc-shop-catalog', 'Магазин тем',
      'Выберите пресет, сохранённую тему или файл. Встроенные темы разделены по стилям: неон, стекло, светлые, природные, тёплые, динамические и минималистичные. Под названием указаны сердце, аура, динамика и режим хамелеона. Поиск работает внутри выбранного раздела.', 'library'],
    ['library', 'ymc-shop-save', 'Сохранение и перенос темы',
      'Введите название и сохраните текущий вариант в «Мои темы». «Экспорт текущей» вверху упакует тему с её фоном в .ymctheme. Импорт добавит этот файл в каталог. Для переноса всех настроек, тем и файлов выберите «Экспорт всего», затем «Импорт архива».', 'library'],
    ['files', 'ymc-shop-css', 'Свой CSS',
      'Вставьте правила в редактор и нажмите «Применить CSS». Сброс этого блока очищает свой CSS. Остальные параметры сохраняются.'],
    ['files', 'ymc-shop-addon', 'Тема Next Music',
      'Выберите один или несколько CSS-файлов из распакованной темы. Первая галочка включает файлы, вторая отдаёт CSS управление общей палитрой. Локальные скрипты и сервер ресурсов Next Music для этого режима недоступны.'],
    ['files', 'ymc-shop-files', 'Файлы темы',
      'JSON сохраняет параметры оформления, CSS выгружает правила. Импорт JSON применяет сохранённые параметры. Кнопка «Сбросить» здесь возвращает все параметры оформления и убирает активный фон.']
  ];
  const RELEASES = [
    { version:'0.15.11', notes:[
      'Итоги теперь можно листать как карточки. Проведите по экрану, потяните мышью или нажмите стрелку. Музыка играет независимо от перелистывания.',
      'Портреты и обложки загружаются и для прошлых прослушиваний с ID. Длинные имена и названия помещаются целиком. Число минут и подпись выровнены по центру.'
    ], steps:['ymc-recap'] },
    { version:'0.15.10', notes:[
      'С 1 января 2027 года включён локальный учёт прослушиваний. Его можно отключить и удалить историю.',
      'В разделе «Плеер → Статистика прослушиваний» появились анимированные итоги за выбранные даты. Можно посмотреть пример и сохранить финальную карточку.',
      'Для фона доступны встроенная музыка и переходы между вашими локальными файлами. Смены палитры по обложке считаются отдельно от ручных правок.'
    ], steps:['ymc-recap'] },
    { version:'0.15.9', notes:[
      'С 1 января 2027 года Customizer ведёт локальную статистику прослушиваний. Учёт включён по умолчанию. Данные остаются на устройстве.',
      'В разделе «Плеер → Статистика прослушиваний» можно отключить сбор, удалить историю, объединить копии и сохранить отчёт за период.',
      'Появились подписанные сообщения администратора. Их можно закрыть через пять секунд.'
    ], steps:['ymc-recap'] },
    { version:'0.15.8', notes:[
      'Умная тема меняет оттенки по короткой дуге цветового круга. При переходе между яркими обложками промежуточные цвета остаются насыщенными.',
      'Для перехода «Спектр» в разделе «Умная тема по обложке» можно выбрать от 15 до 500 FPS. По умолчанию 30 FPS.',
      'Фоновый эквалайзер сохраняет частоту отрисовки при смене палитры.',
      'Прицел выделяет выбранную настройку рамкой в цвет темы. Общие параметры кнопок «Моей волны» можно раскрыть через «Связанные настройки».'
    ], steps:['ymc-theme-smart','ymc-home-buttons'] },
    { version:'0.15.7', notes:[
      'В разделе «Главная → Видимость кнопок» можно скрывать кнопку текста у треков без слов. Учитываются Яндекс Музыка, импортированные файлы и другие источники.',
      'Умная тема плавно меняет фон, реже пересчитывает цвета всего окна и сохраняет фильтр портрета между треками.',
      'Магазин тем переиспользует карточки при смене пресета. Кэш аудиофайлов F_ckCensor ограничен 128 МиБ.',
      'Анимированные узоры используют один холст. При отключении фона освобождается память, занятая отрисовкой.',
      'Эквалайзер на фоне и кольца требуют меньше ресурсов на экранах с высоким масштабом.',
      'Изменение громкости и плавные переходы между треками больше не вызывают полный обход интерфейса.'
    ], steps:['ymc-home-visibility'] },
    { version:'0.15.5', notes:[
      'В Windows Customizer проверяет, движется ли «Моя волна», и повторно запускает анимацию Яндекс Музыки, если клиент показывает заставку или застыл.',
      'Восстановление работает для штатной и кастомной волны. В macOS используется исходная анимация без дополнительной проверки.',
      'В архиве Windows запуск установки переименован в INSTALL.bat.'
    ], steps:[] },
    { version:'0.15.4', notes:[
      'Кольца теперь выбираются отдельно. Штатная волна работает без перекраски, а кастомная использует ту же анимацию с цветами темы.',
      'Кольца сохраняют пропорции при изменении окна. В Windows цвет верхней полосы совпадает с панелью Customizer.',
      'Снижена нагрузка при смене палитры, работе эквалайзера и открытии настроек.',
      'В магазине тем можно экспортировать и импортировать настройки, свои темы и файлы одним архивом.'
    ], steps:[] },
    { version:'0.15.3', notes:[
      'Кастомная волна меняет форму и реагирует на бас. Убрано движение всей картинки по экрану.',
      'Восстановлена видимость штатной волны. Если клиент отдаёт статичную заставку, включается резервная анимация.',
      'При открытии Customizer во время переключения трека подбор цветов обложки начинается после перестройки окна.'
    ], steps:[] },
    { version:'0.15.2', notes:[
      'В длинных плейлистах обновляются только изменённые строки. Во время прокрутки умная тема откладывает смену палитры.',
      'F_ckCensor запоминает названия и обложки по ID трека. Умная тема учитывает обложку восстановленной записи.',
      'Кастомный фон «Моей волны» плавно движется даже при неподвижной анимации плеера.',
      'Когда окно не в фокусе, спектр и другие звуковые эффекты обновляются реже. Это снижает нагрузку при игре на другом мониторе.'
    ], steps:[] },
    { version:'0.15.1', notes:['В меню трека появились настройки тона и скорости. При перезапуске возвращаются обычные значения.','Подсветка слов учитывает ритм, вокал и доступные метки из других источников. Смещение текста можно менять в пределах от −10 до +10 секунд.','В настройках текста доступен экспериментальный предварительный анализ локального аудио, выключенный по умолчанию.','Исправлено отображение пунктов меню трека и добавлены отступы между карточками плагинов.','Кнопка «Что нового» внизу редактора позволяет снова открыть список изменений текущей версии.'], steps:['ymc-full-lyrics','ymc-home-lyrics'] },
    { version:'0.15.0', notes:['Плагины F_ckCensor и Mornye, поиск и рекомендации восстановленных записей.','Настройки пустой панели текста и источников, масштаб портрета и контраст подсказок.'], steps:['ymc-full-lyrics','ymc-home-lyrics'] },
    { version:'0.14.8', notes:['Отключаемые точки при паузе в середине текста, увеличенный портрет и плавное появление текста.','Точный поиск настроек кнопок и исправление акцентных слов.'], steps:['ymc-full-lyrics','ymc-home-lyrics','ymc-settings-search'] },
    { version:'0.14.7', notes:['Новая вкладка «Текст трека» с порядком источников и отдельным оформлением для Моей волны и полного экрана.','В меню трека можно выбрать источник, импортировать LRC или TTML и поправить смещение. Модуль Mornye-Python подключается из настроек. Улучшена оценка времени слов по строкам.'], steps:['ymc-lyric-providers','ymc-lyric-mornye','ymc-full-lyrics','ymc-home-lyrics'] },
    { version:'0.14.6', notes:['Непрозрачность подложки предыдущего трека работает на всех панелях «Моей волны». Кнопка текста получила отдельные настройки подложки.','Полоса прокрутки текста скрыта и при переопределении оформления клиентом.'], steps:['ymc-home-buttons','ymc-home-lyrics'] },
    { version:'0.14.5', notes:['Полоса прокрутки текста на Моей волне скрыта. Прокрутка колёсиком и тачпадом доступна.'], steps:['ymc-home-lyrics'] },
    { version:'0.14.4', notes:['Кнопку смещения можно скрыть на каждом экране или связать её видимость с полным экраном.',
      'Customizer сначала ищет строки той же записи на lrc.red. Если они недоступны, используются строки Яндекс Музыки.'], steps:['ymc-home-lyrics','ymc-full-controls','ymc-full-lyrics'] },
    { version:'0.14.3', notes:['Смещение сохраняется для каждого трека и открывается рядом с кнопкой текста. Источник показан спокойным серым цветом.',
      'Колонка на Моей волне освобождает место для обложки и возвращается к текущей строке при смене трека. Уточнена синхронизация слов.'], steps:['ymc-home-lyrics','ymc-full-lyrics'] },
    { version:'0.14.2', notes:['Кнопки текста и смещения получили компактные иконки. Когда строк нет, панель остаётся закрытой.',
      'Акцент появляется при исполнении слова. Исправлены мигание строк в полном экране и клики после сдвига плеера.'], steps:['ymc-home-lyrics','ymc-full-lyrics'] },
    { version:'0.14.1', notes:['Клик по тексту на свежем запуске использует штатный таймкод плеера, пока обработчик медиаклавиш ещё загружается.'], steps:['ymc-home-lyrics','ymc-full-lyrics'] },
    { version:'0.14.0', notes:['Кнопка «Текст» на Моей волне открывает слова рядом с обложкой. Оформление можно связать с полным экраном или настроить отдельно.',
      'Нажмите на строку для перемотки. Смещение, источник таймингов, прогноз слов, шрифты и подсветка находятся в настройках текста.',
      'В полном экране можно выбрать форму обложки и скрыть отдельные кнопки управления.'], steps:['ymc-home-lyrics','ymc-full-lyrics','ymc-full-controls'] },
    { version:'0.13.2', notes:['Протяжные слова получают ореол, слова из названия и повторяющихся фраз — цветовой акцент. Исправлены общие метки нескольких слов и выбор источника позиции.','В полном экране можно наклонить текст, настроить плотность и яркость частиц и добавить реакцию на бас. Управление под обложкой стало компактнее.'], steps:['ymc-full-lyrics','ymc-full-stage'] },
    { version:'0.13.1', notes:['В полном экране обложка стала выше, кнопки собраны в две группы.','У подсветки слов появились поправка времени, пульсация и дрожание. Для строк можно включить мягкий уход вверх, для фона — частицы.'], steps:['ymc-full-stage','ymc-full-lyrics'] },
    { version:'0.13.0', notes:['Новый вид полного экрана: обложка и управление слева, строки песни справа. Вариант «Диск» добавляет вращающуюся пластинку.'], steps:['ymc-full-stage','ymc-full-lyrics'] },
    { version:'0.12.1', notes:['Подсветка использует метки слов или рассчитывает их время по строке. Эффекты следуют за перемоткой.','Прицел обводит элемент перед выбором. Иконка профиля находится в списке навигации, а угловые промо — в разделе уведомлений.'], steps:['ymc-full-lyrics','ymc-full-stage','ymc-home-sidebar','ymc-home-badges'] },
    { version:'0.12.0', notes:['Полноэкранный плеер получил свою вкладку, фон темы, раскладки и эффекты текста с поддержкой TTML.','Прицел оставляет только связанные блоки. Появились переключатели промо, аватара и выравнивания реакции на громкость.'], steps:['ymc-full-stage','ymc-full-lyrics'] },
    { version:'0.11.0', notes:['Крупные виджеты с предпросмотром, регулировка за края и поиск настроек по элементу.','Часы с перспективой, независимые кнопки волны и отдельная панель навигации.'], steps:['ymc-home-builder','ymc-home-clock','ymc-home-buttons','ymc-home-sidebar','ymc-theme-surfaces'] },
    { version: '0.5.6', notes: ['Проверка и установка обновлений из Customizer.'],
      steps: ['ymc-theme-status', 'ymc-discord'] },
    { version: '0.5.7', notes: ['Узоры, изменение ширины редактора, пульсация ауры и настройки значков.'],
      steps: ['ymc-theme-status', 'ymc-theme-pattern', 'ymc-home-hero', 'ymc-home-portrait', 'ymc-home-badges'] },
    { version: '0.6.0', notes: ['Отдельные предпросмотры для эквалайзера, ауры, узоров и плейлистов.'],
      steps: ['ymc-theme-spectrum', 'ymc-theme-pattern', 'ymc-home-portrait', 'ymc-playlists-gradient'] },
    { version: '0.7.0', notes: [
      'Панель навигации можно переносить, менять порядок и скрывать отдельные пункты.',
      'У «Моей волны» появились дымка, ленты и орбиты, у портрета — лента в такт музыке.',
      'Исправлен цвет паузы и улучшена читаемость светлых тем; ручные цвета разблокируются по группам.',
      'Обложка может скрываться при портрете и увеличиваться без него. Рассыпные узоры больше не строятся по сетке.'
    ], steps: ['ymc-home-sidebar', 'ymc-home-animation', 'ymc-home-portrait', 'ymc-home-track', 'ymc-home-buttons',
      'ymc-theme-smart', 'ymc-theme-pattern'] },
    { version: '0.7.1', notes: [
      'Штатная анимация «Моей волны» перекрашивается без изменения движения. Все кнопки получают цвета темы.',
      'Плотная аура без контура, выровненный экран и исправленный размер крупной обложки.',
      'Подписи под значками панели, меню по группам и закрытые ручные разделы умной темы.'
    ], steps: ['ymc-home-animation', 'ymc-home-portrait', 'ymc-home-track', 'ymc-home-sidebar', 'ymc-home-buttons', 'ymc-theme-smart'] },
    { version: '0.7.2', notes: [
      '«Моя волна» сохраняет штатный размер имени и раскладку. Крупная обложка ограничена местом между именем и плеером.',
      'Горизонтальная навигация занимает доступную ширину. Кнопка у края сворачивает и возвращает всю панель.'
    ], steps: ['ymc-home-track', 'ymc-home-sidebar'] },
    { version: '0.7.3', notes: [
      'Штатная панель сохраняет раскладку Яндекс Музыки.',
      'Сверху, снизу и по бокам значки центрируются. Подписи идут под значками, логотип и профиль помещаются целиком.'
    ], steps: ['ymc-home-sidebar'] },
    { version: '0.7.4', notes: [
      'На macOS тема и редактор восстанавливаются, если клиент перестроил страницу при запуске.',
      'Кнопка сворачивания находится рядом с профилем. В свёрнутом виде кнопка возврата остаётся у края окна.'
    ], steps: ['ymc-home-sidebar'] },
    { version: '0.7.5', notes: [
      'Светлая умная тема сохраняет светлый фон даже с тёмной обложкой. Штатная «Моя волна» больше не затемняет фон своей подложкой.',
      'Узоры размещаются случайно по всему окну и могут пульсировать, дрожать, изгибаться или давать эхо в такт музыке.',
      'Размер значков навигации настраивается. Свёрнутая панель возвращается при наведении на полоску у края.',
      'Кастомная «Моя волна» подбирает цвет по теме и реагирует на бас. Эквалайзер заполняет пространство до нижнего края.'
    ], steps: ['ymc-theme-smart', 'ymc-theme-pattern', 'ymc-home-sidebar', 'ymc-home-animation', 'ymc-theme-spectrum'] },
    { version: '0.7.6', notes: [
      'Смена палитры и реакция узоров на музыку требуют меньше работы от браузера. «Моя волна» расширяется от центра в такт басу.',
      'Увеличение обложки без портрета и её скрытие при портрете теперь включаются отдельно. Обложка меняет размер плавно.',
      'Свёрнутая боковая панель возвращается из зоны внутри окна. Широкий плеер сохраняет сетку, когда под ним есть нижняя строка.',
      'Умная тема защищает контраст текста в поиске. Штатные градиенты и маски иконок сохраняются.'
    ], steps: ['ymc-home-track', 'ymc-theme-smart', 'ymc-theme-pattern', 'ymc-home-sidebar', 'ymc-home-animation',
      'ymc-theme-contrast', 'ymc-player-layout'] },
    { version: '0.8.1', notes: [
      'Обложка без портрета может занять место имени артиста. Название трека можно вынести наверх, а строку оставить пустой или показать в ней артиста до наведения.',
      'Семь сплошных линейных узоров с регулируемым размером ячеек, толщиной линий и видимостью узлов. Под бас линии изгибаются между неподвижными узлами.'
    ], steps: ['ymc-home-track', 'ymc-theme-pattern'] },
    { version: '0.8.5', notes: [
      'На экране «Моя волна» можно поменять местами название трека и исполнителя или оставить строку пустой до наведения.',
      'Увеличение обложки настраивается отдельно. Неактивные параметры скрываются.'
    ], steps: ['ymc-home-track', 'ymc-home-hero', 'ymc-home-visibility', 'ymc-home-motion'] },
    { version: '0.8.6', notes: ['Customizer восстанавливается после обновления Яндекс Музыки.'], steps: [] },
    { version: '0.8.8', notes: [
      'Светящаяся рамка с двумя цветами и настройкой яркости, крупные часы с датой и карточка трека в «Моей волне».',
      'Плавающая компоновка нижнего плеера и три темы в категории «Неон».'
    ], steps: ['ymc-theme-surfaces', 'ymc-home-hero', 'ymc-home-track', 'ymc-player-layout'] },
    { version: '0.8.9', notes: [
      'Пульсация меняет яркость и радиус ауры по силуэту портрета.'
    ], steps: ['ymc-theme-surfaces', 'ymc-home-portrait'] },
    { version: '0.8.10', notes: [
      'Часы и рамка получили отдельные настройки и могут менять цвета вместе с умной темой.',
      'В магазине появилась тема «Вкусно — и точка» с фирменным логотипом.'
    ], steps: ['ymc-theme-surfaces', 'ymc-home-hero', 'ymc-theme-smart', 'ymc-home-sidebar'] },
    { version: '0.8.11', notes: [
      'Штатные кнопки навигации остаются доступны на странице поиска.',
      'Пять видов часов.'
    ], steps: ['ymc-theme-surfaces', 'ymc-home-hero', 'ymc-theme-smart', 'ymc-home-sidebar'] },
    { version:'0.9.0', notes:[
      'Конструктор на главной позволяет перемещать и масштабировать блоки «Моей волны».',
      'Обновлены часы, подписи навигации, отражения стекла и подбор контрастных оттенков.'
    ], steps:['ymc-home-builder','ymc-home-clock','ymc-home-sidebar','ymc-theme-smart'] },
    { version:'0.10.0', notes:[
      'Перетаскивайте виджеты из правой панели. Размер по каждой оси, видимость и позиция кнопок настраиваются отдельно.',
      'У обложки с артистом и без него отдельные раскладки. Появились предупреждения о пересечениях.',
      'Палитра плавно меняется между треками. Добавлены циферблат «Акцент», свой логотип и фирменный узор в магазине.'
    ], steps:['ymc-home-builder','ymc-home-clock','ymc-home-sidebar','ymc-theme-smart'] }
  ];

  const validVersion = value => typeof value === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(value);
  function compareVersions(a, b) {
    const left = a.split('.').map(Number), right = b.split('.').map(Number);
    return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
  }
  let upgradeFrom = '';
  function initOnboarding() {
    try {
      const last = localStorage.getItem(RUN_VERSION_KEY);
      const seen = localStorage.getItem(GUIDE_SEEN_KEY);
      const pending = localStorage.getItem(PENDING_GUIDE_KEY);
      const stored = JSON.parse(localStorage.getItem(KEY) || 'null');
      const legacy = stored?.version === 2 ? ('patternEnabled' in stored ? '0.5.7' : '0.5.5')
        : localStorage.getItem(LEGACY_KEY) ? '0.5.5' : '';
      const previous = validVersion(last) ? last : validVersion(seen) ? seen : legacy;
      if (validVersion(pending) && compareVersions(pending, version) < 0) upgradeFrom = pending;
      else if (validVersion(previous) && compareVersions(previous, version) < 0) upgradeFrom = previous;
      if (upgradeFrom) localStorage.setItem(PENDING_GUIDE_KEY, upgradeFrom);
      if (!last || !validVersion(last) || compareVersions(last, version) < 0) localStorage.setItem(RUN_VERSION_KEY, version);
    } catch { /* The guide is also accessible from the editor without storage. */ }
  }

  const newerReleases = () => RELEASES.filter(release => upgradeFrom && compareVersions(release.version, upgradeFrom) > 0 &&
    compareVersions(release.version, version) <= 0);
  function upgradeSteps() {
    const unique = new Set(newerReleases().flatMap(release => release.steps));
    return [...unique].map(id => GUIDE.find(step => step[1] === id)).filter(Boolean);
  }

  function showReleaseNotes(manual = false) {
    const releases = manual ? RELEASES.filter(release => release.version === version) : newerReleases();
    const dialog = $('ymc-whats-new');
    if (!releases.length || dialog.open) return;
    if (!manual) {
      try { if (localStorage.getItem('ymc:whats-new:seen') === version) return; } catch {}
    }
    $('ymc-release-guide').hidden = manual || upgradeSteps().length === 0;
    setText($('ymc-release-later'), manual ? 'Закрыть' : 'Позже');
    setText($('ymc-release-version'), 'Customizer v' + version);
    setText($('ymc-release-range'), manual ? 'Изменения текущей версии.' : 'Обновлено с v' + upgradeFrom + ' до v' + version + '.');
    $('ymc-release-notes').replaceChildren(...releases.flatMap(({ version: release, notes }) => notes.map(note => {
      const item = document.createElement('li');
      item.textContent = (release === version ? '' : 'v' + release + ' · ') + note;
      return item;
    })));
    dialog.showModal();
    if (!manual) {
      try { localStorage.setItem('ymc:whats-new:seen', version); } catch {}
    }
  }

  function guideWasSeen() {
    try { return localStorage.getItem(GUIDE_SEEN_KEY) === version; }
    catch { return false; }
  }

  function dismissGuideOffer() {
    try {
      localStorage.setItem(GUIDE_SEEN_KEY, version);
      localStorage.removeItem(PENDING_GUIDE_KEY);
    } catch {}
    upgradeFrom = '';
    $('ymc-guide-offer').hidden = true;
  }

  function closeGuide(restoreFocus = true) {
    if (guideIndex < 0) return;
    guideIndex = -1;
    if (guidePositionFrame !== undefined) cancelAnimationFrame(guidePositionFrame);
    guidePositionFrame = undefined;
    guideAnimation?.cancel();
    guideAnimation = undefined;
    guideObserver?.disconnect();
    stopGuideScroll();
    $('ymc-guide').hidden = true;
    if (restoreFocus) {
      const trigger = guideTrigger?.getClientRects().length ? guideTrigger : $('ymc-guide-open');
      trigger.focus({ preventScroll: true });
    }
    guideTrigger = undefined;
  }

  const editorPanel = () => $('ymc-editor').querySelector('.panel');

  function scrollToSetting(el) {
    const panel = editorPanel();
    const head = panel.querySelector('.head').getBoundingClientRect();
    const offset = el.getBoundingClientRect().top - head.bottom;
    panel.scrollTo({ top: panel.scrollTop + offset - 10, behavior: 'instant' });
  }

  function stopGuideScroll() {
    if (!guideScrollPanel) return;
    guideScrollPanel.scrollTo({ top: guideScrollPanel.scrollTop, behavior: 'instant' });
    guideScrollPanel = undefined;
  }

  function readGuidePosition(target) {
    const panel = editorPanel(), card = $('ymc-guide-card');
    const bounds = panel.getBoundingClientRect();
    const header = panel.querySelector('.head').getBoundingClientRect();
    const rect = (target.querySelector('.settings-heading') || target).getBoundingClientRect();
    const width = card.offsetWidth, height = card.offsetHeight;
    const beside = bounds.left >= width + 28;
    const cardX = beside ? bounds.left - width - 16 : Math.max(12, (innerWidth - width) / 2);
    const cardY = beside ? Math.max(10, Math.min(header.bottom + 12, innerHeight - height - 10)) : innerHeight - height - 10;
    return {
      panel, rect, cardX, cardY,
      contentTop: Math.max(bounds.top, header.bottom) + 4,
      contentBottom: Math.min(bounds.bottom, beside ? innerHeight : cardY - 8) - 4,
      left: Math.max(bounds.left + 4, rect.left - 5),
      right: Math.min(bounds.right - 4, innerWidth - 4, rect.right + 5)
    };
  }

  function writeGuidePosition(geometry, scrollDelta = 0) {
    const { rect, cardX, cardY, left, right, contentTop, contentBottom } = geometry;
    const card = $('ymc-guide-card'), spot = $('ymc-guide-spot');
    const top = Math.max(contentTop, rect.top - 4 - scrollDelta);
    const bottom = Math.min(contentBottom, rect.bottom + 5 - scrollDelta, top + 168);
    const visible = bottom - top >= 6 && right > left;
    const place = (node, x, y) => {
      const translate = Math.round(x) + 'px ' + Math.round(y) + 'px';
      if (node.style.translate !== translate) node.style.translate = translate;
    };
    place(card, cardX, cardY);
    if (spot.hidden === visible) spot.hidden = !visible;
    if (visible) {
      place(spot, left, top);
      const width = Math.round(right - left) + 'px';
      const height = Math.round(bottom - top) + 'px';
      if (spot.style.width !== width) spot.style.width = width;
      if (spot.style.height !== height) spot.style.height = height;
    }
  }

  function positionGuide() {
    guidePositionFrame = undefined;
    if (guideIndex < 0) return;
    const target = $(guideSteps[guideIndex][1]);
    if (target) writeGuidePosition(readGuidePosition(target));
  }

  function queueGuidePosition() {
    if (guideIndex >= 0 && guidePositionFrame === undefined) guidePositionFrame = requestAnimationFrame(positionGuide);
  }

  function revealGuideTarget(target, animate) {
    const geometry = readGuidePosition(target);
    const { panel, rect, contentTop, contentBottom } = geometry;
    const anchorHeight = Math.min(42, rect.height);
    let scrollDelta = 0;
    if (rect.top < contentTop + 4 || rect.top + anchorHeight > contentBottom) {
      const start = panel.scrollTop;
      const end = Math.min(panel.scrollHeight - panel.clientHeight, Math.max(0, start + rect.top - contentTop - 7));
      scrollDelta = end - start;
      if (Math.abs(scrollDelta) > 1) {
        const smooth = animate && Math.abs(scrollDelta) < panel.clientHeight * 1.3;
        if (smooth) guideScrollPanel = panel;
        panel.scrollTo({ top: end, behavior: smooth ? 'smooth' : 'instant' });
        if (smooth) scrollDelta = 0;
      }
    }
    writeGuidePosition(geometry, scrollDelta);
    guideObserver ||= new ResizeObserver(queueGuidePosition);
    guideObserver.disconnect();
    for (const node of [panel, panel.querySelector('.head'), target, $('ymc-guide-card')]) guideObserver.observe(node);
    queueGuidePosition();
  }

  function startGuide(mode, selectTab, trigger) {
    if (guideIndex < 0) guideTrigger = trigger;
    guideMode = mode;
    guideSteps = mode === 'update' ? upgradeSteps() : mode === 'all' ? GUIDE :
      GUIDE.filter(([pane]) => mainPane(pane) === mainPane(editorTab));
    if (guideSteps.length) showGuideStep(0, selectTab);
  }

  function showGuideStep(index, selectTab) {
    if (index < 0) return;
    if (index >= guideSteps.length) {
      if (guideMode !== 'tab') dismissGuideOffer();
      closeGuide();
      return;
    }
    const [pane, targetId, title, description, example] = guideSteps[index];
    const target = $(targetId);
    if (!target) return;
    const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const samePane = guideIndex >= 0 && pane === editorTab;
    stopGuideScroll();
    guideAnimation?.cancel();
    guideAnimation = undefined;
    guideIndex = index;
    if (pane !== editorTab) selectTab(pane);
    $('ymc-guide').hidden = false;
    setText($('ymc-guide-progress'), `${PANES[mainPane(pane)][0]} · Шаг ${index + 1} из ${guideSteps.length}`);
    setText($('ymc-guide-title'), title);
    setText($('ymc-guide-text'), description);
    const demo = $('ymc-guide-demo');
    if (demo.dataset.demo !== (example || '')) {
      demo.hidden = !example;
      demo.dataset.demo = example || '';
      const shapes = !example ? 0 : example === 'discord' ? 1 : example === 'spectrum' ? 10 : 4;
      demo.replaceChildren(...Array.from({ length: shapes }, () => document.createElement('i')));
      if (example === 'discord') {
        const sample = document.createElement('b');
        sample.textContent = 'Название трека · Исполнитель · 1:24';
        demo.append(sample);
      }
    }
    $('ymc-guide-back').disabled = index === 0;
    $('ymc-guide-all').hidden = guideMode === 'all';
    setText($('ymc-guide-next'), index === guideSteps.length - 1 ? 'Готово' : 'Далее');
    setSettingsSection(target, true, true);
    const card = $('ymc-guide-card');
    card.scrollTop = 0;
    revealGuideTarget(target, samePane && animate);
    if (animate) {
      guideAnimation = $('ymc-guide-content').animate([
        { opacity: .72, transform: 'translateY(3px)' }, { opacity: 1, transform: 'translateY(0)' }
      ], { duration: 160, easing: 'cubic-bezier(.22,.7,.25,1)' });
    }
    const focused = shadow.activeElement;
    if (!card.contains(focused) || focused.disabled || focused.hidden) $('ymc-guide-next').focus({ preventScroll: true });
  }
  let returnFocus;
  let seeking = false;
  let seekPlayer;
  let seekRange;

  let editorWidth = 0;
  function editorBounds(viewport = window.innerWidth) {
    const min = Math.round(viewport <= 580 ? Math.min(viewport, 400) : Math.min(510, viewport * .46));
    const max = Math.max(min, Math.round(viewport <= 580 ? viewport : Math.min(1400, viewport * .84)));
    return { min, max };
  }

  function syncEditorWidth() {
    const { min, max } = editorBounds();
    const storeWidth = mainPane(editorTab) === 'library' && window.innerWidth > 580
      ? Math.min(970, window.innerWidth * .76) : min;
    const width = Math.min(max, Math.max(min, Math.round(editorWidth || storeWidth)));
    const resize = $('ymc-resize');
    const rootStyle = document.documentElement.style;
    if (rootStyle.getPropertyValue('--ymc-dock') !== width + 'px') rootStyle.setProperty('--ymc-dock', width + 'px');
    resize.hidden = min === max;
    resize.setAttribute('aria-valuemin', min);
    resize.setAttribute('aria-valuemax', max);
    resize.setAttribute('aria-valuenow', width);
    resize.setAttribute('aria-valuetext', width + ' пикс.');
    return width;
  }

  function saveEditorWidth() {
    try { localStorage.setItem(EDITOR_WIDTH_KEY, String(editorWidth)); } catch {}
  }

  function setupEditorResize() {
    const resize = $('ymc-resize'), editor = $('ymc-editor');
    let drag;
    try { editorWidth = bounded(Number(localStorage.getItem(EDITOR_WIDTH_KEY)) || null, 1, 1400, 0); } catch {}
    const save = previous => {
      if (previous === editorWidth) return;
      saveEditorWidth();
      recordHistory({ editorWidth: previous });
      syncHistoryButtons();
    };
    const choose = value => {
      editorBusyUntil=performance.now()+145;
      const { min, max } = editorBounds();
      editorWidth = bounded(value, min, max, min);
      syncEditorWidth();
      queueGuidePosition();
    };
    resize.addEventListener('pointerdown', event => {
      if (event.button !== 0 || drag) return;
      event.preventDefault();
      const bounds = editor.getBoundingClientRect();
      drag = { id: event.pointerId, previous: editorWidth, offset: event.clientX - bounds.left, start: event.clientX, right: bounds.right };
      resize.setPointerCapture(event.pointerId);
      resize.focus({ preventScroll: true });
      editor.setAttribute('data-resizing', '');
    });
    resize.addEventListener('pointermove', event => {
      if (event.pointerId !== drag?.id || !drag.changed && Math.abs(drag.start - event.clientX) < 2) return;
      drag.changed = true;
      choose(drag.right - event.clientX + drag.offset);
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      resize.addEventListener(event, ({ pointerId }) => {
        if (pointerId !== drag?.id) return;
        if (drag.changed) save(drag.previous);
        drag = undefined;
        editor.removeAttribute('data-resizing');
      });
    }
    resize.addEventListener('dblclick', () => {
      const previous = editorWidth;
      choose(editorBounds().min);
      save(previous);
    });
    resize.addEventListener('keydown', event => {
      const { min, max } = editorBounds(), current = syncEditorWidth(), step = event.shiftKey ? 60 : 20;
      const next = { ArrowLeft: current + step, ArrowRight: current - step, Home: min, End: max }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      const previous = editorWidth;
      choose(next);
      save(previous);
    });
    syncEditorWidth();
  }

  function setUpdateCard(open, focus = false) {
    const trigger = $('ymc-update-summary'), card = $('ymc-update-card');
    if (open && trigger.hidden) return;
    card.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    if (focus) {
      const check = $('ymc-update-check');
      (open && !check.disabled ? check : trigger).focus({ preventScroll: true });
    }
  }

  const pluginCatalog = [{
    id: 'fckcensor', title: 'F_ckCensor',
    description: 'Возвращает оригинальные записи и удалённые релизы из базы замен.',
    upstream: 'https://github.com/S4YN3X/F_ckCensor',
    settings: {
      enabled: 'Включить плагин',
      replace: 'Заменять цензурированные версии',
      restore: 'Показывать удалённые релизы',
      downloads: 'Заменять скачанные треки при наличии сети',
      search: 'Искать удалённые треки, альбомы и артистов',
      wave: 'Добавлять удалённые треки в «Мою волну»'
    }
  }];
  const installedPlugins = new Map();
  function setupPlugins() {
    const factories = new Map();
    window.ymcRegisterPlugin = (id, factory) => factories.set(id, factory);
    for (const plugin of pluginCatalog) {
      const { id, title } = plugin;
      const card = document.createElement('section');
      card.id = 'ymc-plugin-' + id;
      card.className = 'plugin-card';
      card.innerHTML = `
        <div class="line"><h3>${title}</h3>
          <button class="btn" data-plugin-action="info" aria-label="О плагине ${title}" aria-expanded="false" hidden>ⓘ</button>
          <button class="btn primary" data-plugin-action="install" data-find="${title}">Установить</button>
          <button class="btn" data-plugin-action="settings" aria-expanded="false" hidden>Настройки</button>
        </div>
        <p class="muted" data-status role="status"></p>
        <div data-info hidden><p>${plugin.description}</p>
          <div class="buttons"><a class="btn" target="_blank" rel="noopener noreferrer" href="https://github.com/nautro09/ymusic-customizer/tree/main/plugins/${id}">Адаптация</a>
          <a class="btn" target="_blank" rel="noopener noreferrer" href="${plugin.upstream}">Исходный проект</a></div>
        </div>
        <div data-settings hidden>
          ${Object.entries(plugin.settings).map(([name,label]) =>
            '<div class="line"><label for="'+id+'-'+name+'">'+label+'</label><input id="'+id+'-'+name+'" type="checkbox" data-option="'+name+'"></div>').join('')}
          ${id==='fckcensor' ? '<p class="muted">Удалённые записи в плейлистах сохраняются только на этом устройстве. Для поиска и «Моей волны» включи показ удалённых релизов. При подборе учитываются исполнители из волны, лайки и пропуски на этом устройстве.</p>' : ''}
          <div class="buttons"><button class="btn" data-plugin-action="update">Обновить базу замен</button>
          <button class="btn" data-plugin-action="check">Проверить текущий трек</button></div>
          <p role="status" data-check></p>
          <h3>Исключения для треков</h3><div data-exceptions></div>
          <button class="btn" data-plugin-action="remove">Удалить с устройства</button>
        </div>`;
      $('ymc-plugins').append(card);
      const find = selector => card.querySelector(selector);
      const action = name => find('[data-plugin-action="'+name+'"]');
      const status = find('[data-status]');
      const invoke = async command => {
        if (!discordBridge?.plugin) throw Error('Для плагинов нужен загрузчик Customizer с поддержкой плагинов.');
        const result = await discordBridge.plugin(command, id);
        if (result?.error) throw Error(result.error);
        return result;
      };
      const cache = (mode, value, section) => localStorageRequest('backgrounds', mode === 'read' ? 'readonly' : 'readwrite',
        store => {
          const key = 'plugin:' + id + (section==='metadata' ? ':metadata' : '');
          if (mode === 'read') return store.get(key);
          return mode === 'write' ? store.put(value,key) : store.delete(key);
        });
      let instance, version, busy = false;
      function redraw() {
        action('install').hidden = Boolean(instance);
        action('settings').hidden = action('info').hidden = !instance;
        status.textContent = instance ? 'v' + version + ' · ' + instance.status() : plugin.description;
        if (!instance) return;
        for (const input of card.querySelectorAll('[data-option]')) input.checked = instance.settings[input.dataset.option];
        const list = find('[data-exceptions]');
        list.replaceChildren();
        for (const [trackId, label] of Object.entries(instance.settings.exceptions)) {
          const row = document.createElement('div');
          row.className = 'line';
          const name = document.createElement('span');
          name.textContent = label;
          const reset = document.createElement('button');
          reset.className = 'btn';
          reset.textContent = 'Сбросить';
          reset.onclick = () => instance.reset(trackId);
          row.append(name,reset);
          list.append(row);
        }
        if (!list.childElementCount) list.textContent = 'Для всех треков действует автоматический выбор.';
        find('[data-check]').textContent = '';
        refresh(false);
      }
      async function run(command) {
        if (busy) return;
        busy = true;
        card.inert = true;
        try {
          if (command === 'update') return await instance.update();
          if (command === 'check') {
            find('[data-check]').textContent = instance.diagnose();
            return;
          }
          if (command === 'info' || command === 'settings') {
            const panel = find('[data-'+command+']');
            panel.hidden = !panel.hidden;
            action(command).setAttribute('aria-expanded', String(!panel.hidden));
            return;
          }
          const result = await invoke(command);
          if (result.installed) {
            version = result.version;
            instance = factories.get(id)({
              database: () => invoke('database'), cache, changed:redraw, media:currentMedia,
              playlistAdded:count=>recap?.playlistAdded(count),
              track: () => discordTrack(nativePlayer())
            });
            installedPlugins.set(id,instance);
          } else if (command === 'remove') {
            installedPlugins.delete(id);
            factories.delete(id);
            const old = instance;
            instance = null;
            for (const name of ['info','settings']) {
              find('[data-'+name+']').hidden = true;
              action(name).setAttribute('aria-expanded','false');
            }
            redraw();
            await old.dispose();
            refresh(false);
          }
          redraw();
        } catch (error) {
          status.textContent = error.message;
        } finally {
          busy = false;
          card.inert = false;
        }
      }
      card.addEventListener('click', event => {
        const button = event.target.closest('[data-plugin-action]');
        if (button) run(button.dataset.pluginAction);
      });
      card.addEventListener('change', event => {
        const input = event.target;
        if (input.dataset.option) instance.set(input.dataset.option,input.checked);
      });
      run('load');
    }
  }


  // One clock per player, not per <audio>. Preloads and overlapping outgoing
  // elements must not add listening time twice. No timers or animation frames.
  function recapTracker(uuid,write,flush) {
    let play,row,last,checkpoint=0;
    const finish=reason=>{
      if (row && reason) {row.end=reason;write(row);}
      row=last=null;
    };
    function sample(s) {
      const {now,pos,rate,track,media,event}=s;
      const stopped=['pause','ended','waiting','emptied','seeking'].includes(event);
      if (last && media!==last.media && (stopped || event!=='playing')) return;
      const same=play && track && (play.key===track.key ||
        ((!track.meta.trackId || !play.meta.trackId) && play.meta.title===track.meta.title &&
          play.meta.artist===track.meta.artist && play.meta.album===track.meta.album));
      if (same && track.meta.trackId && !play.meta.trackId) {
        play.key=track.key;play.meta=track.meta;
        if(row) Object.assign(row,track.meta);
      }
      const tail=last && same && last.pos>0 &&
        last.duration>0 && last.duration-last.pos<1500 && pos<1000 && pos<last.pos;
      // HTMLMediaElement.loop seeks to zero without emitting ended.
      const loop=tail && ((!stopped && event!=='seeked' && !s.seeking) ||
        (media.loop && event==='seeking' && pos<250 && !s.paused));
      if (!same || loop || play?.done || (event==='playing' && play && now-play.at>300000)) {
        if (play && !play.done) {
          const completed=loop || (play.duration>0 && play.duration-play.pos<Math.min(1200,play.duration*.1));
          finish(completed?'ended':now-play.at<300000?'skip':'');
        } else finish('');
        if (play && !play.done) flush();
        if (!track || stopped && !loop) {play=null;return;}
        play={id:uuid(),key:track.key,meta:track.meta,repeat:!!same && now-play.at<300000 && (loop || play.done || pos<1500),
          liked:track.liked,at:now,pos,duration:s.duration};
      }
      if (!play || !track) return;
      if (last && media===last.media && !s.seeking && !['seeking','emptied','seeked'].includes(event)) {
        const wall=now-last.now,elapsed=s.tick-last.tick,advance=pos-last.pos;
        // A seek, suspend, clock change or stall must never create minutes.
        if (wall>0 && elapsed>0 && Math.abs(wall-elapsed)<1500 && elapsed<=30000 &&
            advance>0 && advance<=elapsed*last.rate+350 && last.rate>0) {
          // Media clocks are quantized. Do not lose a few ms on every
          // event when audio and monotonic time agree within one frame.
          const audioMs=advance/last.rate;
          const ms=Math.abs(wall-audioMs)<25 && Math.abs(elapsed-wall)<25 ? wall :
            Math.round(Math.min(wall,elapsed,audioMs));
          const at=Math.max(now-ms,Date.UTC(2027,0,1)-s.offset*60000);
          const credit=now-at;
          if (credit>0) {
            if (!row || row.offset!==s.offset || Math.abs(row.at+row.ms-at)>300 ||
                row.ms+credit>3600000 || row.theme!==s.theme || row.source!==track.source) {
              row={...track.meta,kind:'music',id:uuid(),play:play.id,at,offset:s.offset,ms:0,
                repeat:play.repeat,like:false,end:'',duration:s.duration,source:track.source,
                lyrics:0,theme:s.theme,color:s.color};
              checkpoint=0;
            }
            row.ms+=credit;
            if(s.lyrics) row.lyrics+=credit;
            if(track.liked===true && play.liked===false) row.like=true;
            if(track.liked!=null) play.liked=track.liked;
            if(s.duration) row.duration=s.duration;
            if(s.color) row.color=s.color;
            play.at=now;
            write(row);
            if(row.ms-checkpoint>=30000) {flush();checkpoint=row.ms;}
          }
        }
      }
      if(event!=='emptied') {play.pos=pos;play.duration=s.duration || play.duration;}
      if(event==='ended') {finish('ended');play.done=true;flush();return;}
      if (stopped || s.seeking || s.paused) {
        last=null;
        if (event==='pause' || event==='emptied') flush();
      } else last=s;
    }
    return {sample,reset(){play=row=last=null;}};
  }

  const recapEvents=['playing','timeupdate','pause','ended','waiting','seeking','seeked','emptied','ratechange'];
  let recap;
  // Only store normalized, public artwork keys. Never persist arbitrary URLs from metadata.
  function recapArt(...values) {
    for (const value of values) {
      if(typeof value!=='string') continue;
      const match=value.match(/^(?:https?:\/\/|\/\/)?avatars\.(?:mds\.)?yandex\.(?:net|ru)\/(get-(?:music-(?:content|artist|user-playlist)|ymusic-content)\/[\w-]+\/[\w.-]+)(?:\/[^/]*)?$/i);
      if(match && match[1].length<=180 && match[1].startsWith('get-')) return match[1];
    }
  }

  function recapExample() {
    const names=['FACE','SALUKI','Boulevard Depo'];
    return {from:'2027-01-01',to:'2027-12-31',ms:84372*60000,days:347,longest:102,unique:1243,newArtists:418,
      calendar:Array.from({length:365},(_,j)=>j).filter(j=>j*97%365>=18).map(j=>new Date(Date.UTC(2027,0,j+1)).toISOString().slice(0,10)),
      smartChanges:18427,edits:147,plugin:9640*60000,
      artists:names.map((name,j)=>({name,ms:[12486,9130,6231][j]*60000})),
      tracks:['Спасательный круг','WILD EA$T','OLD BLOOD'].map((title,j)=>({title,artist:names[j],plays:[286,231,192][j]})),
      albums:[{title:'SLIME',artist:'FACE',ms:3812*60000}]};
  }

  function recapPainter(canvas,report,demo) {
    const W=1280,H=800,c=canvas.getContext('2d',{alpha:false});
    const {tracks,artists,albums}=report,artist=artists[0],track=tracks[0],album=albums[0];
    const items=[tracks[0],tracks[1],tracks[2],artist,artists[1],artists[2],album];
    const images=[],motion=!reducedMotion();
    const year=report.from.slice(0,4),sameYear=year===report.to.slice(0,4);
    const label=sameYear?year:year+'–'+report.to.slice(2,4);
    const dates=[report.from,report.to].map(s=>s.split('-').reverse().join('.')).join(' — ');
    const days=new Set(report.calendar);
    const span=1+(Date.parse(report.to)-Date.parse(report.from))/86400000;
    const calendar=Array.from({length:Math.min(span,366)},(_,j)=>
      days.has(new Date(Date.parse(report.from)+86400000*j).toISOString().slice(0,10)));
    const format=n=>n.toLocaleString('ru-RU');
    const minutes=ms=>ms && ms<30000?'< 1':format(Math.round(ms/60000));
    const words=(n,a,b,d)=>n%100>=11 && n%100<=14?d:n%10===1?a:[2,3,4].includes(n%10)?b:d;
    const K='#100e12',C='#fff5df',R='#ff482d',L='#d5ff49',P='#b29aff',pi=Math.PI;
    const ease=x=>1-(1-Math.max(0,Math.min(1,x)))**4;
    let levels=[],particles,failed=false;
    async function load(images64,redraw,signal) {
      const demoArt=[
        'https://is1-ssl.mzstatic.com/image/thumb/Music114/v4/10/73/3b/10733baf-053a-8a7c-62f3-643cc5a7d495/cover.jpg/600x600bb.jpg',
        '19035207/aab9e55a.a.25511786-8','2397565/a81cdd12.a.10882562-1',
        'https://is1-ssl.mzstatic.com/image/thumb/AMCArtistImages116/v4/55/43/ae/5543ae8f-fa61-31ab-f3b4-5f03df00cdae/1bd1efc2-f665-41d0-a82e-28c583f8086f_file_cropped.png/600x600bb.jpg',
        '16464214/19530d9c.p.4439056','18172800/a50711f1.p.4480055'
      ];
      await Promise.allSettled(items.map(async(item,j)=>{
        if(!item || demo && j===6) return;
        let src;
        if(demo) {
          const art=demoArt[j];
          src=images64?.[j]?'data:image/jpeg;base64,'+images64[j]:
            art.startsWith('https:')?art:'https://avatars.yandex.net/get-music-content/'+art+'/600x600';
        } else if(report.ticket) {
          src=await discordBridge.recap('story-art',{ticket:report.ticket,slot:j});
          if(typeof src!=='string' || !src.startsWith('data:image/')) return;
        } else {
          const key=item.art || item.fallback;
          if(!key || !/^get-[\w-]+\/[\w-]+\/[\w.-]+$/.test(key)) return;
          src='https://avatars.yandex.net/'+key+'/600x600';
        }
        if(signal.aborted) return;
        const img=new Image();
        img.referrerPolicy='no-referrer';img.crossOrigin='anonymous';img.src=src;
        const timer=setTimeout(()=>img.removeAttribute('src'),7000);
        try{await img.decode();} finally{clearTimeout(timer);}
        if(!signal.aborted){images[j]=img;redraw();}
      }));
    }
    function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h);}
    const sizes=new Map();
    function font(z,weight) {
      c.font=weight+' '+z+'px Arial, sans-serif';
      c.letterSpacing=(-z*(z>65?.035:.012))+'px';
    }
    function width(text) {
      const m=c.measureText(text);
      return Math.max(m.width,m.actualBoundingBoxLeft+m.actualBoundingBoxRight);
    }
    // Measure first. Passing maxWidth to fillText squashes the glyphs.
    function fit(text,size,limit,weight=900) {
      const key=[size,weight,limit,text].join('|');
      let z=sizes.get(key);
      if(!z){
        z=size;font(z,weight);
        for(let step=0;step<4;step++){
          const pixels=width(text);
          if(pixels<=limit) break;
          z*=limit/pixels*.995;
          font(z,weight);
        }
        if(sizes.size>512) sizes.clear();
        sizes.set(key,z);
      } else font(z,weight);
      return z;
    }
    function txt(s,x,y,z,col=C,w=1180,align='left',weight=900) {
      const text=String(s);
      c.fillStyle=col;c.textAlign=align;
      fit(text,z,w,weight);
      c.fillText(text,x,y);
    }
    const layouts=new Map();
    function titleBlock(s,x,center,size,w,h,maxLines=2,col=C) {
      const text=String(s).trim(),key=[size,w,h,maxLines,text].join('|');
      let layout=layouts.get(key);
      if(!layout){
        const single=fit(text,size,w);
        layout={lines:[text],z:single};
        if(single<size && single<h/2){
          const words=text.split(/\s+/);
          for(let n=2;n<=Math.min(maxLines,words.length);n++){
            const lines=[],cap=Math.min(size,h/(n*1.04));
            let start=0;
            font(cap,900);
            for(let row=0;row<n;row++){
              const remaining=n-row;
              if(remaining===1){lines.push(words.slice(start).join(' '));break;}
              const target=width(words.slice(start).join(' '))/remaining;
              let end=start+1;
              while(end<words.length-remaining+1 &&
                Math.abs(width(words.slice(start,end+1).join(' '))-target)<Math.abs(width(words.slice(start,end).join(' '))-target)) end++;
              lines.push(words.slice(start,end).join(' '));start=end;
            }
            const z=Math.min(...lines.map(line=>fit(line,cap,w)));
            if(z>layout.z*1.06) layout={lines,z};
          }
        }
        layouts.set(key,layout);
      }
      const {lines,z}=layout;
      lines.forEach((line,j)=>txt(line,x,center+z*(.34+1.04*(j-(lines.length-1)/2)),z,col,w));
    }
    function pic(j,x,y,w,h=w) {
      const a=images[demo && j===6?0:j];
      if(a) {
        const d=Math.min(a.width/w,a.height/h);
        c.drawImage(a,(a.width-d*w)/2,(a.height-d*h)/2,w*d,h*d,x,y,w,h);
        return;
      }
      const gradient=c.createLinearGradient(x,y,x+w,y+h);
      gradient.addColorStop(0,[P,R,L][j%3]);gradient.addColorStop(1,['#392072','#a50055','#1e6153'][j%3]);
      box(x,y,w,h,gradient);
      const name=items[j]?.name || items[j]?.title || '♫';
      txt(Array.from(name.toUpperCase()).slice(0,2).join(''),x+w/2,y+h*.64,Math.min(w,h)*.48,C,w*.9,'center');
    }
    function turn(x,y,r,fn){c.save();c.translate(x,y);c.rotate(r);fn();c.restore();}
    function fade(y,h){
      const g=c.createLinearGradient(0,y,0,y+h);
      g.addColorStop(0,'#0a080b00');g.addColorStop(1,'#0a080bfa');box(0,y,W,h,g);
    }
    function circle(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,pi*2);c.fill();}
    function star(x,y,r,a,col){turn(x,y,a,()=>{for(let j=0;j<10;j++){box(-r,-r*.095,r*2,r*.19,col);c.rotate(pi/10);}});}
    function scene(i,elapsed) {
      const u=motion?elapsed:3,p=ease(u/.87),dy=85*(1-p);
      const num=n=>format(Math.round(n*ease(u/1.9)));
      const amp=j=>motion?(levels[j]??(.34+.22*Math.sin(u*6-j*.3))):.32;
      let fg=C;
      box(0,0,W,H,K);
      if(i===0) {
        turn(640,400,-.21,()=>{
          for(let j=-2;j<=1;j++) for(let k=-6;k<=5;k++)
            pic((k+18+j*2)%6,k*360+(j%2?1:-1)*((u*58+240*(1-p)+1080)%2160-1080),j*360,354);
        });
        box(0,0,W,H,'#09060987');
        txt('ТВОЯ МУЗЫКА',640,199+dy,37,L,900,'center');
        txt(label,623,582+dy,sameYear?480:300,C,1110,'center');
        star(1112,252,66+amp(0)*20,u,L);
        txt('YMusic Customizer    /    '+dates,640,691,30,C,1050,'center');
      } else if(i===1) {
        fg=K;box(0,0,W,H,L);
        for(let j=0;j<76;j++){
          const h=(25+amp(j)*206)*ease(u-j*.008);
          box(j*17,H-h,13,h,K);
        }
        const min=Math.round(report.ms/60000);
        txt('Музыка звучала',640,172+dy,56,K,1150,'center');
        txt(!min?'< 1':num(min),640,429,308,K,1170,'center');
        txt(!min?'минуты':words(min,'минуту','минуты','минут'),640,520,72,K,1000,'center');
      } else if(i===2) {
        box(0,0,W,H,P);fg=K;
        txt(format(report.days),34,426+dy,330,K,590);
        txt(words(report.days,'день','дня','дней')+' с музыкой',58,505+dy,59,K,590);
        txt('Рекорд — '+report.longest+' '+words(report.longest,'день','дня','дней')+' подряд',59,639,32,K);
        if(span>366) txt('Первые 366 дней',716,718,24,K);
        const cols=Math.ceil(Math.sqrt(calendar.length)),size=501/cols;
        calendar.forEach((on,j)=>{
          if(j<calendar.length*ease(u/2.2)) circle(696+(j%cols+.5)*size,127+(Math.floor(j/cols)+.5)*size,size*(on?.37:.12),on?K:'#5e488d');
        });
      } else if(i===3) {
        const order=artists.length===3?[1,0,2]:artists.map((_,j)=>j);
        const w=W/(order.length||1);
        if(!order.length) txt('Сколько раз звучала музыка',48,443,78);
        order.forEach((id,j)=>pic(3+id,j*w,800*(1-ease((u-j*.13)/.95)),w-4,800));
        fade(338,462);box(0,0,W,88,K);
        order.forEach((id,j)=>{
          txt('0'+(id+1),j*w+26,637,96,id===0?L:C);
          titleBlock(artists[id].name,j*w+26,701,49,w-50,104);
        });
        if(!order.length) txt(format(report.plays)+' запусков',48,600,80,L);
      } else if(i===4) {
        pic(artist?3:0,438,0,842,800);
        const g=c.createLinearGradient(385,0,768,0);
        g.addColorStop(0,K);g.addColorStop(1,'#100e1200');box(0,0,780,H,g);
        txt(artist?'ЛЮБИМЫЙ АРТИСТ':'ЛЮБИМЫЙ ТРЕК',58,225,33,L);
        titleBlock(artist?.name || track.title,52,371,214,626,222,3);
        const ms=artist?.ms || track.ms;
        txt(minutes(ms)+' мин',58,557,62);
        txt(Math.round(ms*100/report.ms)+'% времени с музыкой',58,623,30);
        star(587,205,55,u*.45,L);
      } else if(i===5) {
        box(0,0,W,H,R);fg=K;
        turn(831+p*120,393,u*1.35,()=>{
          circle(0,0,270,K);
          for(let r=100;r<270;r+=6){c.strokeStyle='#373135';c.beginPath();c.arc(0,0,r,.1,5.8);c.stroke();}
          circle(0,0,95,C);star(0,44,29,0,R);circle(0,0,9,K);
        });
        pic(0,520-360*(1-p),144,496);
        txt('ТРЕК № 1',48,140,27,K);txt(track.artist,48,194,40,K,430);
        titleBlock(track.title,46,321,88,447,192,3,K);
        txt(format(track.plays),41,615,172,K,441);
        txt(words(track.plays,'прослушивание','прослушивания','прослушиваний'),49,666,33,K);
      } else if(i===6) {
        txt('Топ по времени',49,182+dy,94);
        tracks.forEach((song,j)=>{
          const x=53+j*399+(3-tracks.length)*199,y=232+590*(1-ease((u-.14*j)/.94));
          pic(j,x,y,372);
          titleBlock(song.title,x,y+423,36,371,78);
          titleBlock(song.artist+'   /   '+song.plays,x,y+496,25,370,54,2,L);
        });
      } else if(i===7) {
        pic(artists[1]?4:3,0,0,827,800);fade(500,300);
        txt((artists[1] || artist)?.name || '',46,731,44,C,640);
        box(745+550*(1-p),0,535,H,P);
        txt('Открытия',790,225+dy,63,K,440);txt(num(report.newArtists),773,463,224,K,455);
        txt('Впервые в истории',791,538,44,K,450);txt('Всего артистов — '+format(report.unique),793,610,31,K,445);
      } else if(i===8) {
        for(let j=0;j<48;j++){
          const hue=(u*85+j*4+40*Math.sin(u*3+j*.13))%360;
          box(j*27,0,28,H,'hsl('+hue+',89%,66%)');
        }
        box(0,0,W,H,'#11081a86');
        txt('УМНАЯ ТЕМА',640,197,38,C,900,'center');
        txt(num(report.smartChanges),629,495+dy,309,C,1160,'center');
        txt('Смен палитры по обложке',640,592,61,C,1150,'center');
        txt('Ручных правок — '+format(report.edits),640,697,30,C,1160,'center');
      } else if(i===9) {
        const name=report.plugin?'F_ckCensor':report.lyricsMs?'Тексты':'После полуночи';
        const ms=report.plugin || report.lyricsMs || report.nightMs;
        for(let j=0;j<9;j++) turn(640,400,-.19,()=>{
          txt((name+'    ').repeat(8),-1600+(j%2?1:-1)*Math.sin(u*.5)*360,j*147-500,143,'#322b3c',10000);
        });
        box(0,210,W,380,L);txt(minutes(ms),41,490,245,K,678);
        txt(report.plugin?'минут с':report.lyricsMs?'минут с текстом':'минут ночью',780,395,58,K,450);
        txt(report.plugin?name:report.lyricsMs?'на экране':'00–06 ч',780,480,70,K,450);
      } else if(i===10) {
        const art=album?6:0;
        pic(art,0,0,1280,800);box(0,0,W,H,'#260409cb');
        turn(363,400,-.055+.065*Math.sin(u*.56),()=>{box(-276,-276,552,552,C);pic(art,-267,-267,534);});
        txt(album?'ЛЮБИМЫЙ АЛЬБОМ':'ВРЕМЯ С МУЗЫКОЙ',709,256,33,C);
        titleBlock(album?.title || (album?'Без названия':format(report.plays)),706,375+dy*.4,162,520,181,3);
        txt(album?album.artist:'запусков',707,528,56,C,510);
        txt(minutes(album?.ms || report.ms)+' мин',709,628,37,L);
      } else {
        fg=K;box(0,0,W,H,C);
        txt('Твой '+label,43,214+dy,149,K,894);star(1113,159,81,u,R);
        [3,0,tracks[1]?1:3,album?6:0].forEach((id,j)=>pic(id,54+295*j,264+(1-ease((u-j*.087)/.7))*460,284));
        [['МИНУТ',minutes(report.ms)],['АРТИСТ',artist?.name || '—'],['ТРЕК',track.title],['АЛЬБОМ',album?.title || '—']].forEach(([a,z],j)=>{
          const x=54+295*j;txt(a,x,609,20,K);titleBlock(z,x,662,36,271,77,2,K);
        });
        txt('YMusic Customizer   /   '+dates,54,754,24,K);
      }
      if(i===4) box(0,0,W,83,'#100e12a0');
      if(i!==11 && i!==0){
        txt('YMusic Customizer    /    '+label,52,55,23,fg);
        for(let j=0;j<16;j++){const h=5+amp(j)*29;box(592+j*6,47-h/2,4,h,fg);}
      }
      txt((demo?'ДЕМО     ':'')+String(i+1).padStart(2,'0')+' / 12',1224,55,21,fg,250,'right');
    }

    // One point per pixel per scene, derived on the GPU without a JS particle array.
    function burst() {
      const layer=document.createElement('canvas');
      layer.width=W;layer.height=H;
      const gl=layer.getContext('webgl2',{antialias:false,alpha:false,failIfMajorPerformanceCaveat:true});
      if(!gl) throw Error('No hardware renderer');
      const program=gl.createProgram();
      function shader(type,body) {
        const s=gl.createShader(type);
        gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+body);
        gl.compileShader(s);
        gl.attachShader(program,s);gl.deleteShader(s);
      }
      shader(gl.VERTEX_SHADER,`
        uniform sampler2D photo;
        uniform float phase;
        out vec4 color;
        void main(){
          ivec2 pixel=ivec2(gl_VertexID%1280,gl_VertexID/1280);
          vec2 p=vec2(pixel)+.5-vec2(640.,400.);
          uint id=uint(gl_VertexID)*747796405u+2891336453u;
          id=((id>>((id>>28u)+4u))^id)*277803737u;
          vec2 random=vec2(id>>16u,id&65535u)/65535.;
          float a=random.x*6.283185;
          vec2 drift=620.*random.y*random.y*vec2(cos(a),sin(a));
          drift+=vec2(-.52*p.x-.66*p.y,-.85*p.y+115.*sin(p.x*.007));
          gl_Position=vec4((p+phase*drift)/vec2(640.,-400.),0.,1.);
          gl_PointSize=1.;
          color=phase>.22 && gl_VertexID%19==0 ? vec4(.84,1.,.29,1.) : texelFetch(photo,pixel,0);
        }`);
      shader(gl.FRAGMENT_SHADER,'in vec4 color;out vec4 frag;void main(){frag=color;}');
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('No particle shader');
      gl.useProgram(program);
      const phase=gl.getUniformLocation(program,'phase');
      const frames=[3,4].map(index=>{
        scene(index,3);
        const tex=gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D,tex);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
        return tex;
      });
      return {
        draw(t) {
          if(gl.isContextLost()) throw Error('Lost context');
          gl.clearColor(.06,.05,.06,1);gl.clear(gl.COLOR_BUFFER_BIT);
          for(const j of t<1?[1,0]:[0,1]){
            gl.bindTexture(gl.TEXTURE_2D,frames[j]);
            gl.uniform1f(phase,(j?2-t:t)**3);
            gl.drawArrays(gl.POINTS,0,W*H);
          }
          c.drawImage(layer,0,0);
        },
        dispose(){gl.getExtension('WEBGL_lose_context')?.loseContext();}
      };
    }
    function dispose(){particles?.dispose();particles=null;}
    function drawParticles(progress){
      const t=progress*2;
      if(!failed) {
        try{particles??=burst();particles.draw(t);return;}
        catch{failed=true;dispose();}
      }
      // Reuse two small snapshots on devices without accelerated WebGL.
      if(!particles) {
        const w=384,h=240,n=w*h,layer=document.createElement('canvas');
        layer.width=w;layer.height=h;
        const ctx=layer.getContext('2d',{willReadFrequently:true});
        const frames=[3,4].map(index=>{
          scene(index,3);ctx.drawImage(canvas,0,0,w,h);
          return new Uint32Array(ctx.getImageData(0,0,w,h).data.buffer);
        });
        const out=ctx.createImageData(w,h),pixels=new Uint32Array(out.data.buffer);
        const dx=new Float32Array(n),dy=new Float32Array(n);
        for(let j=0;j<n;j++){
          const x=j%w-w/2,y=Math.floor(j/w)-h/2,r=((j*7919%997)/997)**2*180;
          dx[j]=Math.cos(j)*r-.52*x-.66*y;
          dy[j]=Math.sin(j)*r-.85*y+34*Math.sin(x*.023);
        }
        particles={dispose(){},draw(t){
          pixels.fill(0xff120e10);
          for(const i of t<1?[1,0]:[0,1]){
            const z=(i?2-t:t)**3;
            for(let j=0;j<n;j++){
              const x=Math.round(j%w+z*dx[j]),y=Math.round(Math.floor(j/w)+z*dy[j]);
              if(x>=0 && x<w && y>=0 && y<h) pixels[y*w+x]=z>.22 && j%19===0?0xff49ffd5:frames[i][j];
            }
          }
          ctx.putImageData(out,0,0);c.drawImage(layer,0,0,W,H);
        }};
      }
      particles.draw(t);
    }
    function paint(index,age,bins,move) {
      levels=bins;
      if(!move || !motion){dispose();scene(index,age);return;}
      const {target,fraction,elapsed}=move;
      if(index+target===7 && Math.abs(index-target)===1 && fraction>0 && fraction<1) {
        drawParticles(target===4?fraction:1-fraction);
        return;
      }
      dispose();
      const dir=Math.sign(target-index);
      function layer(id,u,x){
        c.save();c.translate(x,0);c.beginPath();c.rect(0,0,W,H);c.clip();
        scene(id,u);c.restore();
      }
      const shift=Math.round(-dir*fraction*W);
      layer(index,age,shift);
      layer(target,elapsed,shift+dir*W);
    }
    return {load,paint,dispose,poster(){
      scene(11,3);
      canvas.toBlob(b=>{if(b) download('YMusic-'+report.from+'-'+report.to+'.png',b,'image/png');});
    }};
  }

  async function openRecap(report,demo,assets) {
    const dialog=$('ymc-story'),canvas=$('ymc-story-card'),nav=$('ymc-story-nav');
    const sound=$('ymc-story-sound'),mix=$('ymc-story-mix'),slots=$('ymc-story-slots'),status=$('ymc-story-info');
    if(dialog.open || $('ymc-admin-notice').open) return;
    const painter=recapPainter(canvas,report,demo);
    $('ymc-story-help').textContent='Выберите аудиофайлы для частей по 20 секунд. Остальное заполнит встроенная музыка. Файлы не копируются и не отправляются на сервер.';
    const lifetime=new AbortController(),signal=lifetime.signal;
    const on=(node,event,handler,options)=>node.addEventListener(event,handler,{...options,signal});
    let frame,last=-Infinity,ctx,analyser,master,background,buffer,bed,soundStart=0,cycle=-1;
    let muted=currentMedia()?.paused===false || navigator.mediaSession?.playbackState==='playing';
    const samples=new Uint8Array(128),levels=new Float32Array(76),files=[];
    const dates=[report.from,report.to].map(s=>s.split('-').reverse().join('.')).join(' — ');
    slots.replaceChildren();
    mix.open=false;
    dialog.showModal();
    function clearBed(){bed?.stop();bed=null;}
    function stopSound(){
      clearBed();
      for(const file of files) file?.audio.pause();
    }
    function volume(){
      if(master) master.gain.setTargetAtTime(muted?0:.52,ctx.currentTime,.02);
      sound.textContent=muted?'Включить звук':'Выключить звук';
      sound.setAttribute('aria-pressed',String(!muted));
    }
    function syncAudio() {
      if(signal.aborted || document.hidden || !ctx || muted) return;
      // The soundtrack loops independently. It never changes the selected card.
      const elapsed=ctx.currentTime-soundStart,round=Math.floor(elapsed/60),time=elapsed%60;
      if(round!==cycle){stopSound();cycle=round;}
      let amount=0;
      files.forEach((file,j)=>{
        if(!file) return;
        const {audio,gain}=file,local=time-j*20;
        // Two seconds centered on each cut. Missing slots fade into the original bed.
        const offset=Math.max(0,j?local+1:local);
        const weight=Math.max(0,Math.min(1,j?(1+local)/2:1,j===2?60-time:(21-local)/2,
          (audio.duration||0)-offset));
        amount+=weight;
        if(file.weight!==weight) gain.gain.setTargetAtTime(weight,ctx.currentTime,.03);
        file.weight=weight;
        if(!weight){audio.pause();return;}
        if(audio.paused && !file.waiting) {
          audio.currentTime=offset;
          file.waiting=true;
          audio.play().catch(()=>{if(!signal.aborted && audio.error) file.error();})
            .finally(()=>{file.waiting=false;});
        }
      });
      const backing=Math.max(0,1-amount);
      if(background.gain.value!==backing) background.gain.setTargetAtTime(backing,ctx.currentTime,.04);
      if(buffer && !bed && time<buffer.duration) {
        bed=ctx.createBufferSource();bed.buffer=buffer;bed.loop=true;bed.connect(background);bed.start(0,time);
      }
    }
    function releaseFile(j){
      const file=files[j];
      if(!file) return;
      files[j]=null;
      file.audio.onerror=null;file.audio.pause();file.audio.removeAttribute('src');file.audio.load();
      file.source.disconnect();file.gain.disconnect();URL.revokeObjectURL(file.url);
    }
    function slot(track,j) {
      const line=document.createElement('label'),input=document.createElement('input');
      line.textContent=(j+1)+'. '+track.artist+' — '+track.title;
      input.type='file';input.accept='audio/*';line.append(input);slots.append(line);
      on(input,'change',()=>{
        const file=input.files[0];
        releaseFile(j);
        if(!file) return;
        const audio=new Audio();
        localSounds.add(audio);
        const source=ctx.createMediaElementSource(audio),gain=ctx.createGain();
        source.connect(gain);gain.connect(analyser);
        const url=URL.createObjectURL(file);
        const error=()=>{line.firstChild.textContent='Файл не читается. Выберите другой для «'+track.title+'»';releaseFile(j);};
        files[j]={audio,source,gain,url,error};
        audio.onerror=error;audio.src=url;schedule();
      });
    }
    const headings=['Твоя музыка','Минуты','Дни с музыкой','Топ артистов','Любимый артист','Любимый трек',
      'Топ по времени','Открытия','Умная тема',report.plugin?'F_ckCensor':report.lyricsMs?'Тексты':'Ночью','Любимый альбом','Итог'];
    const end=headings.length-1,back=$('ymc-story-back'),next=$('ymc-story-next');
    const motion=!reducedMotion();
    let index=0,entered=performance.now(),move=null,drag=null,selected=0;
    const steps=headings.map((title,i)=>{
      const button=document.createElement('button');
      button.type='button';button.title=title;button.setAttribute('aria-label',(i+1)+'. '+title);
      on(button,'click',()=>go(i));
      return button;
    });
    nav.replaceChildren(...steps);
    function mark(i){
      selected=i;
      back.disabled=i===0;next.disabled=i===end;
      steps.forEach((node,n)=>node.setAttribute('aria-current',String(n===i)));
      status.textContent=(demo?'Демо · ':'')+dates+'  ·  '+(i+1)+' / '+steps.length;
      canvas.setAttribute('aria-label',headings[i]+'. Перелистывайте карточки свайпом или стрелками.');
    }
    function finish(){
      if(!move) return;
      if(move.target===selected){index=selected;entered=move.entered;}
      move=null;
    }
    function settle(target,fraction=0,commit=true){
      if(target<0 || target>end || target===index) {move=null;redraw();return;}
      const now=performance.now(),hero=index+target===7 && Math.abs(index-target)===1;
      const since=move?.target===target?move.entered:now;
      mark(commit?target:index);
      move={target,entered:hero?now-3000:since,from:fraction,to:commit?1:0,start:now,
        duration:(hero?840:310)*(commit?1-fraction:fraction)};
      if(!motion || !move.duration) finish();
      redraw();
    }
    function go(i){
      if(drag || i===selected || i<0 || i>end) return;
      finish();settle(i);
    }
    function redraw(){
      if(signal.aborted || document.hidden) return;
      const now=performance.now();
      if(move){
        if(move.duration!=null){
          const p=Math.min(1,(now-move.start)/move.duration);
          const easing=move.duration>450?p*p*(3-2*p):1-(1-p)**3;
          move.fraction=move.from+(move.to-move.from)*easing;
          if(p===1) finish();
        }
        if(move) move.elapsed=Math.max(0,(now-move.entered)/1000);
      }
      if(analyser && !muted) {
        analyser.getByteFrequencyData(samples);
        for(let j=0;j<levels.length;j++) levels[j]=samples[j]/255;
      }
      painter.paint(index,(now-entered)/1000,muted || !analyser?[]:levels,move);
      schedule();
    }
    function schedule(){
      if(frame!=null || signal.aborted || document.hidden) return;
      const animated=motion && (move || ![1,2,3,6,7].includes(index) || performance.now()-entered<2400 || !muted);
      if(animated || !muted && files.some(Boolean)) frame=requestAnimationFrame(tick);
    }
    function tick(now){
      frame=null;
      if(now-last<(move?14:31)){schedule();return;}
      last=now;
      if(!muted) syncAudio();
      if(motion) redraw();else schedule();
    }
    function close(){
      lifetime.abort();cancelAnimationFrame(frame);stopSound();files.forEach((_,j)=>releaseFile(j));
      if(report.ticket) discordBridge.recap('story-close',{ticket:report.ticket}).catch(()=>{});
      ctx?.close().catch(()=>{});painter.dispose();slots.replaceChildren();nav.replaceChildren();
      canvas.width=canvas.width;status.textContent='';
    }
    on(dialog,'close',close);
    on(window,'pagehide',()=>dialog.close());
    on(document,'visibilitychange',()=>{
      if(document.hidden){
        drag=null;finish();cancelAnimationFrame(frame);frame=null;stopSound();
        ctx?.suspend().catch(()=>{});
      }else{
        if(!muted) ctx?.resume().catch(()=>{muted=true;volume();});
        syncAudio();redraw();
      }
    });
    on($('ymc-story-close'),'click',()=>dialog.close());
    on(back,'click',()=>go(selected-1));
    on(next,'click',()=>go(selected+1));
    const save=$('ymc-story-save');
    on(save,'click',()=>{painter.poster();redraw();});
    on(mix,'toggle',()=>{if(mix.open) mix.scrollIntoView({block:'nearest'});});
    on(sound,'click',()=>{
      muted=!muted;
      if(muted) stopSound();
      else ctx?.resume().then(syncAudio).catch(()=>{muted=true;volume();});
      volume();redraw();
    });
    on(dialog,'keydown',e=>{
      if(e.target.tagName==='INPUT' || e.altKey || e.metaKey || e.ctrlKey) return;
      const keys={ArrowLeft:selected-1,ArrowRight:selected+1,Home:0,End:end};
      if(Object.hasOwn(keys,e.key)){
        e.preventDefault();e.stopPropagation();go(keys[e.key]);
      }
    });
    on(canvas,'pointerdown',e=>{
      if(drag || e.button!==0 || !e.isPrimary) return;
      finish();
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now(),width:canvas.clientWidth};
      canvas.setPointerCapture(e.pointerId);
    });
    on(canvas,'pointermove',e=>{
      if(!drag || drag.id!==e.pointerId) return;
      const dx=drag.x-e.clientX,dy=drag.y-e.clientY;
      if(!drag.horizontal){
        if(Math.abs(dx)<6 || Math.abs(dx)<Math.abs(dy)) return;
        drag.horizontal=true;
      }
      const target=index+Math.sign(dx);
      if(target<0 || target>end || !dx) move=null;
      else move={target,entered:move?.target===target?move.entered:performance.now()-2400,
        fraction:Math.min(1,Math.abs(dx)/drag.width),elapsed:3};
      schedule();
    });
    function release(e){
      if(!drag || drag.id!==e.pointerId) return;
      const {x,y,width,at}=drag,dx=x-e.clientX,dy=y-e.clientY;
      drag=null;
      const cancel=e.type!=='pointerup';
      if(!cancel && Math.hypot(dx,dy)<6){
        const part=(e.clientX-canvas.getBoundingClientRect().left)/width;
        if(part<.33 || part>.67) go(index+(part<.33?-1:1));
        return;
      }
      const target=cancel?move?.target:index+Math.sign(dx);
      if(target==null) return;
      const travel=Math.abs(dx);
      const commit=!cancel && travel>Math.abs(dy) && (travel>width*.18 || travel>32 && travel/(performance.now()-at)>.38);
      settle(target,move?.target===target?move.fraction:0,commit);
    }
    for(const event of ['pointerup','pointercancel','lostpointercapture']) on(canvas,event,release);
    let scroll=0,wheelAt=-Infinity,locked=false;
    on(canvas,'wheel',e=>{
      if(e.ctrlKey || e.metaKey || !e.shiftKey && Math.abs(e.deltaX)<=Math.abs(e.deltaY)) return;
      e.preventDefault();e.stopPropagation();
      const now=performance.now();
      if(now-wheelAt>180){scroll=0;locked=false;}
      wheelAt=now;
      if(locked || drag) return;
      scroll+=(e.deltaX || e.deltaY)*(e.deltaMode===1?18:e.deltaMode===2?canvas.clientWidth:1);
      if(Math.abs(scroll)>=44){go(selected+Math.sign(scroll));locked=true;}
    },{passive:false});
    mark(0);volume();redraw();
    save.disabled=true;
    painter.load(assets.images,redraw,signal).finally(()=>{if(!signal.aborted) save.disabled=false;});
    try {
      ctx=new AudioContext();
      analyser=ctx.createAnalyser();analyser.fftSize=256;
      master=ctx.createGain();background=ctx.createGain();
      background.connect(analyser);analyser.connect(master);master.connect(ctx.destination);
      volume();report.tracks.forEach(slot);
      if(assets.audio) buffer=await ctx.decodeAudioData(Uint8Array.from(atob(assets.audio),s=>s.charCodeAt(0)).buffer);
    } catch {
      if(!signal.aborted) $('ymc-story-help').textContent='Встроенный фон недоступен. Можно выбрать свои файлы.';
    }
    if(signal.aborted || !ctx) return;
    soundStart=ctx.currentTime;
    if(!muted && !document.hidden) ctx.resume().then(syncAudio).catch(()=>{muted=true;volume();});
    schedule();
  }

  function setupRecap() {
    const control=$('ymc-recap-enabled'),status=$('ymc-recap-status');
    const message=text=>setText(status,text);
    const buttons=[...shadow.querySelectorAll('[data-recap]')];
    $('ymc-story-demo').onclick=async()=>{
      const assets=await discordBridge?.recap?.('story-assets',true).catch(()=>null);
      await openRecap(recapExample(),true,assets || {});
    };
    if (!discordBridge?.recap) {
      message('Для статистики нужен загрузчик Customizer 0.15.10 или новее.');
      return;
    }
    const request=(action,data)=>discordBridge.recap(action,data);
    function uuid() {
      if (crypto.randomUUID) return crypto.randomUUID();
      // Some custom application schemes expose only getRandomValues.
      const bytes=crypto.getRandomValues(new Uint8Array(16));
      bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
      return Array.from(bytes,(v,i)=>([4,6,8,10].includes(i)?'-':'')+v.toString(16).padStart(2,'0')).join('');
    }
    const pending=new Map();
    let token,enabled=false,saving,editorTimer,previousEdit=0,active,cache;
    let textVisible=false;
    function write(row) {
      pending.set(row.id,row);
      if (pending.size>=16) flush();
      if (pending.size>128) {
        pending.delete(pending.keys().next().value);
        message('Не удалось сохранить часть статистики. Проверьте место на диске.');
      }
    }
    async function flush() {
      if (!enabled || !pending.size) return;
      const entries=[...pending.values()].slice(0,32).map(row=>({...row}));
      for(const entry of entries) pending.delete(entry.id);
      const ticket=token;
      const task=request('append',{token,rows:entries});
      saving=task;
      try {
        const result=await task;
        if(token!==ticket) return;
        if(result?.token) state(result);
        else if(!result?.ok) throw Error();
      } catch {
        if (ticket!==token) return;
        for(const entry of entries) if(!pending.has(entry.id)) pending.set(entry.id,entry);
        message('Не удалось записать статистику. Повторю при следующем сохранении.');
      } finally {if(saving===task) saving=null;}
    }
    const tracker=recapTracker(uuid,write,flush);
    const clean=(s,n=240)=>typeof s==='string'?s.replace(/[\x00-\x1f]/g,' ').trim().slice(0,n):'';
    const id=v=>typeof v==='number'||typeof v==='string'?clean(String(v),40):'';
    function readTrack(media) {
      const player=document.querySelector(SELECTOR.player) || activeHero;
      const t=discordTrack(player);
      if(!t.title) return null;
      const entity=discordModelTrack(player,t.title).entity;
      const album=entity?.albums?.[0];
      const artists=[];
      for(const person of Array.from(entity?.artists||[]).slice(0,20)) {
        const name=clean(person?.name,120);
        if(name) artists.push({name,id:id(person.id),art:recapArt(person.cover?.uri,person.coverUri,person.cover?.url,person.coverUrl,person.ogImage,person.cover),country:clean(person.country?.name || person.country,80),
          listeners:Number.isSafeInteger(person.monthlyListeners) && person.monthlyListeners>=0 ? person.monthlyListeners : -1});
      }
      const year=Number(album?.year || entity?.year);
      const title=clean(t.title),artist=clean(t.artist || artists.map(a=>a.name).join(', '));
      if(!title) return null;
      const meta={title,artist,artists,art:recapArt(entity?.coverUri,entity?.cover?.uri,entity?.coverUrl,entity?.cover,t.cover,album?.coverUri,album?.cover?.uri),
        albumArt:recapArt(album?.coverUri,album?.cover?.uri,album?.coverUrl,album?.cover),trackId:id(t.trackId),albumId:id(t.albumId),album:clean(t.album),
        genre:clean(album?.genre || entity?.genre,80),year:Number.isInteger(year) && year>0 && year<=9999 ? year : 0};
      const recording=t.recording;
      if(recording && !meta.trackId) meta.trackId=id(recording.id);
      const source=recording ? (recording.restored?'restored':'replacement') :
        entity?.isLocal || entity?.isUgc || media.currentSrc?.startsWith('file:') ? 'local':'native';
      return {key:meta.trackId || JSON.stringify([title,artist,meta.album]),source,meta,
        button:player?.querySelector('[data-test-id="LIKE_BUTTON"]')};
    }
    function onAudio({type:event,target:media}) {
      if(!enabled || localSounds.has(media)) return;
      const now=Date.now();
      const offset=-new Date(now).getTimezoneOffset();
      if(now+offset*60000<Date.UTC(2027,0,1)) return;
      if (media!==active) {
        if(event!=='playing' && (event!=='timeupdate' || media.paused || active && !active.paused && !active.ended)) return;
        active=media;
        cache=null;
      }
      const metadata=navigator.mediaSession?.metadata;
      const stop=['ended','emptied','pause'].includes(event);
      if(!cache || !stop && (cache.title!==metadata?.title || cache.artist!==metadata?.artist ||
          cache.album!==metadata?.album || cache.src!==media.currentSrc || event==='playing' || now>=cache.until)) {
        let track;
        try { track=readTrack(media); } catch { return; }
        cache={track,title:metadata?.title,artist:metadata?.artist,album:metadata?.album,src:media.currentSrc,
          until:now+(!track || !track.meta.trackId || event==='playing'?1500:10000)};
      }
      const track=cache.track;
      if(track) {
        const pressed=track.button?.getAttribute('aria-pressed');
        track.liked=pressed==null?null:pressed==='true';
      }
      const style=isStyled();
      tracker.sample({event,media,track,now,tick:performance.now(),offset,
        pos:Math.round(media.currentTime*1000),rate:media.playbackRate,seeking:media.seeking,paused:media.paused,
        duration:Number.isFinite(media.duration)?Math.min(86400000,Math.round(media.duration*1000)):0,
        lyrics:!document.hidden && textVisible,
        theme:style?clean(theme.name,100)||'Своя тема':'Оригинал',
        color:style && theme.smartTheme && smartDestination?.accent || ''});
      if(event==='emptied' || event==='ended') {active=null;cache=null;}
      else if(event==='pause' && track) track.button=null;
    }
    function listen(media,add=enabled) {
      if (!add && media===active) {active=cache=null;tracker.reset();}
      for(const event of recapEvents) media[add?'addEventListener':'removeEventListener'](event,onAudio);
    }
    function state(result) {
      if(!result?.token) {message(result?.error || 'Статистика недоступна.');return;}
      if(token!==result.token) {
        pending.clear();tracker.reset();active=cache=null;
        token=result.token;enabled=result.enabled;
        for(const media of rememberedMedia()) listen(media);
      }
      control.checked=enabled;
      message(enabled?'Учёт включён. Данные хранятся только на этом устройстве.':'Учёт выключен.');
    }
    const localDay=new Date();
    localDay.setMinutes(localDay.getMinutes()-localDay.getTimezoneOffset());
    const today=localDay.toISOString().slice(0,10);
    const from=$('ymc-recap-from'),to=$('ymc-recap-to');
    from.value=today<'2027'?'2027-01-01':today.slice(0,4)+'-01-01';
    to.value=today<'2027'?'2027-01-01':today;
    async function run(action,period) {
      const data=action==='toggle'?control.checked:period || {from:from.value,to:to.value};
      if((action==='story' || action==='report') && (!data.from || !data.to || data.from<'2027-01-01' || data.from>data.to)) {
        message('Выберите период с 1 января 2027 года.');return;
      }
      control.disabled=true;
      for(const button of buttons) button.disabled=true;
      try {
        await flush();
        if(saving) await saving;
        if(action==='story') message('Собираю итоги…');
        const result=await request(action,data);
        if(result?.error) {message(result.error);return;}
        if(result?.cancelled) {message('Операция отменена.');return;}
        if(action==='story') {
          if(!result?.story?.ms){message('В этом периоде пока нет прослушиваний. Выберите другие даты или посмотрите пример.');return;}
          message('Итоги готовы.');
          await openRecap(result.story,false,await request('story-assets'));
          return;
        }
        if(result?.token) state(result);
        else message(action==='import'?'Добавлено или обновлено записей: '+result.added:'Файл сохранён.');
      } catch {message('Не удалось связаться с локальной базой.');}
      finally {
        control.checked=enabled;
        for(const button of buttons) button.disabled=!token;
        control.disabled=!token;
      }
    }
    recap={listen,lyrics(visible){textVisible=visible;},
      yearToDate(){
        const day=new Date();
        day.setMinutes(day.getMinutes()-day.getTimezoneOffset());
        const to=day.toISOString().slice(0,10);
        return run('story',{from:to.slice(0,4)+'-01-01',to});
      },
      smartChange() {
        const now=new Date();
        if(!enabled || now.getFullYear()<2027) return;
        write({kind:'smart',id:uuid(),at:now.getTime(),offset:-now.getTimezoneOffset(),ms:0});
        clearTimeout(editorTimer);editorTimer=setTimeout(flush,3000);
      },
      playlistAdded(count) {
        const now=new Date();
        if(!enabled || now.getFullYear()<2027 || !Number.isInteger(count) || count<1 || count>10000) return;
        write({kind:'addition',id:uuid(),at:now.getTime(),offset:-now.getTimezoneOffset(),ms:0,count});
        clearTimeout(editorTimer);editorTimer=setTimeout(flush,3000);
      },
      observePlaylist(input,body,response) {
        if(!enabled) return;
        try {
          const url=new URL(input?.url ?? input,location.href);
          if(!/(^|\.)yandex\.(ru|net|com)$/i.test(url.hostname) || !/\/playlists\/\d+\/change-relative\/?$/.test(url.pathname)) return;
          // Only the number of successful inserts is retained. Never clone
          // the response, serialize playlists or retain request credentials.
          const raw=typeof body==='string' && body.length<=500000 ?
            (body.startsWith('{')?JSON.parse(body).diff:new URLSearchParams(body).get('diff')):body.get?.('diff');
          const changes=typeof raw==='string'?JSON.parse(raw):raw;
          if(!Array.isArray(changes)) return;
          const count=changes.reduce((n,op)=>n+(op?.op==='insert' && Array.isArray(op.tracks)?op.tracks.length:0),0);
          if(count) response.then(result=>{if(result.ok) recap.playlistAdded(count);},()=>{});
        } catch {}
      },
      edit(){
      if(!enabled) return;
      const now=new Date();
      if(now.getFullYear()<2027 || now.getTime()-previousEdit<850) return;
      previousEdit=now.getTime();
      write({kind:'edit',id:uuid(),at:previousEdit,offset:-now.getTimezoneOffset(),ms:0});
      clearTimeout(editorTimer);editorTimer=setTimeout(flush,3000);
    }};
    window.addEventListener('pagehide',()=>{flush();tracker.reset();active=cache=null;});
    document.addEventListener('visibilitychange',()=>{if(document.hidden) flush();});
    control.onchange=()=>run('toggle');
    for(const button of buttons) button.onclick=()=>run(button.dataset.recap);
    run('status');
  }

  function setupAdminNotice() {
    if(!discordBridge?.adminNotice) return;
    const dialog=$('ymc-admin-notice'),close=$('ymc-admin-close'),notes=$('ymc-whats-new');
    const storageKey='ymc:admin-notices:seen';
    let message,visibleAt,remaining,clock,loading=false;
    function seen() {
      try {
        const items=JSON.parse(localStorage.getItem(storageKey)||'[]');
        if(Array.isArray(items)) return items;
      } catch {}
      return [];
    }
    function tick() {
      clearTimeout(clock);
      const now=performance.now();
      if(visibleAt!=null) remaining=Math.max(0,remaining-(now-visibleAt));
      visibleAt=document.hidden?null:now;
      close.disabled=remaining>0;
      setText(close,remaining>0?'Закрыть через '+Math.ceil(remaining/1000)+' с':'Закрыть');
      if(remaining && !document.hidden) clock=setTimeout(tick,remaining%1000 || 1000);
      else if(!remaining && !document.hidden) close.focus({preventScroll:true});
    }
    function show() {
      if(!message || document.hidden || notes.open || dialog.open || message.expires<=Date.now() || seen().includes(message.id)) return;
      setText($('ymc-admin-title'),message.title);
      setText($('ymc-admin-body'),message.body);
      remaining=5000;
      visibleAt=null;
      close.disabled=true;
      dialog.showModal();
      tick();
    }
    function dismiss() {
      if(remaining>0 || !dialog.open) return;
      try {localStorage.setItem(storageKey,JSON.stringify([...seen().slice(-127),message.id]));} catch {}
      dialog.close();
      message=null;
    }
    dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
    close.onclick=dismiss;
    notes.addEventListener('close',show);
    document.addEventListener('visibilitychange',()=>dialog.open?tick():show());
    async function check() {
      if(loading || dialog.open) return;
      loading=true;
      try {message=await discordBridge.adminNotice();show();} catch {}
      finally {loading=false;}
    }
    setTimeout(check,2500);
    setInterval(check,30*60*1000);
  }

  function setupUpdates() {
    if (!discordBridge?.checkUpdate || !discordBridge?.installUpdate) return;
    const trigger = $('ymc-update-summary'), label = $('ymc-update-label'), card = $('ymc-update-card');
    const check = $('ymc-update-check'), install = $('ymc-update-install');
    if(discordBridge.localTools) {
      trigger.addEventListener('click',async()=>{
        if(!card.hidden || $('ymc-local-tools')) return;
        if(!await discordBridge.localTools('available').catch(()=>false) || $('ymc-local-tools')) return;
        const button=document.createElement('button');
        button.id='ymc-local-tools';button.className='btn';button.type='button';
        button.textContent='Управление';
        check.parentElement.append(button);
        button.onclick=async event=>{
          if(!event.isTrusted || button.disabled) return;
          button.disabled=true;
          try {
            const result=await discordBridge.localTools('open');
            if(result==='story') {
              const info=$('ymc-recap-status');
              if(recap) await recap.yearToDate();
              if(!info || !recap || info.textContent!=='Итоги готовы.') setText(status,info?.textContent || 'Статистика недоступна.');
            } else if(!result) setText(status,'Локальный модуль недоступен.');
          } catch {setText(status,'Не удалось открыть локальный модуль.');}
          finally {button.disabled=false;}
        };
      });
    }
    const status = $('ymc-update-status'), notes = $('ymc-update-notes'), toast = $('ymc-update-toast');
    let latest = '', dismissed, swipe;
    try { dismissed = localStorage.getItem(UPDATE_DISMISSED_KEY); } catch {}
    trigger.hidden = false;
    const dismiss = () => {
      if (latest) {
        dismissed = latest;
        try { localStorage.setItem(UPDATE_DISMISSED_KEY, latest); } catch {}
      }
      toast.hidden = true;
    };
    const showAvailable = (next, message) => {
      latest = next;
      trigger.toggleAttribute('data-available', Boolean(latest));
      setText(label, latest ? 'Обновления · v' + latest : 'Обновления');
      install.hidden = !latest;
      notes.hidden = !latest || !message;
      setText(notes, latest ? message || '' : '');
      toast.hidden = !latest || latest === dismissed || !card.hidden;
      if (!toast.hidden) setText($('ymc-update-toast-title'), 'Вышел Customizer ' + latest);
    };
    const checkUpdate = async () => {
      if (check.disabled) return;
      check.disabled = install.disabled = true;
      setText(status, 'Проверка обновлений…');
      try {
        const result = await discordBridge.checkUpdate();
        const next = result?.available && typeof result.version === 'string' && /^\d+\.\d+\.\d+$/.test(result.version)
          ? result.version : '';
        showAvailable(next, result?.notes);
        setText(status, result?.error || (next ? 'Доступна версия ' + next + '.' : 'Установлена актуальная версия.'));
      } catch {
        showAvailable('');
        setText(status, 'Не удалось проверить обновления.');
      } finally {
        check.disabled = install.disabled = false;
      }
    };
    trigger.addEventListener('click', () => {
      if (card.hidden && !toast.hidden) dismiss();
      setUpdateCard(card.hidden);
    });
    check.addEventListener('click', checkUpdate);
    install.addEventListener('click', async () => {
      if (!latest || install.disabled) return;
      dismiss();
      check.disabled = install.disabled = true;
      setText(status, 'Скачивание и проверка обновления…');
      try {
        const result = await discordBridge.installUpdate();
        if (result?.restarting) {
          setText(status, 'Перезапуск Яндекс Музыки…');
          return;
        }
        setText(status, result?.error || 'Не удалось установить обновление.');
      } catch {
        setText(status, 'Не удалось установить обновление.');
      }
      check.disabled = install.disabled = false;
    });
    $('ymc-update-toast-close').addEventListener('click', dismiss);
    $('ymc-update-toast-open').addEventListener('click', () => {
      dismiss();
      if (activeDialog !== 'editor') showDialog('editor', launcher);
      else closeGuide(false);
      setUpdateCard(true, true);
    });
    toast.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      dismiss();
    });
    toast.addEventListener('pointerdown', event => {
      if (event.button !== 0 || swipe || event.target.closest('button')) return;
      swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
      toast.setPointerCapture(event.pointerId);
    });
    toast.addEventListener('pointermove', event => {
      if (event.pointerId !== swipe?.id || reducedMotion()) return;
      const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y;
      if (Math.abs(dx) > Math.max(8, Math.abs(dy))) toast.style.translate = dx + 'px';
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      toast.addEventListener(event, e => {
        if (e.pointerId !== swipe?.id) return;
        const dx = Math.abs(e.clientX - swipe.x), dy = Math.abs(e.clientY - swipe.y);
        swipe = undefined;
        toast.style.removeProperty('translate');
        if (event === 'pointerup' && dx > Math.max(60, dy * 1.35)) dismiss();
      });
    }
    document.addEventListener('pointerdown', event => {
      if (!card.hidden && !event.composedPath().some(node => node === card || node === trigger || node === toast)) {
        setUpdateCard(false);
      }
    }, true);
    checkUpdate();
    setInterval(checkUpdate, 6 * 60 * 60 * 1000);
  }

  function showDialog(name, trigger) {
    if (name && homeDraft) { stopHomeEditor(); apply(); refresh(); syncControls(true); }
    if (name !== 'editor' && $('ymc-clear-pick') && !$('ymc-clear-pick').hidden) $('ymc-clear-pick').click();
    if (name !== 'editor') finishAppearancePreview();
    if (name !== 'editor') closeGuide(false);
    if (name !== 'editor' && compareNative) {
      compareNative = false;
      apply();
    }
    if (activeDialog === 'now' && name !== 'now') {
      stopSpectrum();
      seeking = false;
      seekPlayer = seekRange = null;
    }
    if (trigger) returnFocus = trigger;
    const resizeEditor = (activeDialog === 'editor') !== (name === 'editor');
    if (resizeEditor) editorBusyUntil=performance.now()+220;
    activeDialog = name;
    if (name !== 'editor') setUpdateCard(false);
    $('ymc-editor').hidden = name !== 'editor';
    document.documentElement.toggleAttribute('data-ymc-editor-open', name === 'editor');
    if (name === 'editor') syncEditorWidth();
    $('ymc-now').hidden = name !== 'now';
    if (name === 'editor') {
      $('ymc-guide-offer').hidden = guideWasSeen();
      const updated = upgradeSteps().length > 0;
      setText($('ymc-guide-offer-title'), updated ? 'Что изменилось в Customizer' : 'Знакомство с Customizer');
      setText($('ymc-guide-offer-text'), updated ? 'Покажем только изменения с v' + upgradeFrom + ' до v' + version + '.'
        : 'Пройдите все вкладки и посмотрите, где находятся настройки.');
      setText($('ymc-guide-start'), updated ? 'Посмотреть изменения' : 'Начать обучение');
    }
    launcher?.setAttribute('aria-expanded', String(Boolean(name)));
    // Let the dock resize paint first. Coalesce audio notifications from the
    // same skip without delaying the native controls or media events.
    clearTimeout(editorRefresh);
    if (resizeEditor && name !== 'now') {
      editorRefresh=setTimeout(()=>{editorRefresh=undefined;refresh();},80);
    } else {
      editorRefresh=undefined;
      refresh();
    }
    if (name) $(name === 'editor' ? 'ymc-close' : 'ymc-now-close').focus({preventScroll:true});
    else {
      (returnFocus?.getClientRects().length ? returnFocus : launcher)?.focus();
      returnFocus = null;
    }
  }

  function showTimeline(player, media) {
    const native = nativeRange(player);
    const min = native ? Number(native.min || 0) : 0;
    const max = native ? Number(native.max || 100) : media?.duration;
    const position = native ? native.valueAsNumber : media?.currentTime;
    const valid = Number.isFinite(max) && max > min && Number.isFinite(position);
    $('ymc-timeline').hidden = !valid;
    $('ymc-seek').hidden = !native;
    $('ymc-progress').hidden = Boolean(native);
    if (!valid || seeking) return;
    const percent = Math.min(1000, Math.max(0, Math.round(1000 * (position - min) / (max - min))));
    $('ymc-progress').value = percent;
    $('ymc-seek').value = percent;
    setText($('ymc-time'), timeLabel(Math.max(0, position - min)));
    setText($('ymc-duration'), timeLabel(max - min));
  }

  function refreshPlayer(player, track) {
    const now = $('ymc-now');
    now.dataset.design = theme.fullscreenDesign;
    now.toggleAttribute('data-playing',track.playing);
    if (theme.fullscreenDesign === 'disc' && track.cover) now.style.setProperty('--ymc-scene-art',cssUrl(track.cover));
    else now.style.removeProperty('--ymc-scene-art');
    setText($('ymc-now-track'), track.title || 'Трек пока не выбран');
    setText($('ymc-now-artist'), track.artist);
    const img = $('ymc-now-cover');
    if ((img.getAttribute('src') || '') !== track.cover) {
      if (track.cover) img.src = track.cover;
      else img.removeAttribute('src');
      img.hidden = !track.cover;
    }
    for (const control of shadow.querySelectorAll('[data-action]')) {
      const native = nativeButton(player, control.dataset.action);
      control.disabled = !native;
      if (control.dataset.action === 'toggle') setText(control, track.playing ? 'Пауза' : 'Играть');
      if (control.dataset.action === 'like') {
        const liked = native?.getAttribute('aria-pressed') === 'true';
        control.setAttribute('aria-pressed', String(liked));
        setText(control, liked ? '♥' : '♡');
      }
    }
    const media = currentMedia();
    showTimeline(player, media);
    if (overlaySpectrum && (!theme.visualizer || document.hidden)) stopSpectrum();
    $('ymc-spectrum-controls').hidden = !theme.visualizer;
    $('ymc-spectrum').hidden = !overlaySpectrum;
    const start = $('ymc-spectrum-start');
    const canCapture = Boolean(media && !media.paused && (media.captureStream || playerAudioNodes.has(media)) && window.AudioContext);
    start.disabled = !canCapture && !overlaySpectrum;
    if (overlaySpectrum) setText(start, 'Выключить визуализатор');
    else if (!canCapture) setText(start, 'Аудиопоток пока недоступен');
    else setText(start, 'Запустить визуализатор');
  }

  function restorePresentation() {
    const { documentElement: root, head, body } = document;
    if (!head || !body) return;
    const remount = host.parentNode !== body;
    const missingFilter = waveFilter.parentNode !== body;
    const missingSheets = baseStyle.parentNode !== head || customStyle.parentNode !== head ||
      nativeStyle.parentNode !== head || addonStyles.some(sheet => sheet.parentNode !== head);
    const editor = activeDialog === 'editor';
    const missingState = root.getAttribute('data-ymc-active') !== (isStyled() ? 'yes' : 'no') ||
      root.hasAttribute('data-ymc-editor-open') !== editor ||
      editor && !root.style.getPropertyValue('--ymc-dock') ||
      lastPaint.length && !root.style.getPropertyValue(paintNames[0]);
    if (!remount && !missingFilter && !missingSheets && !missingState) return;

    // The client's React root may replace the startup markup after the preload has run.
    if (missingSheets) head.append(baseStyle, ...addonStyles, customStyle, nativeStyle);
    if (missingFilter) body.append(waveFilter);
    if (remount) {
      body.append(host);
      const notes = $('ymc-whats-new');
      if (notes.open && !notes.matches(':modal')) {
        notes.close();
        notes.showModal();
      }
    }
    root.toggleAttribute('data-ymc-editor-open', editor);
    syncEditorWidth();
    apply();
  }

  // TTML uses seconds and colon-separated clock times for individual vocal cues.
  function lyricSeconds(value) {
    if (/^\d+(?:\.\d+)?ms$/.test(value)) return parseFloat(value)/1000;
    if (!value || !/^(?:\d+:){0,2}\d+(?:\.\d+)?s?$/.test(value)) return NaN;
    return value.replace(/s$/, '').split(':').reduce((seconds, part) => seconds * 60 + Number(part), 0);
  }
  const lyricKey = value => String(value || '').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu, '');
  const lyricRomanLetters={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'zh',з:'z',и:'i',й:'y',
    к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'kh',ц:'ts',ч:'ch',ш:'sh',
    щ:'shch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
  const romanizeLyricArtist=value=>value.replace(/[а-яё]/gi,letter=>lyricRomanLetters[letter.toLowerCase()]);

  async function getLyricsResponse(url,signal) {
    const response=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if (!response.ok) throw Error('Текст недоступен');
    return response;
  }
  async function fetchRedLyrics(track, signal) {
    const search=async query=>{
      const response=await getLyricsResponse('https://lrc.red/search.json?q='+encodeURIComponent(query),signal);
      const data=await response.json();
      return Array.isArray(data.hits) ? data.hits : [];
    };
    const artist=lyricKey(romanizeLyricArtist(track.artist));
    const title=lyricKey(track.title);
    const select=hits=>hits.filter(hit=>/^[A-Z0-9]{12}$/i.test(hit.isrc) && typeof hit.artist==='string' &&
      lyricKey(hit.title)===title && lyricKey(romanizeLyricArtist(hit.artist))===artist &&
      (!track.duration || !hit.duration || Math.abs(hit.duration-track.duration)<6))
      .sort((a,b)=>Math.abs((a.duration || track.duration)-track.duration)-Math.abs((b.duration || track.duration)-track.duration));
    let hits=select(await search(track.title+' '+track.artist));
    if (!hits.length && !signal.aborted) {
      // The title can remain Cyrillic when the distributor lists the artist
      // in Latin characters. The search index may only find each separately.
      const romanized=romanizeLyricArtist(track.artist);
      const queries=[...new Set([romanized,track.title])];
      const results=await Promise.allSettled(queries.map(search));
      hits=select(results.flatMap(result=>result.status==='fulfilled' ? result.value : []));
    }
    const isrcs=[...new Set(hits.map(hit=>hit.isrc))].slice(0,3);
    const captions=isrcs.map(async isrc=>{
      try { return parseLyricTtml(await (await getLyricsResponse('https://lrc.red/s/'+isrc+'.ttml',signal)).text()); }
      catch { return []; }
    });
    let fallback=[];
    for (const candidate of captions) {
      const lines=await candidate;
      if (hasLyricWordTiming(lines)) return lines;
      if (!fallback.length) fallback=lines;
    }
    return fallback;
  }
  function parseLyricTtml(raw) {
    if (raw.length>2_000_000) return [];
    const xml = new DOMParser().parseFromString(raw, 'application/xml');
    return Array.from(xml.getElementsByTagNameNS('*','p'), line => {
      const alternate = node => {
        for (;node && node!==line;node=node.parentElement) {
          const role=node.getAttributeNS('http://www.w3.org/ns/ttml#metadata','role') || node.getAttribute('ttm:role');
          if (role==='x-bg' || role==='x-translation') return true;
        }
        return false;
      };
      const words = Array.from(line.getElementsByTagNameNS('*','span'))
        .filter(span=>span.hasAttribute('begin') && !span.querySelector('[begin]') && !alternate(span))
        .map(span=>({key:lyricKey(span.textContent),start:lyricSeconds(span.getAttribute('begin')),end:lyricSeconds(span.getAttribute('end'))}))
        .filter(word=>word.key && Number.isFinite(word.start));
      const walker=xml.createTreeWalker(line,NodeFilter.SHOW_TEXT);
      const tokens=[];
      for (let node=walker.nextNode();node;node=walker.nextNode()) {
        if (!alternate(node.parentElement)) tokens.push(node.textContent);
      }
      const text=tokens.join('').replace(/\s+/gu,' ').trim();
      const start=lyricSeconds(line.getAttribute('begin')), end=lyricSeconds(line.getAttribute('end'));
      return {text,key:words.map(word=>word.key).join('') || lyricKey(text),words,
        start:Number.isFinite(start)?start:words[0]?.start,end:Number.isFinite(end)?end:words.at(-1)?.end};
    }).filter(row=>row.key && Number.isFinite(row.start)).slice(0,2000);
  }
  function parseLyricLrc(raw) {
    if (raw.length>2_000_000) return [];
    const rows=[];
    const shift=Number(/^\s*\[offset\s*:\s*([+-]?\d+)\s*\]/im.exec(raw)?.[1] || 0)/1000;
    for (const line of raw.split(/\r?\n/)) {
      const match=/^\s*((?:\[\d+:\d+(?:\.\d+)?\])+)(.*)$/.exec(line);
      if (!match) continue;
      const text=match[2].replace(/<\d+:\d+(?:\.\d+)?>/g,'').trim();
      const key=lyricKey(text);
      if (!key) continue;
      const cues=[...match[2].matchAll(/<(\d+:\d+(?:\.\d+)?)>([^<]*)/g)];
      const words=cues.map((cue,index)=>({key:lyricKey(cue[2]),start:Math.max(0,lyricSeconds(cue[1])-shift),
        end:cues[index+1] ? Math.max(0,lyricSeconds(cues[index+1][1])-shift) : NaN})).filter(word=>word.key);
      const lastCue=cues.at(-1);
      const end=lastCue && !lastCue[2].trim() ? Math.max(0,lyricSeconds(lastCue[1])-shift) : NaN;
      for (const [,time] of match[1].matchAll(/\[([^\]]+)\]/g)) {
        rows.push({text,key,words,start:Math.max(0,lyricSeconds(time)-shift),end});
        if (rows.length>=2000) return rows.sort((a,b)=>a.start-b.start);
      }
    }
    return rows.sort((a,b)=>a.start-b.start);
  }
  async function fetchPlusLyrics(track,signal) {
    const query=new URLSearchParams({title:track.title,artist:track.artist});
    if (track.album) query.set('album',track.album);
    if (track.duration>0) query.set('duration',track.duration);
    const response=await getLyricsResponse('https://lyricsplus.prjktla.my.id/v1/ttml/get?'+query,signal);
    return parseLyricTtml(await response.text());
  }
  async function fetchLrclibLyrics(track,signal) {
    const query=new URLSearchParams({track_name:track.title,artist_name:track.artist});
    if (track.album) query.set('album_name',track.album);
    if (track.duration>0) query.set('duration',Math.round(track.duration));
    let response=await fetch('https://lrclib.net/api/get?'+query,{signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if (response.status===404 && query.has('album_name')) {
      query.delete('album_name');
      response=await getLyricsResponse('https://lrclib.net/api/get?'+query,signal);
    }
    if (!response.ok) return [];
    const result=await response.json();
    if (result.instrumental) return [];
    const synced=parseLyricLrc(typeof result.syncedLyrics==='string' ? result.syncedLyrics : '');
    return synced.length ? synced : parsePlainLyrics(typeof result.plainLyrics==='string' ? result.plainLyrics : '');
  }
  const parsePlainLyrics=raw=>raw.slice(0,200_000).split(/\r?\n/).filter(meaningfulLyric)
    .slice(0,2000).map(text=>({text,key:lyricKey(text),words:[],start:NaN,end:NaN}));
  let mornyeSetup;
  const mornyeBridge=()=>window.ymcMac?.lookupMornye ? window.ymcMac : window.ymMods;
  function showMornyeStatus(status) {
    const button=$('ymc-mornye-save');
    button.disabled=Boolean(status?.ready || status?.installing || !status?.available);
    setText(button,status?.ready ? 'Mornye подключён' : status?.installing ? 'Устанавливаю Mornye…' : 'Подключить Mornye');
    setText($('ymc-mornye-status'),status?.error || (status?.ready ? 'Mornye запустится при поиске текста.' :
      status?.installing ? 'Загружается модуль. Текст из других источников доступен.' :
      status?.available ? 'Модуль устанавливается один раз из Customizer.' : 'Обнови установку Customizer для подключения модуля.'));
  }
  function installMornye() {
    const bridge=mornyeBridge();
    if (!bridge?.installMornye) {
      showMornyeStatus(null);
      return Promise.resolve(null);
    }
    if (!mornyeSetup) {
      showMornyeStatus({available:true,installing:true});
      mornyeSetup=bridge.installMornye().catch(()=>({error:'Не удалось запустить установку Mornye.'}))
        .then(result=>{
          showMornyeStatus({available:true,...result});
          if (result?.ready) {
            for (const results of lyricResultCache.values()) {
              if (results.get('mornye')?.lines.length===0) results.delete('mornye');
            }
            lyricPlan='';
            refresh(false);
          }
          return result;
        }).finally(()=>{mornyeSetup=null;});
    }
    return mornyeSetup;
  }
  async function fetchMornyeLyrics(track,signal) {
    const key=timedLyricKey(track);
    const saved=await localStorageRequest('lyrics','readonly',store=>store.get(key)).catch(()=>null);
    if (saved?.length) return saved;
    if (signal.aborted || !track.title || !track.artist) return [];
    const result=await mornyeBridge()?.lookupMornye?.({
      title:track.title,artist:track.artist,album:track.album,duration:track.duration
    });
    if (result?.error) throw Error(result.error);
    const lyrics=result?.lyrics;
    if (typeof lyrics!=='string' || !lyrics.trim() || lyrics.length>1_000_000) return [];
    const synced=parseLyricLrc(lyrics);
    const lines=synced.length ? synced : parsePlainLyrics(lyrics);
    if (lines.length && !signal.aborted) {
      await localStorageRequest('lyrics','readwrite',store=>store.put(lines,key)).catch(()=>{});
    }
    return lines;
  }
  const importedLyricKey=key=>'file:'+key;
  const fetchImportedLyrics=track=>localStorageRequest('lyrics','readonly',store=>
    store.get(importedLyricKey(timedLyricKey(track)))).catch(()=>[]);
  const lyricSourceName=id=>id==='replacement' ? 'F_ckCensor' : id==='file' ? 'Из файла' : lyricSourceNames[id];
  const lyricOrigin=id=>id==='file' ? 'Текст из файла' : id==='yandex' ? 'Текст Яндекс Музыки' :
    'Текст '+(lyricSourceName(id) || 'внешнего источника');

  // Durations are relative vocal units, converted to seconds for each phrase.
  const shortLyricWords=new Set(('в во с со к ко из за на по под от до у о об и а но да не бы же ли что '+
    'a an the to of for in on at as by and or but is was with that de la el le les en et un une').split(' '));
  const lyricWordSegmenter=new Intl.Segmenter(undefined,{granularity:'word'});
  function lyricTokens(text) {
    if (!/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u.test(text)) {
      return text.match(/\s+|\S+/gu) || [];
    }
    return Array.from(lyricWordSegmenter.segment(text),part=>part.segment);
  }
  function spokenWeight(word) {
    if (!word) return 0;
    // Prefer script-specific units when a space-delimited token can contain
    // many syllables. Keep timing keys untouched for provider matching.
    const blocks=word.match(/[\p{Script=Hangul}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu);
    if (blocks) return .58+.42*blocks.length;
    const vowels=word.replace(/й/g,'j').normalize('NFD').replace(/\p{M}/gu,'').match(/[аеёиоуыэюяіїєәөүұіαεηιουω]|[aeiouyæœ]+/gu);
    let syllables=vowels?.length || 0;
    if (syllables>1 && /^[a-z]+[^aeiouyl]e$/.test(word)) syllables--;
    const length=[...word].length;
    if (!syllables && !/[a-zа-я]/u.test(word)) syllables=Math.ceil(length/2);
    return .58+.42*Math.max(1,syllables)+.065*Math.min(8,length-1);
  }
  function lineRhythm(row) {
    if (row.rhythm) return row.rhythm;
    const tokens=lyricTokens(row.text);
    const words=[];
    let units=0;
    for (const token of tokens) {
      if (!token.trim()) continue;
      const key=lyricKey(token);
      if (!key) {
        if (words.length) words.at(-1).token+=token;
        continue;
      }
      const weight=spokenWeight(key);
      words.push({key,token,weight});
      units+=weight;
    }
    return row.rhythm={tokens,words,units};
  }

  // Ignore outlying instrumental gaps and follow local changes in vocal pace.
  function nearbyLyricPace(rows,index) {
    const samples=[];
    for (let i=Math.max(0,index-4);i<=Math.min(rows.length-1,index+4);i++) {
      const row=rows[i];
      if (i===index || !Number.isFinite(row.start)) continue;
      const {units,words}=lineRhythm(row);
      if (words.length<3) continue;
      const duration=(row.end>row.start ? row.end : rows[i+1]?.start)-row.start;
      const pace=duration/units;
      if (pace>=.08 && pace<=.9) samples.push(pace);
    }
    samples.sort((a,b)=>a-b);
    return samples.length ? samples[Math.floor((samples.length-1)/2)] : .34;
  }

  // Stress is unknown in line-only lyrics. Score phrase boundaries by position,
  // punctuation and syllable shape, without a list of words that can be held.
  function lyricBreakWeight(words,index,drawnOut,punctuation) {
    if (index===words.length-1) return 0;
    const {key,weight}=words[index];
    if (drawnOut || punctuation===.65) return 1;
    if (words.length<5 || index===0 || index===words.length-2) return 0;
    const middle=1-Math.abs(2*(index+1)/words.length-1);
    if (punctuation) return .68*middle;
    if (weight>1.4 || key===words[index-1].key || key===words[index+1].key) return 0;
    // A balanced phrase is weak evidence on its own. Prefer an open vowel
    // or a written break over an arbitrary word near the middle.
    return middle>=.8 ? middle*(/[aeiouyаеёиоуыэюя]$/iu.test(key) ? .86 : .3) : 0;
  }

  // Look for a common metre, not identical words. Use the local median
  // rather than stretching an opening when the line ends with a longer rest.
  function lyricOpening(rows,index,span,rhythm) {
    const {words,units}=rhythm;
    if (rows[index].anchors?.has(1)) return rows[index].anchors.get(1);
    if (!Number.isFinite(span) || span<3 || words.length<4) return 0;
    const measured=[], lengths=[span], distinct=new Set([rows[index].text]);
    for (let i=Math.max(0,index-5);i<=Math.min(rows.length-1,index+5);i++) {
      if (i===index) continue;
      const row=rows[i];
      const length=(row.end>row.start ? row.end : rows[i+1]?.start)-row.start;
      if (!(Math.abs(span-length)<Math.max(span,length)*.18)) continue;
      const peer=lineRhythm(row);
      if (Math.abs(peer.units-units)>Math.max(units,peer.units)*.24) continue;
      const offset=row.anchors?.get(1);
      if (offset) {
        const match=measured.find(other=>Math.abs(other-offset)<.2);
        if (match) return (match+offset)/2;
        measured.push(offset);
      }
      if (Math.abs(i-index)<=3 && !distinct.has(row.text)) {
        distinct.add(row.text);
        lengths.push(length);
      }
    }
    const first=words[0];
    if (words[1].key===first.key || span>8) return 0;
    const marked=/[,，…~—–]|\.{2,}/u.test(first.token);
    const verse=lengths.length>=4 && span>=4 && words.length>=8;
    const openSyllable=first.weight<1.2 && /[aeiouyаеёиоуыэюя]$/iu.test(first.key);
    if (!marked && !openSyllable && !verse) return 0;
    lengths.sort((a,b)=>a-b);
    return Math.min(1.95,(verse ? lengths[Math.floor(lengths.length/2)] : span)*.3);
  }

  // Share timing only while this recording is active. No listening history,
  // audio, lyrics or rhythm fingerprints are persisted by the predictor.
  const rhythmMemory=new Map();
  let rhythmTrack;
  function resetLyricAnalysis() {
    rhythmMemory.clear();
    if (spectrumInput) spectrumInput.lyricGrid=undefined;
    rhythmTrack=undefined;
    stopLyricPreview();
  }
  function restoreLyricRhythm(rows,trackKey) {
    if (!trackKey) return;
    if (rhythmTrack!==trackKey) {
      rhythmMemory.clear();
      rhythmTrack=trackKey;
    }
    for (const [index,row] of rows.entries()) {
      const span=rows[index+1]?.start-row.start;
      if (!(span>.25 && span<90) || !row.text) continue;
      row.rhythmTrack=trackKey;
      row.rhythmId=row.text.trim().toLowerCase();
      row.span=span;
    }
  }
  function readLyricRhythm(row,count) {
    if (row.rhythmTrack!==rhythmTrack) return;
    const record=rhythmMemory.get(row.rhythmId);
    if (!record || row.learned===record || row.measured || !Number.isFinite(record.span) ||
        Math.abs(row.span-record.span)>Math.min(.4,row.span*.08)) return;
    row.learned=record;
    const scale=row.span/record.span;
    if (Number.isFinite(record.end) && record.end>.3 && record.end<record.span) row.vocalEnd=record.end*scale;
    if (Array.isArray(record.anchors)) {
      for (const pair of record.anchors) {
        if (!Array.isArray(pair)) continue;
        const [index,at]=pair;
        if (Number.isInteger(index) && index>0 && index<count && Number.isFinite(at) && at>0 && at<record.span) {
          row.anchors??=new Map();
          row.anchors.set(index,at*scale);
        }
      }
    }
    row.revision=(row.revision || 0)+1;
  }
  function rememberLyricRhythm(row) {
    if (row.rhythmId===undefined || row.rhythmTrack!==rhythmTrack) return;
    row.measured=true;
    rhythmMemory.delete(row.rhythmId);
    rhythmMemory.set(row.rhythmId,{span:row.span,end:row.vocalEnd,anchors:row.anchors && [...row.anchors].slice(0,32)});
    if (rhythmMemory.size>384) rhythmMemory.delete(rhythmMemory.keys().next().value);
  }

  function predictLyricWords(rows,index,start,captionEnd) {
    const row=rows[index];
    const rhythm=lineRhythm(row);
    const {words,units}=rhythm;
    if (!words.length) return [];
    readLyricRhythm(row,words.length);
    const next=rows[index+1]?.start;
    const limit=Math.min(captionEnd>start ? captionEnd : Infinity,next>start ? next : Infinity);
    const gap=limit-start;
    const opening=lyricOpening(rows,index,gap,rhythm);
    if (row.prediction?.start===start && row.prediction.limit===limit && row.prediction.opening===opening &&
        row.prediction.revision===row.revision) return row.prediction.times;
    const pace=nearbyLyricPace(rows,index);
    const typical=Math.max(.65,units*pace);
    // A slow verse can follow several very fast lines. Do not equate the
    // median pace of those lines with the end of the current vocal.
    const explicitEnd=Number.isFinite(captionEnd) && captionEnd>start;
    const breath=explicitEnd ? 0 : Math.min(.38,gap*.085);
    let duration=Number.isFinite(gap) ? gap-breath : typical;
    const includesGap=!explicitEnd || gap>Math.max(7,typical*3.4) || Math.abs(captionEnd-next)<.05;
    if (includesGap && Number.isFinite(gap) && gap>3 && gap>typical*1.6 && gap-typical>1.5) {
      const sparse=Math.min(1,Math.max(0,(gap/units-1)*3));
      const floor=Math.min(gap*(.53+.14*sparse),typical*2.7);
      duration=Math.min(duration,Math.max(floor,Math.sqrt(typical*gap)),Math.max(1.8,typical*3));
      if (words.length<=2 && gap-typical>=lyricPauseMin) duration=Math.min(duration,Math.max(1.5,typical*1.6));
    }
    if (row.vocalEnd>0 && row.vocalEnd<=gap) duration=row.vocalEnd;
    const stretch=Math.max(0,Math.min(1,(duration/typical-.82)/.95));
    const shortCaption=explicitEnd && words.length<=3;
    let total=0, breakIndex=-1, strength=0;
    const beats=words.map(({token,key,weight},i)=>{
      const last=i===words.length-1;
      const punctuation=/[.!?…;:。！？]|[—–]$/u.test(token) ? .65 : /[,，、]/u.test(token) ? .35 : 0;
      const drawnOut=/([аеёиоуыэюяaeiou])\1{2,}/iu.test(key) || /[~…]|([аеёиоуыэюяaeiou])(?:-\1)+/iu.test(token);
      const weak=shortLyricWords.has(key) && !last && !punctuation;
      const score=lyricBreakWeight(words,i,drawnOut,punctuation);
      if (score>strength) { strength=score; breakIndex=i; }
      let sung=weight*(weak ? .67 : 1);
      if (drawnOut) sung+=1.2+stretch;
      if (last) sung+=shortCaption ? .25+stretch*.4 : .45+stretch*.85;
      else if (punctuation) sung+=.8+stretch*.7;
      if (i===0 && !weak && words.length>2 && (shortCaption || opening || drawnOut)) sung+=stretch*1.1;
      const rest=last ? 0 : punctuation;
      total+=sung+rest;
      return {sung,rest};
    });
    // Keep fast passages moving. With spare time, split the extra beat into
    // a sustained vowel and a rest where the following word stays unlit.
    const room=Math.max(0,duration-units*.2);
    const extra=Math.max(0,duration-typical);
    // A word's spelling alone is weak evidence for a long mid-line rest.
    const confidence=strength===1 ? 1 : opening ? 0 : strength*Math.min(1,Math.max(.35,(duration/units-.25)*10));
    const reserve=confidence*Math.min(room*.55,duration*.32,pace*2.6+extra*.65);
    const seconds=(duration-reserve)/total;
    let cursor=start;
    const times=beats.map(({sung,rest},i)=>{
      const from=cursor;
      const held=i===breakIndex ? reserve : 0;
      const to=i===beats.length-1 ? start+duration : from+sung*seconds+held*.56;
      cursor=to+rest*seconds+held*.44;
      return {from,to};
    });
    if (opening && times.length>1 && (opening<=duration*.42 || row.anchors?.has(1))) {
      const target=Math.min(opening,duration*.43,duration-(units-words[0].weight)*.205);
      const original=times[1].from-start;
      if (target>original+.12) {
        const scale=(duration-target)/(duration-original);
        times[0].to=start+target*.58;
        for (let i=1;i<times.length;i++) {
          times[i].from=start+duration-(start+duration-times[i].from)*scale;
          times[i].to=start+duration-(start+duration-times[i].to)*scale;
        }
      }
    }
    if (row.anchors) applyLyricAnchors(times,row.anchors,start);
    row.prediction={start,limit,times,opening,revision:row.revision};
    return times;
  }

  // Fit each section between observed attacks independently. Ignore stale
  // or inconsistent observations rather than reversing a word on replay.
  function applyLyricAnchors(times,anchors,start) {
    let first=0, left=start;
    const end=times.at(-1).to;
    for (let i=1;i<=times.length;i++) {
      if (i<times.length && !anchors.has(i)) continue;
      const right=i===times.length ? end : start+anchors.get(i);
      if (right<=left || right>end-(times.length-i)*.06) continue;
      const base=times[first].from;
      const scale=(right-left)/((times[i]?.from ?? end)-base);
      for (let j=first;j<i;j++) {
        const word=times[j];
        word.from=left+(word.from-base)*scale;
        word.to=Math.min(right,left+(word.to-base)*scale);
      }
      first=i;
      left=right;
    }
    times.at(-1).to=end;
  }

  // The six peaks describe a changing spectral envelope, not phonemes.
  // Require changes across both lower and upper bands relative to the bass.
  const lyricBands=[280,460,730,1100,1650,2450,3600];
  function lyricBandPeak(input,low,high) {
    const bins=input.bins;
    const scale=2*bins.length/input.analyser.context.sampleRate;
    const end=Math.min(bins.length,Math.ceil(high*scale));
    let peak=-100;
    for (let i=Math.ceil(low*scale);i<end;i++) if (bins[i]>peak) peak=bins[i];
    return peak;
  }
  // Only a local, readable Blob has PCM available ahead of playback.
  // TimeRanges, streaming MediaSource URLs and remote URLs are not audio files.
  let lyricPreview;
  function stopLyricPreview() {
    lyricPreview?.controller.abort();
    lyricPreview?.worker?.terminate();
    lyricPreview=undefined;
  }

  // Runs in a worker on 8 kHz mono samples. Find sustained periodic attacks
  // after a rise in midrange energy. Ignore isolated hits and long steady beds.
  function scanLyricAudio(samples) {
    const attacks=[];
    let level=0,previous=0,voice=0,candidate,frames=0;
    for (let base=0;base+320<=samples.length;base+=160) {
      let energy=0;
      for (let i=base+1;i<base+320;i++) {
        const d=samples[i]-samples[i-1];
        energy+=d*d;
      }
      const time=base/8000;
      if (time>.08 && energy>.002 && energy>level*3 && energy>previous*1.6) {
        candidate=time;
        frames=0;
      }
      level+=.14*(energy-level);
      previous=energy;
      if (candidate===undefined || time-candidate>.12) continue;
      let periodic=false;
      if (energy>.002) {
        for (let lag=19;lag<=88;lag++) {
          let cross=0,a=0,b=0;
          for (let i=base+lag+1;i<base+320;i+=2) {
            const x=samples[i]-samples[i-1],y=samples[i-lag]-samples[i-lag-1];
            a+=x*x;
            b+=y*y;
            cross+=x*y;
          }
          if (cross>0 && cross*cross>.42*a*b) { periodic=true; break; }
        }
      }
      frames=periodic ? frames+1 : 0;
      if (frames>=3 && candidate-voice>.14) {
        attacks.push(candidate);
        voice=candidate;
        candidate=undefined;
      }
    }
    return attacks;
  }

  async function prepareLyricPreview(media) {
    const url=media?.currentSrc;
    if (lyricPreview && lyricPreview.url!==url) stopLyricPreview();
    if (lyricPreview || !url?.startsWith('blob:') || !(media.duration>0 && media.duration<=300) ||
        typeof OfflineAudioContext==='undefined' || typeof Worker==='undefined') return;
    const job=lyricPreview={url,controller:new AbortController()};
    try {
      const file=await fetch(url,{signal:job.controller.signal,credentials:'omit'});
      const size=Number(file.headers.get('content-length'));
      if (!file.ok || !(size>0 && size<=12*1024*1024) || !file.headers.get('content-type')?.startsWith('audio/')) return;
      const bytes=await file.arrayBuffer();
      if (job!==lyricPreview) return;
      const buffer=await new OfflineAudioContext(1,1,8000).decodeAudioData(bytes);
      if (job!==lyricPreview || buffer.sampleRate!==8000 || buffer.numberOfChannels>2 ||
          Math.abs(buffer.duration-media.duration)>.35) return;
      const code=scanLyricAudio.toString()+';onmessage=e=>postMessage(scanLyricAudio(e.data))';
      const src=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
      try { job.worker=new Worker(src); } finally { URL.revokeObjectURL(src); }
      const mono=buffer.getChannelData(0).slice();
      if (buffer.numberOfChannels===2) {
        const right=buffer.getChannelData(1);
        for (let i=0;i<mono.length;i++) mono[i]=(mono[i]+right[i])*.5;
      }
      job.worker.onmessage=event=>{
        if (job===lyricPreview) job.attacks=event.data;
        job.worker.terminate();
      };
      job.worker.onerror=()=>job.worker.terminate();
      job.worker.postMessage(mono,[mono.buffer]);
    } catch { job.worker?.terminate(); } // MediaSource, unsupported codec or CSP.
  }

  function previewLyricWords(times,row,attacks,offset) {
    if (!attacks?.length || times.length<2) return times;
    const start=times[0].from, anchors=new Map(row.anchors);
    let cursor=0;
    for (let i=1;i<times.length;i++) {
      const target=times[i].from-offset;
      if (anchors.has(i) || times[i].from-start>10) continue;
      while (cursor<attacks.length && attacks[cursor]<target-.145) cursor++;
      const at=attacks[cursor]+offset;
      // Dense passages have many valid syllable attacks per word. Avoid
      // applying them to every token or stretching a whole phrase to fit.
      if (Math.abs(at-times[i].from)<=.145 && times[i].from-times[i-1].from>.38 &&
          at-times[i-1].from>.16 && times[i].to-at>.1) {
        anchors.set(i,at-start);
        cursor++;
      }
    }
    if (anchors.size===(row.anchors?.size || 0)) return times;
    const adjusted=times.map(word=>({...word}));
    for (const [i,at] of anchors) {
      if (row.anchors?.has(i)) continue;
      const previous=adjusted[i-1], current=adjusted[i];
      const gap=current.from-previous.to;
      const target=start+at;
      if (target-gap<=previous.from+.08) continue;
      previous.to=target-gap;
      current.from=target;
    }
    return adjusted;
  }

  // A beat is a weak prior only. Require four consistent bass attacks and
  // discard the grid on a seek, a long gap or an inconsistent interval.
  function lyricPulse(grid,time,bass) {
    if (!(time>=grid.time && time-grid.time<.4)) {
      grid.floor=bass;
      grid.count=0;
      grid.last=grid.period=undefined;
    }
    grid.time=time;
    const hit=bass-grid.floor>=7 && bass>-68;
    grid.floor+=.16*(bass-grid.floor);
    if (!hit || grid.hit || time-grid.last<.27) { grid.hit=hit; return; }
    grid.hit=true;
    const delta=time-grid.last;
    if (delta>=.3 && delta<=1) {
      if (Math.abs(delta-grid.period)<.055) {
        grid.period=grid.period*.7+delta*.3;
        grid.count++;
      } else {
        grid.period=delta;
        grid.count=1;
      }
    } else grid.count=0;
    grid.last=time;
  }

  // Check regularly spaced narrow peaks instead of treating raw loudness
  // as singing. This is a voicing hint, not an instrument separator.
  function lyricHarmonics(input) {
    const {bins}=input, scale=2*bins.length/input.analyser.context.sampleRate;
    for (let f=Math.ceil(90*scale);f<=420*scale;f++) {
      if (!(bins[f]>-68 && bins[f]>bins[f-1] && bins[f]>=bins[f+1])) continue;
      let hits=0;
      for (let k=2;k<=5;k++) {
        const i=k*f;
        const peak=Math.max(bins[i-1],bins[i],bins[i+1]);
        if (peak>-73 && peak>Math.max(bins[i-3],bins[i+3])+5 && ++hits>=2) return true;
      }
    }
    return false;
  }

  function lyricAttack(state,input,time,bass,rising,falling) {
    const grid=input.lyricGrid??={};
    lyricPulse(grid,time,bass);
    const hiss=lyricBandPeak(input,3800,8500);
    const steadyBass=Math.abs(bass-state.low)<5;
    const noise=steadyBass && hiss>-65 && hiss-state.hiss>9;
    state.hiss=hiss;
    if (noise) state.consonant=time;
    const voiced=lyricHarmonics(input);
    // A change across several bands must be followed by voiced sound.
    if (state.candidate && time-state.candidate.at>.12) state.candidate=null;
    if (state.candidate && voiced && steadyBass && time-state.candidate.at>=.028) {
      state.articulation=state.candidate;
      state.candidate=null;
    } else if (steadyBass && !state.candidate && rising>=2 && (falling || time-state.consonant<.12)) {
      state.candidate={at:time,hiss:time-state.consonant<.12};
    }
  }

  function lyricAccentOnset(state,grid,boundary,time,word) {
    const attack=state.articulation;
    if (!attack || time-attack.at>.115 || attack.at>boundary || !word) return;
    // Consonant spelling is optional evidence only. Unrecognised scripts
    // use exactly the same acoustic path, without transliteration.
    const likelyHiss=attack.hiss && /^[сзшщжфхцчszšžśşfxçßσςφشسصف]/u.test(word.key);
    const period=grid?.period;
    const beat=grid?.count>=3 && time-grid.last<period*1.6 &&
      Math.abs(attack.at-grid.last-Math.round((attack.at-grid.last)/period)*period)<.05;
    const radius=likelyHiss || beat ? .16 : .095;
    if (boundary-attack.at<=radius) return attack.at;
  }

  function lyricMidDip(state,input,time) {
    if (time-state.sampleAt<.03) return state.dip;
    state.sampleAt=time;
    const low=lyricBandPeak(input,55,230);
    if (!state.levels) {
      state.levels=new Float32Array(6);
      state.floor=new Float32Array(6);
      state.peaks=new Float32Array(6);
      state.low=low;
      state.since=time;
    }
    const {levels,floor,peaks}=state;
    let down=0, up=0, lower=false, upper=false, stable=0, loudest=-100, weakest=0;
    let rising=0, falling=0;
    for (let i=0;i<levels.length;i++) {
      const peak=peaks[i]=lyricBandPeak(input,lyricBands[i],lyricBands[i+1]);
      if (time===state.since) levels[i]=peak;
      const drop=levels[i]-peak;
      if (peak>-70 && drop<=-6) rising++;
      if (levels[i]>-70 && drop>=5) falling++;
      if (peak>-76 && Math.abs(drop)<3) stable++;
      loudest=Math.max(loudest,peak);
      weakest=Math.min(weakest,peak);
      if (levels[i]>-78 && drop>=7 && drop-(state.low-low)>5) {
        down++;
        if (i<3) lower=true;
        else upper=true;
      }
      if (state.quietAt!==undefined && peak-floor[i]>=6 && drop<5) up++;
    }
    lyricAttack(state,input,time,low,rising,falling);
    // A stable, non-flat envelope can bridge the last fraction of a vowel
    // until the dip is measurable. Never extend a steady background indefinitely.
    state.sustained=stable>=5 && loudest-weakest>=10 && time-state.since>=.15;
    // Continuous singing may have no dip at all. A sustained change in
    // spectral shape is evidence against an assumed long opening rest.
    if (rising>=2 && falling>=2 && Math.abs(state.low-low)<5 && state.quietAt===undefined) {
      state.changeAt??=time;
      if (time-state.changeAt>=.055) state.change=state.changeAt;
    } else state.changeAt=undefined;
    if (low>-75 && lower && upper && down>=4) {
      if (state.quietAt===undefined) {
        state.quietAt=time;
        floor.set(peaks);
      }
      state.attack=undefined;
      state.dip=time-state.since>=.23 && time-state.quietAt>=.105;
      return state.dip;
    }
    if (state.dip && up>=3) {
      // Reject a single transient. Date a confirmed attack to its first frame.
      state.attack??=time;
      if (time-state.attack<.025) return true;
      if (state.attack-state.quietAt>=.2) state.onset=state.attack;
    }
    state.low+=.1*(low-state.low);
    for (let i=0;i<levels.length;i++) levels[i]+=.1*(peaks[i]-levels[i]);
    state.quietAt=state.attack=undefined;
    state.dip=false;
    return state.dip;
  }

  // A falling vocal envelope across multiple bands, with accompaniment
  // still present, is stronger evidence than a single quiet frame. Operate
  // on the last word only, never on a provider's word-level cues.
  function observeLyricTail(state,times,time,input,row,following,at) {
    const last=times.at(-1), start=times[0].from, duration=last.to-start;
    if (state.finishedAt!=null) return Math.max(at,last.to);
    if (!input || time<start || !(duration>.6 && following-last.to>.3)) return at;
    const tail=state.tail??={levels:new Float32Array(6),sample:-Infinity,since:time};
    if (time-tail.sample>=.03) {
      tail.sample=time;
      const bass=lyricBandPeak(input,55,230);
      let faded=0,low=0,high=0,voiced=0,min=0,max=-100;
      const bassDrop=(tail.bass??bass)-bass;
      // Match the envelope decay below so global volume fades cancel out.
      tail.bass=bass+bassDrop*(bassDrop>0 ? .986 : .72);
      for (let i=0;i<6;i++) {
        const peak=state.sampleAt===time ? state.peaks[i] : lyricBandPeak(input,lyricBands[i],lyricBands[i+1]);
        const level=tail.levels[i] || peak;
        const drop=level-peak;
        min=Math.min(min,peak);
        max=Math.max(max,peak);
        if (level>-77 && drop>=9 && drop-bassDrop>4) {
          faded++;
          if (i<3) low++;
          else high++;
        }
        if (peak>-70 && drop<6) voiced++;
        tail.levels[i]=level+(peak-level)*(drop>0 ? .014 : .28);
      }
      if (voiced>=4 && bass>-84 && max-min>=10) tail.voice=time;
      if (faded>=4 && low && high && bass>-80 && time-tail.since>.35) {
        tail.quiet??=time;
      } else tail.quiet=undefined;
      if (tail.quiet>=Math.max(last.from-.15,start+duration*.68) && time-tail.quiet>=.3 &&
          tail.voice>=tail.quiet-.55 && at>=last.from+.08) {
        state.finishedAt=tail.quiet;
        row.vocalEnd=state.finishedAt-start;
        row.revision=(row.revision || 0)+1;
        rememberLyricRhythm(row);
        return last.to;
      }
    }
    const limit=Math.min(following-.08,last.to+Math.min(1.3,duration*.28));
    const hold=last.to-Math.min(.14,(last.to-last.from)*.25);
    if (at>=hold && time<limit && time-tail.since>.35 && time-tail.voice<.36) {
      // Let the highlight approach the end slowly during a sustained note.
      tail.holdAt??=time;
      return hold+(last.to-hold)*(time-tail.holdAt)/(limit-tail.holdAt);
    }
    if (at>=last.to) state.finishedAt=time;
    return at;
  }

  function predictedLyricTime(state,times,time,input,row) {
    const end=times.at(-1).to;
    if (time>=end) return time;
    const at=state.rate===undefined ? time : state.anchor+(time-state.resume)*state.rate;
    state.onset=state.change=undefined;
    const dip=input && lyricMidDip(state,input,time);
    if (state.blocked) {
      if (!dip) state.blocked=false;
      return at;
    }
    // Keep scanning after each correction. Lock the candidate index while
    // waiting so the uncorrected clock cannot advance through multiple words.
    if (!state.waiting) {
      state.next??=1;
      while (state.next<times.length && times[state.next].from<=at) state.next++;
      if (state.next>=times.length) return at;
    }
    const index=state.next, boundary=times[index].from;
    if (index===1 && state.change>=times[0].from+.28 && state.change-state.since>=.18 &&
        boundary-time>.18 && boundary-times[0].to>.24 && !state.waiting) {
      state.onset=state.change;
      state.waiting=true;
    }
    if (!state.waiting && input && row?.rhythm && end-boundary>.4 && boundary-at>.015 &&
        boundary-at<.16 && !dip && state.quietAt===undefined && !state.changeAt && !state.sustained) {
      const onset=lyricAccentOnset(state,input.lyricGrid,boundary,time,row.rhythm.words[index]);
      if (onset!==undefined && onset>times[index-1].from+.12 && time-state.since>.2) {
        state.onset=onset;
        state.articulation=null;
        state.waiting=true;
      }
    }
    const bridge=input && at>=boundary-.08 && at<boundary+.32 &&
      (state.sustained && index===1 || state.quietAt!==undefined && state.attack===undefined);
    if (!state.waiting) {
      if ((!dip && !bridge) || end-boundary<.55 || time<times[0].from) return at;
      // Cap the aggregate catch-up rate, including any earlier holds.
      state.deadline=Math.min(time+2.6,end-(end-boundary)*.68);
      if (state.deadline<=time) return at;
      state.waiting=true;
    }
    // Let an attack on the deadline get its second sample before releasing.
    const confirming=state.attack<=state.deadline && time-state.attack<.06;
    if ((dip || bridge) && (time<state.deadline || confirming)) return Math.min(at,boundary-.001);
    state.waiting=false;
    state.blocked=Boolean(dip);
    const onset=state.onset;
    const confirmed=onset!==undefined && (onset===state.change ||
      onset-state.since>=.2 && (index!==1 || onset-times[0].from>=.55));
    if (!confirmed && at<boundary) return at;
    state.resume=confirmed ? onset : Math.min(time,state.deadline);
    state.anchor=boundary;
    state.rate=(end-boundary)/(end-state.resume);
    if (row && confirmed) {
      const offset=onset-times[0].from;
      if (index!==1 || offset<=Math.min(2.6,(end-times[0].from)*.43)) {
        row.anchors??=new Map();
        row.anchors.set(index,offset);
        row.revision=(row.revision || 0)+1;
        rememberLyricRhythm(row);
      }
    }
    return boundary+(time-state.resume)*state.rate;
  }

  async function replacementLyrics(track, signal) {
    const source = track.recording?.lyrics;
    if (!source?.url.startsWith('https://')) return [];
    const raw = await (await getLyricsResponse(source.url,signal)).text();
    return source.sync ? parseLyricLrc(raw) : parsePlainLyrics(raw);
  }
  const lyricProviders={replacement:replacementLyrics,file:fetchImportedLyrics,red:fetchRedLyrics,plus:fetchPlusLyrics,lrclib:fetchLrclibLyrics,mornye:fetchMornyeLyrics};
  const hasLyricWordTiming=lines=>lines.some(line=>line.words.some(word=>word.start>line.words[0].start));
  const lyricResultCache=new Map();
  const noLyricLines=Object.freeze([]);
  let lyricsRequest, lyricsLookupComplete=false, lyricsTrack='', lyricsChoice='', lyricsActiveSource='',
    lyricPlan='', lyricResults=new Map(), timedLines=noLyricLines, lyricView, lyricFrame;
  function timedLyricKey(track) {
    if (track?.recording) return 'recording:'+track.trackId+':'+track.recording.key;
    return track?.trackId ? 'id:'+track.trackId : track?.title && track.artist ?
      JSON.stringify([lyricKey(track.title),lyricKey(track.artist),lyricKey(track.album),Math.round(track.duration)||0]) : '';
  }
  function ensureTimedLyrics(track,needed,native='missing',nativeText) {
    const key=timedLyricKey(track);
    if ((!theme.lyricPredict || !theme.lyricLookahead) && lyricPreview) stopLyricPreview();
    if (key!==lyricsTrack) {
      resetLyricAnalysis();
      lyricsRequest?.abort();
      lyricsRequest=null;
      lyricsLookupComplete=false;
      lyricsTrack=key;
      lyricsChoice=lyricsActiveSource=lyricPlan='';
      timedLines=noLyricLines;
      lyricResults=lyricResultCache.get(key) || new Map();
      if (key) {
        lyricResultCache.delete(key);
        lyricResultCache.set(key,lyricResults);
        if (lyricResultCache.size>20) lyricResultCache.delete(lyricResultCache.keys().next().value);
      }
    }
    if (!key || !needed) return;
    // The native panel describes the stock edit. Use its text only as a fallback.
    if (track.recording && native==='ready' && !lyricResults.has('yandex')) {
      const lines=typeof nativeText==='function' ? parsePlainLyrics(nativeText()) : [];
      if (lines.length) lyricResults.set('yandex',{lines,wordTiming:false});
    }
    if (track.recording) native='missing';
    const plan=lyricsChoice || 'file,'+theme.lyricSources;
    if (plan!==lyricPlan) {
      lyricsRequest?.abort();
      lyricsRequest=null;
      lyricsLookupComplete=false;
      lyricPlan=plan;
      if (track.recording) {timedLines=noLyricLines;lyricsActiveSource='';}
    }
    const accept=(source,lines)=>{
      lyricsActiveSource=source;
      if (timedLines!==lines) timedLines=lines;
      lyricsLookupComplete=true;
    };
    let fallback;
    const remember=(source,lines,rank)=>{
      if (!fallback || rank>fallback.rank) fallback={source,lines,rank};
    };
    for (const source of plan.split(',')) {
      if (source==='replacement' && !track.recording?.lyrics) continue;
      if (source==='yandex' && !track.recording) {
        if (lyricsChoice==='yandex') {
          if (native==='pending') return;
          if (native==='ready') return accept(source,noLyricLines);
        }
        if (native==='ready') remember(source,noLyricLines,1);
        continue;
      }
      if (lyricResults.has(source)) {
        const {lines,wordTiming}=lyricResults.get(source);
        if (wordTiming || lyricsChoice && lines.length) return accept(source,lines);
        if (lines.length) remember(source,lines,lines.some(line=>Number.isFinite(line.start)) ? 1 : 0);
        continue;
      }
      if (lyricsRequest) return;
      if (source==='yandex') continue;
      if (source!=='mornye' && source!=='file' && source!=='replacement' && (!track.title || !track.artist)) continue;
      if (fallback && (!lyricsActiveSource || lyricFallbackRank()<fallback.rank)) {
        lyricsActiveSource=fallback.source;
        timedLines=fallback.lines;
      }
      const controller=lyricsRequest=new AbortController();
      const duration=track.recording && currentMedia()?.duration;
      const lookup=Number.isFinite(duration) && duration>0 ? {...track,duration} : track;
      const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(source==='mornye' ? 17000 : 6000)]);
      lyricProviders[source](lookup,signal)
        .then(lines=>({lines:Array.isArray(lines) ? lines : []}),
          error=>({lines:[],error:source==='mornye' ? error?.message : ''}))
        .then(result=>{
          if (controller.signal.aborted) return;
          lyricsRequest=null;
          lyricResults.set(source,{...result,wordTiming:hasLyricWordTiming(result.lines)});
          refresh(false);
        });
      return;
    }
    if (!lyricsChoice) {
      if (native==='pending') return;
      if (fallback) accept(fallback.source,fallback.lines);
      else accept(native==='ready' ? 'yandex' : '',noLyricLines);
    } else if (!timedLines.length && native==='ready') {
      accept('yandex',noLyricLines);
    } else {
      lyricsLookupComplete=true;
    }
  }
  function lyricFallbackRank() {
    if (lyricsActiveSource==='yandex' && !timedLines.length) return 1;
    return hasLyricWordTiming(timedLines) ? 2 : timedLines.some(line=>Number.isFinite(line.start)) ? 1 : 0;
  }
  function chooseLyricSource(source) {
    if (source && lyricResults.get(source)?.lines.length===0) {
      lyricResults.delete(source);
      lyricsLookupComplete=false;
    }
    lyricsChoice=source;
    refresh(false);
  }
  function lyricImportControls(track) {
    const section=document.createElement('div');
    section.className='ymc-lyrics-source-actions';
    section.innerHTML='<button data-mornye-search type="button">Найти через модуль Mornye</button>'+
      '<button data-lyric-import type="button">Импортировать LRC или TTML</button><input type="file" accept=".lrc,.ttml" hidden>'+
      '<p role="status">Подключить Mornye можно в разделе «Плагины».</p>';
    const file=section.querySelector('input'), status=section.querySelector('p');
    const search=section.querySelector('[data-mornye-search]');
    section.querySelector('[data-lyric-import]').onclick=()=>file.click();
    search.onclick=async()=>{
      const current=timedLyricKey(typeof track==='function' ? track() : track);
      search.disabled=true;
      const result=await mornyeBridge()?.mornyeStatus?.().catch(()=>null);
      if (!result?.ready) {
        setText(status,'Подключи Mornye в разделе «Плагины».');
        search.disabled=false;
        return;
      }
      search.disabled=false;
      if (lyricsTrack!==current) {
        setText(status,'Трек сменился. Нажми ещё раз для поиска.');
        return;
      }
      section.dataset.mornyeLookup=current;
      setText(status,'Модуль ищет текст текущей песни…');
      chooseLyricSource('mornye');
    };
    file.addEventListener('change',async()=>{
      const selected=file.files[0];
      file.value='';
      const key=timedLyricKey(typeof track==='function' ? track() : track);
      if (!selected || !key) return;
      try {
        if (selected.size>1024*1024) throw Error('Файл текста должен быть меньше 1 МБ.');
        const content=await selected.text();
        const lines=/\.ttml$/i.test(selected.name) ? parseLyricTtml(content) : parseLyricLrc(content);
        if (!lines.length) throw Error('В файле нет строк с таймингами.');
        await localStorageRequest('lyrics','readwrite',store=>store.put(lines,importedLyricKey(key)));
        lyricResultCache.get(key)?.set('file',{lines,wordTiming:hasLyricWordTiming(lines)});
        if (key===lyricsTrack) chooseLyricSource('file');
        setText(status,'Текст сохранён на этом устройстве.');
      } catch (error) {
        setText(status,error.message || 'Не удалось сохранить текст.');
      }
    });
    return section;
  }
  function writeLyricsNotice(pane,track) {
    pane.removeAttribute('data-ymc-plain-lyrics');
    const actions=lyricImportControls(track);
    const empty=document.createElement('p');
    empty.textContent='Текст песни не найден.';
    actions.prepend(empty);
    pane.replaceChildren(actions);
  }
  function analysingLyrics() {
    const media=lyricView?.analyseMedia;
    return media && !media.paused && !media.seeking && media.readyState>=2;
  }
  function clearLyricView() {
    cancelAnimationFrame(lyricFrame);
    lyricFrame=undefined;
    if (!lyricView) return;
    lyricView.layer.remove();
    lyricView.native.removeAttribute('data-ymc-replaced');
    lyricView = undefined;
  }
  // The client keys each Swiper slide with its native fromSec:toSec interval.
  function nativeLyricInterval(active) {
    const slide = active.closest('[data-test-id="SYNC_LYRICS_LINE"],[class*="SyncLyricsScroller_line_active__"]');
    if (slide?.dataset.ymcStart!=null) return {start:Number(slide.dataset.ymcStart),end:Number(slide.dataset.ymcEnd)};
    const fiberKey = slide && Object.keys(slide).find(key => key.startsWith('__reactFiber$'));
    let fiber = fiberKey && slide[fiberKey];
    for (let depth = 0; fiber && depth < 24; depth++, fiber = fiber.return) {
      const match = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?|undefined)$/.exec(fiber.key);
      if (match) return {start:Number(match[1]), end:Number(match[2])};
    }
    return {};
  }

  // Keep the coarse player clock between native line changes, including while
  // a TTML request is replacing estimated word timings.
  let lyricClock, pendingLyricSeek;
  function lyricPosition(clock, sample, playing, now, rate, continuous, fresh) {
    if (Number.isFinite(sample) && sample !== clock.sample) {
      clock.nativeAnchor = false;
      clock.sample = sample;
      const coarse = !continuous && playing && clock.playing && Math.abs(sample-clock.position)<.24;
      clock.anchor = coarse ? clock.position+(sample-clock.position)*.35 : sample;
      clock.sampledAt = now;
    } else if (playing !== clock.playing) {
      clock.anchor = clock.position;
      clock.sampledAt = now;
    }
    if (theme.lyricPauseSync && clock.playing !== undefined && clock.playing !== playing &&
        Number.isFinite(sample) && (continuous || fresh)) {
      clock.anchor=sample;
      clock.sampledAt=now;
    }
    clock.playing = playing;
    const elapsed = playing && !continuous ? (now-clock.sampledAt)/1000 * rate : 0;
    clock.position = clock.anchor + (Number.isFinite(sample) && !clock.nativeAnchor ? Math.min(1.25 * rate,elapsed) : elapsed);
    return clock.position;
  }

  const lyricStopWords = new Set('это как для что где когда меня тебя мои мой твой этот потом только чтобы почему будет снова много the and feat with you your have when what that were been just'.split(' '));
  function lyricRoot(word) {
    return word.replace(/(?:ами|ями|ому|ему|ого|его|ах|ях|ов|ев|ый|ий|ая|ое|ую|ые|ам|ям|ом|ем|[аеёиоуыэюя])$/u,'');
  }
  function relatedLyricWord(word,title) {
    if (word === title) return true;
    const a=lyricRoot(word), b=lyricRoot(title);
    if (a === b && a.length >= 4) return true;
    const short=a.length < b.length ? a : b, long=a.length < b.length ? b : a;
    return short.length >= 5 && long.startsWith(short) && /^(?:к|ок|ик|очк|ечк|н|ник|ск|щик|очн|ечн)$/u.test(long.slice(short.length));
  }
  function lyricAccents(tokens,title,repeated,frequencies) {
    const titleWords = (title.match(/[\p{L}\p{N}]+/gu) || []).map(lyricKey).filter(key=>key.length>=3&&!lyricStopWords.has(key));
    const keys = tokens.map(lyricKey).filter(key=>key.length>=3&&!lyricStopWords.has(key));
    const accents = new Set(keys.filter(key=>titleWords.some(word=>relatedLyricWord(key,word))));
    if (repeated && !accents.size) {
      const score = key => key.length + Math.min(3,frequencies?.get(lyricRoot(key)) || 0);
      const candidate = keys.filter(key=>key.length>=4).reduce((best,key)=>!best || score(key)>=score(best) ? key : best,'');
      if (candidate) accents.add(candidate);
    }
    return accents;
  }

  let lyricSessionPosition, lyricSessionHooked = false, clientSeek, startupSeek;
  function hookLyricPosition() {
    const session = window.navigator?.mediaSession;
    if (lyricSessionHooked || typeof session?.setPositionState !== 'function') return;
    const native = session.setPositionState;
    try {
      session.setPositionState = function (state) {
        const result = Reflect.apply(native,this,arguments);
        lyricSessionPosition = state && Number.isFinite(state.position) ? {
          at:performance.now(),position:state.position,duration:state.duration,rate:state.playbackRate || 1,
          title:session.metadata?.title,artist:session.metadata?.artist
        } : null;
        return result;
      };
      if (typeof session.setActionHandler === 'function') {
        const register = session.setActionHandler;
        session.setActionHandler = function (action,handler) {
          const result = Reflect.apply(register,this,arguments);
          if (action==='seekto') {
            clientSeek=handler;
            const pending=startupSeek;
            if (handler && pending) {
              startupSeek=null;
              // Some streams only accept a seek after the first playback event.
              // Do not carry that first click across another song or user seek.
              if (session.metadata?.title===pending.title && session.metadata?.artist===pending.artist &&
                  performance.now()-pending.at<60000 && Math.abs((lyricSessionPosition?.position ?? 0)-pending.time)>1) {
                queueMicrotask(()=>handler({action:'seekto',seekTime:pending.time,fastSeek:false}));
              }
            }
          }
          return result;
        };
      }
      lyricSessionHooked = true;
    } catch { /* Older clients still expose the slider or player state. */ }
  }

  const lyricRows = new WeakMap();
  const lyricGraphemes = new Intl.Segmenter(undefined,{granularity:'grapheme'});
  const lyricEase = value => {
    const progress=Math.max(0,Math.min(1,value));
    return progress*progress*(3-2*progress);
  };
  const lyricLift = (time,from,to) => lyricEase((time-from+.04)/.28)*(1-lyricEase((time-to+.08)/.36));
  const lyricPauseMin = 4;
  let lyricPauseDots;
  function showLyricPause(root,gap,time,customScroller,align) {
    if (!root) {
      lyricPauseDots?.remove();
      lyricPauseDots=null;
      return;
    }
    if (!gap || !gap.intro && !theme.lyricPauseDots) {
      lyricPauseDots?.removeAttribute('data-visible');
      return;
    }
    if (!lyricPauseDots) {
      lyricPauseDots=document.createElement('span');
      lyricPauseDots.dataset.ymcLyricPause='';
      lyricPauseDots.setAttribute('aria-hidden','true');
      for (let index=0; index<3; index++) {
        const dot=document.createElement('span');
        dot.style.setProperty('--ymc-dot-index',index);
        lyricPauseDots.append(dot);
      }
    }
    const {from,to,after,before}=gap;
    const anchor=after?.row || before?.row;
    if (!anchor) return;
    if (!anchor.isConnected) return;
    const overlay=Boolean(anchor.closest('.swiper-wrapper'));
    const entering=!lyricPauseDots.hasAttribute('data-visible') ||
      (overlay ? lyricPauseDots.parentElement!==root : lyricPauseDots.parentElement!==anchor.parentElement ||
        (after ? lyricPauseDots.nextElementSibling!==anchor : lyricPauseDots.previousElementSibling!==anchor));
    if (entering) {
      if (overlay) root.append(lyricPauseDots);
      else if (after) anchor.before(lyricPauseDots);
      else anchor.after(lyricPauseDots);
      lyricPauseDots.toggleAttribute('data-overlay',overlay);
      lyricPauseDots.setAttribute('data-visible','');
      if (customScroller && performance.now()-waveLyricScrollAt>2300) {
        const top=lyricPauseDots.getBoundingClientRect().top-root.getBoundingClientRect().top;
        const target=root.scrollTop+top-root.clientHeight*.42;
        if (root.hasAttribute('data-ymc-fallback-lyrics')) scrollFullscreenLyrics(root,target,reducedMotion());
        else root.scrollTo({top:target,behavior:reducedMotion() ? 'instant' : 'smooth'});
      }
    }
    if (overlay) {
      const bounds=(root.querySelector(lyricPane) || anchor.parentElement).getBoundingClientRect();
      const edge=anchor.getBoundingClientRect();
      const previous=before?.row.getBoundingClientRect();
      const top=after && previous ? (previous.bottom+edge.top)/2 : after ? edge.top-20 : edge.bottom+20;
      lyricPauseDots.style.setProperty('--ymc-pause-y',Math.max(bounds.top+20,Math.min(bounds.bottom-20,top))+'px');
      lyricPauseDots.style.setProperty('--ymc-pause-x',bounds.left+'px');
      lyricPauseDots.style.setProperty('--ymc-pause-width',bounds.width+'px');
    }
    lyricPauseDots.style.setProperty('--ymc-pause-align',align==='center' ? 'center' : align==='end' ? 'flex-end' : 'flex-start');
    lyricPauseDots.style.setProperty('--ymc-pause-inset',customScroller ? '4px' : 'clamp(12px,2vw,24px)');
    lyricPauseDots.toggleAttribute('data-intro',Boolean(gap.intro));
    const countdown=gap.intro && to-time<=3;
    lyricPauseDots.toggleAttribute('data-countdown',Boolean(countdown));
    if (countdown) {
      let number=lyricPauseDots.querySelector('strong');
      if (!number) number=lyricPauseDots.appendChild(document.createElement('strong'));
      setText(number,String(Math.max(1,Math.ceil(to-time))));
    } else {
      const reduced=reducedMotion();
      for (const [index,dot] of [...lyricPauseDots.children].slice(0,3).entries()) {
        const phase=(time-from+1.4-index*.16)%1.4;
        const progress=(time-from)/(to-from)*3-index;
        const beat=reduced ? 1 : gap.intro ? Math.sin(Math.PI*Math.min(1,phase/.73))**2 : lyricEase(progress);
        dot.style.setProperty('--ymc-dot-beat',beat.toFixed(2));
      }
    }
    lyricPauseDots.style.setProperty('--ymc-pause-opacity',Math.min(lyricEase((time-from)/.32),lyricEase((to-time)/.24)).toFixed(3));
  }

  function getLyricRows(root,trackKey) {
    const nodes = [...root.querySelectorAll(lyricRow)];
    const cached = lyricRows.get(root);
    if (cached?.trackKey===trackKey && cached.nodes.length===nodes.length &&
        nodes.every((row,index)=>{
          const native=row.querySelector(lyricText);
          return row===cached.nodes[index] && native===cached.rows[index].native && (native?.textContent || '')===cached.rows[index].text;
        })) return cached;
    const repeats=new Map(), frequencies=new Map();
    const rows = nodes.map((row,index)=>{
      const native=row.querySelector(lyricText);
      const text=native?.textContent || '';
      const key=lyricKey(text);
      if (key) repeats.set(key,(repeats.get(key)||0)+1);
      const words=new Set((text.match(/\S+/gu)||[]).map(word=>lyricRoot(lyricKey(word))));
      for (const word of words) frequencies.set(word,(frequencies.get(word)||0)+1);
      return {row,native,text,key,index,occurrence:(repeats.get(key) || 1)-1,...nativeLyricInterval(row)};
    });
    restoreLyricRhythm(rows,trackKey);
    const pauses=[];
    let previousEnd=0;
    let previous;
    for (const next of rows.filter(row=>row.key && Number.isFinite(row.start)).sort((a,b)=>a.start-b.start)) {
      const {start,end}=next;
      const intro=!previous;
      if (start-previousEnd>=(intro ? 1 : lyricPauseMin)) pauses.push({from:previousEnd,to:start,before:previous,after:next,intro});
      let until=end;
      if (!Number.isFinite(end)) {
        const following=rows[next.index+1]?.start;
        until=following-start>=lyricPauseMin ? predictLyricWords(rows,next.index,start).at(-1)?.to : following;
      }
      previousEnd=Math.max(previousEnd,start,until ?? start);
      previous=next;
    }
    const data={trackKey,nodes,rows,repeats,frequencies,pauses};
    lyricRows.set(root,data);
    return data;
  }

  // Estimate the edition's offset from distinct matching lines. Repeated
  // refrains alone cannot distinguish the first chorus from the second.
  function editionOffset(data,table) {
    if (data.timingTable===table) return data.editionOffset;
    const external=new Map();
    for (const row of table) {
      if (!external.has(row.key)) external.set(row.key,[]);
      external.get(row.key).push(row);
    }
    data.cuesByText=external;
    const differences=[];
    for (const row of data.rows) {
      const matches=external.get(row.key);
      if (matches?.length!==1) continue;
      const match=matches[0];
      const start=Number.isFinite(match?.start) ? match.start : match?.words[0]?.start;
      if (data.repeats.get(row.key)===1 && Number.isFinite(row.start) && Number.isFinite(start)) differences.push(row.start-start);
    }
    differences.sort((a,b)=>a-b);
    const median=differences[Math.floor(differences.length/2)];
    data.timingTable=table;
    data.editionOffset=differences.length>=3 && differences.filter(value=>Math.abs(value-median)<.45).length>=differences.length*.7
      ? median : null;
    return data.editionOffset;
  }

  // Match a small time window, even if a provider joined/split the line.
  // Never transfer a syllable across a word boundary or use remote guesses.
  function alignLyricWords(words,table,start,limit,shift=0) {
    const n=words.length;
    if (n<2 || n>80 || !Number.isFinite(start) || !(limit>start)) return;
    const available=[];
    for (const line of table) {
      if (!line.words?.length || line.words.length>180 || line.start+shift>limit) continue;
      if (line.words.at(-1).start+shift<start-.35 || !line.words.some(w=>w.start>line.words[0].start)) continue;
      const cues=line.words;
      let j=0;
      for (const word of lineRhythm(line).words) {
        const first=j;
        let key='';
        while (j<cues.length && key.length<word.key.length) key+=cues[j++].key;
        if (key!==word.key) break;
        const from=cues[first].start+shift, to=cues[j-1].end+shift;
        if (from<start-.35 || from>=limit || !Number.isFinite(from)) continue;
        if (available.length>=120) return;
        available.push({key,from:Math.max(start,from),to:Math.min(limit,to)});
      }
    }
    const m=available.length;
    if (m<2) return;
    const scores=Array.from({length:n+1},()=>new Uint8Array(m+1));
    for (let i=n-1;i>=0;i--) {
      for (let j=m-1;j>=0;j--) {
        scores[i][j]=words[i].key===available[j].key ? 1+scores[i+1][j+1] :
          Math.max(scores[i+1][j],scores[i][j+1]);
      }
    }
    const count=scores[0][0];
    if (count<2 || count<.65*Math.max(n,m)) return;
    const times=[];
    let i=0,j=0;
    while (i<n && j<m) {
      if (words[i].key===available[j].key) {
        const {from,to}=available[j++];
        times[i++]={from,to};
      } else if (scores[i+1][j]>scores[i][j+1]) i++;
      else j++;
    }
    // Interpolate only the holes. Reject ambiguous overlaps rather than
    // moving a known onset to make room for a missing token.
    let left=start;
    for (let first=0;first<n;) {
      const known=times[first];
      if (known) {
        if (known.from<left-.001) return;
        const next=times[first+1]?.from ?? limit;
        if (!(known.to>known.from)) known.to=Math.min(next,known.from+.35*words[first].weight);
        known.to=Math.min(known.to,next);
        if (!(known.to>known.from)) return;
        left=known.to;
        first++;
        continue;
      }
      let end=first,units=0;
      while (end<n && !times[end]) units+=words[end++].weight;
      const right=times[end]?.from ?? Math.min(limit,left+units*.4);
      if (right-left<.055*(end-first)) return;
      const unit=(right-left)/units;
      while (first<end) {
        const to=left+words[first].weight*unit;
        times[first++]={from:left,to};
        left=to;
      }
    }
    return times;
  }

  function rowAccents(data,row,title='') {
    const chorus=data.repeats.get(row.key)>1 || data.cuesByText?.get(row.key)?.length>1;
    const cache=row.accentCache;
    if (cache?.title===title && cache.chorus===chorus) return cache;
    const tokens=lineRhythm(row).tokens;
    const accents=lyricAccents(tokens,title,chorus,data.frequencies);
    return row.accentCache={title,chorus,tokens,accents,signature:JSON.stringify([row.text,[...accents]])};
  }

  function paintLyricRows(data,current,track,settings,position) {
    const index=data.rows.indexOf(current);
    for (const [i,item] of data.rows.entries()) {
      const {row,native}=item;
      const past=index>=0 ? i<index : Number.isFinite(data.rows[i].end) && position>data.rows[i].end;
      row.toggleAttribute('data-ymc-past',past);
      row.toggleAttribute('data-ymc-current-line',i===index);
      row.toggleAttribute('data-ymc-native-inactive',i!==index);
      const existing=row.querySelector('[data-ymc-phrase]');
      const cached=settings.lyricKeywords && past ? rowAccents(data,item,track.title) : null;
      const accents=cached?.accents;
      if (!accents?.size) {
        existing?.remove();
        if (existing) native?.removeAttribute('data-ymc-replaced');
        continue;
      }
      const {signature,tokens}=cached;
      if (!native || existing?.dataset.ymcPhrase===signature) continue;
      existing?.remove();
      const visual=document.createElement('span');
      visual.className=native.className;
      visual.dataset.ymcPhrase=signature;
      visual.setAttribute('aria-hidden','true');
      for (const token of tokens) {
        if (!accents.has(lyricKey(token))) visual.append(token);
        else {
          const word=document.createElement('span');
          word.dataset.keyword='';
          word.textContent=token;
          visual.append(word);
        }
      }
      native.after(visual);
      native.setAttribute('data-ymc-replaced','');
    }
  }

  function clearLyricRows(root) {
    if (!root) return;
    for (const row of root.querySelectorAll(lyricRow)) {
      row.removeAttribute('data-ymc-past');
      row.removeAttribute('data-ymc-current-line');
      row.removeAttribute('data-ymc-native-inactive');
      const phrase=row.querySelector('[data-ymc-phrase]');
      if (phrase) { phrase.remove(); row.querySelector('[data-ymc-replaced]')?.removeAttribute('data-ymc-replaced'); }
    }
  }
  let lastLyricLine, lastLyricSettings, lastLyricRoot, lastLyricRows;
  let fullscreenLyricScroll, fullscreenLyricSwiper;
  const fullscreenLyricScrollDuration=680;
  function setFullscreenLyricSwiper(swiper) {
    if (fullscreenLyricSwiper?.swiper===swiper) return;
    if (fullscreenLyricSwiper && !fullscreenLyricSwiper.swiper.destroyed) {
      fullscreenLyricSwiper.swiper.params.speed=fullscreenLyricSwiper.speed;
    }
    fullscreenLyricSwiper=swiper?.params && !swiper.destroyed ? {swiper,speed:swiper.params.speed} : undefined;
    if (fullscreenLyricSwiper && !reducedMotion()) swiper.params.speed=fullscreenLyricScrollDuration;
  }
  function scrollFullscreenLyrics(root,top,instant) {
    if (fullscreenLyricScroll?.root===root && fullscreenLyricScroll.top===top && !instant) return;
    fullscreenLyricScroll=null;
    if (instant) { root.scrollTo({top,behavior:'instant'}); return; }
    const now=performance.now(), from=root.scrollTop;
    const target=Math.max(0,Math.min(top,root.scrollHeight-root.clientHeight));
    if (Math.abs(target-from)<1) return;
    const scroll=fullscreenLyricScroll={root,top};
    const step=time=>{
      if (fullscreenLyricScroll!==scroll) return;
      if (!root.isConnected || waveLyricScrollAt>=now || lastLyricRoot!==root) {
        fullscreenLyricScroll=null;
        return;
      }
      const progress=Math.max(0,Math.min(1,(time-now)/fullscreenLyricScrollDuration));
      root.scrollTop=from+(target-from)*lyricEase(progress);
      if (progress<1) requestAnimationFrame(step);
      else fullscreenLyricScroll=null;
    };
    requestAnimationFrame(step);
  }

  function syncLyrics(root) {
    const plain=root?.hasAttribute('data-ymc-plain-lyrics');
    if (!root || plain) {
      setFullscreenLyricSwiper(null);
      fullscreenLyricScroll=null;
      lyricClock=null;
      clearLyricRows(lastLyricRoot);
      lastLyricRoot=lastLyricLine=lastLyricSettings=lastLyricRows=null;
    }
    const source=$('ymc-lyric-source');
    const credit=(status)=>{
      lyricCredit=status;
      setText(source,status);
      for (const host of [lyricsStage,activeHero]) {
        const badge=host?.querySelector('[data-ymc-lyrics-credit]');
        if (badge) { setText(badge,status); badge.hidden=!theme.lyricAttribution || !status; }
      }
    };
    if (!root || plain) {
      clearLyricView();
      showLyricPause(null);
      credit(plain ? lyricOrigin(lyricsActiveSource)+' · без тайминга' : '');
      return;
    }
    const wave = root?.hasAttribute('data-ymc-wave-lyrics');
    const get = lyricSettings(theme,wave);
    const effect = reducedMotion() ? 'highlight' : get('Effect');
    const motion = reducedMotion() ? 'none' : get('Motion');
    const enabled = theme.wordSync || theme.lyricPredict &&
      (get('Paint')==='sweep' || get('Paint')==='word' || effect!=='highlight' || motion!=='none');
    const player = root && nativePlayer();
    const track = root && fullscreenTrack(wave ? null : lyricsStage,discordTrack(player));
    const key=timedLyricKey(track);
    const external=root?.hasAttribute('data-ymc-fallback-lyrics') || root?.hasAttribute('data-ymc-wave-fallback');
    const customScroller=Boolean(wave || external);
    const identity = JSON.stringify([track.trackId,track.title,track.artist,track.recording?.key]);
    const data = getLyricRows(root,identity+'|'+lyricOffset(track,wave));
    const nativeRow = data.rows.find(entry=>entry.row.matches('[class*="SyncLyricsScroller_line_active__"]'));
    if (!wave && !external) setFullscreenLyricSwiper((nativeRow || data.rows[0])?.row.closest('.swiper')?.swiper);
    else setFullscreenLyricSwiper(null);
    const range = nativeRange(root) || nativeRange(player) ||
      (wave ? activeHero?.querySelector('[data-test-id="VIBE_PLAYERBAR_TIMECODE_SLIDER"] input[type="range"]') :
        root.querySelector('[class*="sliderContainer__"] input[type=range]'));
    const model = discordPlayerState?.entityMeta?.title === track.title ? discordPlayerState : null;
    const readSession=()=>lyricSessionPosition?.title===track.title && lyricSessionPosition?.artist===track.artist ? lyricSessionPosition : null;
    const session=readSession();
    const replacementMedia = track.recording && currentMedia();
    const duration=replacementMedia?.duration || Number(model?.duration) || Number(model?.entityMeta?.durationMs)/1000 || session?.duration || track.duration;
    const matchesDuration = media => Number.isFinite(media?.duration) && media.duration>0 &&
      (!(duration>0) || Math.abs(media.duration-duration)<2.5);
    const audio=audioCandidates().filter(matchesDuration);
    const modelPosition=model?.position ?? session?.position;
    const media=replacementMedia || audio.find(item=>!item.paused && (!Number.isFinite(modelPosition) ||
      Math.abs(item.currentTime-modelPosition)<4)) ||
      audio.find(item=>item.paused && Number.isFinite(modelPosition) && Math.abs(item.currentTime-modelPosition)<.8) ||
      (audio.length===1 && !Number.isFinite(modelPosition) ? audio[0] : null);
    const validMedia=Boolean(media);
    const playing = () => validMedia ? !media.paused && !media.seeking && media.readyState>=2 :
      navigator.mediaSession?.playbackState==='paused' ? false : model?.isPlaying ?? (navigator.mediaSession?.playbackState==='playing'||track.playing);
    const sliderSeconds = () => Number(range?.max)===1 && track.duration>1
      ? range.valueAsNumber*track.duration : range?.valueAsNumber;
    if (lyricClock?.identity!==identity || lyricClock.root!==root || lyricClock.media!==media || lyricClock.range!==range) {
      const prev=lyricClock;
      const switched=prev && prev.identity!==identity;
      const now=performance.now();
      const raw=sliderSeconds();
      // The title often changes before the previous song's slider is reset.
      const stale=switched && theme.lyricSkipSync && raw===prev.slider && raw>1;
      const position=stale ? nativeRow?.start ?? 0 : session?.position ?? model?.position ?? raw ?? nativeRow?.start ?? 0;
      lyricClock={root,identity,range,media,anchor:position,position,sampledAt:now,slider:raw,sliderAt:-Infinity,
        ignoreSliderUntil:stale ? now+1200 : 0};
    }
    const clockAt = now => {
      const clock=lyricClock;
      const raw=sliderSeconds();
      const live=readSession();
      if (raw!==clock.slider) {
        clock.slider=raw;
        clock.sliderAt=now;
        clock.ignoreSliderUntil=0;
      }
      const running=playing();
      const rate=validMedia ? media.playbackRate || 1 : live?.rate || 1;
      let instant=validMedia;
      let sample=validMedia ? media.currentTime : undefined;
      if (!validMedia && live && now-live.at<1800 && (!Number.isFinite(model?.position) || Math.abs(live.position-model.position)<2.5)) {
        // MediaSession timestamps describe a moving clock. Pause and resume
        // locally between host updates, including when a line is first opened.
        if (clock.stamp!==live) {
          clock.stamp=live;
          clock.sessionAnchor=live.position;
          clock.sessionAt=live.at;
        } else if (running!==clock.playing) {
          clock.sessionAnchor=clock.position;
          clock.sessionAt=now;
        }
        sample=clock.sessionAnchor+(running ? Math.max(0,now-clock.sessionAt)*rate/1000 : 0);
        instant=true;
      } else if (!validMedia && now>=clock.ignoreSliderUntil) {
        sample=Number.isFinite(model?.position) ? model.position : raw;
      }
      const seek=pendingLyricSeek;
      if (seek && seek.identity===identity && now-seek.at<850 && !(Math.abs(sample-seek.position)<.6)) {
        sample=seek.position+(running ? (now-seek.at)*rate/1000 : 0);
        instant=true;
      } else if (seek) pendingLyricSeek=null;
      return lyricPosition(clock,sample,running,now,rate,instant,now-clock.sliderAt<120)+lyricOffset(track,wave)/1000;
    };
    const position=clockAt(performance.now());
    const chooseLine = (time,previous) => {
      if (!customScroller && !lyricOffset(track,wave) && !validMedia && !readSession()) return nativeRow;

      let selected;
      for (const entry of data.rows) {
        if (!(entry.start<=time)) continue;
        if (Number.isFinite(entry.end) && entry.end<time) continue;
        if (!selected || entry.start>=selected.start) selected=entry;
      }
      // A host position sample can briefly move back over a line boundary
      // when it catches up with interpolation. Keep the new row through that correction.
      if (playing() && previous && Number.isFinite(previous.start) && time<previous.start &&
          previous.start-time<.16 && (!pendingLyricSeek || pendingLyricSeek.identity!==identity)) return previous;
      return selected || (!customScroller ? nativeRow : undefined);
    };
    const previous=lastLyricRows===data ? lastLyricLine : undefined;
    const selected=chooseLine(position,previous);
    const keepPrevious=previous && selected!==previous && keepSungLine(previous,selected,position,lyricView?.lastWordEnd);
    const chosen=keepPrevious ? previous : selected;
    function keepSungLine(line,next,time,lastWordEnd) {
      if (!playing() || reducedMotion() || pendingLyricSeek || time<line.start ||
          !Number.isFinite(lastWordEnd)) return false;
      const boundary=next?.start ?? line.end;
      return time<Math.min(lastWordEnd+.08,boundary+.18);
    }
    const updatePause=(time,wordPauses=[])=>{
      const contains=({from,to})=>time>=from && time<to;
      const gapIn=gaps=>theme.lyricPauseDots ? gaps.find(contains) :
        gaps[0]?.intro && contains(gaps[0]) ? gaps[0] : null;
      const actual=gapIn(wordPauses);
      const fallback=gapIn(data.pauses);
      // The static row gap was calculated before any sound was heard.
      // Once a word timeline owns this boundary, only that timeline can
      // open the gap. A held note can move it past the four-second cutoff.
      const current=lyricView && lyricView.pauses===wordPauses;
      const singing=current && time>=lyricView.start && (lyricView.holding || time<lyricView.lastWordEnd);
      const stale=current && fallback?.before && fallback.before===lyricView.row;
      showLyricPause(root,actual && !(current && lyricView.holding && actual.before===lyricView.row)
        ? actual : !stale && !singing && fallback,time,customScroller,get('Align'));
    };
    const previousWordPauses=lyricView?.table===timedLines && previous && position>=previous.start ? lyricView.pauses : [];
    updatePause(position,previousWordPauses);
    function watchLyricLine() {
      if (lyricFrame || !data.rows.length || !customScroller && !lyricOffset(track,wave) && !validMedia && !readSession() && !data.pauses.length) return;
      const check=now=>{
        lyricFrame=undefined;
        if (!root.isConnected || document.hidden) return;
        const time=clockAt(now);
        if (chooseLine(time,chosen)!==chosen) syncLyrics(root);
        else {
          updatePause(time,previousWordPauses);
          lyricFrame=requestAnimationFrame(check);
        }
      };
      lyricFrame=requestAnimationFrame(check);
    }
    const edition=editionOffset(data,timedLines);
    const trackChanged=lastLyricRows?.trackKey!==data.trackKey;
    if (customScroller && !chosen && trackChanged) {
      fullscreenLyricScroll=null;
      root.scrollTo({top:0,behavior:'instant'});
    }
    if (lastLyricRoot!==root || lastLyricLine!==chosen || lastLyricSettings!==theme || lastLyricRows!==data) {
      if (lastLyricRoot!==root) clearLyricRows(lastLyricRoot);
      clearLyricView();
      paintLyricRows(data,chosen,track,theme,position);
      lastLyricRoot=root; lastLyricLine=chosen; lastLyricSettings=theme; lastLyricRows=data;
      const swiper=chosen?.row.closest('.swiper')?.swiper;
      if (chosen && chosen!==nativeRow && lyricOffset(track,wave) && swiper && !root.querySelector('[class*="root_withVisibleScrolledLyrics__"]')) {
        const index=Array.from(swiper.slides).indexOf(chosen.row);
        if (index >= 0) swiper.slideTo(index,reducedMotion() || !playing() || trackChanged ? 0 : fullscreenLyricScrollDuration);
      } else if (customScroller && chosen && performance.now()-waveLyricScrollAt>2300) {
        const top=chosen.row.offsetTop-root.clientHeight*.42;
        const instant=reducedMotion() || !playing() || trackChanged || Boolean(pendingLyricSeek);
        if (wave) root.scrollTo({top,behavior:instant ? 'instant' : 'smooth'});
        else scrollFullscreenLyrics(root,top,instant);
      }
    }
    const active=chosen?.native, slide=chosen?.row;
    const interval=chosen || {};
    const origin=lyricOrigin(external ? lyricsActiveSource : 'yandex');
    const canEstimate = theme.lyricPredict && enabled;
    const realWords=external && lyricResults.get(lyricsActiveSource)?.wordTiming;
    credit(data.rows.length ? origin+(realWords ? ' · метки слов' : ' · тайминг строк') : '');
    if (!active || !meaningfulLyric(chosen.text)) {
      watchLyricLine();
      return;
    }
    const text=chosen.text;
    const signature=JSON.stringify([effect,motion,get('Paint'),get('MotionAmount'),theme.lyricPredict,theme.lyricLookahead,theme.lyricHold,theme.lyricKeywords,theme.wordSync]);
    if (lyricView?.native===active && lyricView.media===media && lyricView.table===timedLines && lyricView.signature===signature &&
        lyricView.text===text && lyricView.layer.isConnected && lyricView.key===key) return;
    const reference = interval.start ?? position;
    const distance = row => Math.abs((Number.isFinite(row.start) ? row.start : row.words[0]?.start)+(edition ?? 0)-reference);
    const candidates = data.cuesByText.get(chosen.key) || [];
    const byOrder=candidates.length>1 && data.repeats.get(chosen.key)===candidates.length
      ? candidates[chosen.occurrence] : null;
    const nearest=candidates.reduce((best,row) => !best || distance(row)<distance(best) ? row : best,null);
    const line=byOrder || nearest;
    const firstCue = line?.words[0]?.start;
    // Versions with different intros can share the same title and lyrics. Anchor
    // a shifted phrase to the client's own line, preserving the internal rhythm.
    const delta = Number.isFinite(interval.start) ? interval.start - firstCue : 0;
    const cueShift = edition ?? (Math.abs(delta)>1.25 ? delta : 0);
    const {tokens,words}=lineRhythm(chosen);
    const hasCues=Boolean((theme.wordSync || external && enabled) && line?.words.length);
    const exact=hasCues && (!canEstimate || words.length===1 || line.words.some(word=>word.start>firstCue));
    const estimated = !exact && canEstimate;
    if (!exact && !estimated) {
      watchLyricLine();
      return;
    }
    const previousStart=lyricView?.native===active ? lyricView.start : undefined;
    clearLyricView();
    const accents = theme.lyricKeywords && rowAccents(data,chosen,track.title).accents;
    const start = interval.start ?? (Number.isFinite(line?.start) ? line.start : previousStart ?? position);
    const following=data.rows[chosen.index+1]?.start;
    const cueLimit=hasCues && line.end>firstCue ? line.end+cueShift : Infinity;
    const captionEnd=Math.min(interval.end>start ? interval.end : Infinity,cueLimit);
    let aligned;
    if (estimated && Number.isFinite(interval.start)) {
      const limit=Math.min(captionEnd,following>start ? following : start+12);
      aligned=alignLyricWords(words,timedLines,start,limit,edition ?? 0);
      // A previously loaded source can fill gaps without extra network requests.
      if (!aligned && key===lyricsTrack) {
        for (const other of lyricResults.values()) {
          if (!other.wordTiming || other.lines===timedLines) continue;
          aligned=alignLyricWords(words,other.lines,start,limit);
          if (aligned) break;
        }
      }
    }
    let predicted;
    if (estimated && !aligned) {
      predicted=predictLyricWords(data.rows,chosen.index,start,captionEnd);
      if (theme.lyricLookahead) {
        prepareLyricPreview(media);
        predicted=previewLyricWords(predicted,chosen,lyricPreview?.attacks,lyricOffset(track,wave)/1000);
      }
    }
    const layer = document.createElement('span');
    layer.className = active.className;
    layer.dataset.ymcLyric = effect;
    layer.dataset.ymcPaint = get('Paint');
    if (motion !== 'none') layer.dataset.ymcMotion = motion;
    layer.dataset.timing = exact ? 'word' : aligned ? 'aligned' : 'estimated';
    layer.setAttribute('aria-hidden','true');
    const entries = [];
    let cue=0, offset=0, cueOffset=0;
    const cues = line?.words || [];
    const cueEnd = i => {
      const {start,end,key}=cues[i];
      if (end>start) return end;
      const next=cues[i+1]?.start;
      if (next-start>=lyricPauseMin+1.8) return start+Math.min(1.8,.35+spokenWeight(key)*.42);
      return next ?? (line.end>start ? line.end : start+.4);
    };
    const cueAt = (i,characters) => cues[i].start + (cueEnd(i)-cues[i].start)*characters/cues[i].key.length + cueShift;
    for (const token of tokens) {
      const key=lyricKey(token);
      if (!key) { layer.append(token); continue; }
      const word = document.createElement('span');
      word.className = 'ymc-lyric-word';
      word.toggleAttribute('data-natural-wrap',/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(token));
      let from,to;
      if (exact) {
        while (cue+1 < cues.length && offset >= cueOffset+cues[cue].key.length) cueOffset += cues[cue++].key.length;
        from = cueAt(cue,offset-cueOffset);
        offset += key.length;
        while (cue+1 < cues.length && offset > cueOffset+cues[cue].key.length) cueOffset += cues[cue++].key.length;
        to = cueAt(cue,offset-cueOffset);
      } else {
        ({from,to}=(aligned || predicted)[entries.length]);
      }
      word.toggleAttribute('data-keyword',theme.lyricKeywords && accents.has(key));
      word.toggleAttribute('data-hold',theme.lyricHold && key.length > 0 && to-from >= .72 && get('Paint') !== 'none' &&
        (!exact || Number.isFinite(cues[cue].end) || key.length >= 3 && to-from < 2));
      const glyphs = [];
      if (effect === 'drop' || effect === 'type' || effect === 'flow') {
        for (const {segment} of lyricGraphemes.segment(token)) {
          const glyph = document.createElement('span');
          glyph.textContent = segment;
          glyphs.push(glyph);
          word.append(glyph);
        }
      } else word.textContent = token;
      layer.append(word);
      entries.push({word,glyphs,from,to:exact ? Math.max(from+.04,to) : to,hold:word.hasAttribute('data-hold')});
    }
    active.parentElement.querySelector('[data-ymc-phrase]')?.remove();
    active.after(layer);
    active.setAttribute('data-ymc-replaced','');
    const pauses=[];
    if (exact || aligned) {
      if (entries[0]?.from-interval.start>=lyricPauseMin) {
        pauses.push({from:interval.start,to:entries[0].from,after:chosen,intro:chosen===data.rows.find(row=>row.key)});
      }
      for (let index=1; index<entries.length; index++) {
        const before=entries[index-1], after=entries[index];
        if (after.from-before.to>=lyricPauseMin) {
          pauses.push({from:before.to,to:after.from,before:chosen});
        }
      }
    }
    const last=entries.at(-1);
    if (last && following-last.to>=lyricPauseMin) {
      pauses.push({from:last.to,to:following,before:chosen,after:data.rows[chosen.index+1]});
    }
    lyricView = {native:active,row:chosen,media,layer,table:timedLines,signature,text,key,start,pauses,lastWordEnd:last?.to,
      analyseMedia:predicted?.length ? media : null};
    const amount=get('MotionAmount')/100;
    let breakState, previousTime;
    const tick = now => {
      lyricFrame=undefined;
      if (!slide.isConnected || document.hidden) { clearLyricView(); return; }
      const time=clockAt(now);
      const next=chooseLine(time,chosen);
      const lastWordEnd=entries.at(-1)?.to;
      const canFinish=playing() && !reducedMotion() && !pendingLyricSeek &&
        time>=chosen.start && Number.isFinite(lastWordEnd);
      const handoff=next!==chosen && !keepSungLine(chosen,next,time,lastWordEnd);
      let at=handoff && canFinish ? Math.min(time,lastWordEnd) : time;
      if (predicted?.length && !handoff) {
        if (pendingLyricSeek || media?.seeking || time<previousTime-.02 || time-previousTime>.35) {
          breakState=undefined;
          lyricView.holding=false;
          if (chosen.prediction?.revision!==chosen.revision) {
            clearLyricView();
            syncLyrics(root);
            return;
          }
        }
        if (spectrumFrame===undefined && now>=spectrumCheckAt && analysingLyrics()) syncSpectrumAnimation();
        const input=media && spectrumInput?.media===media && spectrumInput.heard &&
          now-spectrumInput.signalAt<160 ? spectrumInput : null;
        if (input && playing() && !pendingLyricSeek && !breakState) breakState={};
        if (breakState) {
          if (playing()) {
            at=predictedLyricTime(breakState,predicted,time,input,chosen);
            at=observeLyricTail(breakState,predicted,time,input,chosen,following,at);
            at=Math.max(breakState.at ?? -Infinity,at);
            lyricView.holding=time>=last.to && at<last.to;
            const end=breakState.finishedAt;
            if (Number.isFinite(end) && end!==lyricView.lastWordEnd) {
              lyricView.lastWordEnd=end;
              // Estimated lines only have a possible trailing gap.
              pauses.length=0;
              if (following-end>=lyricPauseMin) pauses.push({from:end,to:following,before:chosen,after:data.rows[chosen.index+1]});
            }
          } else at=breakState.at ?? time;
          breakState.at=at;
        }
        previousTime=time;
      }
      updatePause(time,pauses);
      for (const entry of entries) {
        const {word,glyphs,from,to,hold} = entry;
        const progress = Math.round(Math.max(0,Math.min(1,(at-from)/(to-from))) * 1000)/10;
        const sung = at >= from;
        const lift=effect==='flow' ? Math.round(lyricLift(at,from,to)*1000)/1000 : 0;
        if (progress === entry.progress && sung === entry.sung && lift===entry.lift) continue;
        entry.progress = progress;
        entry.sung = sung;
        entry.lift = lift;
        word.toggleAttribute('data-sung',sung);
        word.toggleAttribute('data-current',sung && progress < 100);
        word.style.setProperty('--fill',progress+'%');
        word.style.setProperty('--enter',String(1 - (1 - progress / 100) ** 3));
        const phase=progress/100;
        const glow=hold ? lyricEase(phase/.68)*(1-lyricEase((phase-.76)/.24))*
          (.45+.55*lyricEase((to-from-.72)/1.1)) : 0;
        if (hold) word.style.setProperty('--halo',(.145*glow).toFixed(3)+'em');
        if (effect==='flow') word.style.setProperty('--ymc-flow-lift',(-.037*lift).toFixed(4)+'em');
        if (motion !== 'none' && sung && progress < 100) {
          const phase=progress/100;
          const envelope=Math.sin(Math.PI*phase)*amount;
          const grow=motion==='focus' ? .13 : motion==='lift' ? .035 : .075;
          word.style.setProperty('--word-scale',motion==='stretch' ? (1+.16*envelope)+' '+(1-.04*envelope) : 1+grow*envelope);
          word.style.setProperty('--word-lift',motion==='lift' ? ((effect==='flow' ? -.045 : -.10)*envelope)+'em' : '0px');
          const tilt=motion==='tilt' ? 3.5*envelope : motion==='tremble' ?
            1.4*envelope*Math.sin(Math.min(1,(at-from)/.55)*3*Math.PI) : 0;
          word.style.setProperty('--word-tilt',tilt+'deg');
        }
        glyphs.forEach((glyph,i) => {
          glyph.style.setProperty('--glyph-fill',Math.max(0,Math.min(100,progress*glyphs.length-i*100))+'%');
          if (effect==='flow') {
            const glyphFrom=from+(to-from)*i/glyphs.length;
            const glyphTo=from+(to-from)*(i+1)/glyphs.length;
            glyph.style.setProperty('--ymc-glyph-lift',(-.025*lyricLift(at,glyphFrom,glyphTo)).toFixed(4)+'em');
            if (hold) glyph.style.setProperty('--ymc-glyph-glow',(.155*glow*lyricEase((at-glyphFrom)/.32)).toFixed(3)+'em');
            return;
          }
          const phase = Math.max(0,Math.min(1,Math.min(1,(at-from)/Math.min(to-from,.55)) * (glyphs.length + 1) - i));
          glyph.style.setProperty('--reveal', String(effect === 'type' ? .22 + .78 * phase : 1 - (1 - phase) ** 3));
        });
      }
      if (handoff) syncLyrics(root);
      else lyricFrame = requestAnimationFrame(tick);
    };
    tick(performance.now());
  }

  // At startup Sonata exposes its deferred timecode control before it
  // registers MediaSession's seekto handler. Commit via the same control.
  function seekNativeTimecode(root,time) {
    const wave=document.querySelector('[data-test-id="VIBE_PLAYERBAR_TIMECODE_SLIDER"]');
    const range=wave?.querySelector('input[type="range"],[role="slider"]') || nativeRange(root) ||
      nativeRange(nativePlayer()) || root.querySelector('[class*="sliderContainer__"] input[type="range"]');
    if (!range || range.disabled || range.getAttribute('aria-disabled')==='true') return false;
    const key=Object.keys(range).find(name=>name.startsWith('__reactFiber$'));
    for (let fiber=range[key],depth=0;fiber && depth<20;fiber=fiber.return,depth++) {
      const props=fiber.memoizedProps;
      if (props?.mode==='deferred' && Number.isFinite(props.maxValue) && typeof props.onChange==='function') {
        if (props.disabled) return false;
        props.onChange(Math.min(time,props.maxValue),true);
        return true;
      }
    }
    if (!(range instanceof HTMLInputElement)) return false;
    const duration=lyricSessionPosition?.duration || currentMedia()?.duration;
    const value=Number(range.max)===1 && duration>0 ? time/duration : time;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(range,String(value));
    range.dispatchEvent(new Event('input',{bubbles:true}));
    range.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true}));
    range.dispatchEvent(new Event('change',{bubbles:true}));
    return true;
  }

  function seekLyric(root,event) {
    const row=event.target.closest?.(lyricRow);
    if (!row || !root.contains(row) || event.defaultPrevented || event.button!==0) return;
    if (!row.closest('[data-ymc-fallback-lyrics]') && root.querySelector('[class*="root_withVisibleScrolledLyrics__"]')) return;
    const {start}=nativeLyricInterval(row);
    if (!Number.isFinite(start)) return;
    const time=start+.01;
    if (clientSeek) clientSeek({action:'seekto',seekTime:time,fastSeek:false});
    else {
      if (!seekNativeTimecode(root,time)) return;
      const metadata=navigator.mediaSession?.metadata;
      startupSeek={time,title:metadata?.title,artist:metadata?.artist,at:performance.now()};
    }
    if (lyricClock) pendingLyricSeek={identity:lyricClock.identity,position:time,at:performance.now()};
    event.preventDefault();
  }

  let waveLyrics, waveLyricsButton, waveLyricsOpen=false, waveLyricsRequest, waveLyricsAttempt, waveLyricsHero, waveLyricScrollAt=-Infinity;
  let waveArt=[], waveArtHero, waveArtExit;
  let waveProbeKey='', waveProbeTimer;
  // Only check a settled track. The normal resolver owns cancellation, the
  // per-track cache and source priority. Stop probing on the first real row.
  function waveProbeReady(key) {
    if (waveProbeKey!==key) {
      clearTimeout(waveProbeTimer);
      waveProbeKey=key;
      waveProbeTimer=key ? setTimeout(()=>{
        waveProbeTimer=undefined;
        refresh(false);
      },350) : undefined;
    }
    return Boolean(key && waveProbeTimer===undefined);
  }
  const hasWaveText=lines=>Boolean(lines?.some(row=>meaningfulLyric(row.text)));
  function cachedWaveText(key) {
    const results=lyricResultCache.get(key);
    if (results) for (const result of results.values()) if (hasWaveText(result.lines)) return true;
    return false;
  }
  function writeLyricRows(element,lines) {
    const fragment=document.createDocumentFragment();
    const plain=!usableWaveLines(lines);
    element.toggleAttribute('data-ymc-plain-lyrics',plain);
    for (const line of lines) {
      if (!meaningfulLyric(line.text)) continue;
      if (plain) {
        const paragraph=document.createElement('p');
        paragraph.textContent=line.text;
        fragment.append(paragraph);
        continue;
      }
      if (!Number.isFinite(line.fromSec)) continue;
      const button=document.createElement('button');
      button.type='button';
      button.dataset.testId='SYNC_LYRICS_LINE';
      button.dataset.ymcStart=line.fromSec;
      if (Number.isFinite(line.toSec)) button.dataset.ymcEnd=line.toSec;
      const text=document.createElement('span');
      text.className='SyncLyricsLine_root__ymc';
      text.textContent=line.text;
      button.append(text);
      fragment.append(button);
    }
    element.replaceChildren(fragment);
  }

  let externalLyricsInput, externalLyricsReference, externalLyricsOutput;
  function externalLyricRows(reference) {
    if (externalLyricsInput!==timedLines || externalLyricsReference!==reference) {
      externalLyricsInput=timedLines;
      externalLyricsReference=reference;
      const spelling=new Map((reference || []).filter(line=>meaningfulLyric(line.text)).map(line=>[lyricKey(line.text),line.text]));
      externalLyricsOutput=timedLines.map(row=>({text:spelling.get(lyricKey(row.text)) || row.text,fromSec:row.start,toSec:row.end}));
    }
    return externalLyricsOutput;
  }
  const plainRows = new WeakMap();
  function plainRecordingRows(lines) {
    if (!lines?.length) return null;
    if (!plainRows.has(lines)) plainRows.set(lines, lines.map(({text})=>({text,fromSec:NaN,toSec:NaN})));
    return plainRows.get(lines);
  }
  const usableWaveLines=lines=>Boolean(lines?.some(line=>meaningfulLyric(line.text) && Number.isFinite(line.fromSec)));
  function syncWaveLyrics(hero,track) {
    if (waveLyricsHero!==hero) {
      waveLyricsHero?.removeAttribute('data-ymc-wave-lyrics-open');
      waveLyricsHero?.querySelector(':scope > [data-ymc-wave-floating]')?.remove();
      waveLyricsButton?.remove();
      waveLyrics?.parentElement?.remove();
      waveLyricsButton=waveLyrics=null;
      if (waveLyricsHero) {
        const tools=lyricTools.get(waveLyricsHero);
        tools?.tools.remove();
        tools?.badge.remove();
        lyricTools.delete(waveLyricsHero);
      }
      waveLyricsHero?.removeAttribute('data-ymc-wave-lyrics-host');
      waveLyricsHero=hero;
    }
    if (!hero || !theme.waveLyricsButton) {
      waveProbeReady('');
      waveLyricsButton?.remove();
      waveLyricsButton=null;
      waveLyrics?.parentElement?.remove();
      waveLyrics=null;
      hero?.removeAttribute('data-ymc-wave-lyrics-host');
      hero?.removeAttribute('data-ymc-wave-lyrics-open');
      hero?.querySelector(':scope > [data-ymc-wave-floating]')?.remove();
      if (!theme.waveLyricsButton) waveLyricsOpen=false;
      moveWaveArt(hero,false);
      return;
    }
    hero.setAttribute('data-ymc-wave-lyrics-host','');
    let bar=!theme.hideVibeControls && hero.querySelector(SELECTOR.vibeControls);
    const floating=hero.querySelector(':scope > [data-ymc-wave-floating]');
    if (!bar) {
      bar=floating || document.createElement('div');
      if (!floating) {
        bar.dataset.ymcWaveFloating='';
        bar.className='ymc-wave-lyrics-floating';
        hero.append(bar);
      }
    } else floating?.remove();
    if (!waveLyricsButton) {
      const button=waveLyricsButton=document.createElement('button');
      button.type='button';
      button.dataset.ymcWaveLyricsButton='';
      button.setAttribute('aria-label','Текст трека');
      button.setAttribute('aria-controls','ymc-wave-song-text');
      button.title='Текст трека';
      button.innerHTML=songTextIcon;
      button.addEventListener('click',()=>{
        waveLyricsOpen=!waveLyricsOpen;
        if (waveLyricsOpen) waveLyricsAttempt=null;
        waveLyricScrollAt=-Infinity;
        refresh();
      });
    }
    if (waveLyricsButton.parentElement!==bar) bar.append(waveLyricsButton);
    const lyrics=clientModel?.fullscreenPlayer?.syncLyrics;
    const entity=discordPlayerState?.entityMeta;
    // MediaSession can advance before the client's player model.
    const id=track.trackId ? (String(entity?.id)===track.trackId ? entity.id : null) :
      entity?.title===track.title ? entity?.id : null;
    const canLoad=Boolean(lyrics && id!=null && entity.isSyncLyricsAvailable);
    const nativeLines=canLoad && String(lyrics.currentTrackId)===String(id) && lyrics.isResolved ? lyrics.lines : null;
    const resolvedNative=!canLoad || Boolean(nativeLines) || waveLyricsAttempt===id && waveLyricsRequest!==id;
    const trackKey=timedLyricKey(track);
    const autoHide=theme.hideWaveLyricsWithoutText && !homeDraft;
    const nativeText=hasWaveText(nativeLines);
    const cached=autoHide && cachedWaveText(trackKey);
    const probe=waveProbeReady(autoHide && !waveLyricsOpen && !nativeText && !cached ? trackKey : '');
    ensureTimedLyrics(track,waveLyricsOpen || probe && resolvedNative && !lyricsLookupComplete,
      nativeText ? 'ready' : resolvedNative ? 'missing' : 'pending',()=>nativeLines.map(row=>row.text).join('\n'));
    const lines=timedLines.length ? externalLyricRows(track.recording ? null : nativeLines) :
      track.recording ? plainRecordingRows(nativeLines) : nativeLines;
    const hasLines=lines===nativeLines ? nativeText : hasWaveText(lines);
    // An availability flag is only a hint. Empty native responses, including
    // instrumental markers, still need the same fallback search as a click.
    // Keep the previous layout while a new track is being checked. Do not
    // collapse the controls between a native miss and a successful fallback.
    const checking=autoHide && !hasLines && !cached && !nativeText && Boolean(trackKey || canLoad) &&
      (!resolvedNative || Boolean(trackKey) && !lyricsLookupComplete);
    const hide=autoHide && !hasLines && !cached && !nativeText && (!checking || waveLyricsButton.hidden);
    if (waveLyricsButton.hidden!==hide) {
      waveLyricsButton.hidden=hide;
      if (theme.homeLayout) syncHomeLayout(hero);
    }
    if (bar.hasAttribute('data-ymc-wave-floating')) bar.toggleAttribute('hidden',hide);
    const notice=!hide && theme.lyricNotice && waveLyricsOpen && !hasLines && lyricsLookupComplete && resolvedNative;
    const visible=waveLyricsOpen && (hasLines || notice);
    waveLyricsButton.disabled=!canLoad && !trackKey;
    waveLyricsButton.setAttribute('aria-expanded',String(visible));
    waveLyricsButton.setAttribute('aria-busy',String(checking || waveLyricsOpen && canLoad && waveLyricsRequest===id));
    if (!waveLyrics) {
      const column=document.createElement('div');
      column.dataset.ymcWaveLyricsColumn='';
      waveLyrics=document.createElement('section');
      waveLyrics.id='ymc-wave-song-text';
      waveLyrics.dataset.ymcWaveLyrics='';
      waveLyrics.style.setProperty('scrollbar-width','none','important');
      waveLyrics.setAttribute('aria-label','Текст трека');
      waveLyrics.addEventListener('click',event=>seekLyric(waveLyrics,event));
      waveLyrics.addEventListener('wheel',()=>{waveLyricScrollAt=performance.now();},{passive:true});
      column.append(waveLyrics);
      hero.append(column);
    }
    waveLyrics.dataset.side=theme.waveLyricSide;
    waveLyrics.toggleAttribute('data-visible',visible);
    waveLyrics.toggleAttribute('data-ymc-wave-fallback',visible && hasLines && lines!==nativeLines);
    waveLyrics.toggleAttribute('data-ymc-lyrics-notice',notice);
    waveLyrics.inert=!visible;
    hero.toggleAttribute('data-ymc-wave-lyrics-open',visible);
    const padding=Math.round(waveLyrics.clientHeight*.42)+'px';
    if (waveLyrics.style.getPropertyValue('--ymc-wave-words-padding')!==padding) waveLyrics.style.setProperty('--ymc-wave-words-padding',padding);
    moveWaveArt(hero,visible);
    if (!waveLyricsOpen && !probe) return;

    if (canLoad && !nativeLines && waveLyricsRequest==null && waveLyricsAttempt!==id) {
      waveLyricsAttempt=waveLyricsRequest=id;
      Promise.resolve().then(()=>lyrics.getData(id)).catch(()=>{}).finally(()=>{
        if (waveLyricsRequest===id) waveLyricsRequest=null;
        refresh(false);
      });
    }
    // Keep the last rendered rows mounted while the column fades out.
    if (!visible) return;
    if (!notice && waveLyrics.lyricLines===lines && waveLyrics.lyricSource===lyricsActiveSource &&
      waveLyrics.lyricTrack===lyricsTrack) return;
    const key=notice ? lyricsTrack+':notice' : JSON.stringify([lyricsTrack,lyricsActiveSource,lines.map(({fromSec,toSec,text})=>[fromSec,toSec,text])]);
    if (waveLyrics.dataset.track===key) return;
    waveLyrics.dataset.track=key;
    waveLyrics.lyricLines=notice ? null : lines;
    waveLyrics.lyricTrack=lyricsTrack;
    waveLyrics.lyricSource=lyricsActiveSource;
    waveLyricScrollAt=-Infinity;
    waveLyrics.scrollTo({top:0,behavior:'instant'});
    if (notice) writeLyricsNotice(waveLyrics,track);
    else writeLyricRows(waveLyrics,lines);
  }

  function moveWaveArt(hero,open) {
    const transport=[SELECTOR.vibe,SELECTOR.vibeControls,SELECTOR.vibeTrack].join(',');
    const selector=[PORTRAIT,VIBE_ALBUM,SELECTOR.vibeArtist,transport].join(',');
    if (!open && !waveArt.length && !waveArtExit) return;
    const safeBounds=open && hero?.getBoundingClientRect();
    const split=open && safeBounds?.width>0 && !homeDraft;
    if (!open && hero && hero===waveArtHero && waveArt.length && !reducedMotion()) {
      if (!waveArtExit) {
        for (const element of waveArt) {
          element.style.setProperty('--ymc-art-x','0px');
          element.style.setProperty('--ymc-art-y','0px');
          element.style.setProperty('--ymc-art-scale','1');
        }
        waveArtExit=setTimeout(()=>moveWaveArt(null,false),680);
      }
      return;
    }
    if (waveArtExit) clearTimeout(waveArtExit);
    waveArtExit=null;
    waveArtHero=split ? hero : null;
    const candidates=split ? [...hero.querySelectorAll(selector)].filter(node=>node.getClientRects().length) : [];
    const elements=candidates.filter(node=>!candidates.some(parent=>parent!==node && parent.contains(node)));
    for (const element of waveArt) if (!elements.includes(element)) {
      element.removeAttribute('data-ymc-wave-art');
      element.removeAttribute('data-ymc-wave-controls');
      element.style.removeProperty('--ymc-art-x');
      element.style.removeProperty('--ymc-art-y');
      element.style.removeProperty('--ymc-art-scale');
    }
    waveArt=elements;
    if (!split) return;
    const lyricOnRight=theme.waveLyricSide==='right';
    const gutter=Math.min(20,safeBounds.width*.025);
    const middle=safeBounds.left+safeBounds.width/2;
    const left=lyricOnRight ? safeBounds.left+gutter : middle+gutter;
    const right=lyricOnRight ? middle-gutter : safeBounds.right-gutter;
    const center=(left+right)/2;
    const scaleLimit=safeBounds.width<620 ? .62 : .75;
    const geometry=elements.map(element=>{
      const {box,ink}=measureHome(element.matches(SELECTOR.vibeArtist) ? 'title' : '',element);
      const style=getComputedStyle(element);
      const scale=parseFloat(style.scale)||1;
      const photo=element.matches(PORTRAIT) && element.querySelector('img');
      const image=photo && photo.getBoundingClientRect();
      let artWidth=ink.width/scale, artHeight=box.height/scale;
      if (image?.width && image.height && photo.naturalWidth && photo.naturalHeight) {
        const fit=Math.min(image.width/photo.naturalWidth,image.height/photo.naturalHeight)/scale;
        artWidth=fit*photo.naturalWidth;
        artHeight=fit*photo.naturalHeight;
      }
      const width=ink.width/scale;
      const inkCenter=(ink.left+ink.right)/2;
      const transform=style.transform==='none' ? null : new DOMMatrixReadOnly(style.transform);
      const origin=(inkCenter-box.left)/scale-(parseFloat(style.transformOrigin)||0)+(transform?.m41 || 0);
      const x=inkCenter-(parseFloat(style.translate)||0)-(scale-1)*origin;
      // Undo the in-flight transform before measuring the destination.
      const dy=parseFloat(style.translate.split(' ')[1])||0;
      const height=box.height/scale;
      const autoFit=style.getPropertyValue('--ymc-fit-portrait').trim()==='1' && element.matches(PORTRAIT);
      const oy=(autoFit ? height : parseFloat(style.transformOrigin.split(' ')[1])||0)-(transform?.m42 || 0);
      const top=box.top-dy+(scale-1)*oy;
      const normalSize=width ? Math.min(scaleLimit,(right-left)/width) : scaleLimit;
      const project=y=>top+oy+((y-box.top)/scale-oy)*normalSize;
      const album=element.matches(transport) && element.querySelector(VIBE_ALBUM);
      const albumTop=album && album.getClientRects().length && getComputedStyle(album).visibility!=='hidden'
        ? project(album.getBoundingClientRect().top) : Infinity;
      return {element,width,origin,x,height,bottom:top+height,normalSize,oy,artWidth,artHeight,
        inset:image?.height ? (box.bottom-image.bottom)/scale : 0,
        inkBottom:project(ink.bottom),inkTop:Math.min(project(ink.top),albumTop),visible:style.visibility!=='hidden',
        autoFit};
    });
    const portrait=geometry.find(entry=>entry.element.matches(PORTRAIT));
    const title=geometry.find(entry=>entry.visible && entry.element.matches(SELECTOR.vibeArtist));
    const portraitTop=Math.max(safeBounds.top,title?.inkBottom ?? safeBounds.top)+gutter;
    let portraitBottom=safeBounds.bottom-gutter;
    for (const entry of geometry) {
      if (entry.visible && entry.element.matches(VIBE_ALBUM+','+transport) && entry.inkTop>portraitTop+gutter)
        portraitBottom=Math.min(portraitBottom,entry.inkTop-gutter);
    }
    for (const entry of geometry) {
      const {element,width,origin,x,bottom,height}=entry;
      let size=entry.normalSize, dy=0;
      if (entry===portrait && entry.autoFit && height && width && portraitBottom>portraitTop) {
        size=Math.min((right-left)/entry.artWidth,(portraitBottom-portraitTop)/entry.artHeight);
        dy=portraitBottom-bottom-(size-1)*(height-entry.oy)+entry.inset*size;
      }
      const half=(entry.autoFit ? entry.artWidth : width)*size/2;
      const target=portrait && element.matches(VIBE_ALBUM) ? center+(x-portrait.x)*size : center;
      const aligned=Math.max(left+half,Math.min(right-half,target));
      const shift=aligned-x-(size-1)*origin;
      element.toggleAttribute('data-ymc-wave-controls',element.matches(transport));
      if (!element.hasAttribute('data-ymc-wave-art')) element.dataset.ymcWaveArt='';
      element.style.setProperty('--ymc-art-x',shift.toFixed(2)+'px');
      element.style.setProperty('--ymc-art-y',dy.toFixed(2)+'px');
      element.style.setProperty('--ymc-art-scale',size.toFixed(4));
    }
  }

  let stagedDeck, stagedBounds, stagedSplit, deckAnimation, stagedMotionStart;
  function animateFullscreenDeck(stage) {
    const managed=stage?.matches('[data-ymc-scene],[data-ymc-managed-full-lyrics]');
    const deck=managed && stage.querySelector(fullscreenDeck);
    if (!deck) {
      deckAnimation?.cancel();
      deckAnimation=stagedDeck=stagedBounds=stagedSplit=stagedMotionStart=null;
      return;
    }
    const split=Boolean(stage.querySelector(activeLyricSide));
    if (stagedDeck!==deck) {
      deckAnimation?.cancel();
      stagedMotionStart=null;
      stagedDeck=deck;stagedBounds=deck.getBoundingClientRect();stagedSplit=split;
      return;
    }
    const animating=deckAnimation?.playState==='running';
    if (stagedSplit===split && animating) return;
    const previous=stagedMotionStart || (animating ? deck.getBoundingClientRect() : stagedBounds);
    stagedMotionStart=null;
    deckAnimation?.cancel();
    const next=deck.getBoundingClientRect();
    stagedBounds=next;
    if (stagedSplit===split || reducedMotion() || !previous?.width || !next.width) {stagedSplit=split;return;}
    stagedSplit=split;
    if (split) {
      const pane=stage.querySelector(activeLyricSide);
      pane?.animate([{opacity:0,translate:(theme.lyricSide==='left' ? '-16px' : '16px')+' 0'},{opacity:1,translate:'none'}],
        {duration:360,easing:'ease-out'});
    }
    const dx=previous.left-next.left+(previous.width-next.width)/2;
    const dy=previous.top-next.top+(previous.height-next.height)/2;
    const scale=previous.width/next.width;
    if (Math.abs(dx)<1 && Math.abs(dy)<1 && Math.abs(scale-1)<.01) return;
    deckAnimation=deck.animate([
      {translate:dx+'px '+dy+'px',scale:String(scale)},
      {translate:'0px 0px',scale:'1'}
    ],{duration:420,easing:'cubic-bezier(.25,.68,.25,1)',composite:'add'});
  }

  const lyricOffsetLimitMs=10000;
  const lyricOffsetStorage='ymc:lyric-offset-by-track:v1';
  const lyricOffsets = new Map();
  try {
    for (const [key,value] of Object.entries(JSON.parse(localStorage.getItem(lyricOffsetStorage) || '{}'))) {
      if (typeof value==='number' && Math.abs(value)<=lyricOffsetLimitMs) lyricOffsets.set(key,value);
    }
  } catch { /* Corrupt or unavailable storage starts with an empty list. */ }

  function lyricOffsetKey(track) {
    if (track?.recording) return timedLyricKey(track);
    if (track?.trackId) return 'id:'+track.trackId;
    if (!track?.title || !track.artist) return '';
    return 'meta:'+JSON.stringify([track.title,track.artist,track.album || '',Math.round(track.duration)||0]);
  }

  const lyricOffsetEnabled = wave => wave && !theme.waveOffsetButtonSame ? theme.waveLyricOffsetButton : theme.lyricOffsetButton;
  const lyricOffset = (track,wave) => lyricOffsetEnabled(wave) ? lyricOffsets.get(lyricOffsetKey(track)) || 0 : 0;

  function setLyricOffset(key,value) {
    if (!key || !Number.isFinite(value)) return;
    const offset=Math.min(lyricOffsetLimitMs,Math.max(-lyricOffsetLimitMs,Math.round(value)));
    if (offset) lyricOffsets.set(key,offset);
    else lyricOffsets.delete(key);
    try { localStorage.setItem(lyricOffsetStorage,JSON.stringify(Object.fromEntries(lyricOffsets))); }
    catch { /* The correction remains usable in this session. */ }
    refresh(false);
  }

  let lyricCredit='';
  const lyricTools=new WeakMap();
  let nativeLyricsMenu, cancelNativeLyricsProbe;
  const nativeLyricsTrigger=VIBE_VISIBILITY.hideVibeMenu+
    ',button[data-test-id^="VIBE_CONTEXT_MENU"][data-test-id$="BUTTON"],button[class*="FullscreenPlayerDesktopControls_menuButton__"]';
  const barLyricsTrigger=':is(button,[role=button]):is([data-test-id*="CONTEXT_MENU"],[class*="menuButton" i],[class*="ContextMenu"],[aria-expanded],[aria-haspopup],[aria-label*="Ещё" i],[aria-label*="Еще" i],[aria-label*="меню" i],[aria-label*="more" i],[title*="Ещё" i])';
  const trackMenuPanel='[role=menu],[class*="ContextMenu_menu__"],[data-test-id="CONTEXT_MENU"]';
  const waveQueueItem='[data-test-id="VIBE_CONTEXT_MENU_PLAY_QUEUE_ITEM"]';
  const trackMenuAction='button,a,[role=menuitem],[data-test-id^="VIBE_CONTEXT_MENU_"]';
  const queueLabel=/^(открыть очередь|open queue)$/i;
  const trackMenuLabel=/^(открыть очередь|скачать|мини-плеер|перейти к треку|перейти к альбому|играть следующим|добавить в конец очереди|о треке|open queue|download|mini player|play next|add to queue|about the track)$/i;
  const visibleTrackMenu=node=>node?.isConnected && !node.closest('[hidden],[aria-hidden=true],[data-state=closed]') && node.getClientRects().length &&
    getComputedStyle(node).visibility!=='hidden';
  function discardClosedTrackMenu() {
    const current=nativeLyricsMenu;
    if (!current) return;
    // A native action can unmount the popup or switch players without clicking ⋯.
    // The trigger itself often survives the round trip through the lyrics view.
    if (!current.host.isConnected || (current.fallback ? !visibleTrackMenu(current.trigger) :
        !visibleTrackMenu(current.menu))) nativeLyricsMenu=null;
  }
  function trackMenuContaining(item) {
    const panel=item.closest(trackMenuPanel);
    if (panel && panel!==item && visibleTrackMenu(panel)) return panel;
    for (let parent=item.parentElement, depth=0; parent && parent!==document.body && depth<5; parent=parent.parentElement,depth++) {
      const actions=[...parent.children].filter(child=>child.matches(trackMenuAction) ||
        child.querySelector(trackMenuAction) || trackMenuLabel.test(child.textContent.trim()));
      if (actions.length>=2 && visibleTrackMenu(parent)) return parent;
    }
    return null;
  }
  function nativeWaveQueue() {
    return [...document.querySelectorAll(waveQueueItem)].find(visibleTrackMenu);
  }
  function findNativeLyricsMenu(trigger,wave,known,regular,previousMenus) {
    const id=trigger.getAttribute('aria-controls');
    const controlled=id ? document.getElementById(id) : null;
    if (visibleTrackMenu(controlled)) return controlled;
    if (wave) {
      const exact=nativeWaveQueue();
      if (exact) return trackMenuContaining(exact);
    }
    const visible=[...document.querySelectorAll(trackMenuPanel)].filter(node=>visibleTrackMenu(node) && (!regular || !previousMenus.has(node)));
    const recognizable=visible.find(node=>/открыть очередь|перейти к треку|играть следующим|добавить в конец очереди|текст песни|показать текст|скрыть текст|show lyrics|hide lyrics|open queue|play next|add to queue/i.test(node.textContent));
    if (recognizable || known && visible.length===1) return recognizable || visible[0];
    if (!regular) {
      const queue=[...document.querySelectorAll('button,[role=menuitem],a,span')].find(item=>
        queueLabel.test(item.textContent.trim()) && visibleTrackMenu(item));
      if (queue) return trackMenuContaining(queue);
    }
    if (regular) {
      const item=[...document.querySelectorAll('[data-test-id*="PLAY_NEXT"],[data-test-id*="ADD_TO_QUEUE"],button,[role=menuitem],span')].find(node=>
        /^(играть следующим|добавить в конец очереди|play next|add to queue)$/i.test(node.textContent.trim()) &&
        visibleTrackMenu(node) && !previousMenus.has(trackMenuContaining(node)));
      if (item) return trackMenuContaining(item);
    }
    return null;
  }
  function nativeLyricsMenuClick(event) {
    const known=event.target.closest?.(nativeLyricsTrigger);
    const transport=event.target.closest?.(VIBE_TRANSPORT);
    const pressed=event.target.closest?.('button,[role=button]');
    const barTrigger=event.target.closest?.(barLyricsTrigger) ||
      (pressed?.closest(SELECTOR.barInfo+','+SELECTOR.barTitle+',[class*="Meta_root__"],[class*="Meta_titleContainer__"]') ? pressed : null);
    const bar=barTrigger?.closest(SELECTOR.player);
    const trigger=known || (transport && event.target.closest?.('button,[role=button]')) || (bar && barTrigger);
    if (!trigger || trigger.closest('.ymc-lyrics-tools') || trigger.matches(VIBE_LYRICS_BUTTON+','+lyricButtonSelector)) return;
    const hero=activeHero?.contains(trigger) ? activeHero : trigger.closest(VIBE_HERO);
    const stage=lyricsStage?.contains(trigger) ? lyricsStage : trigger.closest(SELECTOR.fullscreen);
    const host=hero || stage || bar;
    if (!host) return;
    const regular=!hero && !stage;
    if (!regular && !known && !trigger.matches('[aria-haspopup]')) return;
    const previousMenus=regular ? new Set([...document.querySelectorAll(trackMenuPanel)].filter(visibleTrackMenu)) : null;
    cancelNativeLyricsProbe?.();
    discardClosedTrackMenu();
    const sameTrigger=nativeLyricsMenu?.trigger===trigger;
    if (sameTrigger && nativeLyricsMenu.fallback) {
      nativeLyricsMenu=null;
      queueMicrotask(()=>refresh(false));
    }
    const wave=Boolean(hero);
    let active=true;
    const observer=new MutationObserver(()=>find());
    const timer=setTimeout(()=>find(true),600);
    cancelNativeLyricsProbe=()=>{
      active=false;
      observer.disconnect();
      clearTimeout(timer);
      cancelNativeLyricsProbe=null;
    };
    function find(timedOut=false) {
      if (!active) return;
      if (!host.isConnected || !trigger.isConnected) { cancelNativeLyricsProbe(); return; }
      const menu=findNativeLyricsMenu(trigger,wave,known || regular,regular,previousMenus);
      if (!menu && !timedOut) return;
      cancelNativeLyricsProbe();
      if (!menu && (!known || regular || sameTrigger)) {
        discardClosedTrackMenu();
        return;
      }
      nativeLyricsMenu={host,trigger,menu,fallback:!menu};
      const track=fullscreenTrack(wave || regular ? null : host,discordTrack(regular ? host : nativePlayer()));
      if (regular) ensureTimedLyrics(track,false);
      syncLyricTools(host,wave,track,regular);
    }
    observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-hidden','data-state','hidden']});
    queueMicrotask(()=>find());
  }
  function openTrackLyrics(host,wave) {
    if (wave) {
      if (!waveLyricsOpen) waveLyricsButton?.click();
    } else if (!fullscreenTextOpen(host)) {
      fullscreenTextChoices.set(host,true);
      const button=host.querySelector(lyricButtonSelector);
      if (button && !button.hasAttribute('data-ymc-full-lyrics-toggle')) button.click();
    }
  }
  const nativeTextAction=/^(?:(?:показать|скрыть) текст(?: песни| трека)?|(?:show|hide) lyrics)$/i;
  // The client omits the lyrics item for tracks without native timing data.
  // Keep the queue row's native styling and invoke the same fullscreen action.
  function syncWaveLyricsItem(menu,track) {
    const existing=menu.querySelector('[data-ymc-wave-lyrics-item]');
    const queue=menu.querySelector(waveQueueItem) || [...menu.querySelectorAll('button,[role=menuitem]')].find(item=>
      queueLabel.test(item.textContent.trim()));
    const stock=menu.querySelector('[data-test-id="VIBE_CONTEXT_MENU_SYNC_LYRICS_ITEM"]') ||
      [...menu.querySelectorAll('button,[role=menuitem]')].find(item=>item!==existing &&
        (nativeTextAction.test(item.textContent.trim()) || nativeTextAction.test(item.getAttribute('aria-label'))));
    if (!queue || stock || !theme.fullLyrics || !timedLyricKey(track)) {
      existing?.remove();
      return;
    }
    if (existing?.nextElementSibling===queue) return;
    existing?.remove();
    // On return from fullscreen the desktop bar may still be hidden.
    const player=(playerRootModel(queue) || clientModel || playerRootModel(document.querySelector(SELECTOR.player)))?.fullscreenPlayer;
    const opener=document.querySelector('button[data-test-id="FULLSCREEN_PLAYER_BUTTON"]');
    if (!player?.showSyncLyrics && !nativeLyricsButtonUsable(opener)) return;
    const item=queue.cloneNode(true);
    item.removeAttribute('id');
    item.removeAttribute('data-test-id');
    item.dataset.ymcWaveLyricsItem='';
    const label=/open queue/i.test(queue.textContent) ? 'Show lyrics' : 'Показать текст песни';
    item.setAttribute('aria-label',label);
    const text=document.createTreeWalker(item,NodeFilter.SHOW_TEXT);
    while (text.nextNode()) {
      if (queueLabel.test(text.currentNode.textContent.trim())) text.currentNode.textContent=label;
    }
    const icon=item.querySelector('svg');
    const use=icon?.querySelector('use');
    if (use) {
      const sprite='/icons/sprite.svg#syncLyrics_xxs';
      use.setAttributeNS('http://www.w3.org/1999/xlink','xlink:href',sprite);
      if (use.hasAttribute('href')) use.setAttribute('href',sprite);
    } else if (icon) icon.outerHTML=songTextIcon;
    item.onclick=event=>{
      event.stopPropagation();
      const trigger=nativeLyricsMenu?.trigger;
      if (trigger?.matches('[data-open],[aria-expanded=true]')) trigger.click();
      else menu.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true,cancelable:true}));
      pendingFullscreenText=performance.now()+2000;
      if (player?.showSyncLyrics) player.showSyncLyrics();
      else opener?.click();
    };
    queue.before(item);
  }

  function alignTrackMenu(tools,menu) {
    const row=[...menu.querySelectorAll(trackMenuAction+',[role=button],:scope > div,:scope > li')].find(item=>
      !tools.contains(item) && item.querySelector('svg') && item.textContent.trim() &&
      visibleTrackMenu(item) && item.offsetHeight>=28 && item.offsetHeight<=64);
    if (!row) return;
    const walker=document.createTreeWalker(row,NodeFilter.SHOW_TEXT);
    let label;
    while (walker.nextNode()) {
      if (walker.currentNode.textContent.trim() && !walker.currentNode.parentElement.closest('svg')) {
        label=walker.currentNode;
        break;
      }
    }
    if (!label) return;
    const range=document.createRange();
    range.selectNodeContents(label);
    const icon=row.querySelector('svg').getBoundingClientRect();
    const bounds=tools.getBoundingClientRect();
    const scale=bounds.width/tools.offsetWidth || 1;
    const inset=(icon.left-bounds.left)/scale;
    const gap=(range.getBoundingClientRect().left-icon.right)/scale;
    if (inset<0 || inset>48 || gap<0 || gap>36 || !icon.width) return;
    tools.style.setProperty('--ymc-menu-inset',inset+'px');
    tools.style.setProperty('--ymc-menu-gap',gap+'px');
    tools.style.setProperty('--ymc-menu-icon',icon.width/scale+'px');
    tools.style.setProperty('--ymc-menu-height',row.offsetHeight+'px');
    tools.style.setProperty('--ymc-menu-font',getComputedStyle(label.parentElement).font);
  }

  function renderAdjustment(input,value,label) {
    if (input.valueAsNumber!==value) input.value=value;
    if (input.getAttribute('aria-valuetext')===label) return;
    input.setAttribute('aria-valuetext',label);
    input.style.setProperty('--level',100*(value-input.min)/(input.max-input.min)+'%');
    input.previousElementSibling.disabled=value===Number(input.min);
    input.nextElementSibling.disabled=value===Number(input.max);
  }

  const playbackIcon=lyricIcon('<path d="M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4"/>');
  function createPlaybackMenu() {
    const details=document.createElement('details');
    details.className='ymc-playback';
    const control=(key,label,min,max,step)=>`
      <div data-control="${key}">
        <label for="ymc-track-${key}">${label}<output></output></label>
        <div class="ymc-adjust">
          <button type="button" data-adjust="-1" aria-label="Уменьшить ${label.toLowerCase()}">−</button>
          <input id="ymc-track-${key}" aria-label="${label}" type="range" min="${min}" max="${max}" step="${step}">
          <button type="button" data-adjust="1" aria-label="Увеличить ${label.toLowerCase()}">+</button>
        </div>
      </div>`;
    details.innerHTML=`<summary>${playbackIcon}<span>Тон и скорость</span></summary>
      <div class="ymc-playback-panel ymc-adjustments">
        ${control('pitch','Тон',-12,12,1)}
        ${control('speed','Скорость',50,200,5)}
        <button type="button" role="switch" aria-label="Сохранять тон">
          <span>Сохранять тон<small></small></span><i aria-hidden="true"></i>
        </button>
        <button type="button" data-reset-playback>Сбросить</button>
        <div role="status"></div>
      </div>`;
    const reset=details.querySelector('[data-reset-playback]');
    const keepPitch=details.querySelector('[role=switch]');
    const controls=[...details.querySelectorAll('[data-control]')];
    function render() {
      for (const control of controls) {
        const key=control.dataset.control;
        const input=control.querySelector('input');
        const value=playbackSettings[key];
        const label=key==='pitch' ? (value>0 ? '+' : '')+value+' полут.' :
          (value/100).toLocaleString('ru-RU',{maximumFractionDigits:2})+'×';
        renderAdjustment(input,value,label);
        setText(control.querySelector('output'),label);
      }
      keepPitch.setAttribute('aria-checked',String(playbackSettings.keepPitch));
      setText(keepPitch.querySelector('small'),playbackSettings.keepPitch ?
        'Скорость не влияет на тон' : 'Медленнее — ниже, быстрее — выше');
      reset.disabled=playbackSettings.pitch===0 && playbackSettings.speed===100 && playbackSettings.keepPitch;
      setText(details.querySelector('[role=status]'),pitchError);
    }
    function change(patch) {
      Object.assign(playbackSettings,patch);
      syncPlaybackSettings();
      render();
    }
    for (const control of controls) {
      const input=control.querySelector('input');
      const update=()=>change({[control.dataset.control]:input.valueAsNumber});
      input.oninput=update;
      for (const button of control.querySelectorAll('button')) {
        button.onclick=()=>{
          input.stepUp(Number(button.dataset.adjust));
          update();
        };
      }
    }
    keepPitch.onclick=()=>change({keepPitch:!playbackSettings.keepPitch});
    reset.onclick=()=>change(defaultPlayback);
    details.addEventListener('toggle',()=>{if (details.open) render();});
    render();
    return details;
  }

  function syncLyricTools(host,wave,track,regular=false) {
    if (!host) return;
    const current=lyricTools.get(host);
    const visible=regular ? false : wave ? waveLyrics?.hasAttribute('data-visible') :
      fullscreenTextOpen(host) && Array.from(host.querySelectorAll(lyricRow)).some(row=>
        meaningfulLyric(row.querySelector(lyricText)?.textContent)) ||
        Boolean(host.querySelector('[data-ymc-fallback-lyrics]:is([data-ymc-lyrics-notice],[data-ymc-plain-lyrics])'));
    const keyForLookup=timedLyricKey(track);
    for (const actions of [current?.tools.querySelector('.ymc-lyrics-source-actions'),
      host.querySelector('[data-ymc-lyrics-notice] .ymc-lyrics-source-actions')]) {
      if (!actions?.hasAttribute('data-mornye-lookup')) continue;
      if (actions.dataset.mornyeLookup!==keyForLookup || lyricsChoice!=='mornye') {
        delete actions.dataset.mornyeLookup;
        setText(actions.querySelector('[role=status]'),'');
      } else if (lyricsLookupComplete || lyricsActiveSource==='mornye' && timedLines.length) {
        setText(actions.querySelector('[role=status]'),lyricsActiveSource==='mornye' ? 'Текст загружен.' :
          lyricResults.get('mornye')?.error || 'Модуль Mornye не нашёл текст для этого трека.');
      }
    }
    if (wave || nativeLyricsMenu?.host===host) discardClosedTrackMenu();
    if (wave && !nativeLyricsMenu?.menu) {
      const queue=nativeWaveQueue();
      const menu=queue && trackMenuContaining(queue);
      if (menu) nativeLyricsMenu={host,menu,trigger:nativeLyricsMenu?.host===host ? nativeLyricsMenu.trigger : null};
    }
    const native=nativeLyricsMenu?.host===host ? nativeLyricsMenu : null;
    if ((!visible && !native) || !keyForLookup && !native?.menu) {
      current?.tools.remove();
      current?.badge.remove();
      lyricTools.delete(host);
      return;
    }
    const anchor=wave ? waveLyricsButton : host.querySelector('[data-test-id="PLAYERBAR_DESKTOP_SYNC_LYRICS_BUTTON"]');
    const bar=anchor?.parentElement || host.querySelector('[class*="FullscreenPlayerDesktopControls_root__"]') || host;
    let {tools,badge}=current || {};
    if (!tools) {
      tools=document.createElement('div');
      tools.className='ymc-lyrics-tools';
      tools.toggleAttribute('data-ymc-wave-tools',wave);
      const sourceButton=(id,label)=>'<button type="button" data-lyric-pick="'+id+'" aria-pressed="false">'+label+'<span aria-hidden="true">✓</span></button>';
      const offsetBounds=`min="-${lyricOffsetLimitMs}" max="${lyricOffsetLimitMs}" step="1"`;
      tools.innerHTML='<details class="ymc-lyrics-offset"><summary title="Текст трека" aria-label="Настройки текста">'+lyricOffsetIcon+'<span hidden>Текст трека</span></summary><div>'+
        '<div class="ymc-adjustments" data-offset-control>'+
          '<label>Смещение<span class="ymc-offset-value"><input type="number" '+offsetBounds+' autocomplete="off" aria-label="Точное смещение текста в миллисекундах"> мс</span></label>'+
          '<div class="ymc-adjust"><button type="button" data-step="-50" aria-label="На 50 миллисекунд позже">−</button>'+
          '<input type="range" '+offsetBounds+' aria-label="Смещение текста в миллисекундах"><button type="button" data-step="50" aria-label="На 50 миллисекунд раньше">+</button></div>'+
          '<button type="button" data-step="0">Сбросить</button></div>'+
        '<div class="ymc-lyric-source-list" role="group" aria-label="Источник текста"><span>Источник текста</span>'+
         sourceButton('','По приоритету')+sourceButton('file','Из файла')+lyricSourceOrder.map(id=>sourceButton(id,lyricSourceNames[id])).join('')+
        '<span data-lyric-source-status role="status"></span></div></div></details>';
      const importControls=lyricImportControls(()=>lyricTools.get(host)?.track);
      importControls.hidden=true;
      tools.querySelector('.ymc-lyric-source-list').after(importControls);
      badge=document.createElement('span');
      badge.dataset.ymcLyricsCredit='';
      badge.hidden=true;
      host.append(badge);
      const slider=tools.querySelector('input[type=range]');
      const exact=tools.querySelector('input[type=number]');
      const offsetControl=tools.querySelector('[data-offset-control]');
      const reset=offsetControl.querySelector('[data-step="0"]');
      lyricTools.set(host,{tools,badge,slider,exact,offsetControl,reset});
      tools.addEventListener('toggle',event=>{
        const panel=event.target;
        if (panel.parentElement!==tools || !panel.open) return;
        for (const other of tools.querySelectorAll(':scope > details[open]')) {
          if (other!==panel) other.open=false;
        }
        if (!tools.hasAttribute('data-ymc-native-lyrics-tools')) {
          const anchor=panel.getBoundingClientRect();
          const scale=anchor.height/panel.offsetHeight || 1;
          panel.toggleAttribute('data-open-right',anchor.left+anchor.width/2<innerWidth/2);
          panel.style.setProperty('--ymc-offset-room',Math.max(120,(anchor.top-16)/scale-8)+'px');
        }
        if (!reducedMotion()) panel.lastElementChild.animate(
          [{opacity:0,translate:'0 -3px'},{opacity:1,translate:'none'}],{duration:150,easing:'ease-out'});
      },true);
      const set=value=>setLyricOffset(lyricTools.get(host)?.key,value);
      slider.addEventListener('input',()=>set(slider.valueAsNumber));
      let editingKey;
      exact.addEventListener('focus',()=>{
        editingKey=lyricTools.get(host)?.key;
        exact.select();
      });
      exact.addEventListener('blur',()=>{
        if (editingKey && editingKey===lyricTools.get(host)?.key && exact.valueAsNumber!==slider.valueAsNumber) {
          set(exact.valueAsNumber);
        }
        exact.value=slider.value;
        editingKey=null;
      });
      // The surrounding menu handles pointer focus and keyboard shortcuts itself.
      for (const type of ['pointerdown','mousedown','pointerup','mouseup','keyup','keypress']) {
        tools.addEventListener(type,event=>event.stopPropagation());
      }
      tools.addEventListener('click',event=>{
        if (tools.hasAttribute('data-ymc-native-lyrics-tools')) {
          event.stopPropagation();
          const summary=event.target.closest('summary');
          if (summary) {
            event.preventDefault();
            const panel=summary.parentElement;
            panel.open=!panel.open;
            return;
          }
          if (event.target===exact && document.activeElement!==exact) exact.focus({preventScroll:true});
        }
        const source=event.target.closest('[data-lyric-pick]');
        if (source) {
          if (!regular) openTrackLyrics(host,wave);
          chooseLyricSource(source.dataset.lyricPick);
          return;
        }
        const step=event.target.dataset.step;
        if (step!=null && event.target.getAttribute('aria-disabled')!=='true') set(Number(step) ? Number(slider.value)+Number(step) : 0);
      });
      tools.addEventListener('keydown',event=>{
        if (event.target.matches('input,button,summary')) event.stopPropagation();
        if (event.isComposing) return;
        if (event.target===exact && event.key==='Enter') {
          event.preventDefault();
          exact.blur();
          return;
        }
        const opened=tools.querySelector('details[open]');
        if (event.key!=='Escape' || !opened) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.target===exact) exact.value=slider.value;
        opened.open=false;
        opened.querySelector('summary').focus();
      });
    }
    const details=tools.querySelector('details');
    const stockTrigger=[...host.querySelectorAll(nativeLyricsTrigger)].find(visibleTrackMenu);
    const nativeSlot=native?.menu;
    const hostChanged=tools.parentElement!==(nativeSlot || bar);
    if (nativeSlot && hostChanged) {
      nativeSlot.prepend(tools);
      details.open=false;
    } else if (!nativeSlot && (hostChanged || anchor && anchor.nextElementSibling!==tools)) {
      if (anchor) anchor.after(tools);
      else bar.append(tools);
    }
    tools.toggleAttribute('data-ymc-native-lyrics-tools',Boolean(nativeSlot));
    tools.toggleAttribute('data-ymc-stage-tools-fallback',!nativeSlot && bar===host);
    tools.querySelector('summary span').hidden=!nativeSlot;
    details.hidden=!keyForLookup;
    if (hostChanged) {
      tools.querySelector('.ymc-playback')?.remove();
      details.querySelector('svg').outerHTML=nativeSlot ? songTextIcon : lyricOffsetIcon;
      if (nativeSlot) {
        tools.append(createPlaybackMenu());
        tools.hidden=false;
        alignTrackMenu(tools,nativeSlot);
      }
    }
    if (wave && nativeSlot) syncWaveLyricsItem(nativeSlot,track);
    const key=lyricOffsetKey(track);
    const state=lyricTools.get(host);
    const {slider,exact,offsetControl,reset}=state;
    const changedTrack=state.key!==key;
    state.key=key;
    state.track=track;
    const showOffset=Boolean(key && lyricOffsetEnabled(wave));
    if (changedTrack || hostChanged && !nativeSlot) details.open=false;
    if (native?.fallback && !native.opened) { details.open=true; native.opened=true; }
    tools.hidden=Boolean(stockTrigger && !native);
    offsetControl.hidden=!showOffset;
    for (const item of tools.querySelectorAll('[data-lyric-pick]')) {
      if (item.dataset.lyricPick==='replacement') item.hidden=!track.recording?.lyrics;
      if (item.dataset.lyricPick==='file') item.hidden=!lyricResults.get('file')?.lines.length;
      const selected=String(item.dataset.lyricPick===lyricsChoice);
      if (item.getAttribute('aria-pressed')!==selected) item.setAttribute('aria-pressed',selected);
    }
    const sourceFailed=lyricsLookupComplete && lyricsChoice && lyricsActiveSource!==lyricsChoice;
    setText(tools.querySelector('[data-lyric-source-status]'),sourceFailed ?
      lyricResults.get(lyricsChoice)?.error || 'Текст у этого источника не найден.' :
      lyricsActiveSource ? 'Сейчас · '+lyricSourceName(lyricsActiveSource) : lyricsLookupComplete ? 'Текст песни не найден.' : '');
    tools.querySelector('div.ymc-lyrics-source-actions').hidden=false;
    badge.toggleAttribute('data-leading',(wave ? theme.waveLyricSide : theme.lyricSide)==='left');
    badge.hidden=!visible || !theme.lyricAttribution || !lyricCredit;
    setText(badge,lyricCredit);
    const value=lyricOffset(track,wave);
    renderAdjustment(slider,value,value+' мс');
    if ((changedTrack || document.activeElement!==exact) && exact.value!==String(value)) exact.value=value;
    // Keep focus on reset so Escape still reaches the open panel after a reset.
    if (reset.getAttribute('aria-disabled')!==String(value===0)) reset.setAttribute('aria-disabled',String(value===0));
  }

  let customLyricFont;
  async function prepareLyricFont(file) {
    if (file.size>6*1024*1024 || !/\.(?:woff2?|ttf|otf)$/i.test(file.name)) throw Error('Выберите WOFF, WOFF2, TTF или OTF размером до 6 МБ.');
    const face=new FontFace('YMC-Lyrics',await file.arrayBuffer());
    return face.load();
  }

  function applyLyricFont(face,file) {
    if (customLyricFont) document.fonts.delete(customLyricFont);
    if (face) document.fonts.add(face);
    customLyricFont=face;
    setText($('ymc-lyric-font-name'),file?.name || '');
  }

  async function loadLyricFont(file,save=false,isCurrent=()=>true) {
    if (!file) return;
    const face=await prepareLyricFont(file);
    if (!isCurrent()) return;
    if (save) await localStorageRequest('backgrounds','readwrite',store=>store.put(file,'lyric-font'));
    if (!isCurrent()) return;
    applyLyricFont(face,file);
    if (save) update({lyricFont:'custom',waveLyricFont:'custom'},{sync:false});
  }

  const seekStageLyric = event => seekLyric(lyricsStage,event);
  let lyricsStage, sceneStage, sceneArt = '';
  const openedLyricStages = new WeakSet();
  const fullscreenTextChoices=new WeakMap();
  const fullscreenLyricExits=new WeakMap();
  let pendingFullscreenText;
  function pinFullscreenLyricSide(stage,side) {
    if (!side || side.hasAttribute('data-ymc-side-exit')) return;
    const bounds=side.getBoundingClientRect();
    side.dataset.ymcSideExit='';
    const parent=side.offsetParent || stage;
    const origin=parent.getBoundingClientRect();
    for (const [edge,value] of Object.entries({
      top:bounds.top-origin.top-parent.clientTop+parent.scrollTop,
      left:bounds.left-origin.left-parent.clientLeft+parent.scrollLeft,
      width:bounds.width,height:bounds.height
    })) side.style.setProperty('--ymc-exit-'+edge,value+'px');
  }
  const nativeLyricsButtonUsable=button=>Boolean(button &&
    !button.matches(':disabled') && !button.closest('[hidden],[aria-disabled=true],[inert]') &&
    getComputedStyle(button).pointerEvents!=='none' && getComputedStyle(button).visibility==='visible');

  function syncBarLyrics(player,stage,track) {
    if (!player) return;
    const stock=player.querySelector(lyricButtonSelector);
    const fullscreen=player.querySelector('button[data-test-id="FULLSCREEN_PLAYER_BUTTON"]');
    let button=player.querySelector('[data-ymc-bar-lyrics-toggle]');
    const missingNative=discordPlayerState?.entityMeta?.isSyncLyricsAvailable===false;
    const show=!stage && theme.fullLyrics && timedLyricKey(track) && nativeLyricsButtonUsable(fullscreen) &&
      (missingNative || stock?.hasAttribute('data-ymc-stock-lyrics-unavailable') || !nativeLyricsButtonUsable(stock));
    stock?.toggleAttribute('data-ymc-stock-lyrics-unavailable',Boolean(show));
    if (!show) { button?.remove(); return; }
    if (!button) {
      button=document.createElement('button');
      button.type='button';
      button.dataset.ymcBarLyricsToggle='';
      button.setAttribute('aria-label','Текст трека в полном экране');
      button.title='Текст трека в полном экране';
      button.innerHTML=songTextIcon;
      button.addEventListener('click',()=>{
        const opener=player.querySelector('button[data-test-id="FULLSCREEN_PLAYER_BUTTON"]');
        if (!nativeLyricsButtonUsable(opener)) return;
        pendingFullscreenText=performance.now()+2000;
        opener.click();
      });
    }
    const anchor=stock || fullscreen;
    if (anchor.nextElementSibling!==button) anchor.after(button);
  }
  const noteStageLyricClick=event=>{
    const stage=event.currentTarget;
    const button=event.target.closest?.(lyricButtonSelector);
    if (button) {
      const custom=button.hasAttribute('data-ymc-full-lyrics-toggle');
      if (event.isTrusted || custom) {
        if (stagedDeck && stage.contains(stagedDeck)) stagedMotionStart=stagedDeck.getBoundingClientRect();
        const closing=fullscreenTextOpen(stage);
        fullscreenTextChoices.set(stage,!closing);
        if (closing && !reducedMotion() && stage.hasAttribute('data-ymc-scene') &&
            !stage.querySelector('[data-ymc-owned-lyrics-side]')) {
          pinFullscreenLyricSide(stage,stage.querySelector(lyricPane)?.closest(lyricSideSelector));
        }
      }
      openedLyricStages.add(stage);
      if (custom) queueMicrotask(()=>refresh(false));
    } else if (event.target.closest?.('[class*="FullscreenPlayerDesktopControls_playQueueButton__"]')) {
      fullscreenTextChoices.set(stage,false);
    }
  };
  function fullscreenTextOpen(stage) {
    const choice=fullscreenTextChoices.get(stage);
    if (choice!=null) return choice;
    const value=stage.querySelector(lyricButtonSelector)?.getAttribute('aria-pressed');
    return value!=null ? value==='true' :
      Boolean(stage.querySelector(lyricSideSelector+' '+lyricRow) || stage.querySelector(lyricRow));
  }

  function fullscreenTrack(stage,track) {
    if (!stage) return track;
    const title=stage.querySelector('[class*="FullscreenPlayerDesktopContent_title__"]')?.textContent.trim();
    const artist=stage.querySelector('[class*="FullscreenPlayerDesktopContent_artists__"]')?.textContent.trim();
    const range=nativeRange(stage);
    return {...track,title:title || track.title,artist:artist || track.artist,
      duration:track.duration || Number(range?.max)};
  }

  function syncFullscreenLyrics(stage,track) {
    const opened=fullscreenTextOpen(stage);
    const nativeSide=Array.from(stage.querySelectorAll(lyricSideSelector)).find(node=>
      !node.hasAttribute('data-ymc-owned-lyrics-side') &&
      (node.querySelector(lyricPane+','+lyricRow) || !node.querySelector('[data-test-id*="PLAY_QUEUE"]')));
    if (opened && nativeSide?.hasAttribute('data-ymc-side-exit')) {
      delete nativeSide.dataset.ymcSideExit;
      if (lastLyricRoot===stage) clearLyricView();
    }
    let ownedSide=stage.querySelector('[data-ymc-owned-lyrics-side]');
    const nativeReady=Array.from(stage.querySelectorAll(lyricRow)).some(row=>
      !row.closest('[data-ymc-fallback-lyrics]') && meaningfulLyric(row.querySelector(lyricText)?.textContent));
    ensureTimedLyrics(track,opened,nativeReady ? 'ready' : 'missing',()=>[...nativeSide?.querySelectorAll(lyricRow) || []].map(row=>row.querySelector(lyricText)?.textContent).join('\n'));
    if (opened && track.recording && nativeSide && nativeReady && !timedLines.length) {
      const rows = [...nativeSide.querySelectorAll(lyricRow)].map(row=>row.querySelector(lyricText)?.textContent);
      timedLines = parsePlainLyrics(rows.join('\n'));
      lyricsActiveSource = 'yandex';
    }
    const old=stage.querySelector('[data-ymc-fallback-lyrics]');
    const nativeToggle=stage.querySelector(lyricButtonSelector+':not([data-ymc-full-lyrics-toggle])');
    const controls=stage.querySelector('[class*="FullscreenPlayerDesktopControls_root__"]') ||
      nativeToggle?.parentElement || stage.querySelector('[data-test-id="FULLSCREEN_PLAYER_FULLSCREEN_CONTENT"]');
    const missingNative=discordPlayerState?.entityMeta?.title===track.title && discordPlayerState.entityMeta.isSyncLyricsAvailable===false;
    const usableNative=nativeLyricsButtonUsable(nativeToggle) && (!missingNative || nativeReady);
    const trackKey=timedLyricKey(track);
    const needsText=opened && !nativeReady && !timedLines.length && Boolean(trackKey);
    const waiting=needsText && !lyricsLookupComplete;
    const notice=theme.lyricNotice && needsText && (waiting || lyricsLookupComplete);
    const useExternal=opened && (nativeSide || controls) && (timedLines.length>0 || notice);
    const customToggle=stage.querySelector('[data-ymc-full-lyrics-toggle]');
    const useCustom=theme.fullLyrics && controls && trackKey && !usableNative;
    nativeToggle?.toggleAttribute('data-ymc-stock-lyrics-unavailable',Boolean(useCustom));
    if (!useCustom) customToggle?.remove();
    else {
      const button=customToggle || document.createElement('button');
      if (!customToggle) {
        button.type='button';
        button.dataset.testId='PLAYERBAR_DESKTOP_SYNC_LYRICS_BUTTON';
        button.dataset.ymcFullLyricsToggle='';
        button.className='FullscreenPlayerDesktopControls_syncLyricsButton__ymc';
        button.setAttribute('aria-label','Текст трека');
        button.title='Текст трека';
        button.innerHTML=songTextIcon;
        controls.append(button);
      }
      if (button.getAttribute('aria-pressed')!==String(opened)) button.setAttribute('aria-pressed',String(opened));
      if (button.getAttribute('aria-busy')!==String(waiting)) button.setAttribute('aria-busy',String(waiting));
    }
    if (!useExternal) {
      if (!opened && old && !reducedMotion()) {
        const exit=fullscreenLyricExits.get(old);
        if (!exit) {
          pinFullscreenLyricSide(stage,old.parentElement);
          old.inert=true;
          old.dataset.ymcLyricsExiting='';
          const animation=old.animate([{opacity:1,translate:'none'},{opacity:0,translate:(theme.lyricSide==='left' ? '-14px' : '14px')+' 0'}],
            {duration:420,easing:'cubic-bezier(.25,.68,.25,1)',fill:'forwards'});
          fullscreenLyricExits.set(old,animation);
          animation.onfinish=()=>refresh(false);
          return old;
        }
        if (exit.playState!=='finished') return old;
      }
      ownedSide?.remove();
      old?.remove();
      for (const node of stage.querySelectorAll('[data-ymc-hidden-native-lyrics]')) node.removeAttribute('data-ymc-hidden-native-lyrics');
      if (needsText && !theme.lyricNotice && nativeSide) nativeSide.setAttribute('data-ymc-hidden-native-lyrics','');
      if (opened && nativeReady) stage.removeAttribute('data-ymc-managed-full-lyrics');
      return opened || nativeSide && lastLyricRoot===stage && !reducedMotion() ? stage : null;
    }
    if (old && fullscreenLyricExits.has(old)) {
      fullscreenLyricExits.get(old).cancel();
      fullscreenLyricExits.delete(old);
      delete old.parentElement.dataset.ymcSideExit;
      old.inert=false;
      delete old.dataset.ymcLyricsExiting;
      if (lastLyricRoot===old) clearLyricView();
    }
    stage.setAttribute('data-ymc-managed-full-lyrics','');
    if (!ownedSide) {
      ownedSide=document.createElement('div');
      ownedSide.className='FullscreenPlayerDesktopContent_additionalContent__ymc';
      ownedSide.dataset.ymcOwnedLyricsSide='';
      const layout=stage.querySelector('[class*="FullscreenPlayerDesktopContent_root__"]') || stage;
      layout.append(ownedSide);
    }
    let pane=old;
    if (!pane) {
      pane=document.createElement('section');
      pane.className='FullscreenPlayerDesktopContent_syncLyrics__ymc';
      pane.dataset.ymcFallbackLyrics='';
      pane.setAttribute('aria-label','Текст трека');
      pane.addEventListener('wheel',()=>{waveLyricScrollAt=performance.now();},{passive:true});
    }
    if (pane.parentElement!==ownedSide) ownedSide.append(pane);
    nativeSide?.setAttribute('data-ymc-hidden-native-lyrics','');
    const renderKey=lyricsTrack+':'+(waiting ? 'loading' : notice ? 'notice' : lyricsActiveSource);
    if (pane.dataset.track!==renderKey || pane.lyricLines!==timedLines) {
      pane.dataset.track=renderKey;
      pane.lyricLines=timedLines;
      pane.toggleAttribute('data-ymc-lyrics-notice',notice);
      waveLyricScrollAt=-Infinity;
      pane.scrollTop=0;
      if (waiting) {
        const status=document.createElement('span');
        status.setAttribute('role','status');
        status.textContent='Ищем текст песни…';
        pane.replaceChildren(status);
      } else if (notice) writeLyricsNotice(pane,track);
      else {
        const reference=[...stage.querySelectorAll(lyricRow)].filter(row=>!pane.contains(row))
          .map(row=>({text:row.querySelector(lyricText)?.textContent}));
        writeLyricRows(pane,externalLyricRows(track.recording ? null : reference));
      }
    }
    const padding=Math.round(pane.clientHeight*.42)+'px';
    if (pane.style.getPropertyValue('--ymc-wave-words-padding')!==padding) pane.style.setProperty('--ymc-wave-words-padding',padding);
    return pane;
  }

  function syncListeningScene(stage) {
    const design = theme.fullscreenDesign;
    const next = design === 'classic' ? null : stage || null;
    if (sceneStage !== next) {
      if (sceneStage) {
        sceneStage.removeAttribute('data-ymc-scene');
        sceneStage.removeAttribute('data-ymc-disc-playing');
        sceneStage.style.removeProperty('--ymc-scene-art');
      }
      sceneStage = next;
      sceneArt = '';
    }
    if (!next) return;
    if (next.dataset.ymcScene !== design) next.dataset.ymcScene = design;
    if (!openedLyricStages.has(next) && theme.fullLyrics) {
      const button=next.querySelector('[data-ymc-full-lyrics-toggle]') || next.querySelector(lyricButtonSelector+':not([data-ymc-stock-lyrics-unavailable])');
      if (fullscreenTextOpen(next)) openedLyricStages.add(next);
      else if (button && !button.matches(':disabled,[aria-disabled="true"]')) {
        openedLyricStages.add(next);
        if (!button.hasAttribute('data-ymc-full-lyrics-toggle')) fullscreenTextChoices.set(next,true);
        button.click();
      }
    }
    const disc = design === 'disc';
    const img = disc && next.querySelector('[data-test-id="FULLSCREEN_PLAYER_POSTER_CONTENT"] img');
    const url = disc ? artworkUrl(img?.currentSrc || img?.src || navigator.mediaSession?.metadata?.artwork?.at(-1)?.src) : '';
    if (url !== sceneArt) {
      sceneArt = url;
      if (url) next.style.setProperty('--ymc-scene-art',cssUrl(url));
      else next.style.removeProperty('--ymc-scene-art');
    }
    const sessionState = navigator.mediaSession?.playbackState;
    next.toggleAttribute('data-ymc-disc-playing',disc && (sessionState === 'playing' ||
      sessionState !== 'paused' && Boolean(next.querySelector('[data-test-id="PAUSE_BUTTON"]') || currentMedia()?.paused === false)));
  }
  const lyricLayoutNodes=lyricSideSelector+','+fullscreenDeck;
  const lyricObserver = new MutationObserver(records => {
    if (records.some(({type,target,addedNodes,removedNodes})=>type==='attributes' ?
        target.matches(lyricRow+','+lyricButtonSelector+','+lyricLayoutNodes) :
        [...addedNodes,...removedNodes].some(node=>node.nodeType===1 && node.matches(lyricLayoutNodes)))) refresh(false);
  });
  let lastNavSync = -Infinity, navWasFullscreen=false;
  function syncNativeMounts(checkNav = true) {
    restorePresentation();
    const modal = [...document.querySelectorAll(SELECTOR.fullscreen)].find(el => el.getClientRects().length && !el.closest('[aria-hidden="true"]'));
    const fullscreen = Boolean(document.fullscreenElement || modal);
    const picker=$('ymc-pick-setting');
    if (fullscreen && picker.getAttribute('aria-pressed')==='true') {
      $('ymc-clear-pick').click();
    }
    picker.disabled=fullscreen;
    const fullscreenChanged=fullscreen!==navWasFullscreen;
    navWasFullscreen=fullscreen;
    const stage = isStyled() ? modal : null;
    if (lyricsStage !== stage) {
      lyricObserver.disconnect();
      lyricsStage?.removeEventListener?.('pointermove',moveGlassLight);
      lyricsStage?.removeEventListener?.('click',seekStageLyric);
      lyricsStage?.removeEventListener?.('click',noteStageLyricClick,true);
      lyricsStage = stage;
      if (stage) {
        if (pendingFullscreenText>performance.now()) {
          fullscreenTextChoices.set(stage,true);
          openedLyricStages.add(stage);
        }
        pendingFullscreenText=undefined;
        lyricObserver.observe(stage,{attributes:true,childList:true,subtree:true,attributeFilter:['class','aria-pressed','disabled','aria-disabled']});
        stage.addEventListener('pointermove',moveGlassLight,{passive:true});
        stage.addEventListener('click',seekStageLyric);
        stage.addEventListener('click',noteStageLyricClick,true);
      }
    }
    syncParticles(stage);
    syncAppBackground(stage && theme.fullscreenTheme ? stage : document.body);
    const scanLayout = checkNav || fullscreenChanged || !scrolling && performance.now() - lastNavSync >= 5000;
    if (scanLayout) {
      lastNavSync = performance.now();
      const search = activeSearchPage();
      syncSidebar(desktopNavbar(search), fullscreen, search);
    }
    syncWaveMount(fullscreen, scanLayout);
    const regular=nativeLyricsMenu?.host?.matches(SELECTOR.player) ? nativeLyricsMenu.host : null;
    const player=isStyled() ? nativePlayer() : null;
    const desktop=player?.matches(SELECTOR.player) ? player : regular ||
      (player && document.querySelector(SELECTOR.player));
    const track=stage || activeHero || player || lyricsTrack ? fullscreenTrack(stage,discordTrack(player)) : null;
    if (isStyled()) syncBarLyrics(desktop,stage,track);
    syncWaveLyrics(activeHero,track);
    const stageLyrics=stage ? syncFullscreenLyrics(stage,track) : null;
    syncListeningScene(stage);
    animateFullscreenDeck(stage);
    if (!stage && !activeHero) ensureTimedLyrics(track,Boolean(lyricsChoice && lyricsChoice!=='yandex'));
    syncLyricTools(stage,false,track);
    syncLyricTools(activeHero,true,track);
    if (regular) syncLyricTools(regular,false,fullscreenTrack(null,discordTrack(regular)),true);
    const lyricRoot=stageLyrics || (waveLyrics?.hasAttribute('data-visible') ? waveLyrics : null);
    recap?.lyrics(Boolean(lyricRoot && !lyricRoot.hasAttribute('data-ymc-lyrics-notice') &&
      !lyricRoot.hasAttribute('data-ymc-lyrics-exiting')));
    if (lyricRoot?.hasAttribute('data-ymc-lyrics-exiting') || lyricRoot && lyricRoot===stage && !fullscreenTextOpen(stage)) {
      cancelAnimationFrame(lyricFrame);
      lyricFrame=undefined;
    } else syncLyrics(lyricRoot?.hasAttribute('data-ymc-lyrics-notice') ? null : lyricRoot);
    syncPatternMount(fullscreen, stage && theme.fullscreenTheme ? stage : null);
    syncBeatPortrait(fullscreen);
    syncBottomBar(fullscreen);
    return player;
  }

  function refresh(checkNav = true) {
    if (!shadow) return;
    if (document.hidden) {
      syncAppBackground();
      syncSpectrumAnimation();
      return;
    }
    const player = syncNativeMounts(checkNav);
    const wide = syncLayout(player);
    const available = Boolean(player && theme.playerOverlay);
    $('ymc-player-open').hidden = !available;
    $('ymc-player-preview').disabled = !available;
    setText($('ymc-player-status'), player ? 'Штатная панель найдена.' : 'Штатная панель пока не найдена.');
    setText($('ymc-layout-status'), compareNative ? 'Показана штатная ширина.' : !theme.enabled ? 'Customizer отключён.' : !theme.widePlayer ? 'Используется ширина приложения.'
      : wide ? 'Плеер расширен на всю ширину.' : 'Эта раскладка не поддерживает расширение. Штатная ширина сохранена.');
    if (!available && activeDialog === 'now') {
      showDialog('', null);
      return;
    }
    const coverMode = isStyled() && visualTheme().mode === 'cover' && !(theme.addonEnabled && theme.addonPalette);
    const smartMode = isStyled() && theme.smartTheme;
    const visuals = visualTheme();
    const waveCover = Boolean((activeHero || fluidWave) && waveUsesTint(visuals) && waveNeedsCover(visuals));
    const track = coverMode || smartMode || waveCover || activeDialog === 'now' ? trackInfo(player, smartMode || waveCover) : null;
    if (waveCover || waveKey) {
      syncWavePalette(waveCover ? track : null, smartMode);
      if (waveCover && smartMode && smartReady && smartPalette && smartCovers.join('\n') === waveKey && waveSample !== smartPalette) {
        waveSample = smartPalette;
        paintCustomWave(visualTheme());
      }
    }
    const nextCover = coverMode ? track.cover : '';
    if (cover !== nextCover) {
      cover = nextCover;
      apply();
    }
    $('ymc-cover-status').hidden = !coverMode;
    setText($('ymc-cover-status'), cover ? 'Используется обложка текущего трека.' : 'До появления обложки используется градиент.');
    if (smartMode) syncSmartTheme(track);
    else setText($('ymc-smart-status'), theme.smartTheme ? 'Умная тема приостановлена.' : 'Умная тема выключена.');
    if (activeDialog === 'now') refreshPlayer(player, track);
    else syncDiscordPreview(player);
  }

  function mount() {
    if (host || !document.body) return;
    host = document.createElement('div');
    host.id = 'ymusic-customizer-root';
    appBackdrop = document.createElement('div');
    appBackdrop.dataset.ymcAppBackdrop = '';
    appBackdrop.setAttribute('aria-hidden', 'true');
    waveFilter = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    waveFilter.setAttribute('aria-hidden', 'true');
    waveFilter.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none';
    waveFilter.innerHTML = '<defs><filter id="ymc-native-wave-tint" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">' +
      '<feColorMatrix type="matrix"/></filter></defs>';
    waveMatrix = waveFilter.querySelector('feColorMatrix');
    patternLayer = document.createElement('div');
    patternLayer.dataset.ymcPattern = '';
    patternLayer.setAttribute('aria-hidden', 'true');
    patternLayer.dataset.patternId = 'ymc-pattern-page-tile';
    Object.assign(host.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '2147483640' });
    shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = STYLE;
    const frame = document.createElement('div');
    frame.innerHTML = MARKUP;
    shadow.append(style, frame);
    document.body.append(waveFilter, host);
    setupEditorSections();
    setupPlugins();
    setupEditorResize();

    navToggle = document.createElement('button');
    navToggle.type = 'button';
    navToggle.setAttribute('data-ymc-nav-toggle', '');
    navToggle.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 5h12M4 10h12M6 15h8"/></svg>';
    navToggle.addEventListener('click', () => update({ sidebarCompact: !theme.sidebarCompact }));

    navEdgeToggle = document.createElement('button');
    navEdgeToggle.type = 'button';
    navEdgeToggle.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 4 6 6-6 6"/></svg>';
    navEdgeToggle.addEventListener('click', event => {
      const focused = document.activeElement === navEdgeToggle;
      if (!theme.sidebarCollapsed && event.detail) navFoldPoint = [event.clientX, event.clientY];
      update({ sidebarCollapsed: !theme.sidebarCollapsed });
      if (focused) navEdgeToggle.focus({ preventScroll: true });
    });
    const revealNav = event => {
      if (!theme.sidebarCollapsed || event.pointerType === 'touch' || event.buttons || navRevealTimer !== undefined) return;
      if (navFoldPoint && Math.hypot(navFoldPoint[0] - event.clientX, navFoldPoint[1] - event.clientY) < 6) return;
      navRevealTimer = setTimeout(() => {
        navRevealTimer = undefined;
        if (theme.sidebarCollapsed && navEdgeToggle.isConnected) {
          update({ sidebarCollapsed: false });
        }
      }, 170);
    };
    navEdgeToggle.addEventListener('pointerenter', revealNav);
    navEdgeToggle.addEventListener('pointermove', revealNav);
    navEdgeToggle.addEventListener('pointerleave', () => {
      clearTimeout(navRevealTimer);
      navRevealTimer = undefined;
    });

    launcher = document.createElement('button');
    launcher.type = 'button';
    launcher.dataset.ymcLauncher = '';
    launcher.setAttribute('aria-label', 'Customizer');
    launcher.setAttribute('aria-controls', 'ymusic-customizer-root');
    launcher.setAttribute('aria-expanded', 'false');
    launcher.title = `Customizer (${shortcut})`;
    launcher.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M3 6h8m4 0h6M3 12h3m4 0h11M3 18h12m4 0h2M11 3v6M6 9v6m9 0v6"/></svg><span>Customizer</span>';
    launcher.addEventListener('click', () => showDialog(activeDialog === 'editor' ? '' : 'editor', launcher));
    const openExtended = () => {
      if (theme.fullscreenDesign !== 'classic') {
        if (sceneStage?.isConnected) { showDialog(''); return; }
        const scope = ':is('+SELECTOR.player+','+SELECTOR.vibe+')';
        for (const id of ['PLAYERBAR_DESKTOP_SYNC_LYRICS_BUTTON','FULLSCREEN_PLAYER_BUTTON']) {
          const button = [...document.querySelectorAll(scope+' button[data-test-id="'+id+'"]')].find(
            node => !node.disabled && !node.closest('[aria-hidden="true"],[inert],[hidden]') && node.getClientRects().length);
          if (button) { showDialog(''); button.click(); return; }
        }
      }
      showDialog('now');
    };
    $('ymc-player-open').addEventListener('click', openExtended);
    $('ymc-player-preview').addEventListener('click', openExtended);
    wireHomeEditor();
    $('ymc-close').addEventListener('click', () => showDialog(''));
    $('ymc-now-close').addEventListener('click', () => showDialog(''));
    $('ymc-now').addEventListener('click', e => { if (e.target === e.currentTarget) showDialog(''); });
    $('ymc-now-cover').addEventListener('error', e => { e.currentTarget.hidden = true; });
    document.addEventListener('input', event => {
      if (event.isTrusted && !event.isComposing && event.target.matches?.(SEARCH_INPUT)) queueSearchSound(event.target);
    }, true);

    document.addEventListener('keydown', e => {
      if ($('ymc-story').open && !$('ymc-admin-notice').open) return;
      if ($('ymc-admin-notice').open) {
        if(e.key==='Escape') {e.preventDefault();$('ymc-admin-close').click();}
        e.stopPropagation();
        return;
      }
      if (e.isTrusted && spectrumContext?.state === 'suspended' && spectrumFrame !== undefined) {
        spectrumContext.resume().catch(() => {});
      }
      const modifier = (e.ctrlKey && !e.metaKey) || (mac && e.metaKey && !e.ctrlKey);
      const target = e.composedPath()[0];
      if (!activeDialog && e.isTrusted && e.key === 'Enter' && !e.repeat && !e.isComposing &&
          !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && target instanceof HTMLInputElement && target.matches(SEARCH_INPUT)) {
        if (SEARCH_SURPRISES.has(searchPhrase(target))) {
          e.preventDefault();
          e.stopPropagation();
          queueSearchSound(target);
          return;
        }
      }
      const typing = target instanceof HTMLElement && (target.isContentEditable ||
        target.matches('textarea,input:is([type=text],[type=search],[type=number])'));
      if (activeDialog === 'editor' && modifier && !e.altKey && !typing &&
        (e.code === 'KeyZ' || !e.shiftKey && !mac && e.code === 'KeyY')) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) (e.shiftKey || e.code === 'KeyY' ? redoTheme : undoTheme)();
        return;
      }
      if (modifier && e.shiftKey && !e.altKey && (e.code === 'KeyY' || e.key.toLowerCase() === 'y')) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) showDialog(activeDialog === 'editor' ? '' : 'editor', activeDialog ? null : launcher);
        return;
      }
      if (!activeDialog) return;
      if (e.key === 'Escape') {
        if ($('ymc-update-toast').contains(target)) return;
        e.preventDefault();
        e.stopPropagation();
        if (guideIndex >= 0) closeGuide();
        else if (activeDialog === 'editor' && !$('ymc-update-card').hidden) setUpdateCard(false, true);
        else if (previewSession) finishAppearancePreview(false, true);
        else showDialog('');
      } else if (activeDialog === 'now' && e.key === 'Tab') {
        const current = $(activeDialog === 'editor' ? 'ymc-editor' : 'ymc-now');
        const controls = [...current.querySelectorAll('button,input,select,textarea')]
          .filter(el => !el.disabled && el.getClientRects().length);
        const first = controls[0], last = controls.at(-1);
        if (!controls.includes(shadow.activeElement) || shadow.activeElement === (e.shiftKey ? first : last)) {
          e.preventDefault();
          (e.shiftKey ? last : first)?.focus();
        }
        e.stopPropagation();
      } else if (activeDialog === 'now' && e.target !== host) {
        // A modal must not invoke playback hotkeys in the page behind it.
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
    document.addEventListener('pointerdown', e => {
      if (e.isTrusted && spectrumContext?.state === 'suspended' && spectrumFrame !== undefined) {
        spectrumContext.resume().catch(() => {});
      }
    }, true);
    shadow.addEventListener('keydown', e => { if (activeDialog) e.stopPropagation(); });

    const tabs = [...shadow.querySelectorAll('.tabs [data-tab]')];
    document.addEventListener('click',nativeLyricsMenuClick,true);
    $('ymc-mornye-info').addEventListener('click',event=>{
      const description=$('ymc-mornye-description');
      description.hidden=!description.hidden;
      event.currentTarget.setAttribute('aria-expanded',String(!description.hidden));
    });
    $('ymc-mornye-save').addEventListener('click',()=>installMornye());
    $('ymc-lyric-source-order').addEventListener('click',event=>{
      const button=event.target.closest('[data-lyric-source]');
      if (!button || button.disabled) return;
      const order=theme.lyricSources.split(',');
      const source=button.dataset.lyricSource;
      const index=order.indexOf(source), next=index+Number(button.dataset.direction);
      [order[index],order[next]]=[order[next],order[index]];
      lyricsChoice='';
      update({lyricSources:order.join(',')});
      const buttons=[...$('ymc-lyric-source-order').querySelectorAll('[data-lyric-source="'+source+'"]:not(:disabled)')];
      (buttons.find(item=>item.dataset.direction===button.dataset.direction) || buttons[0])?.focus();
    });
    const cssTab = shadow.querySelector('[data-tab="files"]');
    function tab(name) {
      if (name !== editorTab) finishAppearancePreview();
      editorTab = name;
      const group = mainPane(name);
      syncEditorWidth();
      tabs.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.tab === group)));
      $('ymc-shop-nav').hidden = group !== 'library';
      $('ymc-show-catalog').setAttribute('aria-pressed', String(name === 'library'));
      cssTab.setAttribute('aria-pressed', String(name === 'files'));
      for (const pane of shadow.querySelectorAll('[data-pane]')) pane.hidden = pane.dataset.pane !== name;
      $('ymc-editor').querySelector('.panel').scrollTop = 0;
      if (name === 'player') refreshDiscord();
      if (name === 'plugins' && !mornyeSetup) {
        Promise.resolve(mornyeBridge()?.mornyeStatus?.()).then(
          status=>{ if (!mornyeSetup) showMornyeStatus(status); },()=>showMornyeStatus(null));
      }
      if (name === 'layout') {
        syncPortraitPreview(portraitBackgroundColor(), previewVisual('portrait'));
        syncSidebar(desktopNavbar(), Boolean(document.fullscreenElement));
      }
      syncSpectrumAnimation();
    }
    function openTab(name) {
      closeGuide(false);
      setUpdateCard(false);
      tab(name);
    }
    [...tabs, cssTab].forEach(button => button.addEventListener('click', () => openTab(button.dataset.tab)));
    $('ymc-show-catalog').addEventListener('click', () => openTab('library'));
    $('ymc-sidebar-reset').addEventListener('click', () => update(Object.fromEntries(
      Object.entries(DEFAULT).filter(([key]) => ['sidebarDock','sidebarAlign','sidebarSize','sidebarGap','sidebarInset',
        'sidebarCompact','sidebarCollapsed','sidebarOrder','sidebarHidden','sidebarIconSize','sidebarEdgeHint',
        'sidebarEdgeCustom','sidebarEdgeColor','hideNavAvatar'].includes(key)))));
    $('ymc-sidebar-items').addEventListener('click', event => {
      const button = event.target.closest('[data-nav-action]');
      const id = button?.closest('li')?.dataset.navKey;
      if (!id) return;
      if (button.dataset.navAction === 'visibility') {
        if (id === 'profile-avatar') { update({hideNavAvatar: !theme.hideNavAvatar}); return; }
        const hidden = new Set(navIds(theme.sidebarHidden));
        if (!hidden.delete(id)) hidden.add(id);
        update({ sidebarHidden: [...hidden].join('|') });
        return;
      }
      const keys = orderedNav(theme).map(({ key }) => key);
      const index = keys.indexOf(id);
      const next = index + (button.dataset.navAction === 'up' ? -1 : 1);
      if (index < 0 || next < 0 || next >= keys.length) return;
      [keys[index], keys[next]] = [keys[next], keys[index]];
      update({ sidebarOrder: [...keys, ...navIds(theme.sidebarOrder).filter(key => !keys.includes(key))].join('|') });
    });
    $('ymc-guide-open').setAttribute('aria-haspopup', 'dialog');
    $('ymc-guide-start').setAttribute('aria-haspopup', 'dialog');
    $('ymc-guide-open').addEventListener('click', ({ currentTarget }) => startGuide('tab', tab, currentTarget));
    $('ymc-guide-start').addEventListener('click', ({ currentTarget }) => startGuide(upgradeSteps().length ? 'update' : 'all', tab, currentTarget));
    $('ymc-release-open').addEventListener('click', () => showReleaseNotes(true));
    const closeRelease = () => $('ymc-whats-new').close();
    $('ymc-release-close').addEventListener('click', closeRelease);
    $('ymc-release-later').addEventListener('click', closeRelease);
    $('ymc-release-guide').addEventListener('click', () => {
      closeRelease();
      showDialog('editor', launcher);
      startGuide('update', tab, $('ymc-guide-start'));
    });
    $('ymc-guide-all').addEventListener('click', () => startGuide('all', tab));
    $('ymc-guide-dismiss').addEventListener('click', () => {
      dismissGuideOffer();
      $('ymc-guide-open').focus();
    });
    $('ymc-guide-back').addEventListener('click', () => showGuideStep(guideIndex - 1, tab));
    $('ymc-guide-next').addEventListener('click', () => showGuideStep(guideIndex + 1, tab));
    $('ymc-guide-close').addEventListener('click', () => closeGuide());
    editorPanel().addEventListener('scroll', queueGuidePosition, { passive: true });
    for (const event of ['wheel', 'touchstart', 'pointerdown']) {
      editorPanel().addEventListener(event, stopGuideScroll, { passive: true });
    }
    window.addEventListener('resize', queueGuidePosition);
    $('ymc-compare').addEventListener('click', () => {
      compareNative = !compareNative;
      apply();
      refresh();
    });
    $('ymc-undo').addEventListener('click', undoTheme);
    $('ymc-redo').addEventListener('click', redoTheme);
    $('ymc-contrast-fix').addEventListener('click', () => syncContrastReport(true));
    $('ymc-nav-link').addEventListener('click', () => {
      openTab('playlists');
      setSettingsSection($('ymc-playlists-navigation'), true, true);
      scrollToSetting($('ymc-playlists-navigation'));
      $('p-navigationCustom').focus({ preventScroll: true });
    });
    $('ymc-spectrum-profile').addEventListener('change', ({ target }) => {
      const preset = SPECTRUM_PROFILES[target.value];
      if (preset) editorUpdate(preset.settings, { sync: false });
    });
    for (const button of shadow.querySelectorAll('[data-appearance-preview]')) {
      button.addEventListener('click', () => startAppearancePreview(button));
    }
    $('ymc-preview-apply').addEventListener('click', () => finishAppearancePreview(true, true));
    $('ymc-preview-cancel').addEventListener('click', () => finishAppearancePreview(false, true));
    $('ymc-spectrum-retry').addEventListener('click', retrySpectrum);
    $('ymc-pattern-shuffle').addEventListener('click', () => {
      const jump = 1 + crypto.getRandomValues(new Uint16Array(1))[0] % 65534;
      editorUpdate({ patternSeed: (editorTheme().patternSeed - 1 + jump) % 65535 + 1 }, { sync: false });
    });
    tab('theme');
    $('ymc-discord-save').addEventListener('click', saveDiscord);
    $('ymc-discord-album').addEventListener('change', () => syncDiscordPreview());
    $('ymc-discord-paused').addEventListener('change', () => syncDiscordPreview());
    $('ymc-discord-cover').addEventListener('error', event => { event.target.hidden = true; });
    setInterval(() => {
      if (activeDialog === 'editor' && editorTab === 'player') refreshDiscord();
    }, 3000);

    for (const el of shadow.querySelectorAll('[data-prop]')) {
      const live = ['range', 'text'].includes(el.type);
      el.addEventListener(live ? 'input' : 'change', () => {
        const key = el.dataset.prop;
        const value = el.type === 'checkbox' ? el.checked : el.type === 'range' ? el.valueAsNumber : el.value;
        const profile = key === 'barLayout' ? BAR_LAYOUT_PROFILES[value] : undefined;
        editorUpdate({ ...profile, [key]: value }, { immediate: !live, sync: false, historyKey: live ? key : '' });
      });
      if (live) el.addEventListener('change', () => {
        if (lastHistoryKey === el.dataset.prop) lastHistoryKey = '';
        if (previewSession?.historyKey === el.dataset.prop) previewSession.historyKey = '';
      });
    }
    for (const el of shadow.querySelectorAll('[data-number]')) {
      el.addEventListener('change', () => {
        const key = el.dataset.number;
        const factor = key === 'contrastLevel' ? 10 : 1;
        if (Number.isFinite(el.valueAsNumber)) editorUpdate({ [key]: el.valueAsNumber * factor }, { sync: false });
        el.value = editorTheme()[key] / factor;
      });
      el.addEventListener('keydown', e => { if (e.key === 'Enter') el.blur(); });
    }

    $('ymc-open-store').addEventListener('click', () => openTab('library'));
    $('ymc-playlist-palette').addEventListener('click', () => editorUpdate({ playlistGradient: 'palette' }, { sync: false }));

    let fileRequest = 0;
    syncSettingsTools = settingsTools(openTab, async (keys, title) => {
      keys = keys.filter(key => !lockedManualFields.has(key));
      if (!keys.length || !confirm(`Вернуть стандартные значения в блоке «${title}»?`)) return;
      fileRequest++;
      const { background } = snapshot();
      if (keys.includes('vibeMedia') && isChanged('vibeMedia') &&
        !await changeVibeMedia(null, false, { history: false })) return;
      const patch = Object.fromEntries(keys.filter(key => Object.hasOwn(DEFAULT, key)).map(key => [key, DEFAULT[key]]));
      const staged = editorUpdate(patch, { sync: keys.includes('customCss'), previous: { settings: theme, background } });
      notice(staged ? 'Стандартные значения показаны в образце.' : 'Блок сброшен.');
    });
    function fileInput(button, id, handle) {
      $(button).addEventListener('click', () => $(id).click());
      $(id).addEventListener('change', async e => {
        const files = [...e.target.files];
        e.target.value = '';
        if (!files.length) return;
        const request = ++fileRequest;
        const isCurrent = () => request === fileRequest;
        notice();
        try { await handle(files, isCurrent); }
        catch (error) {
          if (isCurrent()) notice(error instanceof SyntaxError ? 'Файл содержит некорректный JSON.' : error.message, true);
        }
      });
    }
    fileInput('ymc-lyric-font-pick','ymc-lyric-font-file',([file],isCurrent)=>loadLyricFont(file,true,isCurrent));
    localStorageRequest('backgrounds','readonly',store=>store.get('lyric-font')).then(file=>loadLyricFont(file)).catch(()=>{});
    fileInput('ymc-image', 'ymc-file', async ([file], isCurrent) => {
      const wallpaper = await imageToDataUrl(file);
      if (!isCurrent() || smartOwnsBackdrop(theme)) return;
      update({ wallpaper, mode: 'image' }, { sync: false });
      await rememberFile(file);
    });
    $('ymc-image-clear').addEventListener('click', () => {
      fileRequest++;
      update({ wallpaper: '', mode: 'gradient' }, { sync: false });
    });
    fileInput('ymc-vibe-pick', 'ymc-vibe-file', async ([file]) => {
      if (await changeVibeMedia(file)) await rememberFile(file);
    });
    fileInput('ymc-logo-pick','ymc-logo-file',async ([file],isCurrent) => {
      if (file.size > 2000000) throw Error('Выберите логотип до 2 МБ.');
      const navLogo = await imageToDataUrl(file,256,true);
      if (isCurrent()) update({navLogo,navBrand:'custom'});
    });
    $('ymc-logo-clear').onclick=()=>{fileRequest++;update({navLogo:'',navBrand:'native'});};
    fileInput('ymc-liked-pick', 'ymc-liked-file', async ([file], isCurrent) => {
      const likedImage = await imageToDataUrl(file, 128, true);
      if (!isCurrent()) return;
      update({ likedImage, likedCustom: true, likedShape: 'image' });
      await rememberFile(file);
    });
    $('ymc-liked-clear').addEventListener('click', () => {
      fileRequest++;
      update({ likedImage: '', likedShape: theme.likedShape === 'image' ? 'native' : theme.likedShape }, { sync: false });
    });
    $('ymc-apply-palette').addEventListener('click', () => {
      if (!suggestedPalette || $('ymc-apply-palette').disabled) return;
      const palette = makePaletteVariant(suggestedPalette, paletteVariant);
      update({ ...palette, portraitColor: palette.portraitAccent, sidebarGradient: theme.separateSurfaces, barCustom: true,
        spectrumGradient: theme.spectrumGradient === 'solid' ? 'vertical' : theme.spectrumGradient });
      notice(`Палитра «${PALETTE_VARIANTS[paletteVariant]}» применена.`);
    });
    for (const button of shadow.querySelectorAll('[data-palette-variant]')) {
      button.addEventListener('click', () => {
        paletteVariant = button.dataset.paletteVariant;
        paletteUsesSeparateSurfaces = undefined;
        showPaletteSuggestion(false);
      });
    }
    fileInput('ymc-bar-pick', 'ymc-bar-file', async ([file], isCurrent) => {
      const barWallpaper = await imageToDataUrl(file, 800);
      if (!isCurrent()) return;
      update({ barWallpaper, barCustom: true });
      await rememberFile(file);
    });
    $('ymc-bar-clear').addEventListener('click', () => {
      fileRequest++;
      update({ barWallpaper: '' });
    });
    $('ymc-vibe-clear').addEventListener('click', () => {
      notice();
      changeVibeMedia();
    });
    fileInput('ymc-import', 'ymc-theme-file', ([file], isCurrent) => importTheme(file, isCurrent));
    for (const button of shadow.querySelectorAll('[data-store-group]')) {
      button.addEventListener('click', () => selectStoreGroup(button.dataset.storeGroup));
    }
    $('ymc-store-search').addEventListener('input', renderThemeStore);
    $('ymc-store-category').addEventListener('change', renderThemeStore);
    $('ymc-store-cards').addEventListener('click', e => {
      const action = e.target.closest('[data-store-apply]');
      const card = e.target.closest('[data-store-card]');
      const id = action?.dataset.storeApply ?? card?.dataset.storeCard;
      if (!id) return;
      if (libraryGroup === 'files') libraryFileId = id;
      else libraryThemeId = id;
      const prior=$('ymc-store-cards').querySelector('[data-store-card][aria-pressed=true]');
      const picked=card || action.parentElement.querySelector('[data-store-card]');
      if (prior!==picked) {
        prior?.setAttribute('aria-pressed','false');
        picked?.setAttribute('aria-pressed','true');
      }
      syncLibraryButtons();
      if (action && libraryGroup !== 'files') runLibrary(() => applyLibraryTheme(selectedTheme()));
      if (action && libraryGroup === 'files') $('ymc-library-target').focus();
    });
    const libraryButton = (id, action) => $('ymc-library-' + id).addEventListener('click', () => runLibrary(action));
    libraryButton('backup',exportProfile);
    fileInput('ymc-library-restore','ymc-library-restore-file',([file],isCurrent)=>
      runLibrary(()=>importProfile(file,isCurrent)));
    libraryButton('save', async () => {
      const record = currentThemeRecord($('ymc-library-name').value || theme.name);
      await editLibrary([{ store: 'themes', id: record.id, before: null, after: record }]);
      libraryThemeId = record.id;
      selectStoreGroup('saved');
      notice('Тема сохранена.');
    });
    $('ymc-revert-preset').onclick = () => runLibrary(async () => {
      if (!themeCheckpoint) return;
      const { previous } = themeCheckpoint;
      const current = snapshot();
      if (!await changeVibeMedia(previous.background, false, {history:false,deferPaint:true})) return;
      themeCheckpoint = undefined;
      applyPreset(previous.settings,current);
      await localStorageRequest('backgrounds','readwrite',store => store.delete('before-preset'));
      notice('Предыдущая тема восстановлена.');
    });
    libraryButton('apply', () => applyLibraryTheme(selectedTheme()));
    libraryButton('export-selected', () => exportThemePackage(selectedTheme()));
    libraryButton('export-current', () => exportThemePackage(currentThemeRecord()));
    libraryButton('remove-theme', async () => {
      const record = selectedTheme();
      if (!record || record.builtIn || !confirm('Удалить сохранённую тему?')) return;
      await editLibrary([{ store: 'themes', id: record.id, before: record, after: null }]);
    });
    libraryButton('use-file', async () => {
      const record = selectedFile();
      if (record && await applyLibraryFile(record.file, $('ymc-library-target').value)) notice('Файл применён.');
    });
    libraryButton('remove-file', async () => {
      const record = selectedFile();
      if (!record || !confirm('Удалить файл из библиотеки?')) return;
      await editLibrary([{ store: 'files', id: record.id, before: record, after: null }]);
    });
    fileInput('ymc-library-import', 'ymc-library-import-file', ([file]) => runLibrary(async () => {
      const record = await readThemePackage(file);
      const changes = [{ store: 'themes', id: record.id, before: null, after: record }];
      const asset = record.background && newLibraryFile(record.background);
      if (asset) changes.push({ store: 'files', id: asset.id, before: null, after: asset });
      await editLibrary(changes);
      libraryThemeId = record.id;
      selectStoreGroup('saved');
      notice('Тема импортирована. Нажмите «Применить», чтобы её открыть.');
    }));
    fileInput('ymc-addon-import', 'ymc-addon-file', importAddon);
    $('ymc-addon-clear').addEventListener('click', () => {
      fileRequest++;
      update({ addonSheets: [], addonEnabled: false }, { sync: false });
      notice('CSS дополнения удалён.');
    });
    $('ymc-css-apply').addEventListener('click', () => {
      update({ customCss: $('ymc-css').value });
      notice('CSS применён.');
    });
    $('ymc-export').addEventListener('click', () => download('ymusic-theme.json', JSON.stringify(theme, null, 2), 'application/json'));
    $('ymc-css-export').addEventListener('click', () => {
      const t = { ...theme, enabled: true, widePlayer: false };
      const base = makeStyles(t, '', portraitBackgroundColor()).replaceAll(`${ACTIVE} `, '').replaceAll(ACTIVE, ':root');
      const custom = [...(t.addonEnabled ? t.addonSheets.map(sheet => sheet.css) : []), t.customCss].filter(Boolean);
      download('ymusic-theme.css', [base, ...custom].join('\n'), 'text/css');
      if (custom.some(css => /@import|@charset|@namespace/i.test(css))) {
        notice('Экспортирован CSS. Для тем с @import, @charset или @namespace используйте исходные CSS-файлы либо экспорт JSON.');
      }
    });
    $('ymc-reset').addEventListener('click', async () => {
      if (vibeBusy || !confirm('Сбросить тему, фон приложения, CSS и настройки плеера?')) return;
      fileRequest++;
      const { background } = snapshot();
      if ((background || vibeError) && !await changeVibeMedia(null, false, { history: false })) return;
      setTheme(DEFAULT, { previous: { settings: theme, background } });
      notice('Настройки сброшены.');
    });

    for (const button of shadow.querySelectorAll('[data-action]')) {
      button.addEventListener('click', () => {
        const action = button.dataset.action;
        const target = nativeButton(nativePlayer(), action);
        if (!target) return;
        if (action === 'queue') showDialog('');
        target.click();
        refresh();
      });
    }
    const seek = $('ymc-seek');
    seek.addEventListener('input', () => {
      if (seeking) return;
      seekPlayer = nativePlayer();
      seekRange = nativeRange(seekPlayer);
      seeking = true;
    });
    seek.addEventListener('change', () => {
      const player = nativePlayer();
      const native = nativeRange(player);
      const sameTrack = player === seekPlayer && native === seekRange;
      seeking = false;
      seekPlayer = seekRange = null;
      if (!native || !sameTrack) { refresh(); return; }
      const min = Number(native.min || 0), max = Number(native.max || 100);
      if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(native, String(min + (max - min) * seek.valueAsNumber / 1000));
      native.dispatchEvent(new Event('input', { bubbles: true }));
      native.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
      native.dispatchEvent(new Event('change', { bubbles: true }));
      refresh();
    });
    seek.addEventListener('blur', () => { seeking = false; seekPlayer = seekRange = null; });
    $('ymc-spectrum-start').addEventListener('click', () => {
      if (overlaySpectrum) stopSpectrum();
      else {
        overlaySpectrum = true;
        spectrumCheckAt = 0;
        syncSpectrumAnimation();
      }
      refresh();
    });

    document.addEventListener('scroll',noteScroll,{passive:true,capture:true});
    const noteEditorInput=()=>{
      if (activeDialog==='editor') editorBusyUntil=Math.max(editorBusyUntil,performance.now()+130);
    };
    document.addEventListener('pointerdown',noteEditorInput,{passive:true,capture:true});
    shadow.addEventListener('scroll',noteEditorInput,{passive:true,capture:true});
    const focusChanged=()=>{
      secondary=document.hasFocus?.()===false;
      if (!document.hidden) syncSpectrumAnimation(true);
    };
    window.addEventListener('focus',focusChanged);
    window.addEventListener('blur',focusChanged);
    let windowResizeFrame;
    window.addEventListener('resize', () => {
      editorBusyUntil=performance.now()+145;
      if (windowResizeFrame!==undefined) return;
      windowResizeFrame=requestAnimationFrame(()=>{
        windowResizeFrame=undefined;
        syncEditorWidth();
        checkedLayout=undefined;
        refresh();
      });
    });
    reducedMotion();
    motionPreference.addEventListener('change', () => {
      sizePattern(patternLayer,patternStates.get(patternLayer));
      if (reducedMotion()) {
        stopPaletteTransition(true);
          coverAnimation?.cancel();
      }
      refresh();
    });
    if (windowsWave) document.addEventListener('click',event=>{
      if (winWave?.engine && event.target.closest?.('[data-test-id="LIKE_BUTTON"]')?.getAttribute('aria-pressed')==='false')
        winWave.engine.likeAnimation?.();
    },true);
    document.addEventListener('visibilitychange', () => {
      if (winWave?.engine) {
        try {if (document.hidden) winWave.engine.disable(); else winWave.engine.enable();}
        catch {waveFailure(winWave);}
      }
      patternLayer?.toggleAttribute('data-paused',document.hidden || scrolling);
      if (!document.hidden) animatePatternBatch(patternStates.get(patternLayer)?.batch);
      if (document.hidden) {
        stopPaletteTransition(true);
        if (fluidWave) {
          cancelAnimationFrame(fluidWave.frame);
          fluidWave.frame=undefined;
        }
      }
      refresh();
    });
    window.addEventListener('pagehide', event => {
      releaseWinWave();
      syncFluidWave(null);
      resetLyricAnalysis();
      if (!event.persisted && (playbackSettings.pitch || playbackSettings.speed!==100)) {
        Object.assign(playbackSettings,defaultPlayback);
        syncPlaybackSettings();
      }
      clearTimeout(soundTimer);
      soundRequest?.abort();
      stopLocalSound();
      overlaySpectrum = false;
      if (spectrumFrame !== undefined) cancelAnimationFrame(spectrumFrame);
      spectrumFrame = undefined;
      clearVisualBeats();
      releaseSpectrumInput();
      spectrumContext?.close().catch(() => {});
      spectrumContext = undefined;
      stopPaletteTransition();
      if (smartAbort) {
        smartRequest++;
        smartAbort.abort();
        smartAbort = undefined;
        smartCovers = [];
      }
      if (persistTimer !== undefined) persist();
      if (historyTimer !== undefined) flushHistory();
      discordBridge?.reportTrack?.(null);
    });
    window.addEventListener('pageshow', event => {
      if (!event.persisted) return;
      apply();
      refresh();
    });
    setupUpdates();
    setupRecap();
    setupAdminNotice();
    let mountFrame;
    const scheduleMounts = () => {
      if (document.hidden || mountFrame !== undefined || editorRefresh!==undefined) return;
      mountFrame = requestAnimationFrame(() => {
        mountFrame = undefined;
        syncNativeMounts();
      });
    };
    const nativeMountSelector = [SELECTOR.navbar, SELECTOR.profile, NAV_ENTRY, SEARCH_PAGE, SEARCH_INPUT, VIBE_HERO, VIBE_ALBUM,
      SELECTOR.vibeArtist, SELECTOR.vibeTrack, VIBE_TRACK_NAME,
      PORTRAIT, SELECTOR.player, SELECTOR.fullscreen, SELECTOR.vibeAnimation, '[class*="VibeBlock_root__"]', '[class*="VibePage_vibeAnimation__"] canvas'].join(', ');
    const routeVisibility = [SELECTOR.layout, SELECTOR.navbar, SEARCH_PAGE, SEARCH_INPUT].join(', ');
    new MutationObserver(records => {
      // A recycled track row cannot contain a page, sidebar or player.
      // Avoid running the full mount selector across its descendants.
      if (!activeHero && host.isConnected && baseStyle.isConnected && waveFilter.isConnected) {
        records=records.filter(record=>{
          if (record.type==='attributes') return true;
          if (record.target.closest?.('[class*="CommonTrack_root__"],[data-test-id="TRACK_CONTAINER"]')) return false;
          return [...record.addedNodes,...record.removedNodes].some(n=>n.nodeType===1 &&
            !n.matches('[class*="CommonTrack_root__"],[data-test-id="TRACK_CONTAINER"]'));
        });
        if (!records.length) return;
      }
      if (activeHero && records.some(record=>record.type==='childList' && [...record.addedNodes].some(node=>
        node.nodeType===1 && (node.matches(waveQueueItem) || node.querySelector(waveQueueItem))))) {
        syncLyricTools(activeHero,true,discordTrack(nativePlayer()));
      }
      if (!host.isConnected || !baseStyle.isConnected || !waveFilter.isConnected ||
          records.some(record => record.type === 'attributes' ? record.target.matches(routeVisibility) : navRoot?.contains(record.target) ||
            [...record.addedNodes, ...record.removedNodes].some(node =>
            node.nodeType === 1 && (node.matches(nativeMountSelector) || node.querySelector(nativeMountSelector))))) scheduleMounts();
    }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-hidden', 'hidden', 'inert'] });
    for (const event of ['load', 'error']) {
      document.addEventListener(event, ({ target }) => {
        if (target instanceof HTMLImageElement && target.matches(SELECTOR.portrait)) scheduleMounts();
      }, true);
    }
    document.addEventListener('fullscreenchange', syncNativeMounts);
    let heartbeat;
    const restartHeartbeat = () => {
      clearInterval(heartbeat);
      if (!document.hidden) heartbeat = setInterval(() => {
        if (editorRefresh===undefined && (!scrolling || lyricsStage || activeHero || activeDialog)) refresh(false);
      }, 720);
    };
    document.addEventListener('visibilitychange', restartHeartbeat);
    restartHeartbeat();
    if (discordBridge?.reportTrack) {
      reportDiscordTrack();
      setInterval(reportDiscordTrack, 2500);
    }
    syncVibeControls();
    loadVibeMedia();
    selectStoreGroup('presets');
    refreshLibrary().catch(() => {});
    initOnboarding();
    syncControls(true);
    apply();
    refresh();
    showReleaseNotes();
    window.YMusicCustomizer = {
      getTheme: () => cloneTheme(theme),
      update: partial => update(partial),
      open: () => showDialog('editor', launcher),
      diagnostics: () => {
        const media = currentMedia();
        return {
          version, renderer: location.protocol,
          waveRenderer:fluidWave ? 'rings' : winWave?.live ? 'native-recovered' : winWave?.failed ? 'native-unavailable' : winWave?.starting ? 'starting' : 'client',
          nativePlayer: Boolean(nativePlayer()), expandedGrid: Boolean(wideLayout?.hasAttribute('data-ymc-wide')),
          audioCapture: Boolean(media && (media.captureStream || playerAudioNodes.has(media))),
          spectrumState: spectrumSignal, spectrumInput: spectrumInput ? (spectrumInput.stream ? 'captureStream' : 'native') : null,
          themeSheet: Boolean(baseStyle.sheet)
        };
      }
    };
  }

  function initialize() {
    const head = document.head || document.documentElement;
    [baseStyle, customStyle] = ['ymc-dynamic-theme', 'ymc-user-css'].map(id => {
      const sheet = document.createElement('style');
      sheet.id = id;
      head.append(sheet);
      return sheet;
    });
    nativeStyle = document.createElement('style');
    nativeStyle.textContent = `
      [data-ymc-launcher] {
        flex:0 0 auto; box-sizing:border-box; display:flex; align-items:center; gap:var(--ym-spacer-size-xs,.5rem);
        width:calc(100% - 1.5rem); min-height:2.75rem; padding:0 .5rem; margin:0 .75rem; overflow:hidden;
        text-align:start; white-space:nowrap; border:0; border-radius:var(--ym-radius-size-m,.625rem);
        background:none; color:var(--ym-controls-color-primary-text-enabled,inherit);
        font:inherit; font-size:var(--ym-font-size-label-m,.875rem); font-weight:600; cursor:pointer;
      }
      [data-ymc-launcher][hidden] { display:none !important; }
      [data-ymc-launcher]:hover, [data-ymc-launcher][aria-expanded=true] {
        background:var(--ym-controls-color-secondary-default-hovered,#ffffff12);
      }
      [data-ymc-launcher]:focus-visible { outline:2px solid currentColor; outline-offset:-2px; }
      [data-ymc-launcher] svg { flex:none; width:1.5rem; height:1.5rem; }
      [data-ymc-launcher] span { overflow:hidden; text-overflow:ellipsis; }
      ${SELECTOR.navbar}:has([class*="NavbarDesktopUserWidget_userMeta_collapsed__"]) [data-ymc-launcher] {
        width:2.75rem; justify-content:center; padding:0;
      }
      ${SELECTOR.navbar}:has([class*="NavbarDesktopUserWidget_userMeta_collapsed__"]) [data-ymc-launcher] span { display:none; }
      :root { --ymc-dock:0px; --ymc-reserved-width:0px; --ymc-native-titlebar-height:32px; }
      body:has([class*="TitleBar_root__"]) { --ymc-native-titlebar-height:max(32px,var(--ym-spacer-size-xxxl,32px)); }
      ${mac ? `html[data-ymc-editor-open] [class*="TitleBar_root__"] {width:calc(100% - var(--ymc-dock)) !important;inset-inline-end:auto !important}` : `
      body:has([class*="TitleBar_root__"]) { --ymc-editor-top:var(--ymc-native-titlebar-height); }
      html[data-ymc-editor-open] [class*="TitleBar_root__"] {position:fixed !important;inset-inline:0 !important;width:100vw !important;z-index:2147483641 !important;background:linear-gradient(to left,var(--ymc-title-bg,#15131c) 0 var(--ymc-dock),transparent var(--ymc-dock)) !important}
      html[data-ymc-editor-open] [class*="TitleBar_root__"] :is([class*="TitleBar_icon"],[class*="TitleBar_button"]) {color:var(--ymc-title-fg)!important}
      html[data-ymc-editor-open] [class*="TitleBar_closeButton"]:hover [class*="TitleBar_icon"] {color:white!important}`}
      html[data-ymc-editor-open] { --ymc-reserved-width:var(--ymc-dock); }
      html[data-ymc-editor-open] ${SELECTOR.layout} { width:calc(100% - var(--ymc-dock)) !important; min-width:0 !important; }
      body:has(> [data-ymc-app-backdrop],> [data-ymc-pattern],> [data-ymc-page-spectrum],> [data-ymc-gradient]) { isolation:isolate; }
      body > canvas[data-ymc-gradient] {position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:-4}
      html body:has(> [data-ymc-app-backdrop]) { background-image:none !important; }
      html[data-ymc-active="yes"]:has([data-ymc-app-backdrop]) ${SELECTOR.layout} { background:transparent !important; }
      [data-ymc-app-backdrop] { position:fixed; inset:0 var(--ymc-reserved-width) 0 0; z-index:-3; pointer-events:none; overflow:hidden; }
      [data-ymc-pattern] { position:fixed; inset:0 var(--ymc-reserved-width) 0 0; z-index:-2; pointer-events:none; overflow:hidden; }
      ${NAV_STYLES}
      #ymc-wave-song-text { scrollbar-width:none !important; scrollbar-gutter:auto !important; }
      #ymc-wave-song-text::-webkit-scrollbar { display:none !important; width:0 !important; height:0 !important; }
      ${patternRules('[data-ymc-pattern]')}
      [data-ymc-page-spectrum] { position:fixed; inset:auto var(--ymc-reserved-width) 0 0; height:var(--ymc-spectrum-height); z-index:-1; pointer-events:none; }
      [data-ymc-page-spectrum] canvas { display:block; width:100%; height:100%; opacity:var(--ymc-spectrum-alpha); }
      [data-ymc-app-backdrop]::after { content:""; position:absolute; inset:0; background:var(--ymc-media-dim,transparent); }
      [data-ymc-app-media] {
        display:block; width:100%; height:100%; object-fit:var(--ymc-media-fit,cover);
        object-position:var(--ymc-media-position,center); opacity:var(--ymc-media-opacity,1); filter:blur(var(--ymc-media-blur,0px));
      }
      ${SELECTOR.player}:has(> [data-ymc-bar-backdrop]) { isolation:isolate; position:relative; }
      [data-ymc-bar-backdrop] { position:absolute; inset:0; z-index:-1; pointer-events:none; overflow:hidden; border-radius:inherit; }
      [data-ymc-bar-backdrop]::before { content:""; position:absolute; inset:0; background-size:cover; background-position:center; }
      [data-ymc-spectrum][hidden] { display:block !important; visibility:hidden; }
      [data-ymc-bar-backdrop] canvas { position:absolute; inset:0; width:100%; height:100%; opacity:var(--ymc-spectrum-alpha); }
    `;
    head.append(nativeStyle);
    apply();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
    else mount();
  }

  hookLyricPosition();
  document.addEventListener('input',event=>{
    if (startupSeek && event.isTrusted && event.target.matches?.('input[type="range"]')) startupSeek=null;
  },true);
  if (window.HTMLMediaElement) observeAudioPlayback();
  if (typeof window.fetch === 'function') blockDisabledTrackCards();
  if (document.head || document.readyState !== 'loading') initialize();
  else document.addEventListener('DOMContentLoaded', initialize, { once: true });
})();
