import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight, ClipboardList, Download, FolderOpen, GraduationCap, Pencil, Plus, Trash2, X } from 'lucide-react';
import { academicDates, blank, campus, dateKey, schedule, schoolSources, schoolStore, todayKey, type DayEvent, type Entry, type Kind } from '../lib/school';
import { useAppStore } from '../lib/storeContext';
import { schoolTabs, type SchoolTab } from './CategoryTabs';
import '../styles/school.css';

const labels = { calendar:'일정', assignments:'과제', lectures:'강의공지', files:'파일' };
const shortDate = (date: string) => date.slice(5).replace('-', '.');
const days = ['일','월','화','수','목','금','토'];
const sourceLink = (url:string, title:string) => <a className="sc-link" href={url} target="_blank" rel="noreferrer">{title}<ArrowUpRight size={16}/></a>;
const Add = ({onClick, name}:{onClick:()=>void; name:string}) =>
  <button className="sc-add" onClick={onClick}><Plus size={17}/>{name} 추가</button>;

type Props = { entries:Entry[]; edit:(item:Entry)=>void; save:(item:Entry, remove?:boolean)=>Promise<void> };

function Calendar({entries,edit}:Props) {
  const today = todayKey();
  const [month, setMonth] = useState(today.slice(0,7));
  const [selected,setSelected] = useState('');
  const [year,m] = month.split('-').map(Number);
  const first = new Date(year,m-1,1);
  const last = new Date(year,m,0);
  const entriesByMonth = entries.filter(e=>e.kind === 'calendar' || (e.kind === 'assignments' && !e.done))
    .map(entry=>({title:entry.title,date:entry.date,end:entry.date,entry}));
  const events: DayEvent[] = [...academicDates,...entriesByMonth]
    .filter(e=>e.date <= dateKey(last) && e.end >= dateKey(first))
    .sort((a,b)=>a.date.localeCompare(b.date));
  const on = (day:string) => events.filter(e=>e.date<=day && e.end>=day);
  const list = selected ? on(selected) : events;
  function move(offset:number) {
    setSelected('');
    setMonth(dateKey(new Date(year,m-1+offset,1)).slice(0,7));
  }
  return <div className="sc-month">
    <section className="sc-paper">
      <div className="sc-line sc-calendar-head">
        <h1>{year}년 {m}월</h1>
        <div className="sc-controls">
          <button onClick={()=>{setMonth(today.slice(0,7));setSelected(today);}}>오늘</button>
          <button aria-label="이전 달" onClick={()=>move(-1)}><ChevronLeft size={21}/></button>
          <button aria-label="다음 달" onClick={()=>move(1)}><ChevronRight size={21}/></button>
        </div>
      </div>
      <div className="sc-grid">
        {days.map(day=><strong key={day}>{day}</strong>)}
        {Array.from({length:first.getDay()},(_,i)=><span key={'pad'+i}/>)}
        {Array.from({length:last.getDate()},(_,i)=>{
          const day=dateKey(new Date(year,m-1,i+1));
          const items=on(day);
          const kinds=[...new Set(items.map(e=>e.entry?.kind ?? 'cnu'))];
          const firstItem=items.find(e=>e.entry) ?? items.find(e=>e.date===day);
          return <button key={day} aria-label={day+' 일정 '+items.length+'건'} aria-pressed={day===selected}
            aria-current={day===today ? 'date' : undefined} onClick={()=>setSelected(day===selected?'':day)}>
            <b>{i+1}</b>
            <span className="sc-dots">{kinds.map(k=><i key={k} data-kind={k}/>)}</span>
            {firstItem && <small>{firstItem.title}</small>}
          </button>;
        })}
      </div>
      <div className="sc-key"><span><i data-kind="cnu"/>학사일정</span><span><i data-kind="calendar"/>내 일정</span><span><i data-kind="assignments"/>과제</span></div>
    </section>
    <section className="sc-paper sc-agenda">
      <div className="sc-line"><h2>{selected ? m+'월 '+Number(selected.slice(-2))+'일' : '이달의 일정'}</h2>
        <Add name="일정" onClick={()=>edit(blank('calendar',selected || (month===today.slice(0,7)?today:dateKey(first))))}/></div>
      {selected && <button className="sc-back" onClick={()=>setSelected('')}>이달 전체 보기</button>}
      <ul>{list.map(e=>{
        const kind=e.entry?.kind;
        const content=<><span><i data-kind={kind ?? 'cnu'}/>{shortDate(e.date)}{e.end!==e.date && ' – '+shortDate(e.end)}
          {kind && ' · '+labels[kind]}{e.entry?.course && ' · '+e.entry.course}</span><strong>{e.title}</strong></>;
        return <li key={e.entry?.id ?? e.date+e.end+e.title}>{e.entry
          ? <button onClick={()=>edit(e.entry!)}>{content}</button>
          : <a href={schedule+'&year='+year+'&month='+month.slice(5)} target="_blank" rel="noreferrer">{content}</a>}</li>;
      })}</ul>
      {!list.length && <p className="sc-empty">등록된 일정이 없어요.</p>}
      {!(year in schoolSources) && <p className="sc-hint">이 연도의 학사일정은 학교 홈페이지에서 확인해 주세요.</p>}
    </section>
  </div>;
}

function Notices({scholarships}:{scholarships:boolean}) {
  const [filter,setFilter] = useState('전체');
  const [search,setSearch] = useState('');
  const {news,academic,scholarships:grants}=schoolSources;
  const categories = scholarships ? [['장학',grants] as const] : [['새소식',news] as const,['학사정보',academic] as const];
  const items = categories.flatMap(([name,source])=>source.items.map(item=>({...item,name})))
    .filter(item=>(filter==='전체'||item.name===filter) && item.title.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a,b)=>b.date.localeCompare(a.date));
  return <section className="sc-paper">
    <div className="sc-line"><h1>{scholarships?'장학금':'학교전체공지'}</h1>
      <input type="search" aria-label="공지 검색" placeholder="공지 검색" value={search} onChange={e=>setSearch(e.target.value)}/></div>
    {!scholarships && <div className="sc-chips">{['전체','새소식','학사정보'].map(t=>
      <button key={t} aria-pressed={filter===t} onClick={()=>setFilter(t)}>{t}</button>)}</div>}
    <ul className="sc-notices">{items.map(item=><li key={item.url}>
      <a target="_blank" rel="noreferrer" href={item.url}><span>{item.name}</span><strong>{item.title}</strong>
        <time dateTime={item.date}>{item.date.replaceAll('-','.')}</time><ArrowUpRight size={17}/></a>
    </li>)}</ul>
    {!items.length && <p className="sc-empty">검색 결과가 없어요.</p>}
    <div className="sc-sources">{categories.map(([name,source])=><span key={name}>{sourceLink(source.url,name+' 전체 보기')}</span>)}</div>
  </section>;
}

function download(file:File) {
  const link=document.createElement('a');
  link.href=URL.createObjectURL(file);
  link.download=file.name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}

type PrivateTab = Exclude<Kind,'calendar'>;
function Records({kind,entries,edit,save}:Props & {kind:PrivateTab}){
  const [course,setCourse]=useState('');
  const records=entries.filter(e=>e.kind===kind);
  const courses=[...new Set(records.map(e=>e.course).filter(Boolean))].sort();
  const active=courses.includes(course)?course:'';
  const visible=records.filter(e=>!active||e.course===active).sort((a,b)=>kind==='assignments'
    ? Number(!!a.done)-Number(!!b.done)||a.date.localeCompare(b.date) : b.date.localeCompare(a.date));
  const Icon={assignments:ClipboardList,lectures:BookOpen,files:FolderOpen}[kind];
  return <section className="sc-paper">
    <div className="sc-line"><h1>{schoolTabs.find(t=>t.id===kind)?.name}</h1>
      <Add name={labels[kind]} onClick={()=>edit({...blank(kind),course:active})}/></div>
    {courses.length>0 && <div className="sc-chips">{['',...courses].map(c=>
      <button key={c} aria-pressed={c===active} onClick={()=>setCourse(c)}>{c||'전체 과목'}</button>)}</div>}
    {!visible.length && <div className="sc-empty"><Icon size={36}/><h2>{{assignments:'과제를 등록하면 마감일이 캘린더에 표시돼요.',lectures:'사이버캠퍼스에서 확인한 공지를 과목별로 기록하세요.',files:'강의 자료를 과목별로 모아두세요.'}[kind]}</h2>
      {kind==='files' && <p>이 브라우저의 사이트 데이터를 지우면 저장한 파일도 사라져요.</p>}</div>}
    <ul>{visible.map(e=><li key={e.id} className="sc-record">
      {kind==='assignments' && <button className="sc-check" aria-label={e.title+' 완료'} aria-pressed={!!e.done} onClick={()=>save({...e,done:!e.done})}><Check size={18}/></button>}
      <button className="sc-body" onClick={()=>edit(e)}><small>{[e.course,e.done?'완료':kind==='assignments'?'마감':'',e.date.replaceAll('-','.')].filter(Boolean).join(' · ')}</small>
        <strong className={e.done?'sc-done':''}>{e.title}</strong>{e.note && <span>{e.note}</span>}</button>
      {e.file && <button aria-label={e.title+' 다운로드'} onClick={()=>download(e.file!)}><Download size={19}/></button>}
      <button aria-label={e.title+' 수정'} onClick={()=>edit(e)}><Pencil size={17}/></button>
    </li>)}</ul>
  </section>;
}

function Editor({initial,exists,close,save}:{initial:Entry;exists:boolean;close:()=>void;save:Props['save']}) {
  const [item,set]=useState(initial);
  const ref=useRef<HTMLDialogElement>(null);
  const file=item.kind==='files';
  useEffect(()=>{ref.current?.showModal()},[]);
  return <dialog className="sc-editor" data-no-swipe ref={ref} onClose={close} aria-labelledby="sc-editor-title">
    <form onSubmit={e=>{e.preventDefault();if(item.title.trim())void save({...item,title:item.title.trim(),course:item.course.trim()})}}>
      <div className="sc-line"><h2 id="sc-editor-title">{labels[item.kind]} {exists?'수정':'추가'}</h2>
        <button type="button" aria-label="닫기" onClick={close}><X size={21}/></button></div>
      {file && !exists && <label>파일<input required type="file" onChange={e=>{const f=e.target.files?.[0];set({...item,title:f?.name??'',file:f})}}/></label>}
      {(!file || exists) && <label>제목<input required pattern=".*\S.*" maxLength={140} value={item.title} onChange={e=>set({...item,title:e.target.value})}/></label>}
      {item.kind!=='calendar' && <label>과목<input maxLength={50} value={item.course} placeholder="과목명" onChange={e=>set({...item,course:e.target.value})}/></label>}
      {!file && <label>{item.kind==='assignments'?'마감일':'날짜'}<input type="date" min="1900-01-01" max="9999-12-31" required value={item.date} onChange={e=>set({...item,date:e.target.value})}/></label>}
      <label>메모<textarea rows={3} value={item.note} onChange={e=>set({...item,note:e.target.value})}/></label>
      <div className="sc-line">{exists && <button type="button" className="sc-delete" onClick={()=>{if(confirm('이 항목을 삭제할까요?'))void save(item,true)}}><Trash2 size={17}/>삭제</button>}
        <button className="sc-add" type="submit">저장</button></div>
    </form>
  </dialog>;
}

export default function SchoolView({tab}:{tab:SchoolTab}) {
  const [entries,setEntries]=useState<Entry[]>([]);
  const [draft,edit]=useState<Entry|null>(null);
  const {notify}=useAppStore();
  useEffect(()=>{
    let live=true;
    schoolStore('read').then(list=>{if(live)setEntries(list)}).catch(()=>notify('브라우저 저장소를 열 수 없어요.'));
    return ()=>{live=false};
  },[notify]);
  useEffect(()=>edit(null),[tab]);
  async function save(item:Entry,remove=false) {
    try {
      setEntries(await schoolStore(remove?'delete':'save',item));
      edit(null);
      notify(remove?'삭제했어요.':'저장했어요.');
    } catch {notify('저장하지 못했어요. 브라우저의 저장 공간과 권한을 확인해 주세요.')}
  }
  const props={entries,edit,save};
  return <section className="school panel-enter">
    <div className="sc-line sc-banner"><span><GraduationCap size={22}/>충남대학교</span>
      {tab==='calendar'?sourceLink(schedule,'학사일정'):tab==='lectures'||tab==='assignments'?sourceLink(campus,'사이버캠퍼스'):
        tab==='files'? <small>브라우저 저장소</small> : <small>백마광장</small>}</div>
    {tab==='calendar'?<Calendar {...props}/>:tab==='notices'||tab==='scholarships'?<Notices key={tab} scholarships={tab==='scholarships'}/>:
      <Records key={tab} {...props} kind={tab}/>}
    {draft && <Editor initial={draft} exists={entries.some(e=>e.id===draft.id)} close={()=>edit(null)} save={save}/>}
  </section>;
}
