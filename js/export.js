/* Every download is composed here from the same renderer as the calendar. No interface is ever drawn, and nothing private unless asked for. */
import { mk, hex, MONTHS } from './util.js';
import { THEMES, UI } from './themes.js';
import { renderBoard, renderSolo, daylight, caustic, layout, M, PAD, uiUrl, charmUrl, caseFit, loose } from './engine.js';
import { photos } from './photo.js';
import { isDone, hasPlan, hasAnniv } from './state.js';
import { blank } from './auto.js';
export const KINDS = { lock: '잠금화면', home: '홈 화면', month: '월간 이미지', piece: '퍼즐 한 조각' };
export const sizeOf = (kind, ratio) => kind === 'month' ? [2160, 2700] : kind === 'piece' ? [1600, 2000] : ratio === '16' ? [1440, 2560] : [1290, 2795];
export const defaults = kind => ({ kind, ratio: '19.5', y: kind === 'home' ? .46 : .3, size: kind === 'home' ? .88 : 1, logo: true, bg: 'theme', only: 'all', plans: false, clear: false, day: 1 });
/** where the board may sit, as fractions of the height: below the clock, above the system area */
export const safe = kind => kind === 'lock' ? [.292, .872] : kind === 'home' ? [.085, .85] : [0, 1];
const boardW = L => L.W + 2 * M;
/** cell size, and a case proportioned for this picture. The size slider scales the whole case, never its proportions */
export function scaleFor(o, W, H, L) {
  const [a, b] = safe(o.kind), room = (b - a) * H; if (o.kind === 'month') { const s = Math.min(W * .86 / boardW(L), H * .84 / (L.H + 1.5 + 2 * M)); caseFit(L, H * .84 / s); return s; }
  const s = Math.min(W * .95 / boardW(L), room / (L.H + 1.05 + 2 * M)); caseFit(L, room / s); return s * o.size / (o.kind === 'home' ? .88 : 1) * (o.kind === 'home' ? .94 : 1);
}
/** the month as it will be printed: all of the design, or only the days that were really recorded */
export function printed(cal, o) { if (o.only !== 'done') return cal; const pieces = {}; for (const [d, p] of Object.entries(cal.pieces)) pieces[d] = isDone(cal.records[d]) ? p : { ...blank(() => .5) }; return { ...cal, pieces }; }
const sign = (cal, o) => d => { const r = o.plans && cal.records[d]; return { plan: hasPlan(r), anniv: hasAnniv(r) }; };
export async function buildBoard(cal, o, W, H, tick) { const L = layout(cal.y, cal.m); if (o.kind === 'piece') { L.y = cal.y; L.m = cal.m; return renderSolo(L.pieces.find(p => p.day === o.day), cal.pieces[o.day], L, THEMES[cal.theme], cal.theme, W * .50, photos, { sign: sign(cal, o) }); } return renderBoard(printed(cal, o), L, scaleFor(o, W, H, L), photos, { tick, sign: sign(cal, o) }); }
export async function compose(cal, o, W, H, board) {
  const T = THEMES[cal.theme], plain = o.bg === 'plain', C = mk(W, H), g = C.g, L = layout(cal.y, cal.m), ink = plain ? UI.ink : T.wallInk; g.imageSmoothingQuality = 'high'; await document.fonts.load('400 20px Urbanist', 'Jan2027').catch(() => { });
  const soft = a => `rgba(${hex(ink)},${a})`, logo = y => { if (!o.logo) return; g.save(); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = soft(.55); g.font = `600 ${W * .024}px Urbanist, sans-serif`; g.fillText('O:R', W / 2, y); g.restore(); };
  if (o.kind === 'piece') { const x = (W - board.width) / 2, y = (H - board.height) / 2 - H * .02; if (!o.clear) { g.drawImage(daylight(T, W, H, plain), 0, 0, W, H); const k = caustic(board, T, W, Math.round(H * .36)); g.drawImage(k, 0, y + board.height - H * .075); } g.drawImage(board, x, y); logo(H * .955); return C; }
  g.drawImage(daylight(T, W, H, plain), 0, 0, W, H); const s = scaleFor(o, W, H, L), bw = boardW(L) * s, bh = L.tall * s, x = (W - bw) / 2, big = o.kind === 'month'; let top;
  if (big) top = (H - bh) / 2 - H * .010; else { const [a, b] = safe(o.kind), lo = a * H, hi = Math.max(lo + H * .035, b * H + H * .02 - bh); top = lo + (hi - lo) * o.y; }
  if (o.kind === 'lock' && !plain) await loose(g, cal.theme, W, H, top, top + bh);
  g.drawImage(board, x - PAD * s, top - PAD * s); logo(big ? H * .968 : Math.min(top + bh + s * .72, H * .95)); return C;
}
export const toBlob = c => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('이미지를 만들지 못했어요')), 'image/png'));
