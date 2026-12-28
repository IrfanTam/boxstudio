// Daftar proyek yang tersimpan otomatis di komputer ini.
const open = () => new Promise((ok, fail) => {
  const q = indexedDB.open('boxstudio', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('kv');
  q.onsuccess = () => ok(q.result);
  q.onerror = () => fail(q.error);
});
let cache = null;
export async function list() {
  if (cache) return cache;
  try {
    const db = await open();
    const get = key => new Promise(ok => { const q = db.transaction('kv').objectStore('kv').get(key); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); });
    cache = (await get('projects')) ?? [];
    const old = await get('autosave'); // simpanan versi sebelumnya
    if (!cache.length && old) cache = [{ id: 'lama', updated: Date.now(), data: old }];
  } catch { cache = []; }
  return cache;
}
async function write() {
  try { (await open()).transaction('kv', 'readwrite').objectStore('kv').put(cache, 'projects'); } catch { /* penyimpanan tidak tersedia */ }
}
export async function save(id, data) {
  await list();
  cache = [{ id, updated: Date.now(), data }, ...cache.filter(p => p.id !== id)].slice(0, 60);
  await write();
}
/** Ganti satu proyek dengan beberapa proyek pada urutan dan waktu yang sama. */
export async function replace(id, entries) {
  await list();
  cache = cache.flatMap(p => (p.id === id ? entries.map(e => ({ ...e, updated: p.updated })) : [p]));
  await write();
}
export async function remove(id) {
  await list();
  cache = cache.filter(p => p.id !== id);
  await write();
}
