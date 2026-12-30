import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, CalendarDays, ChevronRight, X } from 'lucide-react';
import { scholarships, schoolSources, type Scholarship } from '../lib/school';
import { closesAt } from '../lib/scholarships.js';

const displayDate = (date:string) => date.replaceAll('-','.').replace('T',' ');
const koreanDay = (now:number) => new Date(now).toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'});

function status(item:Scholarship, today:string) {
  if (!item.deadline) return '기한 확인';
  if (item.start && item.start.slice(0,10)>today) return '접수 예정';
  const days = (Date.parse(item.deadline.slice(0,10))-Date.parse(today))/86400000;
  return days===0 ? '오늘 마감' : 'D-'+days;
}

function Details({item,close}:{item:Scholarship;close:()=>void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(()=>{dialog.current?.showModal()},[]);
  return <dialog ref={dialog} className="sc-grant" data-no-swipe aria-labelledby="grant-title"
    onClose={close} onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close()}}>
    <div className="sc-grant-inner">
      <div className="sc-line">
        <span>충남대학교 · 장학금</span>
        <button type="button" aria-label="닫기" onClick={()=>dialog.current?.close()}><X size={21}/></button>
      </div>
      <div className="sc-grant-content">
        <h2 id="grant-title">{item.title}</h2>
        <div className="sc-window">
          <strong><CalendarDays size={17}/>신청 기한</strong>
          {item.deadline ? <p>
            {item.start && <><time dateTime={item.start}>{displayDate(item.start)}</time> ~ </>}
            <time dateTime={item.deadline}>{displayDate(item.deadline)}</time>{!item.start && '까지'}
          </p> : !item.deadlineNote && <p>공고 원문과 첨부파일에서 기한을 확인하세요.</p>}
          {item.deadlineNote && <p className="sc-window-note">{item.deadlineNote}</p>}
        </div>
        <dl>
          <dt>지원 자격</dt>
          <dd>{item.eligibility || '공고 원문과 첨부파일에서 자격 요건을 확인하세요.'}</dd>
          {item.benefit && <><dt>지원 내용</dt><dd>{item.benefit}</dd></>}
          {item.method && <><dt>신청 방법</dt><dd>{item.method}</dd></>}
          {item.note && <><dt>유의 사항</dt><dd>{item.note}</dd></>}
        </dl>
      </div>
      <div className="sc-grant-footer">
        <a className="sc-add" href={item.url} target="_blank" rel="noopener noreferrer">
          충남대 공고 원문 보기<ArrowUpRight size={18} aria-label="새 탭"/>
        </a>
      </div>
    </div>
  </dialog>;
}

export default function Scholarships() {
  const [search,setSearch] = useState('');
  const [selected,select] = useState('');
  const [now,setNow] = useState(Date.now);
  const today = koreanDay(now);
  const available = scholarships.filter(s=>closesAt(s.deadline)>now)
    .sort((a,b)=>closesAt(a.deadline)-closesAt(b.deadline) || b.date.localeCompare(a.date));
  const query = search.trim().toLowerCase();
  const items = available.filter(s=>s.title.toLowerCase().includes(query));
  const current = available.find(s=>s.url===selected);

  // Also refresh a tab left open past midnight or an exact application cutoff.
  const next = Math.min(closesAt(today), ...available.map(s=>closesAt(s.deadline)));
  useEffect(()=>{
    const refresh = ()=>setNow(Date.now());
    const timer = window.setTimeout(refresh, Math.max(0,next-Date.now()));
    document.addEventListener('visibilitychange',refresh);
    return ()=>{
      clearTimeout(timer);
      document.removeEventListener('visibilitychange',refresh);
    };
  },[next]);

  return <section className="sc-paper">
    <div className="sc-line">
      <h1>장학금 <small aria-live="polite">{items.length}건</small></h1>
      <input type="search" aria-label="장학금 검색" placeholder="장학금 검색" value={search} onChange={e=>setSearch(e.target.value)}/>
    </div>
    <p className="sc-hint">신청 마감일순 · 한국 시간 기준</p>
    <ul className="sc-notices sc-grants">{items.map(item=><li key={item.url}>
      <button type="button" aria-haspopup="dialog" onClick={()=>select(item.url)}>
        <span data-upcoming={!!item.start && item.start.slice(0,10)>today}>{status(item,today)}</span>
        <strong>{item.title}</strong>
        {item.deadline && <time dateTime={item.deadline}>{displayDate(item.deadline)} 마감</time>}
        <ChevronRight size={18} aria-hidden/>
      </button>
    </li>)}</ul>
    {!items.length && <div className="sc-empty">
      {query ? '검색 결과가 없어요.' : <>현재 표시할 장학금이 없어요.
        <a className="sc-link" target="_blank" rel="noreferrer" href={schoolSources.scholarships.url}>충남대 장학게시판 보기<ArrowUpRight size={16}/></a>
      </>}
    </div>}
    {current && <Details item={current} close={()=>select('')}/>}
  </section>;
}
