export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const pad = n => String(n).padStart(2, '0');
export const hex = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
export const rgba = (h, a) => `rgba(${hex(h).join(',')},${a})`;
export const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, '0')).join(''); };
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const frame = () => new Promise(r => { let d = 0; const f = () => d++ || r(); requestAnimationFrame(f); setTimeout(f, 60); });
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function mk(w, h, read) {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  c.g = c.getContext('2d', read ? { willReadFrequently: true } : undefined); return c;
}
/** seeded random (mulberry32): the same calendar always gets the same design */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const pick = (r, a) => a[Math.floor(r() * a.length)];
export function shuffle(r, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k in n && k !== 'list') n[k] = v; else n.setAttribute(k, v);
  }
  n.append(...kids.flat(Infinity).filter(k => k != null && k !== false)); return n;
}
export const haptic = p => { try { navigator.vibrate?.(p); } catch { } };
/** Real calendar maths, in local time */
export const daysIn = (y, m) => new Date(y, m, 0).getDate();
export const firstDow = (y, m) => new Date(y, m - 1, 1).getDay();
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const calId = (y, m) => `${y}-${pad(m)}`;
/** spring as sampled 0→1 curve */
export function spring(k = 170, c = 19, n = 46, dur = .85) {
  const out = []; let x = 0, v = 0; const sub = 12, dt = dur / n / sub;
  for (let i = 0; i <= n; i++) { out.push(x); for (let j = 0; j < sub; j++) { v += (k * (1 - x) - c * v) * dt; x += v * dt; } }
  out[n] = 1; return out;
}
