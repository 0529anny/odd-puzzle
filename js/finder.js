/* Finds the main face (people first, then cats) on the device. A small Haar detector, no AI service, no upload. */
let model;
/* cascades are flattened into typed arrays once, so a scan is only integer look-ups */
function flat(C) {
  const st = [], nodes = [], leaves = []; for (const [th, T] of C.s) { st.push(th, T.length); for (const [n, l] of T) { const base = nodes.length / 4, lb = leaves.length; for (let i = 0; i < n.length; i += 4) { const go = v => v > 0 ? base + v : -(lb - v) - 1; nodes.push(go(n[i]), go(n[i + 1]), n[i + 2], n[i + 3]); } leaves.push(...l); st.push(base); } }
  return { ...C, st: Float64Array.from(st), nd: Float64Array.from(nodes), lv: Float32Array.from(leaves), nf: C.f.length };
}
const load = () => model ||= fetch('assets/finder.json').then(r => r.json()).then(d => ({ face: flat(d.face), cat: flat(d.cat) })).catch(() => { model = null; return null; });
function scan(C, I, Q, W, H, min) {
  const out = [], N = W + 1, { st, nd, lv, nf, f: FF } = C, R = new Int32Array(nf * 12), P = new Float64Array(nf * 3), ns = st.length;
  for (let k = min / C.w; C.w * k <= W && C.h * k <= H; k *= 1.18) {
    const w = Math.round(C.w * k), h = Math.round(C.h * k), e = Math.round(k), area = (w - 2 * e) * (h - 2 * e), step = Math.max(1, Math.round(k * 1.25)); R.fill(0); P.fill(0);
    for (let q = 0; q < nf; q++) { const f = FF[q]; let a0 = 0, big = 1; for (let i = 0, j = 0; i < f.length; i += 5, j++) { const x = Math.round(f[i] * k), y = Math.round(f[i + 1] * k), a = Math.round(f[i + 2] * k), b = Math.round(f[i + 3] * k), o = q * 12 + j * 4; R[o] = y * N + x; R[o + 1] = y * N + x + a; R[o + 2] = (y + b) * N + x; R[o + 3] = (y + b) * N + x + a; P[q * 3 + j] = f[i + 4]; if (i) a0 += a * b * f[i + 4]; else big = a * b; } P[q * 3] = -a0 / big; }
    const r0 = e * N + e, r1 = e * N + w - e, r2 = (h - e) * N + e, r3 = (h - e) * N + w - e;
    for (let y = 0; y + h < H; y += step) for (let x = 0; x + w < W; x += step) {
      const o = y * N + x, m = I[o + r3] - I[o + r1] - I[o + r2] + I[o + r0], v = (Q[o + r3] - Q[o + r1] - Q[o + r2] + Q[o + r0]) * area - m * m; if (v <= 0) continue; const sd = Math.sqrt(v); let ok = true;
      for (let i = 0; i < ns;) { const th = st[i], n = st[i + 1]; i += 2; let s = 0; for (let t = 0; t < n; t++) { let c = st[i + t]; do { const b = c * 4, q = nd[b + 2], z = q * 12, p = q * 3; let u = (I[o + R[z + 3]] - I[o + R[z + 1]] - I[o + R[z + 2]] + I[o + R[z]]) * P[p] + (I[o + R[z + 7]] - I[o + R[z + 5]] - I[o + R[z + 6]] + I[o + R[z + 4]]) * P[p + 1]; if (P[p + 2]) u += (I[o + R[z + 11]] - I[o + R[z + 9]] - I[o + R[z + 10]] + I[o + R[z + 8]]) * P[p + 2]; c = u < nd[b + 3] * sd ? nd[b] : nd[b + 1]; } while (c >= 0); s += lv[-c - 1]; } if (s < th) { ok = false; break; } i += n; }
      if (ok) out.push([x, y, w, h]);
    }
  }
  return out;
}
function group(D) { const G = []; for (const d of D) { const g = G.find(g => Math.abs(g.x - d[0]) < d[2] * .3 && Math.abs(g.y - d[1]) < d[2] * .3 && g.w < d[2] * 1.5 && d[2] < g.w * 1.5); if (g) { const n = g.n++; g.x = (g.x * n + d[0]) / g.n; g.y = (g.y * n + d[1]) / g.n; g.w = (g.w * n + d[2]) / g.n; } else G.push({ x: d[0], y: d[1], w: d[2], n: 1 }); } return G.filter(g => g.n >= 3); }
/** → {x, y, s, kind} in fractions of the photo width/height (s = face width / photo width), or null */
export async function findFace(src) {
  const a = await look(src); if (a) return a;
  // a face that fills the whole picture is only recognisable with some room around it
  const p = .3, c = document.createElement('canvas'), k = 240 / Math.max(src.width, src.height), w = src.width * k, h = src.height * k; c.width = w * (1 + 2 * p); c.height = h * (1 + 2 * p); const g = c.getContext('2d'); g.fillStyle = '#888'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, w * p, h * p, w, h);
  const b = await look(c); if (!b) return null; const t = v => v * (1 + 2 * p) - p, x = t(b.x), y = t(b.y); return x > .1 && x < .9 && y > .1 && y < .9 ? { ...b, x, y, s: Math.min(1, b.s * (1 + 2 * p)) } : null;
}
async function look(src) {
  const C = await load(); if (!C) return null; const k = 176 / Math.max(src.width, src.height), W = Math.round(src.width * k), H = Math.round(src.height * k), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data, N = W + 1, I = new Float64Array(N * (H + 1)), Q = new Float64Array(N * (H + 1));
  for (let y = 0; y < H; y++) { let a = 0, b = 0; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, v = .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]; a += v; b += v * v; I[(y + 1) * N + x + 1] = I[y * N + x + 1] + a; Q[(y + 1) * N + x + 1] = Q[y * N + x + 1] + b; } }
  for (const kind of ['face', 'cat']) { const G = group(scan(C[kind], I, Q, W, H, 21)); if (!G.length) continue; const m = G.sort((a, b) => b.w * Math.sqrt(b.n) - a.w * Math.sqrt(a.n))[0]; return { x: (m.x + m.w / 2) / W, y: (m.y + m.w / 2) / H, s: m.w / W, kind, n: G.length }; } return null;
}
