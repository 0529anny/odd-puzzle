/* The lift: a piece leaves the board, grows in the middle of the screen, is edited live, and clicks back in. */
import { $, $$, el, mk, clamp, lerp, reduced, haptic, spring } from './util.js';
import { THEMES, TEX, CHARMS, PATTERNS, BACKDROPS, isBg } from './themes.js';
import { renderSolo, caustic, daylight, loadFor, texUrl, charmUrl } from './engine.js';
import { photos, autoCrop } from './photo.js';
import { dressOne, charmFor, backdrop } from './auto.js';
import { rec, isFuture, todayOf, hasPlan, hasAnniv } from './state.js';
import { S, save, put, redrawPiece, refreshBar, askFiles, thumb, libOf, icon, toast } from './app.js';
let E = null; const V = $('#edit'), PC = $('#piece'), front = $('.front', PC), shine = $('.shine', PC), rear = $('.rear', PC);
const cur = () => S.cal.pieces[E.day], T = () => THEMES[S.cal.theme];
const TABS = { photo: '사진', color: '색감', deco: '꾸미기', note: '기록' };
$('#tabs').replaceChildren(...Object.entries(TABS).map(([k, t]) => el('button', { role: 'tab', 'data-k': k, onclick: () => tab(k) }, t)));

export async function openEditor(day, o = {}) {
  if (E) return; S.busy = true; const pc = S.L.pieces.find(p => p.day === day), p = S.cal.pieces[day]; E = { day, pc, undo: [], sel: -1, fields: {}, rx: 0, ry: 0 }; haptic(8);
  V.hidden = false; const c = S.cal; head(); $('#e-undo').disabled = true; tab(o.tab || 'photo');
  // the same sunlit wall, without the calendar
  { const A = $('#app').getBoundingClientRect(), v = $('#veil'); fit(v, daylight(T(), Math.round(A.width * 1.5), Math.round(A.height * 1.5))); v.style.width = v.style.height = ''; }
  const st = $('#stage').getBoundingClientRect(), [x0, y0, x1, y1] = pc.box, bw = x1 - x0, bh = y1 - y0, cell = Math.min(st.width * .80 / Math.max(bw, 1.2), st.height * .84 / Math.max(bh, 1.42)); E.cell = cell; E.st = st;
  draw(); if (o.flip || o.back) { const r = solo(1.5, { back: true }); fit(rear, r); rear.hidden = false; } else rear.hidden = true;
  const w = E.w, h = E.h, L = (st.width - w) / 2, Tp = (st.height - h) / 2 - st.height * .02; PC.style.cssText = `left:${L}px;top:${Tp}px;width:${w}px;height:${h}px`; const cs = caustic(E.C, T(), Math.round(st.width * 1.5), Math.round(h * .62 * 1.5)); fit($('#caustic'), cs); $('#caustic').style.cssText = `top:${Tp + h * .86}px;height:${h * .62}px`;
  const bd = $('#board').getBoundingClientRect(), z = S.cell / cell, cx = bd.left + (x0 + x1) / 2 * S.cell - (st.left + st.width / 2), cy = bd.top + (y0 + y1) / 2 * S.cell - (st.top + Tp + h / 2); E.from = [cx, cy, z]; E.flip = !!o.flip; PC.style.transform = ''; put(day); void V.offsetWidth; V.classList.add('on'); $('#glow').style.visibility = 'hidden';
  await fly(true, o); S.busy = false; if (E) { E.live = true; idle(); }
}
function fly(up, o = {}) {
  if (reduced()) return Promise.resolve(); V.classList.add('fly'); const [cx, cy, z] = E.from, sp = up ? spring(150, 17.5, 48, .95) : spring(210, 27, 40, .62), n = sp.length - 1, K = []; const turn = up && E.flip ? (o.back ? 180 : 360) : 0;
  const lift = up ? 7 : 0; for (let i = 0; i < lift; i++) { const t = i / lift, e = t * t * (3 - 2 * t); K.push(`translate3d(${cx}px,${cy - 9 * e}px,0) rotateX(${8 * e}deg) rotateY(${turn}deg) scale(${z * (1 + .10 * e)})`); }
  for (let i = 0; i <= n; i++) { const e = up ? sp[i] : 1 - sp[i], y0 = up ? cy - 9 : cy, z0 = up ? z * 1.10 : z; K.push(`translate3d(${lerp(cx, 0, e)}px,${lerp(y0, 0, e)}px,0) rotateX(${8 * (1 - e) * (up ? 1 : 0)}deg) rotateY(${up ? turn * (1 - Math.min(1, e)) : 0}deg) rotateZ(${(1 - e) * e * 14 * Math.sign(cx || 1)}deg) scale(${Math.max(.02, lerp(z0, 1, e))})`); }
  if (!up) K.push(`translate3d(${cx}px,${cy}px,0) scale(${z * .965})`, `translate3d(${cx}px,${cy}px,0) scale(${z})`);
  const a = PC.animate(K.map(transform => ({ transform })), { duration: up ? (turn ? 1180 : 920) : 600, easing: 'linear', fill: 'both' }); E.anim = a; return Promise.race([a.finished.catch(() => { }), new Promise(r => setTimeout(r, 1700))]).then(() => { if (up) a.cancel(); V.classList.remove('fly'); });
}
export async function closeEditor(now) {
  if (!E) return; const { day } = E; document.activeElement?.blur?.(); E.live = false; S.busy = true; clearTimeout(E.t); PC.classList.remove('idle'); $('#selbox').hidden = $('#selx').hidden = true;
  if (S.C) redrawPiece(day); refreshBar(); if (!now) { E.anim?.cancel(); draw(); PC.style.transform = ''; V.classList.remove('on'); await fly(false); haptic([10, 24, 6]); } if (S.C) put(); V.classList.remove('on', 'fly'); V.hidden = true; E.anim?.cancel(); PC.style.transform = ''; E = null; $('#glow').style.visibility = ''; S.busy = false; save(50); $(`#grid [data-day="${day}"]`)?.focus({ preventScroll: true });
}
$('#e-done').onclick = () => closeEditor();
function solo(d, o = {}) { const s = Math.round(E.cell * d); return renderSolo(E.pc, cur(), S.L, T(), S.cal.theme, s, photos, { field: E.fields[s], margin: Math.round(.05 * s), sign: d => { const r = S.cal.records[d]; return { plan: hasPlan(r), anniv: hasAnniv(r) }; }, ...o }); }
function fit(cv, C) { cv.width = C.width; cv.height = C.height; cv.getContext('2d').drawImage(C, 0, 0); }
/** draws the big piece. While a finger is down it uses fewer pixels, then sharpens. */
function draw(fast) { const d = fast ? 1.15 : Math.min(2.5, S.dpr), s = Math.round(E.cell * d), C = solo(d); E.fields[s] = C.field; E.C = C; if (!fast || !E.w) { E.w = C.width / d; E.h = C.height / d; E.ox = C.cx / d; E.oy = C.cy / d; } fit(front, C); if (C.glint) fit(shine, C.glint); clearTimeout(E.t); if (fast) E.t = setTimeout(() => E && draw(), 170); box(); }
let q = 0; const live = () => { if (q) return; q = 1; requestAnimationFrame(() => { q = 0; if (E) draw(true); }); save(); };
const snap = () => JSON.stringify(cur()); let lastSnap = 0;
function mark(group) { const t = Date.now(); if (group && E.grp === group && t - lastSnap < 1200) { lastSnap = t; } else { E.undo.push(snap()); if (E.undo.length > 30) E.undo.shift(); lastSnap = t; } E.grp = group; const p = cur(); p.mode = 'custom'; if (!p.lock) { p.lock = true; lockBtn(); } $('#e-undo').disabled = false; }
$('#e-undo').onclick = async () => { const s = E?.undo.pop(); if (!s) return; S.cal.pieces[E.day] = JSON.parse(s); lockBtn(); E.sel = -1; await loadFor(S.cal, photos); draw(); panel(); save(); $('#e-undo').disabled = !E.undo.length; };
/* pinned pieces are left alone by 전체 꾸미기 */
function lockBtn() { const p = cur(), b = $('#e-lock'); b.replaceChildren(icon(p.lock ? 'lock' : 'open'), p.lock ? '고정됨' : '고정'); b.setAttribute('aria-pressed', !!p.lock); }
$('#e-lock').onclick = () => { const p = cur(); p.lock = !p.lock; if (p.lock && p.mode !== 'custom') p.mode = 'custom'; lockBtn(); haptic(5); save(); toast(p.lock ? '전체 꾸미기를 해도 이 조각은 그대로예요' : '전체 꾸미기 때 함께 바뀌어요'); };
function head() { const c = S.cal, r = c.records[E.day] || {}; $('#e-date').replaceChildren(el('b', {}, `${c.m}월 ${E.day}일`), ` ${'일월화수목금토'[E.pc.i]}요일`); $('#e-plan').textContent = [hasAnniv(r) && r.anniv, hasPlan(r) && r.plan].filter(Boolean).join(', '); lockBtn(); }
function idle() { if (!reduced()) PC.style.setProperty('--g', .5); }

/* ───── sheet ───── */
function tab(k) { E.tab = k; E.sel = -1; $$('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.k === k)); panel(); $('#panel').scrollTop = 0; box(); }
const slider = (label, v, min, max, fn, fmt = x => x > 0 && min < 0 ? '+' + x : x) => { const o = el('output', {}, fmt(v)), i = el('input', { type: 'range', min, max, step: 1, value: v, 'aria-label': label, oninput: () => { const x = +i.value; o.textContent = fmt(x); i.style.setProperty('--p', (x - min) / (max - min) * 100 + '%'); fn(x); live(); } }); i.value = v; i.style.setProperty('--p', (v - min) / (max - min) * 100 + '%'); return el('label', { class: 'sl' }, el('span', {}, label), i, o); };
const strip = (...k) => el('div', { class: 'strip' }, k);
function panel() { const P = $('#panel'), y = $('.strip', P)?.scrollLeft; P.replaceChildren(...PANELS[E.tab]().flat().filter(Boolean)); const st2 = $('.strip', P); if (y && st2) st2.scrollLeft = y; box(); }
async function change(group, fn) { mark(group); fn(cur()); await loadFor(S.cal, photos); draw(); panel(); save(); }
const STYLES = { full: '가득', print: '투명 프린트', card: '포토카드', fade: '페이드' };
/** the material a picture is laid over, kept with the picture (photo.base) so that removing the picture brings it back. Older data has no base and simply keeps the material it has. */
const under = q => { const b = q.photo?.base || { tex: q.tex, color: q.color || null, off: q.off, ...(q.wave && { wave: true }) }, th = b.th || q.th; return th ? { ...b, th } : b; };
/** takes the picture off this piece only: material, objects, pattern and words stay. The library, the day's record and other days are not touched. */
function takeOff(q) {
  const b = q.photo.base; delete q.photo; if (!b) return;
  if (b.th && b.th !== q.th) { q.charms.forEach(c => c.th ||= q.th || S.cal.theme); if (b.th === S.cal.theme) delete q.th; else q.th = b.th; }
  q.tex = b.tex || 'clear'; q.color = b.color || null; if (b.off) q.off = b.off; if (b.wave) q.wave = true;
}
const removePic = () => { const p = cur(); if (!p.photo) return; const id = p.photo.id, bg = isBg(id); haptic(8); change('', takeOff); toast(bg ? '이 조각의 배경을 삭제했어요' : S.cal.photoIds?.includes(id) ? '이 조각에서만 삭제했어요. 사진은 보관함에 있어요.' : '이 조각에서만 삭제했어요'); };
const delBtn = bg => el('button', { class: 'r txt del', onclick: removePic }, icon('trash'), bg ? '배경 삭제' : '사진 삭제');
/** removes the selected object, or the words */
const removeSel = () => { if (!E || E.sel === -1 || !sel2()) return; const k = E.sel; haptic(8); E.sel = -1; change('', q => { if (k === 'text') q.text = null; else q.charms.splice(k, 1); }); };
const setPhoto = (q, ph, style) => { const base = under(q); q.photo = autoCrop(ph, E.pc, S.L.A, style || q.photo?.style || 'full'); q.photo.base = base; if (q.photo.style === 'card') { q.photo.r = 0; if (q.tex === 'clear') q.tex = 'haze2'; } q.charms = []; q.text = null; if (E.day === todayOf(S.cal)) { const r = rec(S.cal, E.day); if (!r.photo && !ph.id.startsWith('sample:')) { r.photo = ph.id; r.at = Date.now(); } } }; // today's piece and today's photo are one gesture
const library = () => { const l = [...libOf(S.cal)]; if (S.cal.id === 'sample') l.push(...photos.all().filter(x => x.id.startsWith('sample:'))); return l; };
const random = () => { change('', q => { delete q.photo; delete q.th; delete q.wave; Object.assign(q, dressOne(S.cal.theme, E.pc, S.L.A, Date.now() % 1e9)); }); E.sel = -1; box(); haptic(8); };
const autoBtn = t => el('button', { class: 'cta ghost', onclick: random }, icon('wand'), t);
const chips = (o, cur, fn) => el('div', { class: 'chips' }, Object.entries(o).map(([k, n]) => el('button', { 'aria-pressed': cur === k, onclick: () => fn(k) }, n)));
/** tapping what was already placed automatically means: keep this one */
const choose = () => { if (!cur().lock) { mark(''); save(); } };
/** a piece from another collection takes on today's material as soon as its surface is changed; its objects stay as they were */
const fresh = q => { if (!q.th) return; q.charms.forEach(c => c.th ||= q.th); delete q.th; };
const setBg = (q, k) => { const base = under(q); fresh(q); q.photo = { ...backdrop(S.cal.theme, k), base }; q.color = null; q.tex = 'clear'; delete q.wave; };
const tint = (q, c) => { q.color = c; if (q.photo?.base) q.photo.base.color = c; };
const PANELS = {
  photo() {
    const p = cur(), bg = isBg(p.photo?.id), src = E.src ||= bg ? 'theme' : 'mine', nav = chips({ mine: '내 사진', theme: '테마 배경' }, src, k => { E.src = k; panel(); }), top = el('div', { class: 'row src' }, nav, el('button', { class: 'r txt', onclick: random }, icon('wand'), '랜덤 꾸미기')), other = t => el('div', { class: 'row' }, el('span', { class: 'tip' }, t), delBtn(bg)), zoom = () => slider('확대', Math.round(p.photo.z * 100), 100, 340, v => { mark('z'); cur().photo.z = v / 100; }, v => v + '%');
    if (src === 'theme') { const id = S.cal.theme; return [top, strip(Object.entries(BACKDROPS[id]).map(([k, n]) => el('button', { class: 'bgt', 'aria-pressed': p.photo?.id === `bg:${id}-${k}`, onclick: () => p.photo?.id === `bg:${id}-${k}` ? choose() : change('', q => setBg(q, k)) }, el('span', { class: 'th' }, el('img', { src: `assets/bg/s/${id}-${k}.webp`, alt: '' })), n))),
      bg ? el('div', { class: 'row zoom' }, zoom(), delBtn(true)) : p.photo ? other('지금은 내 사진이 들어 있어요') : el('p', { class: 'tip' }, '누르면 바로 적용돼요. 오브제는 꾸미기에서 더할 수 있어요.')]; }
    const all = library(), add = el('button', { class: 'th add', onclick: () => askFiles(a => { change('', q => setPhoto(q, a[0])); if (a.length > 1) toast('첫 장을 넣었어요. 나머지는 보관함에 있어요.'); }) }, icon('plus'), '사진');
    return [top, strip(add, ...all.map(ph => el('button', { class: 'th', 'aria-pressed': p.photo?.id === ph.id, 'aria-label': '이 사진 넣기', onclick: () => p.photo?.id === ph.id ? choose() : change('', q => setPhoto(q, ph)) }, thumb(ph))), !all.length && el('p', { class: 'tip' }, '좋아하는 사진을 넣어보세요. 사진이 없다면 테마 배경에서 골라도 좋아요.')),
    ...(bg ? [other('지금은 테마 배경이 들어 있어요')] : p.photo ? [el('div', { class: 'row sty' }, chips(STYLES, p.photo.style || 'full', k => change('', q => { const raw = q.photo.raw; setPhoto(q, photos.get(q.photo.id), k); q.photo.raw = raw; })), delBtn(false)), zoom(), chips({ on: '색감 보정', off: '원본' }, p.photo.raw ? 'off' : 'on', k => change('', q => { q.photo.raw = k === 'off'; }))] : [])];
  },
  color() {
    const p = cur(), a = p.adj ||= {}, t = T(), sl = (k, n, lo, hi, d = 0, f) => slider(n, a[k] ?? d, lo, hi, v => { mark(k); cur().adj[k] = v; }, f), custom = el('label', { class: 'sw', 'aria-label': '직접 고르기' }, el('i', { class: 'rainbow' }), el('input', { type: 'color', value: p.color || '#c7d6ee', onchange: e => change('', q => tint(q, e.target.value)) }));
    return [sl('br', '밝기', -50, 50), sl('sat', '채도', -50, 50), sl('op', '불투명도', 20, 100, 100, v => v + '%'), sl('tint', '틴트', -50, 50), (!p.photo || p.photo.style !== 'full') && strip(el('button', { class: 'txt', 'aria-pressed': !p.color, onclick: () => change('', q => tint(q, null)) }, '테마색'), ...t.colors.map(c => el('button', { class: 'sw', 'aria-label': '아크릴 색 ' + c, 'aria-pressed': p.color === c, onclick: () => change('', q => tint(q, c)) }, el('i', { style: `background:${c}` }))), custom), el('div', { class: 'row' }, el('button', { class: 'txt', onclick: () => change('', q => { q.adj = {}; tint(q, null); }) }, '기본값으로'))];
  },
  deco() {
    const p = cur(), t = T(), id = S.cal.theme, sub = E.sub ||= 'charm', nav = chips({ charm: '오브제', fill: '소재', pat: '패턴', word: '문구' }, sub, k => { E.sub = k; E.sel = k === 'word' && p.text ? 'text' : -1; panel(); });
    const sel = E.sel === 'text' ? p.text : p.charms[E.sel], ctl = sel && [slider('크기', Math.round(sel.s * 100), E.sel === 'text' ? 12 : 16, E.sel === 'text' ? 60 : 140, v => { mark('s'); sel2().s = v / 100; }), slider('회전', Math.round(sel.r || 0), -180, 180, v => { mark('r'); sel2().r = v; }, v => v + '°'), el('div', { class: 'row' }, el('span', { class: 'tip' }, '조각 위에서 끌면 움직여요'), el('button', { class: 'r txt del', onclick: removeSel }, icon('trash'), E.sel === 'text' ? '문구 삭제' : '오브제 삭제'))];
    if (sub === 'charm') { const list = [...new Set([...t.charms, ...(t.flat ? [t.flat] : [])])]; return [nav, strip(list.map(k => el('button', { class: 'th obj' + (t.dark ? ' dk' : ''), 'aria-label': CHARMS[k] + ' 더하기', onclick: () => { if (p.charms.length >= 3) return toast('세 개까지 올릴 수 있어요. 여백이 있을 때 더 예뻐요.'); change('', q => { const c = charmFor(k, Math.random, E.pc, S.L.A); if (q.th) c.th = id; if (q.photo) { c.s = .34; c.x = .78; c.y = .80; } else if (q.charms.length) { c.s *= .7; c.x += .12 * (q.charms.length % 2 ? 1 : -1); c.y += .10; } q.charms.push(c); E.sel = q.charms.length - 1; }); } }, k.startsWith('p-') ? printIcon(k, t) : el('img', { src: charmUrl(id, k), alt: '', loading: 'lazy' })))), ctl || autoBtn('자동 꾸미기')]; }
    if (sub === 'fill') return [nav, strip(['clear', ...Object.keys(t.calm), ...Object.keys(t.fills)].map(k => el('button', { class: 'th' + (k === 'clear' ? ' clear' : ''), 'aria-label': TEX[k], 'aria-pressed': !p.color && p.tex === k, onclick: () => change('', q => { fresh(q); delete q.wave; if (isBg(q.photo?.id)) delete q.photo; if (q.photo) delete q.photo.base; q.tex = k; q.color = null; q.off = [Math.random(), Math.random(), 0]; }) }, k === 'clear' ? '투명' : el('img', { src: texUrl(id, k), alt: '', loading: 'lazy' })))), p.photo && p.photo.style === 'full' ? el('p', { class: 'tip' }, '사진을 다른 표현으로 바꾸거나 빼면 소재가 보여요.') : autoBtn('자동 꾸미기')];
    if (sub === 'pat') return [nav, el('div', { style: 'height:10px' }), chips(PATTERNS, p.pattern || 'none', k => change('', q => { q.pattern = k; }))];
    const inp = el('input', { id: 'word', maxLength: 24, value: p.text?.t || '', placeholder: '짧은 문구', autocomplete: 'off', oninput: () => { mark('word'); setWord(inp.value); } }); if (p.text && E.sel === -1) E.sel = 'text';
    return [nav, el('label', { class: 'field', style: 'margin-top:10px' }, '조각에 새길 문구', inp), p.text && ctl];
  },
  note() {
    const d = E.day, r = S.cal.records[d] || {}, fut = isFuture(S.cal, d), put = (k, v) => { const x = rec(S.cal, d); x[k] = v; x.at = Date.now(); save(); refreshBar(); }, f = (k, label, ph, area) => { const i = el(area ? 'textarea' : 'input', { id: 'n-' + k, value: r[k] || '', placeholder: ph, maxLength: area ? 500 : 60, autocomplete: 'off', oninput: () => { put(k, i.value); if (k === 'plan' || k === 'anniv') { live(); head(); } else live(); } }); if (area) i.rows = 2; return el('label', { class: 'field' }, label, i); };
    const is = d === todayOf(S.cal), plan = [f('plan', '일정', '저녁 7시, 영화'), f('anniv', '기념일', '처음 만난 날')]; if (fut) return [...plan, el('p', { class: 'tip' }, '사진과 일기는 그날부터 남길 수 있어요.')];
    const ph = r.photo && photos.get(r.photo), use = p => { put('photo', p.id); change('', q => setPhoto(q, p)); toast('기록에 담고 조각에도 넣었어요'); }, slot = el('div', { class: 'dayshot' }, el('button', { class: 'th' + (ph ? '' : ' add'), 'aria-label': is ? '오늘의 사진' : '그날의 사진', onclick: () => askFiles(a => use(a[0]), false) }, ph ? thumb(ph) : [icon('plus'), '사진']), ph && el('button', { class: 'txt', onclick: () => { put('photo', null); panel(); } }, '빼기'));
    const phrase = f('phrase', is ? '오늘의 문구' : '그날의 문구', '한마디로 남긴다면'), eng = el('button', { class: 'txt', onclick: () => { const v = rec(S.cal, d).phrase?.trim(); if (!v) return toast('문구를 먼저 적어주세요'); mark(''); setWord(v); toast('조각에 새겼어요'); } }, '새기기');
    return [el('div', { class: 'day' }, slot, el('div', { class: 'grow' }, phrase), eng), f('diary', is ? '오늘의 일기' : '짧은 일기', '이날의 이야기를 적어보세요', true), ...plan];
  }
};
function setWord(v) { const q = cur(), f = E.pc.free; if (!v) { q.text = null; E.sel = -1; } else { q.text = { x: (f[0] + f[2]) / 2, y: q.charms.length || q.photo ? .82 : .60, s: .26, r: 0, w: .70, ...q.text, t: v }; if (E.tab === 'deco') E.sel = 'text'; } document.fonts.load('400 20px Pretendard', v || '가').then(() => E && live()); save(); }
const sel2 = () => E.sel === 'text' ? cur().text : cur().charms[E.sel];
function printIcon(k, t) { const c = mk(120, 120), g = c.g; g.fillStyle = g.strokeStyle = t.print; const st = (x, y, R) => { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 - Math.PI / 2, r = i % 2 ? R * .11 : i % 4 ? R * .52 : R; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fill(); }; if (k === 'p-star') st(60, 60, 44); else { g.lineWidth = 1.6; g.beginPath(); g.ellipse(60, 60, 48, 21, -.7, 0, 7); g.stroke(); st(76, 60, 17); } return c; }

/* ───── direct manipulation ───── */
const X = $('#selx'); X.onclick = removeSel; X.addEventListener('pointerdown', e => e.stopPropagation());
function box() { const b = $('#selbox'), s = E && E.tab === 'deco' && E.sel !== -1 && E.live && sel2(); if (!s) { b.hidden = X.hidden = true; return; } const w = (E.sel === 'text' ? .8 : s.s) * E.cell, h = (E.sel === 'text' ? s.s * 1.1 : s.s) * E.cell; b.hidden = false; b.style.cssText = `width:${w}px;height:${h}px;left:${PC.offsetLeft + E.ox + s.x * E.cell - w / 2}px;top:${PC.offsetTop + E.oy + s.y * E.cell * S.L.A - h / 2}px;transform:rotate(${s.r || 0}deg)`;
  // the delete button sits just outside whichever corner is at the upper right, and never leaves the stage
  const a = (s.r || 0) * Math.PI / 180, cx = PC.offsetLeft + E.ox + s.x * E.cell, cy = PC.offsetTop + E.oy + s.y * E.cell * S.L.A, [px, py] = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => [i * w / 2, j * h / 2]).map(([u, v]) => [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)]).sort((m, n) => n[0] - n[1] - m[0] + m[1])[0];
  if (!X.firstChild) X.append(icon('x')); X.hidden = false; X.setAttribute('aria-label', E.sel === 'text' ? '문구 삭제' : '오브제 삭제'); X.style.left = clamp(cx + px + 7, 20, E.st.width - 20) + 'px'; X.style.top = clamp(cy + py - 7, 20, E.st.height - 20) + 'px';
}
/** what lies under a finger: the index of an object, 'text', or -1 */
function hitAt(p, x, y) { const t = p.text, row = t && Math.abs(t.y - y) < t.s * .6; if (row && Math.abs(t.x - x) < Math.min(.40, [...t.t].length * t.s * .28 + .03)) return 'text'; /* words lie on top, so the letters themselves come first */ let i = p.charms.length; while (i-- && Math.hypot(p.charms[i].x - x, (p.charms[i].y - y) * S.L.A) > p.charms[i].s * .55); return i >= 0 ? i : row && Math.abs(t.x - x) < .42 ? 'text' : -1; }
const st = $('#stage'), pts = new Map(); let G = null;
const at = e => { const r = st.getBoundingClientRect(); return [(e.clientX - r.left - PC.offsetLeft - E.ox) / E.cell, (e.clientY - r.top - PC.offsetTop - E.oy) / (E.cell * S.L.A)]; };
st.addEventListener('pointerdown', e => {
  if (!E?.live) return; try { st.setPointerCapture(e.pointerId); } catch { } pts.set(e.pointerId, e); const p = cur(), [x, y] = at(e);
  if (pts.size === 1) { G = { x: e.clientX, y: e.clientY, mode: 'tilt' }; if (E.tab === 'photo' && p.photo) G = { ...G, mode: 'photo', f: { ...p.photo } }; if (E.tab === 'deco') { const hitSel = hitAt(p, x, y); if (hitSel !== E.sel) { E.sel = hitSel; E.sub = hitSel === 'text' ? 'word' : 'charm'; panel(); } if (hitSel !== -1) G = { ...G, mode: 'item', f: { ...sel2() } }; } else { const k = hitAt(p, x, y); if (k !== -1) G.tap = k; } }
  if (pts.size === 2) { const [a, b] = [...pts.values()]; G = { ...G, tap: undefined, two: { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), a: Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX) }, f: G.mode === 'photo' ? { ...p.photo } : G.mode === 'item' ? { ...sel2() } : null }; }
});
st.addEventListener('pointermove', e => {
  if (!E?.live) return; if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse') tilt((e.clientX - E.st.left) / E.st.width - .5, (e.clientY - E.st.top) / E.st.height - .5, 8); return; } pts.set(e.pointerId, e); const p = cur(), dx = e.clientX - G.x, dy = e.clientY - G.y;
  if (G.two && G.f && pts.size === 2) { const [a, b] = [...pts.values()], k = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / G.two.d, r = (Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX) - G.two.a) * 180 / Math.PI; mark('g'); if (G.mode === 'photo') p.photo.z = clamp(G.f.z * k, 1, 3.4); else { const s = sel2(); s.s = clamp(G.f.s * k, .12, 1.5); s.r = Math.round(G.f.r + r); } G.pin = 1; live(); return; }
  if (G.pin) return; if (G.tap !== undefined) { if (Math.abs(dx) + Math.abs(dy) < 8) return; G.tap = undefined; } if (G.mode === 'photo') { const ph = photos.get(p.photo.id); if (!ph) return; const card = p.photo.style === 'card', b = Math.max(E.cell * (card ? .60 : 1.06) / ph.w, E.cell * (card ? .78 : S.L.A * 1.04) / ph.h) * p.photo.z; mark('g'); p.photo.x = clamp(G.f.x - dx / (ph.w * b), 0, 1); p.photo.y = clamp(G.f.y - dy / (ph.h * b), 0, 1); live(); }
  else if (G.mode === 'item') { if (Math.abs(dx) + Math.abs(dy) < 3) return; mark('g'); const s = sel2(); s.x = clamp(G.f.x + dx / E.cell, -.05, 1.05); s.y = clamp(G.f.y + dy / (E.cell * S.L.A), -.05, 1.05); live(); } else tilt(dx / E.st.width * 1.4, dy / E.st.height * 1.4, 16);
});
const end = e => { if (!pts.delete(e.pointerId) || !E) return; if (!pts.size) { const pin = G?.pin, tap = e.type === 'pointerup' ? G?.tap : undefined; G = null; if (E.live) { tilt(0, 0, 0); if (pin) panel(); if (tap !== undefined) { E.sub = tap === 'text' ? 'word' : 'charm'; tab('deco'); E.sel = tap; panel(); } } } }; st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end); st.addEventListener('pointerleave', e => { if (E?.live && !pts.size) tilt(0, 0, 0); });
st.addEventListener('wheel', e => { if (!E?.live || E.tab !== 'photo' || !cur().photo) return; e.preventDefault(); mark('g'); cur().photo.z = clamp(cur().photo.z * (1 - e.deltaY / 600), 1, 3.4); live(); }, { passive: false });
/** the piece follows the finger a little and the highlight slides across its edge */
function tilt(x, y, k) { if (reduced()) return; x = clamp(x, -1, 1); y = clamp(y, -1, 1); PC.style.transition = k ? 'transform .12s linear' : 'transform .6s cubic-bezier(.2,1.3,.4,1)'; PC.style.transform = k ? `rotateX(${-y * k}deg) rotateY(${x * k}deg)` : ''; PC.style.setProperty('--g', k ? clamp(.35 + x * 1.3 - y * .5) : .5); }
// keep the field being typed in above the on-screen keyboard
visualViewport?.addEventListener('resize', () => { const k = Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop); $('#sheet').style.marginBottom = E && k > 120 ? k + 'px' : ''; if (E && k > 120) document.activeElement?.scrollIntoView?.({ block: 'center' }); });
