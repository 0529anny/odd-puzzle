/* Automatic styling. First a budget (how many quiet, printed, jewelled and photo pieces a month can carry), then an arrangement that
   keeps busy pieces apart. The result is saved piece by piece, so reopening never reshuffles it. Records are never read or written here. */
import { rng, pick, shuffle, daysIn, firstDow, clamp } from './util.js';
import { THEMES, WEIGHT, BACKDROPS, isBg } from './themes.js';
import { autoCrop, pairCrop } from './photo.js';
import { layout } from './engine.js';
import { newCal } from './state.js';
const draw = (r, w) => { const k = Object.keys(w); let t = r() * k.reduce((a, x) => a + w[x], 0); for (const x of k) { t -= w[x]; if (t <= 0) return x; } return k[0]; };
/** n surfaces in proportion to their weights, without streaks */
const deal = (r, w, n) => { w = Object.fromEntries(Object.entries(w).filter(e => e[1] > 0)); const c = {}, out = []; const W = Object.values(w).reduce((a, b) => a + b, 0); while (out.length < n) { let b, s = -1e9; for (const k in w) { const v = w[k] / W * (out.length + 1) - (c[k] || 0) + r() * .5; if (v > s) { s = v; b = k; } } c[b] = (c[b] || 0) + 1; out.push(b); } return out; };
const TILT = { bow: 10, heart: 14, moon: 16, butterfly: 24, flower: 40, ring: 0, blob: 20, crystal: 10, strand: 0, hoop: 0 };
export function charmFor(id, r, pc, A) { const [a, b, c, e] = pc.free, top = Math.max(b, .36), S = Math.min(c - a, e - top), big = ['sparkle', 'crystal', 'p-star'].includes(id) ? 1.04 : .90; return { id, x: (a + c) / 2, y: (top + e) / 2 / A, s: clamp(S * big * .84, .32, .50), r: Math.round((r() - .5) * (TILT[id] || 0)) }; }
export const blank = (r = Math.random) => ({ tex: 'clear', off: [r(), r(), r() < .5 ? 1 : 0], color: null, adj: {}, pattern: 'none', charms: [], text: null });
export const backdrop = (theme, k) => ({ id: `bg:${theme}-${k}`, x: .5, y: .5, z: 1.04, style: 'full', raw: true });
/** one beautiful piece for one day */
export function dressOne(theme, pc, A, seed) { const T = THEMES[theme], r = rng(seed), p = blank(r), k = r(); if (k < .40) p.photo = backdrop(theme, pick(r, Object.keys(BACKDROPS[theme]))); else if (k < .82) { p.charms = [charmFor(pick(r, T.charms), r, pc, A)]; p.tex = pick(r, ['clear', ...Object.keys(T.calm)]); } else p.tex = draw(r, T.fills); return p; }
const lum = p => p.kind === 'photo' || p.kind === 'bg' ? p.L : { deep: .3, clear: .92, silk: .7, water: .7 }[p.tex] ?? .8;
export function autofill(cal, lib = [], o = {}) {
  const T = THEMES[cal.theme], r = rng(cal.seed), n = daysIn(cal.y, cal.m), L = layout(cal.y, cal.m), A = L.A, pcs = {}, old = cal.pieces, free = [], fd = firstDow(cal.y, cal.m); L.pieces.forEach(p => p.day && (pcs[p.day] = p));
  const slot = {}, used = new Set(); for (let d = 1; d <= n; d++) { const p = old[d]; if (p?.lock) { if (p.photo) used.add(p.photo.id); slot[d] = { fixed: true, kind: p.photo ? 'photo' : 'tex', w: p.photo ? 1 : p.charms.length ? .6 : WEIGHT[p.tex] || 0, tex: p.tex, L: .5, id: p.photo?.id, charm: p.charms[0]?.id }; } else free.push(d); }
  /* 1. budget */
  /* One rule for the whole month: photos fill the piece, a few sit as identical little cards, everything else gives them room. */
  const ph = shuffle(r, lib.filter(p => !used.has(p.id))), cap = Math.min(ph.length, Math.round(free.length * .5)), items = []; let cards = Math.min(4, Math.round(cap * .25));
  ph.slice(0, cap).map((p, i) => [p, (p.stats.sat > .42 ? 1 : 0) + (p.face ? 0 : .4) + r() * .5, i]).sort((a, b) => b[1] - a[1]).forEach(([p]) => { const style = cards-- > 0 ? 'card' : 'full'; items.push({ kind: 'photo', ph: p, id: p.id, w: style === 'card' ? .75 : 1, L: p.stats.mean, style }); });
  const F = free.length - items.length, nBg = F < 6 ? 0 : cap > 8 ? 1 : cap > 3 ? 2 : 3, nCh = Math.min(cap > 8 ? 3 : 4, Math.round(F * .15)), rest = Math.max(0, F - nCh - nBg), nTex = Math.round(rest * (cap > 8 ? .08 : .17)), nClear = Math.round(rest * .34), nCalm = Math.max(0, rest - nTex - nClear);
  const set = shuffle(r, T.charms); /* each object appears once a month */ for (let i = 0; i < nCh; i++) items.push({ kind: 'charm', charm: set[i % set.length], tex: i % 2 ? 'clear' : pick(r, Object.keys(T.calm)), w: .62 });
  shuffle(r, Object.keys(BACKDROPS[cal.theme])).filter(k => !['drops', 'pearl', 'chrome', 'gold', 'silver', 'holo'].includes(k)).slice(0, nBg).forEach(k => items.push({ kind: 'bg', bg: k, w: .8, L: T.dark ? .3 : .66 }));
  deal(r, T.fills, nTex).forEach(t => items.push({ kind: 'tex', tex: t, w: WEIGHT[t] })); deal(r, T.calm, nCalm).forEach(t => items.push({ kind: 'tex', tex: t, w: WEIGHT[t] })); for (let i = 0; i < nClear; i++) items.push({ kind: 'tex', tex: 'clear', w: 0, wave: i % 4 === 3 });
  /* 2. arrangement: swap pieces until neighbours stop competing */
  const pos = d => [(d - 1 + fd) % 7, (d - 1 + fd) / 7 | 0], nbs = {}; for (let d = 1; d <= n; d++) { const [x, y] = pos(d); nbs[d] = []; for (let e = 1; e <= n; e++) { const [u, v] = pos(e), dx = Math.abs(u - x), dy = Math.abs(v - y); if (e !== d && dx <= 1 && dy <= 1) nbs[d].push([e, dx + dy === 1 ? 1 : .42]); else if (e !== d && dx + dy === 2) nbs[d].push([e, .12, 1]); } }
  shuffle(r, items).forEach((it, i) => slot[free[i]] = it);
  const pair = (a, b) => { let c = a.w * b.w * 3; if (a.kind === 'photo' && b.kind === 'photo') c += .5 + Math.abs(a.L - b.L) * .8 + (a.id === b.id ? 6 : 0); if (a.tex === b.tex && a.kind !== 'photo' && b.kind !== 'photo') c += a.tex === 'clear' ? .55 : 1.5; if (a.charm && b.charm) c += a.charm === b.charm ? 5 : 1.6; return c + Math.abs(lum(a) - lum(b)) * .35; };
  const cost = d => { const a = slot[d]; let c = 0; for (const [e, k, far] of nbs[d]) { const b = slot[e]; c += pair(a, b) * k * (far && a.w * b.w > .4 ? 3 : 1); } const f = pcs[d].free; if (a.charm) c += (1.6 - Math.min(f[2] - f[0], f[3] - Math.max(f[1], .36))) * 2.2; if (a.style === 'card') c += Math.max(0, .80 - Math.min(f[2] - f[0], (f[3] - Math.max(f[1], .34)) / 1.25)) * 9; if (a.ph?.face && a.style === 'full') c += ((f[0] > .2) + (f[2] < .8) + (f[1] > .2) * 1.6 + (f[3] < A - .2) * .5) * .42; return c; };
  if (free.length > 1) for (let i = 0, N = 2600; i < N; i++) { const a = free[r() * free.length | 0], b = free[r() * free.length | 0]; if (a === b) continue; const c0 = cost(a) + cost(b); [slot[a], slot[b]] = [slot[b], slot[a]]; const dlt = cost(a) + cost(b) - c0; if (dlt > 0 && r() > Math.exp(-dlt / (.9 * (1 - i / N) + .01))) [slot[a], slot[b]] = [slot[b], slot[a]]; }
  /* a wide picture, or a face, may run on across two neighbouring days, as if one print had been cut */
  const runs = {}; { let left = Math.min(2, Math.round(cap * .3)); for (const d of shuffle(r, free)) { if (!left) break; const a = slot[d], b = slot[d + 1], x = pos(d)[0]; if (a?.kind !== 'photo' || a.run || !b || b.fixed || b.kind === 'photo' || b.kind === 'bg' || a.style === 'card' || x > 5 || !free.includes(d + 1)) continue; const p = a.ph; if (p.w < p.h * 1.1 || !pairCrop(p, A)) continue; if (b.charm) { const alt = free.find(e => !slot[e].charm && slot[e].kind === 'tex' && !slot[e].taken && e !== d + 1 && !runs[e]); if (!alt) continue; const f = pcs[alt].free; if (Math.min(f[2] - f[0], f[3] - f[1]) < .5) continue; [slot[alt], slot[d + 1]] = [slot[d + 1], slot[alt]]; } a.style = 'full'; a.run = true; slot[d + 1] = { ...a, taken: true }; runs[d] = d + 1; left--; } }
  /* 3. write the looks */
  const out = {}; for (let d = 1; d <= n; d++) { const s = slot[d]; if (s.fixed) { out[d] = old[d]; continue; } const p = blank(r); p.mode = o.base ? 'base' : 'auto'; p.lock = false; p.tex = s.tex || (s.style === 'card' ? 'haze2' : 'clear'); if (s.wave) p.wave = true; if (s.kind === 'bg') p.photo = backdrop(cal.theme, s.bg); if (s.kind === 'charm') p.charms = [charmFor(s.charm, r, pcs[d], A)]; if (s.kind === 'photo') { p.photo = autoCrop(s.ph, pcs[d], A, s.style); if (s.style === 'card') p.photo.r = 0; } out[d] = p; }
  for (const [d, e] of Object.entries(runs)) { const ph = slot[d].ph, [a, b] = pairCrop(ph, A); out[d].photo = a; out[e].photo = b; }
  cal.pieces = out; cal.overflow = Math.max(0, ph.length - cap); return cal;
}
/** another collection. Pinned pieces stay exactly as they are, in their own material. Photos someone chose stay where they are, on the new material.
    Whatever was placed automatically (colours, surfaces, backdrops, objects) is dressed again, so nothing of the old palette is left behind. */
export function retheme(cal, theme) {
  const old = cal.theme; cal.theme = theme; const all = Object.values(cal.pieces), base = all.every(p => p.mode === 'base'); for (const p of all) if (p.lock) { p.th ||= old; if (p.th === theme) delete p.th; }
  const held = all.filter(p => !p.lock && p.photo && !isBg(p.photo.id)); held.forEach(p => { p.lock = true; delete p.photo.base; delete p.th; delete p.wave; p.color = null; p.charms = []; p.pattern = 'none'; p.tex = p.photo.style === 'card' ? 'haze2' : 'clear'; }); autofill(cal, [], { base }); held.forEach(p => { p.lock = false; }); return cal;
}
export function sample() {
  const c = newCal(2027, 1, 'ice', 'sample'); c.seed = 11; const S = { 3: ['sea', .62, .50, 1.1], 7: ['tulip', .5, .46, 1], 12: ['moonrise', .56, .42, 1.2], 16: ['plane', .5, .45, 1], 19: ['city', .5, .62, 1, 'card'], 22: ['sunset', .5, .5, 1], 29: ['bokeh', .55, .6, 1.1] };
  for (const [d, [id, x, y, z, style = 'full']] of Object.entries(S)) c.pieces[d] = { ...blank(() => .4), photo: { id: 'sample:' + id, x, y, z, style, r: 0 }, lock: true, mode: 'auto' }; autofill(c, []); Object.values(c.pieces).forEach(p => p.lock = false);
  c.records = { 2: { diary: '첫 산책. 공기가 맑았다.' }, 3: { diary: '겨울 바다를 보러 갔다.' }, 9: { plan: '저녁 7시, 영화' }, 14: { phrase: 'slow morning' }, 21: { anniv: '우리 집에 온 날' } }; return c;
}
