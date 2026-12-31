import { knownBooks } from './readingFingerprints';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export type Book = {year:number; file:Blob; rotation:number; offset:number; fingerprint:string};
const storeName = 'books';
const listeners = new Set<()=>void>();
let years:number[] = [];
export const connectedYears = ()=>years;
export function watchBooks(change:()=>void) {
  listeners.add(change);
  return ()=>{listeners.delete(change);};
}

async function transaction<T>(mode:IDBTransactionMode, operation:(store:IDBObjectStore)=>IDBRequest<T>) {
  const db = await new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('daily-brief-study:reading-v1',1);
    req.onupgradeneeded=()=>req.result.createObjectStore(storeName,{keyPath:'year'});
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
  try {
    return await new Promise<T>((resolve,reject)=>{
      const tx=db.transaction(storeName,mode);
      const req=operation(tx.objectStore(storeName));
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=()=>reject(tx.error);
    });
  } finally {db.close();}
}

export async function listBooks() {
  const keys=await transaction('readonly',store=>store.getAllKeys());
  years=keys.map(Number).sort((a,b)=>b-a);
  listeners.forEach(change=>change());
}
export async function readBook(year:number):Promise<Book|undefined> {
  return transaction('readonly',store=>store.get(year));
}
export async function removeBook(year:number) {
  await transaction('readwrite',store=>store.delete(year));
  await listBooks();
}

export async function importBook(file:File) {
  if (file.size>250*1024*1024 || !file.name.toLowerCase().endsWith('.pdf')) throw new Error('250MB 이하의 본문 PDF를 선택해 주세요.');
  const data=await file.arrayBuffer();
  const hash=await crypto.subtle.digest('SHA-256',data);
  const fingerprint=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  let year=knownBooks[fingerprint];
  let offset=0;
  if (!year) {
    // Match the first and last printed questions, never the user-supplied filename alone.
    const pdfjs=await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc=workerUrl;
    const task=pdfjs.getDocument({data,isEvalSupported:false});
    task.onPassword=()=>{void task.destroy();};
    try {
      const doc=await task.promise;
      const text=async(n:number)=>{
        const page=await doc.getPage(n);
        const content=await page.getTextContent();
        return content.items.map(t=>'str' in t?t.str:'').join('').replace(/\s/g,'');
      };
      if (doc.numPages<222) throw new Error();
      const prefixes=['9006','20006','21007','22007','23007','24007','25007'];
      for (let n=1;n<=12;n++) {
        const line=await text(n);
        const index=prefixes.findIndex(p=>line.includes(p+'-0001'));
        if (index<0 || !/Exercise1|빈칸추론/i.test(line)) continue;
        const last=n+221;
        if (doc.numPages<last || !(await text(last)).includes(prefixes[index]+(index===6?'-0228':'-0236'))) continue;
        year=2020+index;
        offset=n-6;
        break;
      }
      if (!year) throw new Error();
    } catch {
      throw new Error('학년도와 문항을 확인할 수 없어요. 영어독해연습 본문 전체 PDF를 선택해 주세요.');
    } finally {await task.destroy();}
  }
  const rotation=knownBooks[fingerprint]===2024 ? -90 : 0;
  const book:Book={year,offset,rotation,fingerprint,file:file.slice(0,file.size,'application/pdf')};
  await transaction('readwrite',store=>store.put(book));
  await listBooks();
  return year;
}
