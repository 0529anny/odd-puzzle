/* Photos: resized on the device, analysed on the device, kept on the device. Nothing is uploaded. */
import { mk, clamp } from './util.js';
import { db } from './store.js';
import { img } from './engine.js';
import { findFace } from './finder.js';
const MAX = 1280, live = new Map(); let pending = [];
export const photos = {
  get: id => live.get(id),
  all: () => [...live.values()],
  request(id) { if (!live.has(id)) pending.push(open(id)); },
  async settle() { const p = pending; pending = []; await Promise.all(p); }
};
async function open(id) {
  if (live.has(id)) return live.get(id);
  if (id.startsWith('bg:')) { const src = await img(`assets/bg/${id.slice(3)}.webp`).catch(() => null); if (!src) return; const c = mk(src.naturalWidth, src.naturalHeight); c.g.drawImage(src, 0, 0); const r = { id, src: c, w: c.width, h: c.height, face: null, focus: [.5, .5], stats: { mean: .6, lo: .1, hi: .95, sat: .3, cast: [0, 0, 0] } }; live.set(id, r); return r; }
  if (id.startsWith('sample:')) { const src = await img(`assets/sample/${id.slice(7)}.webp`).catch(() => null); if (!src) return; const c = mk(src.naturalWidth, src.naturalHeight); c.g.drawImage(src, 0, 0); const r = { id, src, w: c.width, h: c.height, face: null, ...analyse(c) }; live.set(id, r); return r; }
  const rec = await db.get('photos', id); if (!rec) return;
  const src = await decode(rec.blob); const r = { ...rec, src, blob: undefined }; if (rec.face === undefined) { r.face = await findFace(src).catch(() => null); db.put('photos', id, { ...rec, face: r.face }).catch(() => { }); } live.set(id, r); return r;
}
export async function loadAll() { for (const id of await db.keys('photos')) await open(id).catch(() => { }); }
function decode(blob) { return new Promise((ok, no) => { const u = URL.createObjectURL(blob), i = new Image(); i.onload = () => { const c = mk(i.naturalWidth, i.naturalHeight); c.g.drawImage(i, 0, 0); URL.revokeObjectURL(u); ok(c); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('decode')); }; i.src = u; }); }
export async function addFile(file) {
  const u = URL.createObjectURL(file), i = new Image(); i.decoding = 'async';
  try { await new Promise((ok, no) => { i.onload = ok; i.onerror = () => no(new Error('이 사진 형식은 열 수 없어요')); i.src = u; }); } catch (e) { URL.revokeObjectURL(u); throw e; }
  const k = Math.min(1, MAX / Math.max(i.naturalWidth, i.naturalHeight)), c = mk(i.naturalWidth * k, i.naturalHeight * k); c.g.imageSmoothingQuality = 'high'; c.g.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); i.src = '';
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .88)), id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), rec = { id, w: c.width, h: c.height, at: Date.now(), face: await findFace(c).catch(() => null), ...analyse(c) };
  await db.put('photos', id, { ...rec, blob }); live.set(id, { ...rec, src: c }); return live.get(id);
}
export async function removePhoto(id) { live.delete(id); await db.del('photos', id); }
export function forget() { live.clear(); }
/** tone statistics + where the subject is (skin tones, detail and contrast, weighted to the centre) */
export function analyse(src) {
  const W = 72, H = Math.max(8, Math.round(72 * src.height / src.width)), c = mk(W, H, true); c.g.drawImage(src, 0, 0, W, H); const d = c.g.getImageData(0, 0, W, H).data, n = W * H, L = new Float32Array(n), hist = new Uint32Array(256), sum = [0, 0, 0]; let sat = 0;
  for (let i = 0; i < n; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2]; L[i] = (.299 * r + .587 * g + .114 * b) / 255; hist[L[i] * 255 | 0]++; sum[0] += r; sum[1] += g; sum[2] += b; const mx = Math.max(r, g, b); sat += mx ? (mx - Math.min(r, g, b)) / 255 : 0; }
  const pc = q => { let a = 0; for (let i = 0; i < 256; i++) { a += hist[i]; if (a >= n * q) return i / 255; } return 1; }, mean = L.reduce((a, b) => a + b, 0) / n, av = sum.map(v => v / n / 255), m = (av[0] + av[1] + av[2]) / 3;
  const S = new Float32Array(n); let tot = 0, bx = 0, by = 0, skinN = 0, sx = 0, sy = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], e = Math.abs(L[i - 1] - L[i + 1]) + Math.abs(L[i - W] - L[i + W]), cb = 128 - .169 * r - .331 * g + .5 * b, cr = 128 + .5 * r - .419 * g - .081 * b, skin = cb > 80 && cb < 124 && cr > 136 && cr < 172 && L[i] > .28 ? 1 : 0, u = x / W - .5, v = y / H - .45, w = Math.exp(-(u * u + v * v) * 5);
    if (skin) { skinN++; sx += x * w; sy += y * w; tot += 0; } S[i] = (e * 1.2 + skin * .5 + .02) * w; tot += S[i]; bx += S[i] * x; by += S[i] * y; if (skin) S[i] = S[i];
  }
  let fx = bx / tot / W, fy = by / tot / H; const sr = skinN / n;
  if (sr > .03 && sr < .55) { let a = 0, X = 0, Y = 0; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], cb = 128 - .169 * r - .331 * g + .5 * b, cr = 128 + .5 * r - .419 * g - .081 * b; if (cb > 80 && cb < 124 && cr > 136 && cr < 172 && L[i] > .28) { const w = Math.exp(-(((x / W - .5) ** 2) * 5 + ((y / H - .36) ** 2) * 6)); a += w; X += w * x; Y += w * y; } } fx = fx * .35 + X / a / W * .65; fy = fy * .35 + Y / a / H * .65; }
  return { stats: { mean, lo: pc(.04), hi: pc(.96), sat: sat / n, cast: av.map(v => clamp(v - m, -.16, .16)) }, focus: [clamp(fx * .55 + .225, .2, .8), clamp(fy * .85 + .07, .2, .8)] };
}
/** how much upright detail lies around a vertical line, 0…1. Skies and seas are near 0, a face or a cup is not */
function busyAt(ph, x, r) { const n = 64, c = mk(n, n, true); c.g.drawImage(ph.src, 0, 0, n, n); const d = c.g.getImageData(0, 0, n, n).data, a = Math.max(1, (x - r) * n | 0), b = Math.min(n - 1, (x + r) * n | 0); let e = 0, m = 0; for (let j = 4; j < n - 4; j++) for (let i = a; i < b; i++, m++) { const o = (j * n + i) * 4; e += Math.abs(d[o + 4] + d[o + 5] + d[o + 6] - d[o - 4] - d[o - 3] - d[o - 2]) / 1530; } return e / m; }
/** one picture across two pieces side by side: the two crops meet exactly at the seam */
export function pairCrop(ph, A) {
  if (ph.face) return null; // people and pets stay whole, in one piece
  const k0 = Math.max(1.06 / ph.w, A * 1.04 / ph.h), k = Math.max(2.12 / ph.w, A * 1.06 / ph.h), [x, y] = ph.focus, hx = 1.03 / (ph.w * k), hy = A * .53 / (ph.h * k), cx = clamp(x, Math.min(.5, hx), Math.max(.5, 1 - hx)), cy = clamp(y, Math.min(.5, hy), Math.max(.5, 1 - hy)), half = .5 / (ph.w * k), z = k / k0;
  if (busyAt(ph, cx, half) > .022) return null; // something stands there: keep it in one piece
  return [-1, 1].map(q => ({ id: ph.id, x: cx + q * half, y: cy, z, style: 'full', run: q }));
}
/** round bites the neighbours take out of this piece, in cell widths: [x, y, r] */
const bites = (f, A) => [f[0] > .2 && [.09, A / 2], f[2] < .8 && [.91, A / 2], f[1] > .2 && [.5, .09], f[3] < A - .2 && [.5, A - .09]].filter(Boolean).map(b => [...b, .175]);
/** Crop for one piece. A face is placed where no notch or edge can reach it, at a similar size in every piece. */
export function autoCrop(ph, pc, A = 1.4, style = 'full') {
  const card = style === 'card', f = pc?.free || [.06, .06, .94, A - .06], bw = card ? .57 : 1.06, bh = card ? .66 : A * 1.04, k0 = Math.max(bw / ph.w, bh / ph.h), F = ph.face, W = card ? bw : 1, H = card ? bh : A, B = card ? [] : bites(f, A);
  const at = (z, X, Y, sx, sy) => { const k = k0 * z, hx = Math.min(.5, W / 2 / (ph.w * k)), hy = Math.min(.5, H / 2 / (ph.h * k)); return { x: clamp(sx - (X - W / 2) / (ph.w * k), hx, 1 - hx), y: clamp(sy - (Y - H / 2) / (ph.h * k), hy, 1 - hy), z, k }; };
  if (!F) { const c = at(1, W / 2, H / 2 + (card ? 0 : clamp((f[1] - .06) - (A - .06 - f[3]), -.04, .04)), ...ph.focus); return { id: ph.id, x: c.x, y: c.y, z: 1, style }; }
  let best, bs = 1e9; const want = card ? .27 : .36, fw1 = F.s * ph.w * k0;
  for (const zz of [1, .92, .84, .76]) { const z = clamp(want * zz / fw1, 1, 2.6); for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    const c = at(z, W / 2 + i * .06, H * .47 + j * .06, F.x, F.y), fw = F.s * ph.w * c.k, cx = W / 2 + (F.x - c.x) * ph.w * c.k, cy = H / 2 + (F.y - c.y) * ph.h * c.k - fw * .10, rx = fw * .66, ry = fw * .88; let p = Math.hypot(cx - W / 2, cy - H * .47) * 1.2 + Math.abs(fw - want) * 2.2;
    for (let a = 0; a < 16; a++) for (const q of [1, .6]) { const u = cx + Math.cos(a * .3927) * rx * q, v = cy + Math.sin(a * .3927) * ry * q, w = q < 1 ? 1.1 : .32; if (u < .05 || u > W - .05 || v < .05 || v > H - .05) p += w * .6; for (const [X, Y, R] of B) if (Math.hypot(u - X, v - Y) < R) p += w; }
    if (!card) { let free = 9; for (const [X, Y] of [[.26, .24], [.79, .24], [.26, A - .22], [.79, A - .22]]) free = Math.min(free, Math.max(0, 1 - Math.hypot((X - cx) / (rx + .12), (Y - cy) / (ry + .10)))); p += free * 2.4; }
    if (p < bs) { bs = p; best = c; }
  } if (bs < .35) break; }
  return { id: ph.id, x: best.x, y: best.y, z: best.z, style };
}
