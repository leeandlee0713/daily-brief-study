import { useEffect, useState, useSyncExternalStore } from 'react';
import { FilePlus2 } from 'lucide-react';
import { connectedYears, importBook, listBooks, removeBook, watchBooks } from '../lib/readingBooks';

export function useBooks() {
  const years=useSyncExternalStore(watchBooks,connectedYears);
  useEffect(()=>{listBooks().catch(()=>{});},[]);
  return years;
}

export function AddBooks() {
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  async function add(files:File[]) {
    if (!files.length) return;
    setBusy(true);
    const added:number[]=[];
    const errors:string[]=[];
    for (const file of files) {
      setMessage('PDF 확인 중 · '+(added.length+errors.length+1)+' / '+files.length);
      try {added.push(await importBook(file));}
      catch (e) {errors.push(file.name+' · '+(e instanceof Error?e.message:'저장 공간을 확인해 주세요.'));}
    }
    setMessage([...(added.length?[added.length+'권 연결 완료']:[]),...errors].join(' / '));
    setBusy(false);
  }
  return <div className="add-books">
    <label><FilePlus2 size={16}/>PDF 연결
      <input aria-label="영어독해연습 PDF 연결" type="file" accept=".pdf,application/pdf" multiple disabled={busy}
        onChange={e=>{const files=Array.from(e.target.files??[]); e.target.value='';void add(files);}}/>
    </label>
    {message && <small role="status">{message}</small>}
  </div>;
}

export function ReadingLibrary({group}:{group:string}) {
  const years=useBooks();
  const year=Number(group.slice(0,4));
  const [error,setError]=useState(false);
  const status=year ? (years.includes(year)?year+'학년도 전권 연결됨':'종이책 채점 · 미리보기 원문 제공')
    : '전체 7권 중 '+years.length+'권 연결됨';
  return <div className="reading-library">
    <div>
      <strong>{status}</strong>
      <details>
        <summary>이 브라우저의 교재 관리</summary>
        <p>본문 PDF를 여러 권 선택할 수 있어요. 원본은 이 브라우저에만 저장돼요. 사이트 데이터를 지우면 다시 연결해 주세요.</p>
        {Array.from({length:7},(_,i)=>2026-i).map(y=><div key={y}>
          <span>{y}학년도 · {y===2026?228:236}문항</span>
          {years.includes(y) ? <button onClick={async()=>{
            if (!confirm(y+'학년도 PDF 연결을 해제할까요? PC의 원본과 풀이 기록은 유지돼요.')) return;
            try {await removeBook(y);} catch {setError(true);}
          }}>연결 해제</button> : <span>종이책</span>}
        </div>)}
        {error && <p role="alert">교재 연결을 해제하지 못했어요.</p>}
      </details>
    </div>
    <AddBooks/>
  </div>;
}
