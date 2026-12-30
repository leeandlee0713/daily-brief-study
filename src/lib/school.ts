import feed from '../data/cnu.json';
import { reviewedGrant, type GrantDetails } from './scholarships.js';

export type Kind = 'calendar' | 'assignments' | 'lectures' | 'files';
export type Entry = {
  id: string; kind: Kind; date: string; title: string; course: string; note: string;
  done?: boolean; file?: File;
};
export type DayEvent = { title: string; date: string; end: string; entry?: Entry };
export const schoolSources = feed;
export type Scholarship = GrantDetails & { title:string; date:string; url:string };
export const scholarships: Scholarship[] = feed.scholarships.items.map((item: Scholarship) => ({
  ...item, ...reviewedGrant(item.url),
}));
export const campus = 'https://e-learn.cnu.ac.kr/';
export const schedule = 'https://plus.cnu.ac.kr/_prog/academic_calendar/?site_dvs_cd=kr&menu_dvs_cd=05020101';

export const academicDates = [...new Map(Object.entries(feed)
  .filter(([key]) => /^\d{4}$/.test(key))
  .map(([,source]) => source.items).flat()
  .filter((e): e is DayEvent => 'end' in e)
  .map(e => [e.date + e.end + e.title, e])).values()];

export function dateKey(d: Date) {
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
export const todayKey = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
export function blank(kind: Kind, date = todayKey()): Entry {
  return { id: crypto.randomUUID(), kind, date, title:'', course:'', note:'' };
}

// School records and file blobs never enter the published bundle or remote storage.
export async function schoolStore(action: 'read' | 'save' | 'delete', entry?: Entry): Promise<Entry[]> {
  const db = await new Promise<IDBDatabase>((resolve,reject) => {
    const open = indexedDB.open('daily-brief-study:school',1);
    open.onupgradeneeded = () => open.result.createObjectStore('items', {keyPath:'id'});
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise<Entry[]>((resolve,reject) => {
      const tx = db.transaction('items',action === 'read' ? 'readonly' : 'readwrite');
      const store = tx.objectStore('items');
      if (action === 'save' && entry) store.put(entry);
      if (action === 'delete' && entry) store.delete(entry.id);
      const all = store.getAll();
      tx.oncomplete = () => resolve(all.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
