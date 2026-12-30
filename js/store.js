/* Everything lives in this browser (IndexedDB). If it is blocked we keep working in memory and say so. */
const NAME = 'odd-puzzle', mem = { cals: new Map(), photos: new Map(), kv: new Map() }; let conn = null;
export const status = { persistent: true };
function openDb() {
  return conn ||= new Promise(ok => { try { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => ['cals', 'photos', 'kv'].forEach(s => r.result.createObjectStore(s)); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => { status.persistent = false; ok(null); }; } catch { status.persistent = false; ok(null); } });
}
async function tx(store, mode, fn, alt) {
  const d = await openDb(); if (!d) return alt();
  return new Promise((ok, no) => { const t = d.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error || new Error('저장 공간이 부족해요')); });
}
export const db = {
  get: (s, k) => tx(s, 'readonly', o => o.get(k), () => mem[s].get(k)),
  put: (s, k, v) => tx(s, 'readwrite', o => o.put(v, k), () => { mem[s].set(k, v); }),
  del: (s, k) => tx(s, 'readwrite', o => o.delete(k), () => { mem[s].delete(k); }),
  keys: s => tx(s, 'readonly', o => o.getAllKeys(), () => [...mem[s].keys()]),
  async wipe() { for (const s of ['cals', 'photos', 'kv']) await tx(s, 'readwrite', o => o.clear(), () => mem[s].clear()); }
};
/** ask the browser not to evict the data */
export const keep = () => navigator.storage?.persist?.().catch(() => { });
