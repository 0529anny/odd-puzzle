/* Puzzle geometry + acrylic shader. No WebGL: every piece is shaded once on a 2D canvas and cached. */
import { mk, clamp, lerp, hex, rng, daysIn, firstDow, MONTHS, frame, pad } from './util.js';
import { THEMES, BODY, UI } from './themes.js';

/* ───────── assets ───────── */
const imgs = new Map();
export function img(src) {
  if (!imgs.has(src)) imgs.set(src, new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => { i.ready = true; ok(i); }; i.onerror = () => { imgs.delete(src); no(new Error('이미지를 불러오지 못했어요: ' + src)); }; i.src = src; }).then(i => (imgs.set(src, Object.assign(Promise.resolve(i), { value: i })), i)));
  return imgs.get(src);
}
const got = src => { const p = imgs.get(src); return p && p.value; };
export const texUrl = (t, k) => `assets/${t}/t-${k}.webp`;
export const uiUrl = k => `assets/ui/${k}.webp`; // light shared by every theme: caustic, rays, room
export const charmUrl = (t, k) => `assets/${t}/${k}.webp`;
/** load only what this calendar uses */
export async function loadFor(cal, photos) {
  const need = new Set([uiUrl('caustic'), uiUrl('rays'), uiUrl('room-' + cal.theme), uiUrl('room-plain'), texUrl(cal.theme, 'haze1'), texUrl(cal.theme, 'pearl'), ...(THEMES[cal.theme].keys || []).map(k => charmUrl(cal.theme, k))]); let word = false;
  for (const p of Object.values(cal.pieces)) { const th = p.th || cal.theme; if (p.th) { need.add(texUrl(th, 'haze1')); } if (p.tex !== 'clear') need.add(texUrl(th, p.tex)); (p.charms || []).forEach(c => c.id.startsWith('p-') || need.add(charmUrl(c.th || th, c.id))); if (p.photo) photos.request(p.photo.id); if (p.text?.t) word = true; }
  await Promise.all([...[...need].map(u => img(u).catch(() => { })), document.fonts.load('400 20px Urbanist', '0123').catch(() => { }), word && document.fonts.load('400 20px Pretendard', '가').catch(() => { }), photos.settle()]);
}

/* ───────── geometry ─────────
   Units: the cell is 1 wide and A tall. Every inner edge is built once and shared by both neighbours. */
function edgePts(len, sign, c, s) {
  if (!sign) return [[0, 0], [len, 0]];
  // a small round head on a short, wide neck: the tab stays shallow and the body stays plump
  const m = c * len, R = .124 * s, H = .092 * s, th = 1.98, half = [], bz = (a, b, c2, d, n) => { for (let i = 0; i < n; i++) { const t = i / n, u = 1 - t, f = q => u * u * u * a[q] + 3 * u * u * t * b[q] + 3 * u * t * t * c2[q] + t * t * t * d[q]; half.push([f(0), f(1)]); } };
  const nu = Math.sin(th) * R, ny = H + Math.cos(th) * R, tu = Math.cos(th), ty = -Math.sin(th), u0 = R * 1.62; // u: distance from the middle of the tab
  bz([m, 0], [m * .7, 0], [u0 * 1.3, 0], [u0, 0], 8); bz([u0, 0], [u0 * .70, 0], [nu + tu * .040 * s, ny + ty * .040 * s], [nu, ny], 12); // one smooth fillet from body to neck
  for (let i = 0; i <= 14; i++) { const a = th * (1 - i / 14); half.push([Math.sin(a) * R, H + Math.cos(a) * R]); }
  const k = (len - m - u0) / (m - u0), P = half.map(([u, y]) => [m - u, y]), Q = half.slice(0, -1).reverse().map(([u, y]) => [m + (u > u0 ? u0 + (u - u0) * k : u), y]);
  P.push(...Q); P[0] = [0, 0]; P[P.length - 1] = [len, 0]; return P.map(([x, y]) => [x, y * sign]);
}
export function layout(y, m) {
  const n = daysIn(y, m), lead = firstDow(y, m), rows = Math.ceil((lead + n) / 7), A = 1.15; // a little taller than wide, the same in every month. Months with fewer weeks are balanced by the case (caseFit), never by stretching pieces
  return makeGrid(7, rows, A, y * 100 + m, c => { const d = c - lead + 1; return d >= 1 && d <= n ? d : 0; }, { lead, days: n });
}
export function makeGrid(cols, rows, A, seed, dayAt, extra = {}) {
  const r = rng(seed * 7919 + 17), sg = () => r() < .5 ? -1 : 1, jit = () => .5 + (r() - .5) * .05;
  const blank = (i, j) => !dayAt(j * cols + i);
  // vertical edges v[j][i] sits left of cell i ; horizontal edges h[j][i] sits above row j
  const v = [], h = [], sv = [], sh = [];
  for (let j = 0; j < rows; j++) { v[j] = []; for (let i = 0; i <= cols; i++) { const s = i === 0 || i === cols ? 0 : sg(), c = jit(); (sv[j] ||= [])[i] = s; v[j][i] = edgePts(A, s, c, 1).map(([a, b]) => [i + b, j * A + a]); } }
  for (let j = 0; j <= rows; j++) { h[j] = []; for (let i = 0; i < cols; i++) { const s = j === 0 || j === rows ? 0 : sg(), c = jit(); (sh[j] ||= [])[i] = s; h[j][i] = edgePts(1, s, c, 1).map(([a, b]) => [i + a, j * A + b]); } }
  const pieces = [];
  const outline = (i0, i1, j) => {
    const sides = [[].concat(...h[j].slice(i0, i1 + 1).map((e, q) => q ? e.slice(1) : e)), v[j][i1 + 1], [].concat(...h[j + 1].slice(i0, i1 + 1).map((e, q) => q ? e.slice(1) : e)).reverse(), v[j][i0].slice().reverse()];
    const cornerR = [[i0, j], [i1 + 1, j], [i1 + 1, j + 1], [i0, j + 1]].map(([x, yy]) => (x === 0 || x === cols) && (yy === 0 || yy === rows) ? .17 : .095);
    const P = [];
    sides.forEach((s, q) => { // trim both ends, add the rounded corner between sides
      const ra = cornerR[q], rb = cornerR[(q + 1) % 4], a = s[0], b = s[1], z = s[s.length - 1], w = s[s.length - 2];
      const tr = (p, to, d) => { const L = Math.hypot(to[0] - p[0], to[1] - p[1]); return [p[0] + (to[0] - p[0]) / L * d, p[1] + (to[1] - p[1]) / L * d]; };
      const A0 = tr(a, b, ra), Z0 = tr(z, w, rb), next = sides[(q + 1) % 4], N0 = tr(next[0], next[1], rb);
      P.push(A0, ...s.slice(1, -1), Z0);
      for (let i = 1; i < 6; i++) { const t = i / 6, u = 1 - t; P.push([u * u * Z0[0] + 2 * u * t * z[0] + t * t * N0[0], u * u * Z0[1] + 2 * u * t * z[1] + t * t * N0[1]]); }
    });
    return P;
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const day = dayAt(j * cols + i); let i1 = i;
    if (!day) while (i1 + 1 < cols && blank(i1 + 1, j)) i1++;
    const poly = outline(i, i1, j); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [a, b] of poly) { x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, a); y1 = Math.max(y1, b); }
    pieces.push({ day, i, j, span: i1 - i + 1, poly, box: [x0, y0, x1, y1], lead: !day && j === 0, free: [sv[j][i] > 0 ? .24 : .06, sh[j][i] > 0 ? .24 : .06, sv[j][i + 1] < 0 ? .76 : .94, A - (sh[j + 1][i] < 0 ? .24 : .06)] }); i = i1;
  }
  return { cols, rows, A, pieces, seed, W: cols, H: rows * A, ...extra };
}
export function tracePoly(g, poly, s, ox = 0, oy = 0) { g.beginPath(); poly.forEach(([x, y], i) => i ? g.lineTo(ox + x * s, oy + y * s) : g.moveTo(ox + x * s, oy + y * s)); g.closePath(); }
export function hit(L, x, y) { for (const p of L.pieces) { let c = false; const P = p.poly; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; if (c) return p; } return null; }

/* distance + direction to the outline, only inside a band next to it */
function field(poly, w, h, s, ox, oy, band) {
  const D = new Float32Array(w * h).fill(1e9), NX = new Float32Array(w * h), NY = new Float32Array(w * h), n = poly.length;
  for (let i = 0; i < n; i++) {
    const ax = ox + poly[i][0] * s, ay = oy + poly[i][1] * s, q = poly[(i + 1) % n], bx = ox + q[0] * s, by = oy + q[1] * s, dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy; if (L2 < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - band)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + band)), y0 = Math.max(0, Math.floor(Math.min(ay, by) - band)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by) + band));
    for (let y = y0; y <= y1; y++) for (let x = x0, k = y * w + x0; x <= x1; x++, k++) {
      const px = x + .5 - ax, py = y + .5 - ay; let t = (px * dx + py * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = px - t * dx, ey = py - t * dy, d = ex * ex + ey * ey;
      if (d < D[k]) { D[k] = d; NX[k] = ex; NY[k] = ey; }
    }
  }
  const m = mk(w, h, true); tracePoly(m.g, poly, s, ox, oy); m.g.fill(); const a = m.g.getImageData(0, 0, w, h).data;
  for (let k = 0; k < D.length; k++) { const inside = a[k * 4 + 3] > 127, d = Math.sqrt(D[k]); if (d > 1e-4 && D[k] < 1e8) { const q = (inside ? -1 : 1) / d; NX[k] *= q; NY[k] *= q; } D[k] = inside ? d : -d; }
  return { D, NX, NY };
}
/* A thick slab of cast acrylic seen from slightly in front, in late sun from the upper left.
   Reading inwards from the outline:  polished top edge → the clear side wall seen through the face → the bottom edge → the print, lying underneath.
   The wall carries the piece's own colour, deeper. Its two edges catch the light only where they face it, and sparkle at the corners. */
const sm = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const bell = (x, c, w) => { x = (x - c) / w; return x > 2.6 || x < -2.6 ? 0 : Math.exp(-x * x); };
/** smooth value noise: how the surroundings change as you follow the edge */
const NZ = (() => { const r = rng(77), g = Float32Array.from({ length: 4096 }, r); return (x, y) => { x += 100; y += 100; const a = x | 0, b = y | 0; let u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (i, j) => g[((b + j & 63) << 6) + (a + i & 63)]; return (q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - v) + (q(0, 1) * (1 - u) + q(1, 1) * u) * v; }; })();
/** content may be translucent; the result keeps that translucency */
export function acrylic(poly, w, h, s, ox, oy, T, content, o = {}) {
  const B = Math.max(2.4, o.bevel * s), gap = o.gap ?? .007 * s, F = o.field || field(poly, w, h, s, ox, oy, B * 2 + 2), { D, NX, NY } = F, fine = Math.min(1, B / 14), lw = Math.max(.055, .75 / B); // hairlines never thinner than ~¾ px
  const c = content.g.getImageData(0, 0, w, h).data, out = new ImageData(w, h), d = out.data, gl = o.glint ? new ImageData(w, h) : null, e = gl && gl.data;
  const wall = hex(o.neutral ? T.glass || T.wallTint : T.wallTint), deep = hex(o.neutral ? T.glassShade || T.shade : T.shade), inv = 1 / B, gx = o.gx || 0, gy = o.gy || 0, sheen = o.sheen, f1 = (o.freq ?? 5.2) / s, wa = o.wallA ?? T.wallA ?? .34, inset = o.inset ?? 1, hiK = o.hi ?? 1;
  let r, g, b, a; const lay = (R, G2, B2, v) => { if (v <= .003) return; if (v > 1) v = 1; const na = v + a * (1 - v), q = a * (1 - v) / na, z = v / na; r = r * q + R * z; g = g * q + G2 * z; b = b * q + B2 * z; a = na; };
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) {
    const dist = D[k] - gap; if (dist <= -.5) continue; const cov = dist < .5 ? dist + .5 : 1, i = k * 4, t = dist * inv, X = x + gx, Y = y + gy;
    if (t >= 2) { r = c[i]; g = c[i + 1]; b = c[i + 2]; a = c[i + 3] / 255; }
    else {
      const nx = NX[k], ny = NY[k], T1 = t < 0 ? 0 : t, al = nx * .60 + ny * .80, up = al < 0 ? -al : 0, dn = al > 0 ? al : 0, n1 = NZ(X * f1 + nx * 1.3, Y * f1 + ny * 1.3), n2 = NZ(X * f1 * 1.7 - ny * 1.8 + 31, Y * f1 * 1.7 + nx * 1.8 + 7), pr = inset ? sm(.985, 1.06, T1) : 1;
      if (pr >= 1) { r = c[i]; g = c[i + 1]; b = c[i + 2]; a = c[i + 3] / 255; }
      else {
        r = wall[0]; g = wall[1]; b = wall[2]; a = wa * (.80 + .35 * dn);
        // the print, folded back on itself in the wall
        const m = B * (.35 + 2.1 * (1 - T1)); let sx = x - nx * m | 0, sy = y - ny * m | 0; sx = sx < 0 ? 0 : sx >= w ? w - 1 : sx; sy = sy < 0 ? 0 : sy >= h ? h - 1 : sy; const j = (sy * w + sx) * 4, ca = c[j + 3] / 255; lay(c[j] * .84 + wall[0] * .10, c[j + 1] * .84 + wall[1] * .10, c[j + 2] * .86 + wall[2] * .10, ca * (.50 + .36 * n1) * (1 - pr)); if (pr > 0) lay(c[i], c[i + 1], c[i + 2], c[i + 3] / 255 * pr);
        const body = sm(.15, .24, T1) * (1 - sm(.84, .93, T1)), q1 = NZ(X * f1 * 1.5 + 60 + T1 * .5, Y * f1 * 1.5 + 11 - T1 * .5), q2 = NZ(X * f1 * 2.2 + 17 + nx * .5 - T1 * .5, Y * f1 * 2.2 + 90 + ny * .5 + T1 * .5), st = o.neutral ? 1 : .8;
        lay(deep[0], deep[1], deep[2], body * st * (.06 + .50 * sm(.56, .68, q1) * (1 - sm(.35, .62, Math.abs(T1 - .46) * 1.6)) + .22 * sm(.52, .72, n2))); // dark streaks: the room behind you
        lay(255, 254, 251, body * hiK * Math.min(1, (o.neutral ? .10 : .04) + sm(.55, .64, q2) * (.60 + .3 * up + .3 * dn) * (1 - sm(.2, .5, Math.abs(T1 - .62) * 1.4)) + .30 * sm(.5, .8, n1))); // bright ones: the window
        lay(deep[0], deep[1], deep[2], bell(T1, 0, .11) * (.42 + .30 * dn) + bell(T1, .84, lw * 1.2) * (.34 + .30 * up) * (1 - pr) + bell(T1, .33, lw) * .26 * st * n1); // edges turning away
        lay(255, 255, 255, bell(T1, .19, lw * 1.1) * Math.min(1, .30 + .85 * up * (.35 + .9 * n2) + .7 * dn * sm(.42, .6, n1)) * hiK); // and catching the sun
        if (st === 1) { const v = body * .10 * sm(.6, .75, n2); lay(255, 214, 170, v * (T1 > .5 ? 1 : 0)); lay(168, 206, 255, v * (T1 > .5 ? 0 : 1)); }
      }
      lay(255, 253, 248, bell(T1, .985, lw * 1.15) * Math.min(1, .12 + 1.0 * dn * (.30 + .95 * n1) + .55 * up * Math.max(0, n2 - .4) * 1.7) * hiK); if (T1 > 1) lay(deep[0], deep[1], deep[2], bell(T1, 1.02, .16) * (.10 + .16 * up) * a);
      if (e) { const a2 = nx * .74 - ny * .50, v = Math.min(1, bell(T1, .19, lw * 1.2) * Math.max(0, a2) * 1.3 + bell(T1, .985, lw * 1.3) * Math.max(0, -a2) * 1.2 + sm(.2, .3, T1) * (1 - sm(.78, .9, T1)) * Math.max(0, NZ(X * f1 + 9, Y * f1 + 4) - .6) * 2); e[i] = e[i + 1] = e[i + 2] = 255; e[i + 3] = v * 255 * cov; }
    }
    if (sheen) lay(255, 254, 250, sheen(X, Y));
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255 * a * cov;
  }
  void fine; const C = mk(w, h); C.g.putImageData(out, 0, 0); C.field = F; if (gl) { C.glint = mk(w, h); C.glint.g.putImageData(gl, 0, 0); } return C;
}
/** a point of sun: small core, four fine rays, a breath of spectrum */
function sparkle(g, x, y, S, a = 1, rot = .12) {
  g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = a; const c = g.createRadialGradient(0, 0, 0, 0, 0, S * .55); c.addColorStop(0, 'rgba(255,255,255,1)'); c.addColorStop(.18, 'rgba(255,252,240,.75)'); c.addColorStop(.5, 'rgba(255,238,205,.18)'); c.addColorStop(1, 'rgba(255,238,205,0)'); g.fillStyle = c; g.fillRect(-S, -S, 2 * S, 2 * S);
  for (let i = 0; i < 4; i++) { const L = S * (i % 2 ? .72 : 1.15), q = g.createLinearGradient(0, 0, L, 0); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(.45, 'rgba(255,246,226,.45)'); q.addColorStop(1, 'rgba(210,230,255,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, -S * .028); g.lineTo(L, 0); g.lineTo(0, S * .028); g.fill(); g.rotate(Math.PI / 2); } g.restore();
}
const st = sm;

/* ───────── what is printed on a piece ───────── */
const softLum = (r, g, b) => (.299 * r + .587 * g + .114 * b) / 255;
/** unify any photo with the theme while keeping faces natural */
export function gradeParams(T, st, adj = {}) {
  const G = T.grade; st = st || { mean: .5, lo: .05, hi: .95, sat: .3, cast: [0, 0, 0] };
  const sp = Math.max(.25, st.hi - st.lo), gain = lerp(1, clamp(.90 / sp, .85, 1.45), .55) * G.con, piv = lerp(st.mean, .5, .5);
  const after = clamp((st.mean - piv) * gain + piv, .05, .95), gam = clamp(Math.log(lerp(after, G.mean, .70)) / Math.log(after), .62, 1.45);
  const satIn = clamp(st.sat, .02, 1), sat = clamp(lerp(1, .30 / satIn, .62), .52, 1.12) * lerp(1, G.sat, .8);
  return { gain, piv, gam, sat: sat * (1 + (adj.sat || 0) / 60), wb: st.cast.map(v => -v * .42), sh: G.sh, hi: G.hi, k: clamp(G.k * (1 + (adj.tint || 0) / 22), 0, .8), fade: G.fade, br: (adj.br || 0) / 130 };
}
export function gradePixels(d, p) {
  const lut = new Float32Array(256); for (let i = 0; i < 256; i++) { let v = clamp((i / 255 - p.piv) * p.gain + p.piv, 0, 1); v = Math.pow(v, p.gam); v = p.br >= 0 ? v + (1 - v) * p.br * 1.1 : v * (1 + p.br * 1.1); lut[i] = (p.fade + v * (1 - p.fade * 1.25)) * 255; }
  const [w0, w1, w2] = p.wb.map(v => v * 255);
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue; let r = lut[clamp(d[i] + w0, 0, 255) | 0], g = lut[clamp(d[i + 1] + w1, 0, 255) | 0], b = lut[clamp(d[i + 2] + w2, 0, 255) | 0]; const L = .299 * r + .587 * g + .114 * b, l = L / 255;
    // loud colours are pulled in hard, quiet ones barely; skin and fur keep most of their warmth
    const c = Math.max(r, g, b) - Math.min(r, g, b), skin = r > g && g > b * .9 && c > 14 && c < 150 && (g - b) < (r - b) * .82 ? clamp(1.6 - c / 150) * .72 : 0, q = p.sat * lerp(.92, 1.1, skin) / (1 + Math.max(0, c - lerp(26, 60, skin)) / lerp(70, 130, skin));
    r = L + (r - L) * q; g = L + (g - L) * q; b = L + (b - L) * q;
    // split tone: a shift of hue, not of brightness
    const sk = 1 - skin * .8, k = p.k * sk, tr = lerp(p.sh[0], p.hi[0], l), tg = lerp(p.sh[1], p.hi[1], l), tb = lerp(p.sh[2], p.hi[2], l), tl = .299 * tr + .587 * tg + .114 * tb, kk = k * 1.9;
    d[i] = r + (tr - tl) * kk + (tr - r) * k * .35; d[i + 1] = g + (tg - tl) * kk + (tg - g) * k * .35; d[i + 2] = b + (tb - tl) * kk + (tb - b) * k * .35;
  }
}
function star8(g, x, y, R, q = .11) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, r = i % 2 ? R * .52 : R, b = a + Math.PI / 8, m = R * q; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(b) * m, y + Math.sin(b) * m); } g.closePath(); g.fill(); }
const HEART = 'M0 .8C-.42 .5-.9 .18-.9-.26-.9-.6-.66-.78-.44-.78-.22-.78-.06-.64 0-.46 .06-.64 .22-.78 .44-.78 .66-.78 .9-.6 .9-.26 .9 .18 .42 .5 0 .8Z';
function pattern(g, kind, T, w, h, cw, dark) {
  const c = dark ? '255,255,255' : hex(T.dark ? '#cfdaf5' : T.accent).join(','), u = cw / 6; g.save();
  if (kind === 'check') { g.fillStyle = `rgba(${c},.17)`; for (let x = 0; x < w; x += u * 1.0) if ((x / u | 0) % 2 === 0) g.fillRect(x, 0, u, h); for (let y = 0; y < h; y += u) if (Math.round(y / u) % 2 === 0) g.fillRect(0, y, w, u); }
  if (kind === 'stripe') { g.fillStyle = `rgba(${c},.20)`; for (let x = 0; x < w; x += u * .8) g.fillRect(x, 0, u * .36, h); }
  if (kind === 'grid') { g.strokeStyle = `rgba(${c},.34)`; g.lineWidth = Math.max(1, cw * .008); g.beginPath(); for (let x = u / 2; x < w; x += u * .8) { g.moveTo(x, 0); g.lineTo(x, h); } for (let y = u / 2; y < h; y += u * .8) { g.moveTo(0, y); g.lineTo(w, y); } g.stroke(); }
  if (['dot', 'star', 'heart'].includes(kind)) { g.fillStyle = `rgba(${c},.36)`; const P = kind === 'heart' && new Path2D(HEART); for (let y = 0, j = 0; y < h + u; y += u * .85, j++) for (let x = (j % 2) * u * .7; x < w + u; x += u * 1.4) { if (kind === 'dot') { g.beginPath(); g.arc(x, y, u * .15, 0, 7); g.fill(); } else if (kind === 'star') star8(g, x, y, u * .34, .13); else { g.save(); g.translate(x, y); g.scale(u * .22, u * .22); g.fill(P); g.restore(); } } }
  g.restore();
}
/** photo drawn into a box, focus kept, edges mirrored where a tab reaches past the picture */
function drawPhoto(q, ph, P, cx, cy, bw, bh, w, h) {
  const iw = ph.w, ih = ph.h, k = Math.max(bw / iw, bh / ih) * P.z, X = cx - P.x * iw * k, Y = cy - P.y * ih * k; q.imageSmoothingQuality = 'high'; q.drawImage(ph.src, X, Y, iw * k, ih * k);
  if (X > 0 || Y > 0 || X + iw * k < w || Y + ih * k < h) { const tiny = ph.tiny ||= (() => { const c = mk(14, Math.max(4, 14 * ih / iw)); c.g.imageSmoothingQuality = 'high'; c.g.drawImage(ph.src, 0, 0, c.width, c.height); return c; })(); q.globalCompositeOperation = 'destination-over'; q.save(); q.translate(X, Y); q.scale(k, k); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) { q.save(); q.translate(a > 0 ? 2 * iw : 0, b > 0 ? 2 * ih : 0); q.scale(a ? -1 : 1, b ? -1 : 1); q.drawImage(tiny, 0, 0, iw, ih); q.restore(); } q.restore(); q.globalCompositeOperation = 'source-over'; }
}
function toned(q, w, h, T, ph, P, adj) { if (P.raw && !adj.br && !adj.sat && !adj.tint) return; const id = q.getImageData(0, 0, w, h), g = gradeParams(T, ph.stats, adj); if (P.raw) Object.assign(g, { gain: 1, gam: 1, sat: 1 + (adj.sat || 0) / 60, wb: [0, 0, 0], k: Math.max(0, (adj.tint || 0) / 90), fade: 0, soft: 0 }); gradePixels(id.data, g); q.putImageData(id, 0, 0); }
/** Everything printed on, or set into, one piece. (ox, oy) = cell origin, cw × ch = cell size, all in px */
export function paint(p, T, tid, w, h, ox, oy, cw, ch, photos, o = {}) {
  const C = mk(w, h, true), g = C.g, adj = p.adj || {}, op = (adj.op ?? 100) / 100, ph = p.photo && photos?.get(p.photo.id), style = ph ? p.photo.style || 'full' : '', layer = mk(w, h, true), q = layer.g; q.imageSmoothingQuality = g.imageSmoothingQuality = 'high';
  // the acrylic itself is never perfectly colourless
  g.fillStyle = T.clear || T.tint; g.globalAlpha = T.clearA ?? .30; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
  if (style === 'full') { const t = got(texUrl(tid, 'haze1')); if (t) { g.globalAlpha = .22; g.drawImage(t, 0, 0, w, h); g.globalAlpha = 1; } }
  if (style !== 'full') {
    let body = 1; if (p.color) { q.fillStyle = p.color; q.fillRect(0, 0, w, h); body = p.solid ? 1 : .62; }
    else if (p.tex === 'clear') body = 0;
    else { const t = got(texUrl(tid, p.tex)); body = BODY[p.tex] ?? .8; if (t) { if ((p.tex === 'haze1' || p.tex === 'haze2') && o.L) { const S = Math.max(o.L.W * cw, o.L.H * cw) * 1.15; q.drawImage(t, ox - (o.pc.i + .4) * cw, oy - o.pc.j * ch - .4 * cw, S, S); } else { const S = Math.max(Math.max(cw, ch) * 1.72, w + 2, h + 2), [u0, v0, fl] = p.off || [.5, .5, 0], u = p.tex === 'lace' ? u0 * .16 : u0, v = p.tex === 'lace' ? .84 + v0 * .16 : v0; q.save(); if (fl) { q.translate(w, 0); q.scale(-1, 1); } q.drawImage(t, -(S - w) * u, -(S - h) * v, S, S); q.restore(); } } }
    if (body && (adj.br || adj.sat || adj.tint) && !ph) { const id = q.getImageData(0, 0, w, h), a = hex(T.print), tn = (adj.tint || 0) / 100 * .7, sa = 1 + (adj.sat || 0) / 60, br = (adj.br || 0) / 130; for (let i = 0, d = id.data; i < d.length; i += 4) { const L = .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]; for (let c = 0; c < 3; c++) { let v = L + (d[i + c] - L) * sa; v = tn >= 0 ? v + (a[c] * .5 + L * .5 - v) * tn : v + (L * [1.03, 1, .93][c] - v) * -tn; v = br >= 0 ? v + (255 - v) * br : v * (1 + br); d[i + c] = v; } } q.putImageData(id, 0, 0); }
    if (ph) body *= .62; g.globalAlpha = body * op; g.drawImage(layer, 0, 0); g.globalAlpha = 1;
  }
  if (ph) {
    const P = p.photo; q.globalCompositeOperation = 'copy'; q.fillStyle = 'rgba(0,0,0,0)'; q.fillRect(0, 0, w, h); q.globalCompositeOperation = 'source-over'; const cx = ox + cw / 2, cy = oy + ch / 2;
    if (style === 'card') { // a little photocard lying inside the acrylic
      const f = o.free || [.06, .06, .94, ch / cw - .06], H = ch / cw, x0 = Math.max(f[0] - .03, .10), x1 = Math.min(f[2] + .03, .90), y0 = .30, y1 = Math.min(f[3] + .03, H - .09), bh = Math.min(y1 - y0, (x1 - x0) * 1.16, .66), bw = bh / 1.16, X = ox + (x0 + x1) / 2 * cw, Y = oy + (y1 - bh / 2) * cw, W2 = bw * cw, H2 = bh * cw, m = cw * .032, R = cw * .035, rr = (a, b, c, d, r) => { a.beginPath(); a.moveTo(b[0] + r, b[1]); a.arcTo(b[0] + c, b[1], b[0] + c, b[1] + d, r); a.arcTo(b[0] + c, b[1] + d, b[0], b[1] + d, r); a.arcTo(b[0], b[1] + d, b[0], b[1], r); a.arcTo(b[0], b[1], b[0] + c, b[1], r); a.closePath(); };
      const card = mk(W2, H2, true); drawPhoto(card.g, ph, P, W2 / 2, H2 / 2, W2, H2, card.width, card.height); toned(card.g, card.width, card.height, T, ph, P, adj); g.save(); g.translate(X, Y); g.rotate((P.r ?? 0) * Math.PI / 180); g.globalAlpha = op; g.shadowColor = T.dark ? 'rgba(0,0,0,.6)' : 'rgba(40,46,70,.30)'; g.shadowBlur = cw * .06; g.shadowOffsetY = cw * .022; g.fillStyle = T.dark ? '#e9ecf2' : '#fdfcfa'; rr(g, [-W2 / 2, -H2 / 2], W2, H2, R); g.fill(); g.shadowColor = 'transparent'; rr(g, [-W2 / 2 + m, -H2 / 2 + m], W2 - 2 * m, H2 - 2 * m, R * .5); g.clip(); g.drawImage(card, -W2 / 2, -H2 / 2, W2, H2); g.restore();
    } else {
      drawPhoto(q, ph, P, cx, cy, cw * 1.06, ch * 1.04, w, h); toned(q, w, h, T, ph, P, adj);
      if (style === 'print') { // ink on clear acrylic: highlights let the light through, and the print stops short of the edge
        const id = q.getImageData(0, 0, w, h), d = id.data; for (let i = 0; i < d.length; i += 4) { const L = (.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]) / 255; d[i + 3] = 255 * (.90 - .34 * st(.62, 1, L)); } q.putImageData(id, 0, 0);
        const fm = mk(w, h, true); fm.g.fillStyle = '#000'; const m = cw * .085; fm.g.shadowColor = '#000'; fm.g.shadowBlur = cw * .012; const R = cw * .07, a = [ox + m, oy + m], W2 = cw - 2 * m, H2 = ch - 2 * m; fm.g.beginPath(); fm.g.moveTo(a[0] + R, a[1]); fm.g.arcTo(a[0] + W2, a[1], a[0] + W2, a[1] + H2, R); fm.g.arcTo(a[0] + W2, a[1] + H2, a[0], a[1] + H2, R); fm.g.arcTo(a[0], a[1] + H2, a[0], a[1], R); fm.g.arcTo(a[0], a[1], a[0] + W2, a[1], R); fm.g.fill(); q.globalCompositeOperation = 'destination-in'; q.drawImage(fm, 0, 0); q.globalCompositeOperation = 'source-over';
      }
      if (style === 'fade') { q.globalCompositeOperation = 'destination-in'; const a = q.createLinearGradient(ox + cw * .15, oy, ox + cw * -.02, oy + ch); a.addColorStop(0, 'rgba(0,0,0,1)'); a.addColorStop(.50, 'rgba(0,0,0,1)'); a.addColorStop(.98, 'rgba(0,0,0,0)'); q.fillStyle = a; q.fillRect(0, 0, w, h); q.globalCompositeOperation = 'source-over'; }
      g.globalAlpha = op * (style === 'full' ? .97 : 1); g.drawImage(layer, 0, 0); g.globalAlpha = 1;
    }
  }
  // sunlight through water: in the clear pieces, and inside the coloured water ones
  if (!ph && !p.color && (p.wave || p.tex === 'water')) { const im = got(uiUrl('caustic')), [u, v] = p.off || [.5, .5]; if (im) { const S = Math.max(cw, ch) * (p.tex === 'water' ? 2.1 : 2.3); g.save(); g.globalAlpha = p.tex === 'water' ? (T.dark ? .34 : .62) : (T.dark ? .26 : .55); g.drawImage(im, -(S - w) * u, -(S - h) * v, S, S); g.restore(); } }
  if (p.pattern && p.pattern !== 'none') pattern(g, p.pattern, T, w, h, cw, !!ph || T.dark);
  decorate(g, p, T, tid, ox, oy, cw, ch, C); return C;
}
export function lumAt(c, x, y, r) { x = Math.max(0, x - r / 2 | 0); y = Math.max(0, y - r / 2 | 0); r = Math.max(2, r | 0); const d = c.g.getImageData(x, y, Math.min(r, c.width - x) || 1, Math.min(r, c.height - y) || 1).data; let s = 0, n = 0, k = Math.max(1, d.length / 4 / 200 | 0) * 4; for (let i = 0; i < d.length; i += k) { const a = d[i + 3] / 255; s += softLum(d[i], d[i + 1], d[i + 2]) * a + (c.under ?? .92) * (1 - a); n++; } return s / n; }
export function decorate(g, p, T, tid, ox, oy, cw, ch, C) {
  if (C) C.under = T.dark ? .14 : .92;
  for (const c of p.charms || []) {
    const x = ox + c.x * cw, y = oy + c.y * ch, S = c.s * cw; g.save(); g.translate(x, y); g.rotate((c.r || 0) * Math.PI / 180);
    if (c.id === 'p-star' || c.id === 'p-orbit') { g.fillStyle = g.strokeStyle = C && lumAt(C, x, y, cw * .3) < .5 ? 'rgba(255,255,255,.94)' : T.print; if (c.id === 'p-star') star8(g, 0, 0, S * .5, .085); else { g.lineWidth = Math.max(.8, S * .008); g.beginPath(); g.ellipse(0, 0, S * .56, S * .25, -.7, 0, 7); g.stroke(); star8(g, S * .24, S * .05, S * .13, .085); } }
    else { const im = got(charmUrl(c.th || tid, c.id)); if (im) { const a = (c.r || 0) * Math.PI / 180, sx = S * .055, sy = S * .075; g.shadowColor = T.dark ? 'rgba(0,0,0,.6)' : `rgba(${hex(T.deep)},.42)`; g.shadowBlur = S * .06; g.shadowOffsetX = sx; g.shadowOffsetY = sy; void a; g.drawImage(im, -S / 2, -S / 2, S, S); } }
    g.restore();
  }
  if (p.label) { g.save(); const fs = cw * .165; g.font = `500 ${fs}px Urbanist`; g.textAlign = 'center'; g.textBaseline = 'middle'; const lx = ox + (p.lx ?? .5) * cw, ly = oy + (p.ly ?? .5) * ch; g.fillStyle = p.sel ? '#fff' : p.dim ? UI.sub : T.ink; g.fillText(p.label, lx, ly); if (p.mark) { g.beginPath(); g.arc(lx, ly + fs * .95, cw * .017, 0, 7); g.fill(); } g.restore(); }
  if (p.text?.t) { // a caption, set small and quiet
    const t = p.text, x = ox + t.x * cw, y = oy + t.y * ch, mx = cw * (t.w || .74); let fs = t.s * cw * .56; g.save(); g.translate(x, y); g.rotate((t.r || 0) * Math.PI / 180); const F = f => `400 ${f}px Urbanist, Pretendard, sans-serif`; g.font = F(fs); let lines = t.t.split('\n'); if (lines.length === 1 && g.measureText(t.t).width > mx) { const w = t.t.split(' '); if (w.length > 1) { const m = Math.ceil(w.length / 2); lines = [w.slice(0, m).join(' '), w.slice(m).join(' ')]; } } const W = Math.max(...lines.map(l => g.measureText(l).width)); if (W > mx) { fs *= mx / W; g.font = F(fs); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; const dark = C ? lumAt(C, x, y, cw * .4) < .56 : false; g.fillStyle = dark ? 'rgba(255,255,255,.96)' : T.dark ? '#f1f4fc' : T.ink; if (p.photo) { g.shadowColor = dark ? 'rgba(0,0,0,.45)' : 'rgba(255,255,255,.7)'; g.shadowBlur = fs * .5; } lines.forEach((l, i) => g.fillText(l, 0, (i - (lines.length - 1) / 2) * fs * 1.25)); g.restore();
  }
}
/** the corner of the piece where a date will not touch the face (and hair) in the photo */
export function dateSpot(p, ph, cw, ch) {
  const F = ph?.face, w = .29, h = .25, A = ch / cw, C = [[.120, .115], [1 - .115 - w + .05, .105], [.115, A - .105 - h + .03], [1 - .115 - w + .05, A - .105 - h + .03]]; if (!F || p.photo.style === 'card') return C[0];
  const k = Math.max(1.06 / ph.w, A * 1.04 / ph.h) * p.photo.z, cx = .5 + (F.x - p.photo.x) * ph.w * k, cy = A / 2 + (F.y - p.photo.y) * ph.h * k, fw = F.s * ph.w * k, rx = fw * .74, ry = fw * .98, oy = cy - fw * .14; let best = C[0], bs = 1e9;
  C.forEach(([x, y], i) => { let n = 0; for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) { const u = (x + w * a / 4 - cx) / rx, v = (y + h * b / 4 - oy) / ry; if (u * u + v * v < 1) n++; } const c = n + i * .6; if (c < bs - .01) { bs = c; best = [x, y]; } }); return best;
}
/** date, plus the tiny signs: underline = recorded, dot = plan, star = anniversary */
function dateNo(g, p, T, ox, oy, cw, ch, C, o) {
  C.under = T.dark ? .14 : .92; const fs = cw * .195, sp = dateSpot(p, p.photo && o.photos?.get(p.photo.id), cw, ch), x = ox + cw * sp[0], y = oy + cw * sp[1], L = lumAt(C, x + fs * .5, y + fs * .4, fs), light = L < (p.photo ? .60 : .60), m = o.sign?.(p.day) || {}; g.save();
  g.font = `500 ${fs}px Urbanist, sans-serif`; g.textBaseline = 'top'; if (p.photo || light) { g.shadowColor = light ? 'rgba(12,16,30,.45)' : 'rgba(255,255,255,.8)'; g.shadowBlur = fs * .45; }
  const txt = pad(p.day), W = g.measureText(txt).width; if (p.photo && p.photo.style !== 'card') { g.save(); g.shadowColor = 'transparent'; g.globalCompositeOperation = 'source-atop'; const X = x + W / 2, Y = y + fs * .4, G = g.createRadialGradient(X, Y, 0, X, Y, fs * 1.75), k = light ? '12,16,32' : '255,255,255', a = light ? .16 + .34 * L : .50; G.addColorStop(0, `rgba(${k},${a})`); G.addColorStop(.45, `rgba(${k},${a * .62})`); G.addColorStop(1, `rgba(${k},0)`); g.fillStyle = G; g.fillRect(X - fs * 2, Y - fs * 2, fs * 4, fs * 4); g.restore(); } g.fillStyle = light ? '#fff' : T.dark ? '#23272f' : T.ink; g.fillText(txt, x, y); if (p.photo && light) g.fillText(txt, x, y); g.shadowBlur = p.photo ? fs * .3 : 0;
  const ac = light ? '#fff' : T.tone; g.fillStyle = ac; if (m.done) g.fillRect(x + W * .04, y + fs * 1.02, W * .92, Math.max(1, cw * .013)); let X = x + fs * .16; const Y = y + fs * (m.done ? 1.42 : 1.24); if (m.plan) { g.beginPath(); g.arc(X, Y, cw * .022, 0, 7); g.fill(); X += fs * .42; } if (m.anniv) star8(g, X + fs * .04, Y, fs * .22, .17); g.restore();
}
export const M = .21; // the case reaches this far past the pieces, in cells
export const PAD = .92; // room around the case for its shadow and charms
export const HEAD = 1.16; // the part of the case that carries the month and the weekdays
/** `cells` = height available, in cells. The case itself takes up the slack: a taller head for the month, then a foot. Pieces are never stretched. */
export function caseFit(L, cells) { const lo = L.app ? .62 : .98, hi = 1.75, E = cells - L.H - 2 * M; let hd = clamp(lo + (E - lo) * .56, lo, hi), fm = L.app ? 1.12 : .92, ft = clamp(E - hd, 0, fm); if (ft < .36) { hd = clamp(hd + ft, lo, hi); ft = 0; } if (L.app && hd < 1.02) { ft = E - .62 >= .36 ? clamp(E - .62, 0, .92) : 0; hd = ft ? .62 : clamp(E, .62, 1.02); } L.head = hd; L.foot = ft; L.tall = L.H + hd + ft + 2 * M; return L; }
/** where the month and the year are pressed into the case. Each is said once: on screen the header already reads them, in a saved picture the title does. */
function marks(L) { if (!L.app) return {}; const lead = L.pieces.find(p => !p.day && p.lead && p.span > 1), tail = L.pieces.find(p => !p.day && !p.lead && p.span > 1), head = L.head >= 1.02; return { month: head ? 'head' : lead ? 'lead' : tail ? 'tail' : 'foot', year: tail && (head || lead) ? 'tail' : lead && head ? 'lead' : 'foot' }; }
const WALL = .026; // side of the sheet that shows below each piece
const boardSheen = (W, H, k) => (x, y) => { const p = x / W + y / H * .62; return k * (.8 * sm(.18, .34, p) * (1 - sm(.46, .64, p)) + .5 * sm(.72, .78, p) * (1 - sm(.82, .88, p))) * (1 - .55 * y / H); };
const soloSheen = (W, H, k) => (x, y) => { const u = x / W, v = y / H, p = u - v * .32; return k * (sm(.74, .79, p) * (1 - sm(.84, .92, p)) * sm(.02, .2, v) * (1 - sm(.55, .95, v)) + .35 * (1 - sm(-.1, .55, u + v * .9))); };
/** letters pressed into the acrylic: a shaded upper lip, a lit lower lip, a slightly darker floor */
function press(g, txt, x, y, fs, al, T, sp = .20) {
  g.save(); g.font = `600 ${fs}px Urbanist, sans-serif`; g.textBaseline = 'middle'; const L = [...txt], W = L.map(c => g.measureText(c).width + fs * sp), tw = W.reduce((a, b) => a + b, 0) - fs * sp; let X = al === 'center' ? x - tw / 2 : al === 'right' ? x - tw : x; const run = (dx, dy, c) => { g.fillStyle = c; let q = X; L.forEach((ch, i) => { g.fillText(ch, q + dx, y + dy); q += W[i]; }); }, e = Math.max(.7, fs * .035);
  run(e, e, T.dark ? 'rgba(235,240,255,.55)' : 'rgba(255,255,255,.95)'); run(-e * .8, -e * .8, T.dark ? 'rgba(8,12,34,.75)' : `rgba(${hex(T.deep)},.42)`); run(0, 0, T.engrave); g.restore(); return tw;
}
/** empty days: one slab of clear acrylic with sunlight moving in it and the month pressed into it */
function paintPlate(pc, T, tid, w, h, ox, oy, s, A, L, o) {
  const C = mk(w, h, true), g = C.g, im = got(uiUrl('caustic')); g.imageSmoothingQuality = 'high'; g.globalAlpha = T.plateA ?? .34; g.fillStyle = T.clear; g.fillRect(0, 0, w, h); g.globalAlpha = 1; if (im) { const S = 4.0 * s; g.globalAlpha = T.dark ? .24 : .46; for (let y = -1; y < 1; y++) for (let x = -1; x * S < w + S; x++) g.drawImage(im, (x + (pc.lead ? 0 : .3)) * S, (y + (pc.lead ? .2 : .6)) * S, S, S); g.globalAlpha = 1; }
  const mk2 = L.m && o.engrave !== false ? marks(L) : {}, me = pc.lead ? 'lead' : 'tail', txt = mk2.month === me ? MONTHS[L.m - 1].toUpperCase() : mk2.year === me ? String(L.y) : '';
  if (txt && pc.span > 1) { const f = [0, pc.j === 0 ? .08 : .25, 0, pc.j === L.rows - 1 ? A - .08 : A - .25], my = oy + (f[1] + f[3]) / 2 * s, W = pc.span * s; let fs = s * .30; g.font = `600 ${fs}px Urbanist`; const tw = g.measureText(txt).width + fs * .2 * txt.length; if (tw > W - .5 * s) fs *= (W - .5 * s) / tw; if (pc.lead || W < 2.6 * s) press(g, txt, ox + W / 2, my, fs, 'center', T); else press(g, txt, ox + W - .95 * s, my, fs, 'right', T); }
  return C;
}
/** the visible side of the sheet: the piece's own colour, deeper, banded with light, one bright line at its foot */
function withWall(f, T, th, mg, s) {
  const w = f.width, h = f.height, C = mk(w + mg * 2, h + th + mg * 2), g = C.g, mask = mk(w, h); for (let i = 0; i < 5; i++) mask.g.drawImage(f, 0, 0);
  const d = hex(f.neutral ? T.glassShade || T.shade : T.shade), mc = f.mean || hex(f.neutral ? T.glass || T.wallTint : T.wallTint), base = mc.map((v, i) => v * .62 + d[i] * .38), white = T.dark ? [176, 192, 236] : [255, 253, 248], lay = mk(w, h), S = mk(C.width, C.height);
  for (let i = th; i > 0; i--) { const t = i / th, k = t > .90 ? .92 : .06 + .50 * bell(t, .60, .20) - .16 * (1 - sm(0, .25, t)); lay.g.globalCompositeOperation = 'copy'; lay.g.drawImage(mask, 0, 0); lay.g.globalCompositeOperation = 'source-in'; const gr = lay.g.createLinearGradient(0, 0, w, 0); for (let q = 0; q <= 8; q++) { const n = NZ(q * .9 + 3, 5) - .5, kk = k + n * .5 * (t < .9 ? 1 : .2); gr.addColorStop(q / 8, `rgb(${base.map((v, z) => (kk < 0 ? v * (1 + kk) : lerp(v, white[z], Math.min(1, kk))) | 0)})`); } lay.g.fillStyle = gr; lay.g.fillRect(0, 0, w, h); S.g.drawImage(lay, mg, mg + i); }
  S.g.globalCompositeOperation = 'destination-out'; S.g.drawImage(mask, mg, mg); g.globalAlpha = T.dark ? .96 : .80; g.drawImage(S, 0, 0); g.globalAlpha = 1; g.drawImage(f, mg, mg); return C;
}
const meanOf = (c, x, y, r) => { x = clamp(x, 0, c.width - 2) | 0; y = clamp(y, 0, c.height - 2) | 0; const d = c.g.getImageData(x, y, Math.min(r, c.width - x), Math.min(r, c.height - y)).data, m = [0, 0, 0]; let n = 0; for (let i = 0; i < d.length; i += 16) { const a = d[i + 3] / 255; for (let k = 0; k < 3; k++) m[k] += d[i + k] * a; n += a; } return n > .01 ? m.map(v => v / n) : null; };
/** render one piece → canvas with .ox .oy (offset of the piece box, in px, from the board origin) */
export function renderPiece(pc, p, L, T, tid, s, photos, o = {}) {
  if (pc.day && p.th && THEMES[p.th]) { tid = p.th; T = THEMES[tid]; } // a pinned piece keeps the material it was made of
  const pd = 3, [x0, y0, x1, y1] = pc.box, w = Math.ceil((x1 - x0) * s) + pd * 2, h = Math.ceil((y1 - y0) * s) + pd * 2, X = Math.floor(x0 * s) - pd, Y = Math.floor(y0 * s) - pd, cx = pc.i * s - X, cy = pc.j * L.A * s - Y, sw = pc.span * s, sh = L.A * s;
  const content = !pc.day ? paintPlate(pc, T, tid, w, h, cx, cy, s, L.A, L, o) : o.back ? backFace(T, w, h, cx, cy, s, sh) : paint({ ...p, day: pc.day }, T, tid, w, h, cx, cy, s, sh, photos, { ...o, L, pc, free: pc.free });
  const neutral = !pc.day || o.back || !!p.photo || (!p.color && (p.tex === 'clear' || (T.plain || []).includes(p.tex)));
  const f = acrylic(pc.poly, w, h, s, -X, -Y, T, content, { bevel: o.bevel ?? L.bevel ?? .032, neutral, hi: o.hi, freq: o.solo ? 3.4 : 5.2, glint: o.glint, field: o.field, gx: o.solo ? -cx + 40 * pc.i : X, gy: o.solo ? -cy + 40 * pc.j : Y, sheen: o.solo ? soloSheen(sw, sh, T.dark ? .10 : .22) : boardSheen(L.W * s, L.H * s, T.dark ? .05 : .10) });
  if (pc.day && o.date !== false) dateNo(f.g, o.back ? { day: pc.day } : { ...p, day: pc.day }, T, cx, cy, s, sh, content, { ...o, photos });
  f.neutral = neutral; f.mean = meanOf(content, cx + sw * .5, cy + sh * .55, s * .25 | 0); const th = o.solo ? 0 : Math.max(1, Math.round(WALL * s)), C = th ? withWall(f, T, th, 0, s) : f; C.field = f.field; C.glint = f.glint; C.mean = f.mean; C.ox = X; C.oy = Y; C.cx = cx; C.cy = cy; return C;
}
function backFace(T, w, h, cx, cy, s, H) { const C = mk(w, h, true), g = C.g; g.fillStyle = T.clear || T.tint; g.globalAlpha = T.dark ? .8 : .5; g.fillRect(0, 0, w, h); g.globalAlpha = .7; g.fillStyle = T.engrave || T.edge; star8(g, cx + s / 2, cy + H * .56, s * .17, .085); return C; }
/** blur without ctx.filter (Safari): shrink, average, stretch */
function soft(src, w, h, k) { let c = mk(w / k, h / k); c.g.imageSmoothingQuality = 'high'; c.g.drawImage(src, 0, 0, c.width, c.height); for (let i = 0; i < 3; i++) { const n = mk(c.width, c.height); n.g.globalAlpha = .25; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) n.g.drawImage(c, x, y); n.g.globalAlpha = 1; c = n; } return c; }
/** the clear case that holds the month: weekdays and month sit in its upper part */
export function renderTray(L, T, s, o2 = {}) {
  const m = L.margin ?? M, hd = L.head ?? (L.m ? HEAD : 0), ft = L.foot || 0, o = (m + PAD) * s, w = Math.ceil(L.W * s + 2 * o), h = Math.ceil((L.H + hd + ft) * s + 2 * o), oy = o + hd * s, P = [], r = m + .30, cor = [[L.W + m - r, -hd - m + r, -90], [L.W + m - r, L.H + ft + m - r, 0], [-m + r, L.H + ft + m - r, 90], [-m + r, -hd - m + r, 180]]; for (const [x, y, a] of cor) for (let i = 0; i <= 14; i++) { const t = (a + i * 90 / 14) * Math.PI / 180; P.push([x + Math.cos(t) * r, y + Math.sin(t) * r]); }
  const body = mk(w, h, true), g = body.g, im = got(uiUrl('caustic')); g.imageSmoothingQuality = 'high'; g.fillStyle = T.clear; g.globalAlpha = T.dark ? .86 : .34; g.fillRect(0, 0, w, h); g.globalAlpha = T.dark ? .16 : .26; if (im && L.m) { const S = 5.6 * s; for (let y = 0; y < h; y += S) for (let x = 0; x < w; x += S) g.drawImage(im, x, y - S * .1, S, S); } g.globalAlpha = 1;
  const mk1 = marks(L), MO = L.m ? MONTHS[L.m - 1] : '';
  if (hd) { const ink = T.dark ? '#eef2fb' : UI.ink, big = clamp((hd - 1) / .75, 0, 1), mid = oy - hd * s + (hd - .40) * s * .50; g.textBaseline = 'middle'; g.fillStyle = ink;
    if (mk1.month === 'head') press(g, MO.toUpperCase(), o + L.W * s / 2, mid + .02 * s, s * (.34 + .16 * big), 'center', T, .30);
    else if (!L.app) { const fs = s * (.42 + .14 * big); g.font = `500 ${fs}px Urbanist, sans-serif`; g.textAlign = 'center'; g.fillText(`${MO} ${L.y}`, o + L.W * s / 2, mid); }
    g.textAlign = 'center'; g.font = `600 ${s * (.172 + .014 * big)}px Urbanist, sans-serif`; ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].forEach((d, i) => { g.fillStyle = i ? ink : T.dark ? '#b9c8f4' : T.tone; g.globalAlpha = .78; const L3 = [...d], sp = s * .016; let q = L3.map(c => g.measureText(c).width + sp), t = q.reduce((a, b) => a + b, 0) - sp, X = o + (i + .5) * s - t / 2; g.textAlign = 'left'; L3.forEach((c, k) => { g.fillText(c, X, oy - (.235 + .03 * big) * s); X += q[k]; }); g.textAlign = 'center'; }); g.globalAlpha = 1; }
  if (ft) { const t = !L.app ? 'ODD PUZZLE' : mk1.month === 'foot' ? `${MO.toUpperCase()} ${L.y}` : mk1.year === 'foot' ? String(L.y) : 'ODD PUZZLE'; press(g, t, o + L.W * s / 2, oy + (L.H + ft * .54) * s, s * (t === 'ODD PUZZLE' ? .17 : .26), 'center', T, .42); }
  const face = acrylic(P, w, h, s, o, oy, T, body, { bevel: Math.min(.135, m * .60), gap: 0, inset: 1, wallA: T.dark ? .9 : .26, neutral: !T.dark, freq: 1.15, glint: true }); face.neutral = !T.dark; face.mean = hex(T.dark ? T.wallTint : T.glass || T.wallTint);
  const C = withWall(face, T, Math.max(2, Math.round(.10 * s * Math.min(1, m / M))), 0, s); C.o = o; C.oy = oy; C.glint = face.glint; C.poly = P; void o2; return C;
}
/** full board. Used by the calendar, by the previews and by every download, so they always match. */
export async function renderBoard(cal, L, s, photos, o = {}) {
  const T = THEMES[cal.theme]; L.y = cal.y; L.m = cal.m; await Promise.all([uiUrl('caustic'), uiUrl('rays'), ...(T.keys || []).map(k => charmUrl(cal.theme, k))].map(u => img(u).catch(() => { }))); await Promise.all(['500', '600'].map(v => document.fonts.load(v + ' 20px Urbanist', 'Jan0').catch(() => { })));
  const tray = renderTray(L, T, s), C = mk(tray.width, tray.height); Object.assign(C, { tray, o: tray.o, oy: tray.oy, parts: new Map(), T, s, tid: cal.theme, L }); let t0 = performance.now();
  if (o.glint) { C.glint = mk(tray.width, tray.height); C.glint.g.drawImage(tray.glint, 0, 0); }
  for (const pc of L.pieces) {
    const r = renderPiece(pc, cal.pieces[pc.day] || {}, L, T, cal.theme, s, photos, { ...o, back: pc.day && o.hidden?.(pc.day) }); C.parts.set(pc.day || 'x' + pc.j + pc.i, r); if (o.glint && r.glint) { C.glint.g.drawImage(r.glint, C.o + r.ox, C.oy + r.oy); r.glint = null; } r.field = null;
    if (performance.now() - t0 > 24) { o.tick?.(C.parts.size / L.pieces.length); await frame(); t0 = performance.now(); }
  }
  compose(C); return C;
}
/** sun from the upper left: one clear shadow, with the light that went through the acrylic lying inside it */
function fadeOut(C, e) { const g = C.g, w = C.width, h = C.height; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; for (const [x0, y0, x1, y1, X, Y, W, H] of [[0, 0, e, 0, 0, 0, e, h], [w, 0, w - e, 0, w - e, 0, e, h], [0, 0, 0, e, 0, 0, w, e], [0, h, 0, h - e, 0, h - e, w, e]]) { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(X, Y, W, H); } g.restore(); }
function sunShadow(sil, w, h, s, T, dx, dy, k) {
  const C = mk(w / 2, h / 2), g = C.g, rays = got(uiUrl('rays')), tone = c => { const n = mk(w / 2, h / 2); n.g.drawImage(sil, 0, 0, w / 2, h / 2); n.g.drawImage(sil, 0, 0, w / 2, h / 2); n.g.globalCompositeOperation = 'source-in'; n.g.fillStyle = c; n.g.fillRect(0, 0, w, h); return n; }, S = tone(`rgb(${hex(T.cast)})`); g.imageSmoothingQuality = 'high';
  const sharp = soft(S, w / 2, h / 2, Math.max(1.5, s * .018 * k)), wide = soft(S, w / 2, h / 2, Math.max(3, s * .06 * k)); g.globalAlpha = .78; g.drawImage(sharp, dx / 2, dy / 2, w / 2, h / 2); g.globalAlpha = .38; g.drawImage(wide, dx * .62, dy * .85, w / 2, h / 2); g.globalAlpha = 1;
  const L = mk(w / 2, h / 2); L.g.drawImage(soft(sil, w / 2, h / 2, Math.max(3, s * .07 * k)), dx / 2, dy / 2, w / 2, h / 2); L.g.globalCompositeOperation = 'source-in'; if (rays) { const q = 2.6 * s * k / 2, V = mk(w / 2, h / 2); for (let y = -q * .3; y < h / 2; y += q) for (let x = -q * .2; x < w / 2; x += q) V.g.drawImage(rays, x, y, q, q); L.g.drawImage(V, 0, 0); } g.globalAlpha = T.dark ? .30 : 1; g.drawImage(L, 0, 0); g.globalAlpha = 1; fadeOut(C, .10 * s); return C;
}
export function shadows(C) {
  const { T, s } = C, w = C.width, h = C.height, P = mk(w, h); for (const r of C.parts.values()) P.g.drawImage(r, C.o + r.ox, C.oy + r.oy);
  const slab = mk(w, h); tracePoly(slab.g, C.tray.poly, s, C.o, C.oy); slab.g.fillStyle = '#000'; slab.g.fill(); C.sun = sunShadow(slab, w, h, s, T, -.22 * s, .36 * s, 1.3); C.sun.g.save(); C.sun.g.globalCompositeOperation = 'destination-out'; C.sun.g.globalAlpha = T.dark ? .3 : .92; C.sun.g.drawImage(slab, 0, 0, w / 2, h / 2); C.sun.g.restore(); // sunlight reaches the wall through the clear case
  const n = mk(w / 2, h / 2); n.g.drawImage(P, 0, 0, w / 2, h / 2); n.g.globalCompositeOperation = 'source-atop'; n.g.fillStyle = `rgba(${hex(T.cast).map((v, i) => v * .55 + hex(T.shade)[i] * .30 | 0)},.85)`; n.g.fillRect(0, 0, w, h); const seam = mk(w / 2, h / 2); seam.g.drawImage(soft(n, w, h, Math.max(2, s * .028)), .022 * s, .034 * s, w / 2, h / 2); seam.g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 4; i++) seam.g.drawImage(P, 0, 0, w / 2, h / 2); C.sh = { near: seam };
}
export function compose(C, skip) {
  const { T, s } = C, g = C.g, w = C.width, h = C.height; if (!C.sh) shadows(C); g.clearRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.save(); g.globalAlpha = T.dark ? .85 : .78; g.drawImage(C.sun, 0, 0, w, h); g.restore();
  g.drawImage(C.tray, 0, 0); g.save(); g.globalAlpha = T.dark ? .9 : .62; tracePoly(g, C.tray.poly, s, C.o, C.oy); g.clip(); g.drawImage(C.sh.near, 0, 0, w, h); g.restore();
  for (const [k, r] of C.parts) if (k !== skip) g.drawImage(r, C.o + r.ox, C.oy + r.oy); if (C.L?.m) finish(g, C); return C;
}
/** charms clipped to the case, and the points of sun on its corners */
function finish(g, C) {
  const { T, s, tid, L, o, oy } = C, m = L.margin ?? M, hd = oy / s - o / s, ft = L.foot || 0, hang = (id, x, y, S, r) => { const im = got(charmUrl(tid, id)); if (!im) return; S *= s; g.save(); g.translate(o + x * s, oy + y * s); g.rotate(r); g.shadowColor = `rgba(${hex(T.cast).map(v => v * .72 | 0)},.60)`; g.shadowBlur = S * .035; g.shadowOffsetX = S * .06; g.shadowOffsetY = S * .07; g.drawImage(im, -S / 2, -S / 2, S, S); g.restore(); };
  const [k1, k2] = T.keys || []; if (k1) hd < .9 ? hang(k1, .16, -hd - .06, 1.14, .06) : hang(k1, .36, -hd + .08, 1.50, .06); if (k2) hang(k2, L.W - .40, L.H + ft + (ft ? -.20 : -.02), 1.26, -.05);
  const p = [[L.W + m - .10, -hd - m + .16, .34], [-m + .12, L.H * .52, .20], [L.W + m - .06, L.H * .60, .26], [.9, L.H + ft + m - .06, .30], [L.W * .55, -hd - m + .06, .22]]; for (const [x, y, S] of p) sparkle(g, o + x * s, oy + y * s, S * s, T.dark ? .8 : .95);
}
/** a single piece you can hold */
export function renderSolo(pc, p, L, T, tid, s, photos, o = {}) {
  const f = renderPiece(pc, p, L, T, tid, s, photos, { glint: true, bevel: .050, ...o, solo: true }), mg = o.margin ?? Math.round(.05 * s), C = withWall(f, T, Math.max(2, Math.round(.042 * s)), mg, s);
  C.cx = f.cx + mg; C.cy = f.cy + mg; { const g = C.g, A = L.A, q = [[.955, A * .955, .19, .95], [.045, A * .30, .13, .8], [.30, .035, .12, .7]]; for (const [x, y, S, a] of q) { const X = C.cx + x * s, Y = C.cy + y * s; if (X < C.width && Y < C.height && C.g.getImageData(X | 0, Y | 0, 1, 1).data[3] > 20) sparkle(g, X, Y, S * s, a); } }
  if (f.glint) { C.glint = mk(C.width, C.height); C.glint.g.drawImage(f.glint, mg, mg); } C.face = f; C.field = f.field; return C;
}
/** the piece's shadow on the table, stretched by low sun, with the light it lets through */
export function caustic(solo, T, w, h) {
  const C = mk(w, h), g = C.g, sc = w * .70 / solo.width, a = mk(w, h), rays = got(uiUrl('rays')); a.g.setTransform(1, 0, -1.05, 1, w * .24, 0); for (let i = 0; i < 3; i++) a.g.drawImage(solo, w * .10, h * .03, solo.width * sc, solo.height * sc * .36); a.g.setTransform(1, 0, 0, 1, 0, 0); a.g.globalCompositeOperation = 'source-in'; a.g.fillStyle = `rgb(${hex(T.cast)})`; a.g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = 'high'; g.globalAlpha = .86; g.drawImage(soft(a, w, h, w * .008), 0, 0, w, h); g.globalAlpha = .30; g.drawImage(soft(a, w, h, w * .035), 0, h * .02, w, h); g.globalAlpha = 1;
  const L = mk(w, h); L.g.drawImage(soft(a, w, h, w * .022), 0, 0, w, h); L.g.globalCompositeOperation = 'source-in'; if (rays) { const V = mk(w, h), q = V.g, S = w * .80; q.setTransform(1, -.10, -.55, .50, w * .10, 0); for (let y = -1; y < 4; y++) for (let x = -1; x < 4; x++) q.drawImage(rays, x * S, y * S + S * .15, S, S); L.g.drawImage(V, 0, 0); } g.globalAlpha = T.dark ? .42 : 1; g.drawImage(L, 0, 0); g.globalAlpha = T.dark ? 0 : .5; g.drawImage(L, 0, 0); g.globalAlpha = 1; fadeOut(C, w * .05); const r = rng(9); for (let i = 0; i < 2; i++) sparkle(g, w * (.30 + .45 * r()), h * (.12 + .28 * r()), w * (.05 + .05 * r()), .85, r()); return C;
}
/** the wall behind everything, in late sun: one for each collection, and a plain cream one for pictures */
export function daylight(T, w, h, plain) {
  const C = mk(Math.min(w, 1440), Math.min(w, 1440) * h / w), g = C.g, W = C.width, H = C.height, im = got(uiUrl(plain || !T ? 'room-plain' : 'room-' + T.id)); g.imageSmoothingQuality = 'high'; g.fillStyle = plain || !T ? '#f3eae3' : T.wall[0]; g.fillRect(0, 0, W, H); if (im) { const k = Math.max(W / im.naturalWidth, H / im.naturalHeight); g.drawImage(im, (W - im.naturalWidth * k) / 2, 0, im.naturalWidth * k, im.naturalHeight * k); } return C;
}

/** the rest of the still life on a lock screen: low sun across the wall and a few loose pieces from the same set, cropped by the edge of the picture */
export async function loose(g, tid, W, H, top, bottom) {
  const T = THEMES[tid], L = layout(2027, 1), ks = (T.loose || T.charms).slice(0, 2); await Promise.all([uiUrl('rays'), uiUrl('caustic'), ...ks.map(k => charmUrl(tid, k)), ...['water', 'haze2', 'pearl'].map(k => texUrl(tid, k))].map(u => img(u).catch(() => { })));
  const rays = got(uiUrl('rays')), V = mk(W / 2, H / 2), q = V.g, w = W / 2, h = H / 2; if (rays) { q.setTransform(1, -.22, .10, 1, 0, h * .06); const S = w * 1.15; for (let y = -1; y < 4; y++) for (let x = -1; x < 3; x++) q.drawImage(rays, x * S, y * S, S, S); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'destination-in'; const m = q.createLinearGradient(0, 0, w * .75, h); for (const [t, a] of [[0, .40], [.16, .16], [.30, .08], [.55, .22], [.80, .42], [1, .50]]) m.addColorStop(t, `rgba(0,0,0,${a})`); q.fillStyle = m; q.fillRect(0, 0, w, h); }
  const low = g.createLinearGradient(0, bottom - H * .03, 0, H); low.addColorStop(0, `rgba(${hex(T.cast)},0)`); low.addColorStop(1, `rgba(${hex(T.cast)},.34)`); g.fillStyle = low; g.fillRect(0, bottom - H * .03, W, H); g.save(); g.globalAlpha = T.dark ? .18 : .85; g.drawImage(V, 0, 0, W, H); g.restore();
  const lay = (im, x, y, S, r, k = 1) => { const z = S / im.width; g.save(); g.translate(x, y); g.rotate(r); g.shadowColor = `rgba(${hex(T.cast).map(v => v * .78 | 0)},.62)`; g.shadowBlur = W * .030 * k; g.shadowOffsetX = -W * .022 * k; g.shadowOffsetY = W * .034 * k; g.drawImage(im, -S / 2, -im.height * z / 2, S, im.height * z); g.restore(); };
  const piece = (day, p, s) => renderSolo(L.pieces.find(c => c.day === day), { charms: [], ...p }, L, T, tid, s, new Map(), { date: false }), s = W * .30;
  lay(piece(14, { tex: 'water', off: [.3, .4, 0] }, s), W * .985, H * .030, W * .40, .30); if (H - bottom > H * .07) { lay(piece(12, { tex: 'haze1', off: [.5, .5, 0] }, s), W * .045, H * .990, W * .40, -.34); const [a, b] = ks.map(k => got(charmUrl(tid, k))); if (a) lay(a, W * .845, H * .968, W * .115, .1, .35); if (b) lay(b, W * .715, H * .982, W * .110, -.2, .35); }
}
