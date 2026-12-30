/* Wallpaper and image screen */
import { $, $$, el, frame, haptic, daysIn, pad } from './util.js';
import { S, busy, toast, modal } from './app.js';
import { todayOf, doneCount } from './state.js';
import { THEMES } from './themes.js';
import { KINDS, sizeOf, defaults, buildBoard, compose, toBlob } from './export.js';
import { loadFor } from './engine.js';
import { photos } from './photo.js';
const O = {}; let kind = 'lock', board = null, key = '', token = 0; const o = () => O[kind] ||= defaults(kind);
export function initSave() { $('#kinds').replaceChildren(...Object.entries(KINDS).map(([k, t]) => el('button', { role: 'tab', 'data-k': k, onclick: () => { kind = k; board = null; ui(); preview(); } }, t))); $('#save').onclick = make; }
export async function showSave(cal) { board = null; if (O.piece) O.piece.day = Math.min(O.piece.day, daysIn(cal.y, cal.m)); ui(); await loadFor(cal, photos); await document.fonts.load('600 20px Pretendard', '일월화수목금토').catch(() => { }); preview(); }
function ui() {
  const q = o(), cal = S.cal; $$('#kinds button').forEach(b => b.setAttribute('aria-selected', b.dataset.k === kind)); const tog = (k, t, a = true, b = false) => el('button', { 'aria-pressed': q[k] === a, onclick: () => { q[k] = q[k] === a ? b : a; ui(); preview(); } }, el('i'), t), sl = (k, t, lo, hi) => { const i = el('input', { type: 'range', min: lo, max: hi, value: q[k] * 100, 'aria-label': t, oninput: () => { q[k] = i.value / 100; i.style.setProperty('--p', (i.value - lo) / (hi - lo) * 100 + '%'); preview(); } }); i.value = q[k] * 100; i.style.setProperty('--p', (q[k] * 100 - lo) / (hi - lo) * 100 + '%'); return el('label', { class: 'sl' }, t, i); };
  const wall = kind === 'lock' || kind === 'home', day = kind === 'piece' && (() => { const n = daysIn(cal.y, cal.m), p = v => i.style.setProperty('--p', (v - 1) / (n - 1) * 100 + '%'), i = el('input', { type: 'range', min: 1, max: n, value: q.day, 'aria-label': '날짜', oninput: () => { q.day = +i.value; $('#pday').textContent = q.day + '일'; p(q.day); preview(); } }); i.value = q.day; p(q.day); return el('label', { class: 'sl' }, el('span', { id: 'pday' }, q.day + '일'), i); })();
  $('#opts').replaceChildren(...[wall && sl('y', '위치', 0, 100), wall && sl('size', '크기', 60, 100), day, el('div', { class: 'tog' }, wall && tog('ratio', '9:16', '16', '19.5'), !(kind === 'piece' && q.clear) && tog('bg', '크림', 'plain', 'theme'), kind === 'piece' && tog('clear', '투명 배경'), kind !== 'piece' && doneCount(cal) > 0 && tog('only', '기록한 날만', 'done', 'all'), tog('plans', '일정'), tog('logo', '로고'))].filter(Boolean));
}
async function preview() {
  const t = ++token, q = o(), cal = S.cal, [W, H] = sizeOf(kind, q.ratio), box = $('#prevfit'), k = Math.min(box.clientWidth / W, (box.clientHeight - 16) / H), w = W * k, h = H * k, ph = $('#phone'); ph.style.width = w + 'px'; ph.style.height = h + 'px'; ph.classList.toggle('flat', kind === 'month' || kind === 'piece'); ph.classList.toggle('dk', THEMES[cal.theme].dark && q.bg !== 'plain');
  const d = Math.min(2.5, S.dpr), pw = Math.round(w * d), phh = Math.round(h * d), nk = [cal.id, cal.updated, cal.theme, kind, q.size, q.ratio, q.day, q.only, q.plans, pw].join(); if (nk !== key || !board) { const b = await buildBoard(cal, q, pw, phh); if (t !== token) return; board = b; key = nk; }
  const C = await compose(cal, q, pw, phh, board); if (t !== token) return; const pv = $('#pv'); pv.width = pw; pv.height = phh; pv.getContext('2d').drawImage(C, 0, 0);
  const dd = todayOf(cal) || 1; $('#pv').parentNode.classList.toggle('chk', kind === 'piece' && q.clear); $('#over').innerHTML = kind === 'lock' ? `<div class="clk"><span>${cal.m}월 ${dd}일 ${'일월화수목금토'[new Date(cal.y, cal.m - 1, dd).getDay()]}요일</span><b style="font-size:${w * .235}px">9:41</b></div><div class="sys"><i></i><i></i></div>` : kind === 'home' ? '<div class="dk"><i></i><i></i><i></i><i></i></div>' : '';
}
async function make() {
  const q = { ...o() }, cal = S.cal, [W, H] = sizeOf(kind, q.ratio); await busy('고해상도로 그리는 중이에요'); let blob;
  try { await frame(); const b = await buildBoard(cal, q, W, H, k => busy(`고해상도로 그리는 중이에요 ${Math.round(k * 100)}%`)), C = await compose(cal, q, W, H, b); blob = await toBlob(C); C.width = b.width = 1; } catch { await busy(); toast('이미지를 만들지 못했어요. 다른 앱을 닫고 다시 해보세요.', 4200); return; }
  await busy(); haptic(12); const name = `odd-puzzle_${cal.y}-${pad(cal.m)}${kind === 'piece' ? '-' + pad(q.day) : ''}_${{ lock: 'lockscreen', home: 'homescreen', month: 'calendar', piece: 'piece' }[kind]}.png`, url = URL.createObjectURL(blob), file = new File([blob], name, { type: 'image/png' }); window.__last = { blob, name, W, H };
  const share = (() => { try { return navigator.canShare?.({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent); } catch { return false; } })(), dl = await Promise.race([window.claude?.use?.('downloads').catch(() => null) ?? null, new Promise(r => setTimeout(r, 1500, null))]);
  const down = async () => { if (dl) { try { await dl.save({ filename: name, data: blob }); toast('저장했어요'); } catch { toast('저장이 취소됐어요. 이미지를 길게 눌러도 저장돼요.', 4000); } return; } const a = el('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); toast('내려받기를 시작했어요'); };
  modal(el('h2', {}, '완성했어요'), el('p', {}, `${W}×${H} PNG예요. 이미지를 길게 눌러 사진에 저장할 수도 있어요.${q.plans ? '' : ' 일정과 일기는 담기지 않았어요.'}`), el('img', { class: 'result', src: url, alt: '완성된 이미지' }), share && !dl && el('button', { class: 'cta', onclick: () => navigator.share({ files: [file] }).catch(() => { }) }, '사진 앱에 저장하거나 공유하기'), el('button', { class: share && !dl ? 'link' : 'cta', onclick: down }, 'PNG 내려받기'));
}
