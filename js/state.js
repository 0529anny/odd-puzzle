/* The two halves of a month, kept strictly apart:
   cal.pieces[day]  = how the piece LOOKS   { mode: 'base' | 'auto' | 'custom', lock, tex, color, photo, charms, text, adj, … }
   cal.records[day] = what happened that day { plan, anniv, diary, photo, phrase, at }
   Styling the whole month only ever writes cal.pieces. Nothing in this app deletes a record except the person typing in it. */
import { daysIn, calId } from './util.js';
export const VERSION = 2;
export const newCal = (y, m, theme, id) => ({ v: VERSION, id: id || calId(y, m), y, m, theme, seed: Math.random() * 1e9 | 0, pieces: {}, records: {}, photoIds: [], reveal: false, opened: {}, created: Date.now() });
export const rec = (c, d) => c.records[d] ||= {};
/** a day counts as recorded once something of that day was kept: a diary line, a photo or a phrase. A plan alone does not count. */
export const isDone = r => !!r && !!(r.diary?.trim() || r.photo || r.phrase?.trim());
export const hasPlan = r => !!r?.plan?.trim(), hasAnniv = r => !!r?.anniv?.trim();
export const doneCount = c => Object.values(c.records).filter(isDone).length;
const now = () => new Date();
export const isNow = c => c.id === 'sample' || (c.y === now().getFullYear() && c.m === now().getMonth() + 1);
export const todayOf = c => isNow(c) ? Math.min(now().getDate(), daysIn(c.y, c.m)) : 0;
export const isFuture = (c, d) => c.id === 'sample' ? d > todayOf(c) : new Date(c.y, c.m - 1, d) > now();
export const isPast = c => !isNow(c) && new Date(c.y, c.m, 0) < now();
export const hidden = (c, d) => !!c.reveal && !c.opened[d];
/** every state a piece can be in, as separate facts */
export const status = (c, d) => { const p = c.pieces[d], r = c.records[d]; return { today: todayOf(c) === d, design: p?.mode || 'base', locked: !!p?.lock, done: isDone(r), plan: hasPlan(r), anniv: hasAnniv(r) }; };
/** calendars made with the first version open as they were; notes move into records */
export function migrate(c) {
  if (!c || c.v >= VERSION) return c; c.records ||= {}; c.photoIds ||= []; c.opened ||= {};
  for (const [d, p] of Object.entries(c.pieces || {})) {
    const n = p.note; if (n && (n.plan || n.diary || n.anniv)) c.records[d] = { ...n, at: c.updated || Date.now(), ...c.records[d] }; delete p.note;
    p.mode = p.touched ? 'custom' : 'auto'; p.lock = !!p.touched; delete p.touched; p.adj ||= {}; p.charms ||= []; if (p.photo) p.photo.style ||= 'full'; if (p.text && !p.lock) p.text = null; // the old automatic handwriting is retired; words people typed stay
  }
  c.v = VERSION; return c;
}
