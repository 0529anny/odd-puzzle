import { $, $$, el, mk, clamp, hex, frame, reduced, haptic, daysIn, firstDow, MONTHS, calId, spring, rng } from './util.js';
import { THEMES, THEME_IDS, UI, tone } from './themes.js';
import { layout, makeGrid, renderBoard, renderPiece, renderSolo, loadFor, compose as recompose, hit, daylight, tracePoly, img, texUrl, uiUrl, M, caseFit } from './engine.js';
import { photos, addFile, removePhoto, loadAll, forget } from './photo.js';
import { db, status as store, keep } from './store.js';
import { autofill, retheme, sample, blank } from './auto.js';
import { newCal, migrate, isDone, hasPlan, hasAnniv, doneCount, todayOf, isNow, isPast, hidden, status, rec } from './state.js';
import { openEditor, closeEditor } from './editor.js';
import { initSave, showSave } from './save.js';

export const S = { cal: null, L: null, C: null, cell: 0, dpr: Math.min(3, Math.max(2, window.devicePixelRatio || 1)), y: 2027, m: 1, theme: 'ice', busy: false, undo: [] };
const DOW = '일월화수목금토', MIN = 2026 * 12, MAX = 2028 * 12 + 11, today = () => new Date();
const P = { x: 'M5 5l10 10M15 5L5 15', trash: 'M4 6h12M8 6V4h4v2M5.500 6l.7 10h7.600l.7-10M8.500 9v4M11.500 9v4', plus: 'M10 4v12M4 10h12', left: 'M12.500 4.500L7 10l5.500 5.500', right: 'M7.500 4.500L13 10l-5.500 5.500', down: 'M5 8l5 5 5-5', wand: 'M4 16l8.500-8.500M14 3v3M12.500 4.500h3M16.500 9v2M15.500 10h2M8 3.500v2M7 4.500h2', cal: 'M4 5.500h12v11H4zM4 8.500h12M7 3.500v3M13 3.500v3M7 11.500h.1M10 11.500h.1M13 11.500h.1M7 14h.1M10 14h.1', piece: 'M4 7h3.200c-.5-.6-.7-1.100-.7-1.600a1.900 1.900 0 0 1 3.800 0c0 .5-.2 1-.7 1.600H13v3.200c.6-.5 1.100-.7 1.600-.7a1.900 1.900 0 0 1 0 3.800c-.5 0-1-.2-1.600-.7V16H9.800c.4-.5.6-.9.6-1.400a1.700 1.700 0 0 0-3.400 0c0 .5.2.9.6 1.400H4z', list: 'M4 5.500h1M8 5.500h8M4 10h1M8 10h8M4 14.500h1M8 14.500h8', drop: 'M10 3s5 5.300 5 9a5 5 0 0 1-10 0c0-3.700 5-9 5-9z', save: 'M10 3v9.500M6 9l4 4 4-4M4 16.500h12', lock: 'M5.500 9h9v7.500h-9zM7.500 9V6.500a2.500 2.500 0 0 1 5 0V9', open: 'M5.500 9h9v7.500h-9zM7.500 9V6.500a2.500 2.500 0 0 1 4.800-1', back: 'M8 5L4 9l4 4M4 9h7.500a4 4 0 0 1 0 8H9' };
export const icon = k => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', P[k]); s.append(p); return s; };

/* ───── small ui ───── */
let toastT; export function toast(t, ms = 2600, act) { clearTimeout(toastT); const s = el('span', {}, t); if (act) { s.style.pointerEvents = 'auto'; s.append(el('button', { onclick: () => { $('#toast').replaceChildren(); act[1](); } }, act[0])); } $('#toast').replaceChildren(s); toastT = setTimeout(() => $('#toast').replaceChildren(), ms); }
let lastFocus; export function modal(...kids) { if ($('#modal').hidden) lastFocus = document.activeElement; const b = $('#modal .box'); b.replaceChildren(...kids.flat().filter(Boolean)); $('#modal').hidden = false; b.scrollTop = 0; b.focus({ preventScroll: true }); return b; }
export function closeModal() { if ($('#modal').hidden) return; $('#modal').hidden = true; $('#modal .box').replaceChildren(); lastFocus?.focus?.({ preventScroll: true }); }
export async function busy(text) { const b = $('#busy'); if (!text) { b.hidden = true; return; } $('span', b).textContent = text; if (b.hidden) { b.hidden = false; await frame(); } }
const whenText = () => { const y = S.cal?.y ?? S.y, m = S.cal?.m ?? S.m; $$('[data-when]').forEach(n => n.replaceChildren(el('b', {}, MONTHS[m - 1].slice(0, 3)), ' ' + y)); };

/* ───── saving ───── */
let saveT, saving = Promise.resolve(); export function save(soon = 350) { clearTimeout(saveT); saveT = setTimeout(flush, soon); }
export function flush() { clearTimeout(saveT); const c = S.cal; if (!c || c.ghost) return saving; c.updated = Date.now(); const snap = JSON.parse(JSON.stringify(c)); return saving = saving.then(() => db.put('cals', c.id, snap)).then(() => c.id === 'sample' || db.put('kv', 'last', c.id)).catch(() => toast('저장하지 못했어요. 기기의 저장 공간을 확인해 주세요.', 4200)); }
addEventListener('pagehide', () => flush()); document.addEventListener('visibilitychange', () => document.hidden && flush());
const readCal = async id => migrate(await db.get('cals', id)); const ids = async () => (await db.keys('cals').catch(() => [])).filter(i => i !== 'sample').sort();

/* ───── screens ───── */
let screen = '';
export function go(name, o = {}) {
  if (['calendar', 'save'].includes(name) && !S.cal) name = 'home'; if (name === 'save' && S.cal.ghost) name = 'calendar'; closeModal(); closeStudio(true); closeEditor(true); $$('.screen').forEach(s => s.hidden = s.id !== 's-' + name); screen = name; if (!o.silent && location.hash.slice(1) !== name) history.pushState(null, '', '#' + name);
  whenText(); ({ home: showHome, month: showMonth, theme: showTheme, calendar: showCalendar, save: () => showSave(S.cal) })[name](o);
}
addEventListener('popstate', () => { if (!$('#edit').hidden || !$('#studio').hidden || !$('#modal').hidden) { closeModal(); closeStudio(); closeEditor(); history.pushState(null, '', '#' + screen); return; } const n = location.hash.slice(1); go($('#s-' + n) && n ? n : S.cal ? 'calendar' : 'home', { silent: true }); });
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) go(g.dataset.go); if (e.target.closest('[data-close]')) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') !$('#modal').hidden ? closeModal() : !$('#studio').hidden ? closeStudio() : !$('#edit').hidden && closeEditor(); });

/* landing */
async function showHome() {
  tone('ice');
  const last = await db.get('kv', 'last').catch(() => 0), c = last && last !== 'sample' && await db.get('cals', last), a = $('#start'), b = $('#sample');
  if (c) { a.textContent = `${c.m}월 달력 열기`; a.onclick = () => openCal(c.id); b.textContent = '새 달력 만들기'; b.onclick = begin; } else { a.textContent = '나만의 퍼즐 달력 만들기'; a.onclick = begin; b.textContent = '샘플 먼저 만져보기'; b.onclick = openSample; }
}
function begin() { S.cal = null; const d = today(); if (d.getDate() > 24) d.setMonth(d.getMonth() + 1, 1); const k = clamp(d.getFullYear() * 12 + d.getMonth(), MIN, MAX); S.y = k / 12 | 0; S.m = k % 12 + 1; go('month'); }
async function openSample() { await busy('샘플을 펼치고 있어요'); const s = await readCal('sample'); S.cal = s || sample(); await enter(!s); }
export async function openCal(id, o = {}) { S.cal = await readCal(id); await enter(false, o); }
async function enter(intro) { S.L = S.C = null; S.undo = []; S.theme = S.cal.theme; tone(S.theme); S.y = S.cal.y; S.m = S.cal.m; await loadFor(S.cal, photos); await flush(); go('calendar', { intro }); }

/* step 1: twelve months as one small puzzle */
let made = new Map(); async function loadMade() { made = new Map(); for (const i of await ids()) { const c = await readCal(i); if (c) made.set(i, c); } return made; }
async function showMonth() {
  S.cal = null; tone(S.theme); await loadMade(); $('#yearpick').replaceChildren(...[2026, 2027, 2028].map(y => el('button', { onclick: () => { S.y = y; showMonth(); }, 'aria-pressed': y === S.y }, String(y))));
  await frame(); const box = $('#monthfit'), W = box.clientWidth, H = box.clientHeight; if (W < 80 || H < 80) return; const A = .98, L = makeGrid(3, 4, A, 2027, i => i + 1); L.margin = .06; L.bevel = .030; L.head = 0; L.y = S.y; L.m = 0; const cell = Math.min(W * .80 / 3, (H - 30) / (4 * A), 108), T = THEMES[S.theme], s = cell * S.dpr, tex = ['water', 'clear', 'haze1', 'clear', 'cloud', 'pearl', 'haze2', 'clear', 'silk', 'haze1', 'window', 'clear'];
  await Promise.all([...new Set(tex)].filter(t => t !== 'clear').map(t => img(texUrl(S.theme, t)).catch(() => { })).concat(document.fonts.load('500 20px Urbanist', 'Jan').catch(() => { })));
  const cal = { y: S.y, m: 0, theme: S.theme, pieces: {} }, pc = i => { const f = L.pieces[i].free, on = i + 1 === S.m; return { tex: tex[i], off: [(i * .37) % 1, (i * .61) % 1, 0], color: on ? UI.accent : null, solid: on, sel: on, charms: [], adj: {}, label: MONTHS[i].slice(0, 3), mark: made.has(calId(S.y, i + 1)), lx: (f[0] + f[2]) / 2, ly: (f[1] + f[3]) / 2 / A }; }; for (let i = 0; i < 12; i++) cal.pieces[i + 1] = pc(i);
  const C = await renderBoard(cal, L, s, photos, { date: false }), k = 1 / S.dpr, ox = (W - 3 * cell) / 2, oy = (H - 4 * A * cell) / 2; C.style.cssText = `width:${C.width * k}px;height:${C.height * k}px;left:${ox - C.o * k}px;top:${oy - C.oy * k}px`;
  const next = () => $('#month-next').textContent = made.has(calId(S.y, S.m)) ? `${S.m}월 달력 열기` : `${S.y}년 ${S.m}월 만들기`; next();
  const btn = L.pieces.map(p => el('button', { style: `left:${ox + p.i * cell}px;top:${oy + p.j * A * cell}px;width:${cell}px;height:${A * cell}px`, 'aria-pressed': p.day === S.m, 'aria-label': `${S.y}년 ${p.day}월${made.has(calId(S.y, p.day)) ? ', 만든 달력 있음' : ''}`, onclick: () => { const old = S.m; S.m = p.day; haptic(6); for (const d of [old, S.m]) { cal.pieces[d] = pc(d - 1); C.parts.set(d, renderPiece(L.pieces[d - 1], cal.pieces[d], L, T, S.theme, s, photos, { date: false })); } C.sh = null; recompose(C); btn.forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === S.m)); next(); } })); box.replaceChildren(C, ...btn);
}
$('#month-next').onclick = () => made.has(calId(S.y, S.m)) ? openCal(calId(S.y, S.m)) : go('theme');

/* step 2: collections → the calendar is ready at once */
function themeButtons(onpick, cur) { return THEME_IDS.map(id => { const T = THEMES[id]; return el('button', { onclick: () => onpick(id), 'data-t': id, 'aria-pressed': id === cur }, el('span', { class: 'pic' }, el('img', { src: `assets/ui/th-${id}.webp`, alt: '', loading: 'lazy' })), el('b', {}, T.name), el('small', {}, T.ko)); }); }
function showTheme() {
  const r = $('#themes'); r.replaceChildren(...THEME_IDS.map(id => el('button', { 'data-t': id, 'aria-label': `${THEMES[id].name}, ${THEMES[id].ko}`, onclick: () => pickT(id, true) }, el('img', { src: `assets/ui/tb-${id}.webp`, alt: '' }))));
  $('#tdots').replaceChildren(...THEME_IDS.map(id => el('button', { 'data-t': id, 'aria-label': THEMES[id].name, onclick: () => pickT(id, true) }, el('i', { style: `background:${THEMES[id].colors[{ moon: 1 }[id] ?? 2]}` })))); pickT(S.theme, false); const t = $(`#themes [data-t=${S.theme}]`); r.scrollLeft = t.offsetLeft - (r.clientWidth - t.clientWidth) / 2;
}
function pickT(id, scroll) { S.theme = id; tone(id); const T = THEMES[id]; $$('#themes button,#tdots button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === id)); $('#tname').textContent = T.name; $('#tko').textContent = T.ko; if (scroll) { const r = $('#themes'), t = $(`#themes [data-t=${id}]`); r.scrollTo({ left: t.offsetLeft - (r.clientWidth - t.clientWidth) / 2, behavior: reduced() ? 'auto' : 'smooth' }); } }
let sT; $('#themes').addEventListener('scroll', () => { clearTimeout(sT); sT = setTimeout(() => { const r = $('#themes'), mid = r.scrollLeft + r.clientWidth / 2, b = $$('button', r).sort((a, c) => Math.abs(a.offsetLeft + a.clientWidth / 2 - mid) - Math.abs(c.offsetLeft + c.clientWidth / 2 - mid))[0]; if (b && b.dataset.t !== S.theme) { haptic(5); pickT(b.dataset.t, false); } }, 90); }, { passive: true });
$('#themes').addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pickT(THEME_IDS[clamp(THEME_IDS.indexOf(S.theme) + d, 0, 4)], true); } });
$('#theme-next').onclick = async () => { await busy('조각을 맞추고 있어요'); const c = newCal(S.y, S.m, S.theme); autofill(c, [], { base: true }); S.cal = c; await enter(true); if (!store.persistent) toast('이 브라우저에서는 저장이 막혀 있어요. 창을 닫으면 달력이 사라져요.', 5200); else { keep(); if (/Instagram|FBAN|KAKAOTALK|NAVER/i.test(navigator.userAgent)) toast('앱 속 브라우저예요. Safari나 Chrome에서 열면 달력이 더 안전하게 보관돼요.', 6000); } };
$('#shelf').replaceChildren(...themeButtons(id => { S.theme = id; begin(); }));

/* photos */
let onFiles; export function askFiles(cb, multi = true) { const f = $('#file'); f.multiple = multi; f.value = ''; onFiles = cb; f.click(); }
$('#file').addEventListener('change', async e => { const F = [...e.target.files]; if (!F.length) return; const out = [], bad = []; for (const [i, f] of F.entries()) { await busy(F.length > 1 ? `사진을 살펴보고 있어요 ${i + 1}/${F.length}` : '사진을 살펴보고 있어요'); try { out.push(await addFile(f)); } catch (er) { bad.push(er); } } await busy(); keep(); if (bad.length) toast(out.length ? `${bad.length}장은 열 수 없는 형식이라 뺐어요. JPG나 PNG로 골라주세요.` : '이 사진은 열 수 없어요. JPG나 PNG로 골라주세요.', 4200); if (out.length) { S.cal.photoIds.push(...out.map(p => p.id)); save(); await onFiles?.(out); } });
export const thumb = ph => { const c = mk(150, 150), F = ph.face, k = Math.max(150 / ph.w, 150 / ph.h) * (F ? clamp(.5 / (F.s * ph.w * Math.max(1 / ph.w, 1 / ph.h)), 1, 1.8) : 1), [x, y] = F ? [F.x, F.y] : ph.focus; c.g.imageSmoothingQuality = 'high'; c.g.drawImage(ph.src, clamp(75 - x * ph.w * k, 150 - ph.w * k, 0), clamp(75 - y * ph.h * k, 150 - ph.h * k, 0), ph.w * k, ph.h * k); return c; };
export const libOf = c => (c.photoIds || []).map(id => photos.get(id)).filter(Boolean);
/** leaves the month's box, but a photo kept in a day's record is never thrown away */
async function dropPhoto(id) { const c = S.cal; c.photoIds = c.photoIds.filter(x => x !== id); for (const p of Object.values(c.pieces)) if (p.photo?.id === id) { delete p.photo; p.tex = p.tex || 'clear'; } if (!Object.values(c.records).some(r => r.photo === id)) await removePhoto(id); }

/* ───── my calendar ───── */
function fitBoard() {
  const box = $('#boardfit'), W = Math.max(200, box.clientWidth), H = Math.max(200, box.clientHeight), L = S.L ||= layout(S.cal.y, S.cal.m), cell = Math.floor(Math.min((W + 12) / (7 + 2 * M), H / (L.H + .62 + 2 * M + .78)) * 10) / 10; S.cell = cell; L.app = true; caseFit(L, H / cell - .78); const w = 7 * cell, h = L.H * cell, b = $('#board'); S.boxH = H; b.style.cssText = `width:${w}px;height:${h}px;margin:${-h / 2 + (L.head - L.foot + .20) * cell / 2}px 0 0 ${-w / 2}px`;
}
const signOf = d => { const c = S.cal, r = c.records[d]; return { done: isDone(r), plan: hasPlan(r), anniv: hasAnniv(r) }; };
const opts = () => ({ sign: signOf, hidden: d => hidden(S.cal, d) });
export async function drawBoard() { const c = S.cal; tone(c.theme); fitBoard(); const C = await renderBoard(c, S.L, S.cell * S.dpr, photos, { glint: true, ...opts() }); if (c !== S.cal) return; S.C = C; put(); overlay(); return C; }
export function put(skip) { const C = S.C, k = 1 / S.dpr; recompose(C, skip); show($('#bc'), C, k); show($('#bg2'), C.glint, k); }
function show(cv, C, k) { cv.width = C.width; cv.height = C.height; cv.getContext('2d').drawImage(C, 0, 0); const o = S.C.o, oy = S.C.oy; cv.style.width = C.width * k + 'px'; cv.style.height = C.height * k + 'px'; cv.style.left = -o * k + 'px'; cv.style.top = -oy * k + 'px'; }
export function redrawPiece(day) { const c = S.cal, p = S.L.pieces.find(q => q.day === day), r = renderPiece(p, c.pieces[day], S.L, THEMES[c.theme], c.theme, S.cell * S.dpr, photos, { ...opts(), back: hidden(c, day) }); r.field = null; S.C.parts.set(day, r); S.C.sh = null; }
function overlay() {
  const c = S.cal, t = todayOf(c), g = $('#glow'), cell = S.cell, L = S.L; g.hidden = !t;
  if (t) { const p = L.pieces.find(q => q.day === t), Q = .5, k = S.dpr * cell, [x0, y0, x1, y1] = p.box, w = (x1 - x0 + 2 * Q) * k, h = (y1 - y0 + 2 * Q) * k, dk = THEMES[c.theme].dark, far = w * 3; g.width = w; g.height = h; const q = g.getContext('2d'); for (const [bl, a, lw, col] of [[.30, dk ? .9 : .42, .05, dk ? '#a9bcff' : UI.accent], [.10, .9, .05, '#ffffff'], [0, 1, .036, dk ? '#ffffff' : UI.accent]]) { q.save(); if (bl) { q.shadowColor = `rgba(${hex(col)},${a})`; q.shadowBlur = bl * k; q.shadowOffsetX = far; } q.lineWidth = lw * k; q.strokeStyle = bl ? '#000' : col; q.globalAlpha = bl ? 1 : .95; tracePoly(q, p.poly, k, (Q - x0) * k - (bl ? far : 0), (Q - y0) * k); q.stroke(); q.restore(); }
    { const ox = (Q - x0) * k, oy = (Q - y0) * k, on = dk ? '#131937' : '#fff', G = q.createRadialGradient(ox + (p.i + .5) * k, oy + (p.j + .42) * L.A * k, 0, ox + (p.i + .5) * k, oy + (p.j + .5) * L.A * k, .72 * k); q.save(); tracePoly(q, p.poly, k, ox, oy); q.clip(); G.addColorStop(0, 'rgba(255,255,255,0)'); G.addColorStop(.55, 'rgba(255,255,255,.04)'); G.addColorStop(1, `rgba(255,255,255,${dk ? .30 : .42})`); q.fillStyle = G; q.fillRect(0, 0, w, h); q.restore(); const fs = Math.max(9 * S.dpr, .185 * k), pw = fs * 2.5, ph = fs * 1.62, X = ox + (p.i + .97) * k - pw, Y = oy + p.j * L.A * k - ph * .46; q.beginPath(); q.moveTo(X + ph / 2, Y); q.arcTo(X + pw, Y, X + pw, Y + ph, ph / 2); q.arcTo(X + pw, Y + ph, X, Y + ph, ph / 2); q.arcTo(X, Y + ph, X, Y, ph / 2); q.arcTo(X, Y, X + pw, Y, ph / 2); q.closePath(); q.fillStyle = UI.accent; q.fill(); q.fillStyle = on; q.font = `600 ${fs}px Pretendard, sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('오늘', X + pw / 2, Y + ph * .53); }
    Object.assign(g.style, { width: w / S.dpr + 'px', height: h / S.dpr + 'px', left: (x0 - Q) * cell + 'px', top: (y0 - Q) * cell + 'px' }); }
  $('#grid').setAttribute('aria-label', `${c.y}년 ${c.m}월`); const H = L.A * cell;
  $('#grid').replaceChildren(...L.pieces.filter(p => p.day).map(p => { const s = status(c, p.day), r = c.records[p.day]; return el('button', { style: `left:${p.i * cell}px;top:${p.j * H}px;width:${cell}px;height:${H}px`, 'data-day': p.day, 'aria-label': [`${c.m}월 ${p.day}일 ${DOW[p.i]}요일`, s.today && '오늘', s.done && '기록함', s.plan && '일정 ' + r.plan, s.anniv && '기념일 ' + r.anniv].filter(Boolean).join(', '), onclick: e => { let d = p.day; if (e.detail) { const b = $('#board').getBoundingClientRect(), k = b.width / (7 * cell), q = hit(L, (e.clientX - b.left) / cell / k, (e.clientY - b.top) / cell / k); if (q?.day) d = q.day; } pickDay(d); } }); }));
}
export function pickDay(d, o = {}) {
  const c = S.cal, t = todayOf(c); if (S.busy) return; if (c.ghost) return go('theme'); if (!$('#studio').hidden) closeStudio();
  if (hidden(c, d) && !(c.id === 'sample' ? d <= t : new Date(c.y, c.m - 1, d) <= today())) { haptic(4); toast(`${c.m}월 ${d}일에 열 수 있어요`); return; }
  const first = hidden(c, d), s = status(c, d); c.opened[d] ||= Date.now(); save(); openEditor(d, { flip: first || d === t, back: first, tab: o.tab || (s.plan || s.anniv ? 'note' : 'photo') });
}
export function refreshBar() {
  const c = S.cal, n = daysIn(c.y, c.m), t = todayOf(c), e = doneCount(c), left = Math.ceil((new Date(c.y, c.m - 1, 1) - today()) / 864e5), r = c.records[t], dow = d => DOW[(d - 1 + firstDow(c.y, c.m)) % 7];
  $('#s-calendar').classList.toggle('ghost', !!c.ghost); $('#pfill').style.width = e / n * 100 + '%'; $('#ptext').textContent = `기록 ${e} / ${n}`;
  $('#line').textContent = c.ghost ? '아직 만들지 않은 달이에요' : t ? `${c.m}월 ${t}일 ${dow(t)}요일` : isPast(c) ? `${c.m}월에 남긴 조각들` : left > 1 ? `첫 조각까지 ${left}일, 미리 꾸며두세요` : '내일부터 시작돼요';
  // one line for what is planned today
  const plan = $('#plan'), txt = t && !c.ghost ? [hasAnniv(r) && r.anniv.trim(), hasPlan(r) && r.plan.trim()].filter(Boolean).join(', ') : '', was = plan.hidden; plan.hidden = !txt; plan.replaceChildren(el('b', {}, '오늘 일정'), el('span', {}, txt)); plan.onclick = () => pickDay(t, { tab: 'note' });
  const all = $('#all'), b = $('#today'), put = (n, k, s, f) => { n.replaceChildren(icon(k), el('span', {}, s)); n.onclick = f; }; all.hidden = !!c.ghost; put(all, 'wand', '전체 꾸미기', openStudio);
  if (c.ghost) put(b, 'piece', `${c.m}월 달력 만들기`, () => go('theme')); else if (t) put(b, 'piece', isDone(r) ? '오늘의 조각 다시 보기' : '오늘의 조각 꾸미기', () => pickDay(t, { tab: isDone(r) ? 'note' : 'photo' })); else put(b, 'piece', '날짜 골라 꾸미기', daySheet); // another month never counts as today
  const k = c.y * 12 + c.m - 1; $('#prev').disabled = c.id === 'sample' || k <= MIN; $('#next').disabled = c.id === 'sample' || k >= MAX;
  if (was !== plan.hidden && S.C && !S.busy && screen === 'calendar' && $('#edit').hidden && ST.hidden) requestAnimationFrame(() => S.cal === c && drawBoard());
}
/** another month: choose the day to open */
function daySheet() {
  const c = S.cal, n = daysIn(c.y, c.m), f = firstDow(c.y, c.m); modal(el('h2', {}, `${c.m}월, 어떤 날을 꾸밀까요?`), el('div', { class: 'days' }, [...DOW].map(d => el('i', {}, d)), Array.from({ length: f }, () => el('span')), Array.from({ length: n }, (_, i) => { const s = status(c, i + 1); return el('button', { class: s.design === 'custom' || s.done ? 'has' : '', 'aria-label': `${i + 1}일${s.done ? ', 기록함' : ''}${s.plan || s.anniv ? ', 일정 있음' : ''}`, onclick: () => { closeModal(); pickDay(i + 1, { tab: 'photo' }); } }, String(i + 1), (s.plan || s.anniv) && el('u')); })), el('p', { class: 'legend' }, el('i', { class: 'd' }), '일정이나 기념일', el('i', { class: 'h' }), '직접 꾸민 날'));
}
async function showCalendar(o) {
  const c = S.cal; S.L = null; refreshBar(); await frame(); const bc = $('#bc'); if (o.intro) bc.style.opacity = 0; $('#glow').style.visibility = $('#bg2').style.visibility = 'hidden'; $('#grid').replaceChildren(); await loadFor(c, photos); await drawBoard(); $('#glow').style.visibility = 'hidden'; await busy(); if (S.cal !== c) return;
  if (o.intro) { bc.getContext('2d').clearRect(0, 0, 9999, 9999); bc.style.opacity = ''; await assemble(); if (reduced()) put(); } $('#glow').style.visibility = $('#bg2').style.visibility = '';
}
/** pieces drop into place one after another */
async function assemble() {
  if (reduced() || S.busy) return; const C = S.C, cv = $('#bc'), g = cv.getContext('2d'), r = rng(S.cal.seed), sp = spring(150, 17, 60, 1), dur = 620, tot = 1000, D = [...C.parts.values()].map((p, i, a) => ({ p, t: i / a.length * (tot - 300) + r() * 260, dx: (r() - .5) * S.cell * S.dpr * 1.4, dy: -S.cell * S.dpr * (.4 + r() * .5), a: (r() - .5) * .8 })), all = C.parts; S.busy = true; $('#bg2').style.visibility = 'hidden';
  C.parts = new Map(); const sh = C.sh; C.sh = null; const plate = mk(C.width, C.height); { const T = Object.assign(mk(C.width, C.height), { tray: C.tray, o: C.o, oy: C.oy, sun: C.sun, sh: C.sh, tid: C.tid, L: C.L, T: C.T, s: C.s, parts: new Map() }); recompose(T); plate.g.drawImage(T, 0, 0); } C.parts = all; C.sh = sh;
  let done = 0; await new Promise(ok => { const t0 = performance.now(); setTimeout(ok, tot + dur + 900); const f = () => { const t = performance.now() - t0; g.clearRect(0, 0, C.width, C.height); g.drawImage(plate, 0, 0); let on = 0; for (const q of D) { const k = clamp((t - q.t) / dur); if (k <= 0) { on++; continue; } const e = sp[Math.round(k * 60)], z = 1 + (1 - e) * .3, a = q.a * (1 - e); if (k < 1) on++; g.globalAlpha = Math.min(1, k * 2.6); g.setTransform(z * Math.cos(a), z * Math.sin(a), -z * Math.sin(a), z * Math.cos(a), C.o + q.p.ox + q.p.width / 2 + q.dx * (1 - e), C.oy + q.p.oy + q.p.height / 2 + q.dy * (1 - e)); g.drawImage(q.p, -q.p.width / 2, -q.p.height / 2); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; } const n = Math.floor(t / 210); if (n > done && on) { done = n; haptic(4); } on ? requestAnimationFrame(f) : ok(); }; f(); });
  S.busy = false; if (S.C === C) { $('#bg2').style.visibility = ''; put(); }
}

/* month to month */
async function shift(k) { if (S.busy) return; const i = S.cal.y * 12 + S.cal.m - 1 + k; if (i < MIN || i > MAX) return; await visit(i / 12 | 0, i % 12 + 1); }
async function visit(y, m) { await flush(); closeModal(); const id = calId(y, m); S.y = y; S.m = m; if ((await ids()).includes(id)) return openCal(id); const c = newCal(y, m, S.theme); c.ghost = true; for (let d = 1; d <= daysIn(y, m); d++) c.pieces[d] = blank(() => .5); S.cal = c; S.L = S.C = null; go('calendar'); }
$('#prev').onclick = () => shift(-1); $('#next').onclick = () => shift(1);
$('#menu').onclick = async () => {
  await flush(); await loadMade(); const c = S.cal; let y = c.y;
  const draw = () => { const g = el('div', { class: 'months' }, MONTHS.map((_, i) => { const k = made.get(calId(y, i + 1)), n = k && doneCount(k); return el('button', { 'aria-current': c.id !== 'sample' && y === c.y && i + 1 === c.m, class: k ? 'has' : '', onclick: () => visit(y, i + 1) }, el('b', {}, `${i + 1}월`), k ? el('span', {}, el('i', { style: `background:${THEMES[k.theme].colors[{ moon: 1 }[k.theme] ?? 2]}` }), n ? `기록 ${n}` : '디자인') : el('span', {}, '')); }));
    const sw = !c.ghost && el('button', { role: 'switch', 'aria-checked': c.reveal, onclick: async () => { c.reveal = !c.reveal; sw.setAttribute('aria-checked', c.reveal); await drawBoard(); save(); } }, el('span', {}, '하루 한 조각씩 열어보기', el('small', {}, '그날이 되면 뒤집어 확인해요. 지난 조각은 언제든 열려요.')), el('i', { class: 'sw2' }));
    modal(el('div', { class: 'head' }, el('h2', {}, '나의 달력'), el('div', { class: 'seg' }, [2026, 2027, 2028].map(v => el('button', { 'aria-pressed': v === y, onclick: () => { y = v; draw(); } }, String(v))))), c.id === 'sample' && el('p', {}, '지금은 둘러보기용 샘플이에요. 달을 고르면 내 달력을 만들 수 있어요.'), g, el('div', { class: 'list' }, sw, el('button', { onclick: dataSheet }, '저장과 삭제', el('small', {}, '이 기기에 보관 중')))); }; draw();
};

/* ───── 전체 꾸미기 ───── */
const ST = $('#studio');
export function openStudio() { if (S.cal.ghost || S.busy) return; ST.hidden = false; S.undo = []; studio(); requestAnimationFrame(() => { ST.classList.add('on'); const box = $('#boardfit').getBoundingClientRect(), a = $('#app').getBoundingClientRect(), b = $('#board'), h = (S.L.tall + .5) * S.cell, room = a.bottom - ST.offsetHeight - box.top - 6, k = Math.min(1, room / h); b.style.transition = 'transform .45s cubic-bezier(.2,.9,.25,1)'; b.style.transform = `translateY(${(box.top + room / 2) - (box.top + box.height / 2)}px) scale(${k})`; }); }
export function closeStudio(now) { if (ST.hidden) return; ST.classList.remove('on'); $('#board').style.transform = ''; if (now) ST.hidden = true; else setTimeout(() => { if (!ST.classList.contains('on')) ST.hidden = true; }, 380); refreshBar(); }
function studio() {
  const c = S.cal, L = libOf(c), used = new Set(Object.values(c.pieces).map(p => p.photo?.id)), locked = Object.values(c.pieces).filter(p => p.lock).length, recs = Object.values(c.records).filter(r => isDone(r) || hasPlan(r) || hasAnniv(r)).length;
  const add = el('button', { class: 'th add', onclick: () => askFiles(async a => { await restyle(false); toast(c.overflow ? `${a.length}장을 담았어요. 여백을 위해 ${c.overflow}장은 보관함에 남겼어요.` : `${a.length}장을 어울리는 자리에 넣었어요`); }) }, icon('plus'), '사진');
  $('#studio .in').replaceChildren(el('div', { class: 'head' }, el('h2', {}, '전체 꾸미기'), el('button', { class: 'txt', disabled: !S.undo.length, onclick: undo }, icon('back'), '되돌리기')),
    el('div', { class: 'strip' }, add, L.map(p => el('div', { class: 'th', style: used.has(p.id) ? '' : 'opacity:.45' }, thumb(p), el('button', { class: 'rm', 'aria-label': '사진 빼기', onclick: async () => { await dropPhoto(p.id); await drawBoard(); save(); studio(); } }, icon('x')))), !L.length && el('p', { class: 'tip' }, '사진을 고르면 색감을 맞춰 자리를 잡아드려요. 사진 없이도 조합할 수 있어요.')),
    el('p', { class: 'tip' }, locked || recs ? `${[locked && `고정한 조각 ${locked}개`, recs && `기록 ${recs}일`].filter(Boolean).join('와 ')}은 그대로 두고 바꿔요.` : '마음에 드는 조각은 눌러서 고정할 수 있어요.'),
    el('div', { class: 'two' }, el('button', { class: 'cta ghost', onclick: () => restyle(true) }, icon('wand'), '다시 조합'), el('button', { class: 'cta', onclick: () => { closeStudio(); toast('이번 달 디자인을 저장했어요', 4200, ['배경화면 만들기', () => go('save')]); } }, '이대로 완성')));
}
const releaseSample = c => { for (const p of Object.values(c.pieces)) if (!p.lock && p.photo?.id.startsWith('sample:')) { p.lock = true; p.tmp = 1; } };
async function restyle(anew) { const c = S.cal; if (S.busy) return; S.undo.push([JSON.stringify(c.pieces), c.seed]); if (anew) c.seed = Math.random() * 1e9 | 0; const demo = c.id === 'sample' && !libOf(c).length; if (demo) releaseSample(c); autofill(c, libOf(c)); if (demo) for (const p of Object.values(c.pieces)) if (p.tmp) { delete p.tmp; p.lock = false; } await loadFor(c, photos); await drawBoard(); save(); studio(); haptic(8); await assemble(); }
async function undo() { const u = S.undo.pop(); if (!u) return; S.cal.pieces = JSON.parse(u[0]); S.cal.seed = u[1]; await loadFor(S.cal, photos); await drawBoard(); save(); studio(); }

/* theme · plans · data */
function themeSheet() { const c = S.cal; modal(el('h2', {}, '테마'), el('p', {}, '사진과 기록, 고정한 조각은 그대로 두고 배경과 장식만 새 테마로 바꿔요.'), el('div', { class: 'rail' }, themeButtons(async id => { closeModal(); if (id === c.theme) return; await busy(`${THEMES[id].name}로 바꾸고 있어요`); retheme(c, id); S.theme = id; tone(id); await loadFor(c, photos); await drawBoard(); await busy(); save(); assemble(); }, c.theme))); }
function planSheet(day) {
  const c = S.cal, n = daysIn(c.y, c.m), rows = []; for (let d = 1; d <= n; d++) { const r = c.records[d]; if (hasPlan(r) || hasAnniv(r)) rows.push([d, r]); } const t = todayOf(c), sel = el('select', { id: 'pl-d', 'aria-label': '날짜' }, Array.from({ length: n }, (_, i) => el('option', { value: i + 1 }, `${i + 1}일 ${DOW[(i + firstDow(c.y, c.m)) % 7]}`))), inp = el('input', { id: 'pl-t', placeholder: '일정을 적어주세요', maxLength: 60, autocomplete: 'off' }); sel.value = day || t || 1;
  const add = async e => { e.preventDefault(); const v = inp.value.trim(), d = +sel.value; if (!v) return inp.focus(); const r = rec(c, d); r.plan = r.plan?.trim() ? r.plan + ', ' + v : v; redrawPiece(d); put(); overlay(); refreshBar(); save(); planSheet(d); };
  modal(el('h2', {}, `${c.m}월 일정`), rows.length ? el('div', { class: 'list plans' }, rows.map(([d, r]) => el('button', { onclick: () => { closeModal(); pickDay(d, { tab: 'note' }); }, 'aria-current': d === t }, el('b', {}, String(d)), el('small', {}, DOW[(d - 1 + firstDow(c.y, c.m)) % 7]), el('span', {}, hasAnniv(r) && el('em', {}, r.anniv), hasPlan(r) && el('span', {}, r.plan)), isDone(r) && el('small', {}, '기록함')))) : el('p', {}, '등록한 일정이 없어요. 아래에서 바로 더할 수 있어요.'), el('form', { class: 'quick', onsubmit: add }, sel, inp, el('button', { class: 'cta' }, '추가')), el('p', { class: 'legend' }, el('i', { class: 'd' }), '일정', el('i', { class: 's' }, '✦'), '기념일', el('i', { class: 'u' }), '기록한 날'));
}
function dataSheet() {
  const c = S.cal, sure = (h, t, f) => modal(el('h2', {}, h), el('p', {}, t), el('div', { class: 'two' }, el('button', { class: 'cta ghost', onclick: closeModal }, '그대로 두기'), el('button', { class: 'cta red', onclick: f }, '삭제하기')));
  modal(el('h2', {}, '달력은 이 브라우저에 저장돼요'), el('p', {}, '사진과 기록은 서버로 보내지 않아요. 브라우저 데이터나 방문 기록을 지우면 함께 사라질 수 있으니, 완성한 달력은 이미지로도 저장해 두세요.'), el('div', { class: 'list' },
    !c.ghost && el('button', { class: 'danger', onclick: () => sure(`${c.m}월 달력을 삭제할까요?`, '이 달의 디자인과 기록, 사진이 지워지고 되돌릴 수 없어요.', async () => { clearTimeout(saveT); await saving; S.cal = null; const mine = new Set([...c.photoIds, ...Object.values(c.records).map(r => r.photo).filter(Boolean)]); for (const id of mine) await removePhoto(id); await db.del('cals', c.id); const rest = await ids(); rest.length ? await db.put('kv', 'last', rest[0]) : await db.del('kv', 'last'); rest.length ? await openCal(rest[0]) : go('home'); toast('달력을 삭제했어요'); }) }, '이 달력 삭제'),
    el('button', { class: 'danger', onclick: () => sure('모든 데이터를 삭제할까요?', '만든 달력과 사진, 기록이 전부 지워지고 되돌릴 수 없어요.', async () => { clearTimeout(saveT); await saving; S.cal = null; await db.wipe(); forget(); go('home'); toast('모두 삭제했어요'); }) }, '모든 달력과 사진 삭제')));
}
$('#tools').replaceChildren(...[['일정', 'cal', () => planSheet()], ['테마', 'drop', themeSheet], ['저장', 'save', () => go('save')]].map(([t, k, f]) => el('button', { onclick: f }, icon(k), t)));
let rT, lastW = innerWidth, lastH = innerHeight; addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { if (Math.abs(innerWidth - lastW) < 2 && (Math.abs(innerHeight - lastH) < 150 || document.activeElement?.matches('input,textarea,select'))) return; lastW = innerWidth; lastH = innerHeight; if (screen === 'calendar' && $('#edit').hidden && ST.hidden) drawBoard(); if (screen === 'month') showMonth(); if (screen === 'save') showSave(S.cal); }, 250); });

/* boot: straight to my calendar if there is one */
(async () => {
  tone('ice'); initSave(); await loadAll().catch(() => { });
  const last = await db.get('kv', 'last').catch(() => 0), h = location.hash.slice(1); let c = last && last !== 'sample' && await readCal(last).catch(() => 0);
  if (!c) { const a = await ids(); if (a.length) c = await readCal(a[a.length - 1]); }
  if (c && h !== 'home') { S.cal = c; S.theme = c.theme; tone(S.theme); S.y = c.y; S.m = c.m; await loadFor(c, photos); await flush(); go(h === 'save' ? 'save' : 'calendar', { silent: h === 'save' }); } else go('home', { silent: true });
  document.documentElement.dataset.ready = 1; if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
})();
