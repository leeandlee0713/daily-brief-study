// Optional read-only connection to one JSON file chosen by the user. Only its
// handle and the version last reviewed are persisted, never the raw file text.
export type LinkedFile = { handle: FileSystemFileHandle; last: number };
type Picker = (options: unknown) => Promise<FileSystemFileHandle[]>;
export const picker = (window as Window & { showOpenFilePicker?: Picker }).showOpenFilePicker?.bind(window);
export async function linkFile(update?: LinkedFile | null): Promise<LinkedFile | undefined> {
  if (!picker) return;
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open('daily-brief-study:planner-file', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('links');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('links', update === undefined ? 'readonly' : 'readwrite');
      const store = tx.objectStore('links');
      if (update === null) store.delete('input');
      else if (update) store.put(update, 'input');
      const entry = store.get('input');
      tx.oncomplete = () => resolve(entry.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function checkLink() {
  const link = await linkFile();
  if (!link) return;
  try {
    const file = await link.handle.getFile();
    return { link, updated: link.last !== file.lastModified, blocked: false };
  } catch {
    return { link, updated: false, blocked: true };
  }
}
