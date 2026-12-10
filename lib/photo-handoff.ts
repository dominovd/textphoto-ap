/**
 * Hand a photo picked on one page (homepage hero) to a tool page.
 *
 * The File is stored in IndexedDB (sessionStorage is too small for a 10 MB
 * photo) and read once by the tool page, then deleted. Client-only.
 */

const DB = "textphoto";
const STORE = "handoff";
const KEY = "photo";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function savePhotoForTool(file: File): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(file, KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

/** Returns the waiting photo (or null) and removes it from storage. */
export async function takePhotoForTool(): Promise<File | null> {
  const db = await open();
  const file = await new Promise<File | null>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    const get = store.get(KEY);
    get.onsuccess = () => {
      store.delete(KEY);
      resolve((get.result as File | undefined) ?? null);
    };
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return file;
}
