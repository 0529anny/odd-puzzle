/* A theme is a collection of materials: tint of the acrylic, printed surfaces, a small set of objects, and how photos are toned.
   The interface follows the collection quietly: a wall, a neutral and one tone. */
export const UI = { bg: '#f3eae3', ink: '#1c1d21', sub: '#74757b', line: '#dad7d1', accent: '#557794' };
/** quiet interface colour of each collection; white text on it is at least 4.5:1 */
export const TONE = { ice: '#557794', milk: '#a4626f', moon: '#2f3d60', lace: '#85705f', grape: '#7b6c9a' };
/** the whole screen takes the mood of the collection: colours live in css/app.css under [data-theme] */
const ACCENT = { ...TONE, moon: '#b7c2ee' }, SKY = { ice: '#f3f7f9', milk: '#faf1ef', moon: '#20274a', lace: '#f6eee2', grape: '#f2eff7' };
export function tone(id) { if (!TONE[id]) id = 'ice'; UI.accent = ACCENT[id]; const r = document.documentElement; if (r.dataset.theme === id) return; r.dataset.theme = id; document.querySelector('meta[name=theme-color]')?.setAttribute('content', SKY[id]); const L = document.getElementById('light'); if (L) { const n = document.createElement('i'); n.style.backgroundImage = `url(assets/ui/room-${id}.webp)`; L.append(n); setTimeout(() => { while (L.children.length > 1 && L.lastChild !== L.firstChild) L.firstChild.remove(); }, 900); } }
/** pictures anyone may use when they would rather not add a photo of their own. All of them were made for this project. */
export const BACKDROPS = {
  ice: { sea: '푸른 바다', sky: '하늘과 구름', ice: '투명한 얼음', drops: '물방울', ripple: '물결 빛', silver: '실버' },
  milk: { sunset: '핑크 노을', milk: '딸기우유', flower: '튤립과 장미', satin: '핑크 새틴', pearl: '진주', ribbon: '리본' },
  moon: { night: '밤하늘', moon: '달빛', land: '별과 호수', satin: '네이비 새틴', chrome: '실버 크롬', sea: '밤바다' },
  lace: { window: '햇살 창가', lace: '레이스', cream: '바닐라 크림', flower: '빈티지 꽃', gold: '골드', film: '필름 사진' },
  grape: { sky: '라벤더 하늘', flower: '보랏빛 꽃', holo: '홀로그램', crystal: '크리스털', aurora: '오로라', satin: '라벤더 새틴' }
};
export const isBg = id => !!id && id.startsWith('bg:');
export const TEX = { clear: '투명', haze1: '맑은 색', haze2: '부드러운 색', pearl: '펄', silk: '새틴', water: '물결', cloud: '구름', window: '창가의 빛', holo: '홀로그램', deep: '밤하늘', marble: '마블', lace: '레이스', check: '체크' };
/** how much light each surface lets through (1 = opaque print) */
export const BODY = { clear: .16, haze1: .80, haze2: .96, pearl: .94, silk: .90, water: .86, cloud: .90, window: .88, holo: .92, deep: .92, marble: .92, lace: .94, check: .66 };
/** visual weight used by the layout algorithm */
export const WEIGHT = { clear: 0, haze1: .16, haze2: .14, pearl: .14, silk: .5, water: .55, cloud: .45, window: .45, holo: .5, deep: .75, marble: .5, lace: .6, check: .75 };
export const CHARMS = { sparkle: '크롬 스파클', drops: '물방울', crystal: '크리스털 별', bow: '투명 리본', flower: '꽃', pearl: '진주', strand: '진주 목걸이', heart: '크롬 하트', blob: '리퀴드 크롬', moon: '크롬 달', hoop: '진주 링', butterfly: '나비', gemheart: '하트 보석', gemstar: '별 보석', brilliant: '크리스털', chromestar: '실버 별', orb: '유리구슬', spark: '실버 스파클', pearlbow: '진주 리본', cameo: '카메오', ring: '유리 링', 'p-star': '프린트 별', 'p-orbit': '프린트 궤도' };
export const PATTERNS = { none: '없음', stripe: '스트라이프', dot: '도트', grid: '격자', check: '체크' };
const base = { font: 'Urbanist', dark: false };
export const THEMES = {
  ice: { ...base, name: 'Ice Soda', ko: '아이스 블루, 실버, 투명 크리스털',
    tint: '#e4eff4', clear: '#e4eff3', clearA: .32, plateA: .30, glass: '#e6eaf0', glassShade: '#6f7682', plain: ['haze2', 'pearl'], wallTint: '#b4d2df', wallA: .30, shade: '#5f97b4', engrave: 'rgba(104,108,118,.50)', edge: '#8fb6ca', deep: '#3d6f8a', cast: '#9ca8b4', ink: '#23272c', print: '#4f8fb3', glow: '#bfe0ee', wall: ['#f3eae3'], wallInk: '#23272c', room: null, keys: ['key1', 'key2'], loose: ['pearl', 'gemheart'],
    grade: { sh: [88, 108, 132], hi: [250, 248, 244], k: .12, sat: .98, con: .99, fade: .02, mean: .56 },
    fills: { water: 1.6, deep: 1.2, silk: .8, cloud: 0 }, calm: { haze2: 5, haze1: 4, pearl: 1 },
    charms: ['chromestar', 'crystal', 'orb', 'gemheart', 'drops', 'pearl', 'gemstar', 'spark'], flat: null, colors: ['#cfe3ec', '#a7cbdb', '#7dafc9', '#f4ebdf', '#f3dfe2', '#ffffff', '#4f86a3'] },
  milk: { ...base, name: 'Strawberry Milk', ko: '뮤트 핑크, 크림, 진주',
    tint: '#f8e9e8', clear: '#f6e8e8', clearA: .34, plateA: .32, glass: '#f3e8e6', glassShade: '#8c7374', plain: ['haze2', 'pearl'], wallTint: '#e8b9c1', wallA: .32, shade: '#bd7583', engrave: 'rgba(138,104,108,.52)', edge: '#c9929c', deep: '#8a4f5b', cast: '#bba09d', ink: '#33262a', print: '#b0566c', glow: '#efbfc6', wall: ['#f3eae3'], wallInk: '#23272c', room: null, keys: ['key1', 'key2'], loose: ['pearl', 'gemheart'],
    grade: { sh: [118, 96, 102], hi: [252, 246, 242], k: .12, sat: .94, con: .98, fade: .02, mean: .57 },
    fills: { marble: 3, lace: 1, silk: .8, water: .6, cloud: 0 }, calm: { haze2: 6, haze1: 2.6, pearl: 1.2 },
    charms: ['pearlbow', 'gemheart', 'pearl', 'gemstar', 'strand', 'chromestar', 'orb', 'crystal'], flat: null, colors: ['#f5dcdf', '#ebbcc5', '#d993a1', '#f6ebdf', '#f1ddd2', '#ffffff', '#a4626f'] },
  moon: { ...base, name: 'Moonlight', ko: '미드나이트 블루, 실버, 별빛', dark: true,
    tint: '#38407a', clear: '#2f3a6a', clearA: .62, plateA: .50, wallTint: '#465083', wallA: .62, shade: '#171b42', engrave: 'rgba(206,214,242,.88)', edge: '#1a1f47', deep: '#0d1130', cast: '#080b1f', ink: '#eef1f7', print: '#dfe6f5', glow: '#6c79c0', wall: ['#f3eae3'], wallInk: '#e6eaf8', room: null, keys: ['key1', 'key2'], loose: ['pearl', 'spark'],
    grade: { sh: [38, 44, 78], hi: [228, 232, 246], k: .16, sat: .86, con: 1.0, fade: .01, mean: .50 },
    fills: { marble: 3, deep: 2, silk: .6, cloud: 0, holo: 0 }, calm: { haze1: 3.4, haze2: 3.4, pearl: 1.4 },
    charms: ['moon', 'chromestar', 'spark', 'gemstar', 'pearl', 'crystal', 'gemheart', 'orb'], flat: 'p-orbit', colors: ['#2a3268', '#3d4783', '#6a74b0', '#a9b0da', '#dfe2f2', '#161b42', '#4a4668'] },
  lace: { ...base, name: 'Vanilla Lace', ko: '버터 크림, 아이보리, 빈티지 골드',
    tint: '#f8f1e0', clear: '#f6eee3', clearA: .36, plateA: .34, glass: '#f3ece4', glassShade: '#917d6b', plain: ['haze2', 'pearl'], wallTint: '#eddcbf', wallA: .34, shade: '#b8995e', engrave: 'rgba(140,120,84,.52)', edge: '#c4a873', deep: '#7d6335', cast: '#b39c84', ink: '#2f281d', print: '#8d6b35', glow: '#ead6a8', wall: ['#f3eae3'], wallInk: '#23272c', room: null, keys: ['key1', 'key2'], loose: ['pearl', 'chromestar'],
    grade: { sh: [112, 98, 78], hi: [253, 248, 238], k: .13, sat: .92, con: .98, fade: .02, mean: .57 },
    fills: { lace: 3, marble: 1.6, silk: .6, cloud: 0, window: 0 }, calm: { haze1: 3.6, haze2: 5, pearl: 1.6 },
    charms: ['cameo', 'pearl', 'chromestar', 'gemheart', 'strand', 'gemstar', 'spark', 'orb'], flat: null, colors: ['#f4e9cf', '#e8d6a8', '#cdb07a', '#fbf6ea', '#efe0d0', '#ffffff', '#85705f'] },
  grape: { ...base, name: 'Grape Jelly', ko: '라벤더, 홀로그램, 투명 젤리',
    tint: '#f0ebf8', clear: '#ece6f5', clearA: .36, plateA: .34, glass: '#ebe7f2', glassShade: '#7b7490', plain: ['haze2', 'pearl'], wallTint: '#cbbce8', wallA: .34, shade: '#8a74bd', engrave: 'rgba(118,106,148,.52)', edge: '#a08fcb', deep: '#594a86', cast: '#a398b6', ink: '#2a2536', print: '#6f57b8', glow: '#c9b8ec', wall: ['#f3eae3'], wallInk: '#23272c', room: null, keys: ['key1', 'key2'], loose: ['pearl', 'gemheart'],
    grade: { sh: [100, 94, 126], hi: [250, 247, 252], k: .12, sat: .94, con: .98, fade: .02, mean: .57 },
    fills: { holo: 2.4, marble: 2, silk: .6, water: .4, cloud: 0 }, calm: { haze2: 5.4, haze1: 3, pearl: 1.2 },
    charms: ['gemheart', 'crystal', 'pearl', 'gemstar', 'orb', 'butterfly', 'drops', 'spark'], flat: null, colors: ['#e9e1f6', '#cbbce8', '#a38fd2', '#f3e6ee', '#faf6fc', '#dce1f1', '#7b6c9a'] }
};
export const THEME_IDS = Object.keys(THEMES);
for (const [id, T] of Object.entries(THEMES)) { T.tone = TONE[id]; T.id = id; T.wall = [SKY[id]]; }
