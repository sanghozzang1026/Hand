// LIFE OS · IndexedDB wrapper for binary data (files, journal photos, place photos, canvas notebooks, avatars)
const DB_NAME = 'lifeos-db';
const DB_VER = 1;
export const STORES = ['files', 'journal', 'places', 'drawings', 'avatars'];

let dbp = null;
function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB를 사용할 수 없습니다.'));
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      STORES.forEach(s => { if (!db.objectStoreNames.contains(s)) db.createObjectStore(s); });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}
async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const os = t.objectStore(store);
    const req = fn(os);
    t.oncomplete = () => resolve(req ? req.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}
export const idbPut = (store, key, value) => tx(store, 'readwrite', os => os.put(value, key));
export const idbGet = (store, key) => tx(store, 'readonly', os => os.get(key));
export const idbDel = (store, key) => tx(store, 'readwrite', os => os.delete(key));
export const idbKeys = (store) => tx(store, 'readonly', os => os.getAllKeys());
export const idbClear = (store) => tx(store, 'readwrite', os => os.clear());
export const idbEntries = (store) => tx(store, 'readonly', os => os.getAll());
export async function idbClearAll() { for (const s of STORES) { try { await idbClear(s); } catch (e) { /* ignore */ } } }
