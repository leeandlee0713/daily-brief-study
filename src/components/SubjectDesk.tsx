import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Bookmark, Brain, Check, ChevronRight, Search, Plus } from 'lucide-react';
import type { StudyTopic, StudyQuestion, SubjectManifest } from '../types/app';
import { useAppStore } from '../lib/storeContext';
import { makeStudyKey } from '../lib/srs';
import { resolveAssetUrl, wordPractice } from '../lib/dataLoader';
import { ReadingDesk, WordBook } from './PersonalStudy';

const levels = ['전체 단계','기초','핵심','심화','응용'];
const perPage = 10;
const today = new Intl.DateTimeFormat('ko-KR',{dateStyle:'full',timeZone:'Asia/Seoul'});

interface DeskProps {
  subject: SubjectManifest;
  topics: StudyTopic[];
  questions: StudyQuestion[];
  selected: StudyTopic | null;
  detail: ReactNode;
  navigate: (path:string)=>void;
  start: (section:string, list:StudyQuestion[])=>void;
}

export function SubjectDesk({ subject, topics, questions, selected, detail, navigate, start }: DeskProps) {
  const {snap, toggleCompleted,toggleBookmark,addCardToSrs} = useAppStore();
  const [practice,setPractice] = useState(false);
  const [section,setSection] = useState(subject.sections[0]);
  const [group,setGroup] = useState('');
  const [level,setLevel] = useState(0);
  const [search,setSearch] = useState('');
  const [saved,setSaved] = useState(false);
  const [page,setPage] = useState(1);
  const [size,setSize] = useState(10);
  const [expanded,setExpanded] = useState('');
  const head = useRef<HTMLDivElement>(null);
  const filters = useRef<HTMLDivElement>(null);
  const cards = useMemo(() => topics.filter(t => t.section === section),[section,topics]);
  const words = useMemo(() => wordPractice(topics), [topics]);
  const bank = useMemo(() => [...questions,...words], [questions,words]);
  const questionList = bank.filter(q => q.section === section);
  const learningSections = subject.sections.filter(s => s !== '토익 RC');
  const quizSections = subject.sections.filter(s => bank.some(q => q.section===s));
  const sections = practice ? quizSections : learningSections;
  const isReading = section === '기사·글 읽기' || section === '기사 읽기';
  const timeline = cards[0]?.kind === 'timeline';
  const groups = Array.from(new Set((practice?questionList:cards).map(t=>t.group).filter((g):g is string => Boolean(g))));
  const completed = useMemo(()=>new Set(snap.state.completed),[snap.state.completed]);
  const bookmarks = useMemo(()=>new Set(snap.state.bookmarks),[snap.state.bookmarks]);
  const key = (t:StudyTopic) => makeStudyKey('card',t.subject,t.id);
  const done = topics.filter(t => completed.has(key(t))).length;
  const q = search.toLowerCase().trim();
  const visible = cards.filter(t => (!group || group===t.group) && (!level || level===t.level)
    && (!saved || bookmarks.has(key(t))) && (!q || [t.title,t.summary,t.year,t.era,t.group,t.subtitle].join(' ').toLowerCase().includes(q)));
  if (timeline) visible.sort((a,b) => (a.sortYear ?? 0) - (b.sortYear ?? 0));
  const pages = Math.max(1, Math.ceil(visible.length/perPage));
  const current = Math.min(page,pages);
  const rows = visible.slice((current-1)*perPage,current*perPage);
  const pool = questionList.filter(t=>(!group || t.group===group) && (!level || level===t.level));
  const pageRange = (n:number) => {
    const start = (n-1)*perPage, end = Math.min(start+perPage,visible.length)-1;
    if (!timeline) return (start+1)+'–'+(end+1);
    return [...new Set([visible[start]?.year,visible[end]?.year])].join(' – ');
  };

  const reset = () => {setSearch('');setGroup('');setLevel(0);setSaved(false);setPage(1);setExpanded('');};
  const pick = (next:string, quiz=practice) => {
    reset();
    setPractice(quiz);
    setSection(next);
    if (selected) navigate('#/study/'+subject.id);
    if (filters.current) filters.current.scrollLeft = 0;
  };
  const turn = (n:number) => {
    setPage(n);
    setExpanded('');
    requestAnimationFrame(() => head.current?.scrollIntoView({block:'start'}));
  };

  useEffect(() => {
    if (!selected) return;
    setPractice(false);
    if (selected.kind === 'timeline') {
      reset();
      setSection(selected.section);
      const list = topics.filter(t=>t.section===selected.section).sort((a,b)=>(a.sortYear ?? 0)-(b.sortYear ?? 0));
      setPage(1+Math.floor(Math.max(0,list.findIndex(t=>t.id===selected.id))/perPage));
      setExpanded(selected.id);
      const frame = requestAnimationFrame(()=>head.current?.querySelector('.event-button[aria-expanded=true]')?.scrollIntoView({block:'center'}));
      return () => cancelAnimationFrame(frame);
    }
    if (selected.section !== section) {
      reset();
      setSection(selected.section);
      const index = topics.filter(t=>t.section===selected.section).findIndex(t=>t.id===selected.id);
      setPage(1+Math.floor(Math.max(0,index)/perPage));
    }
  },[selected,topics]);

  function controls(t:StudyTopic) {
    const k = key(t);
    return <div className="item-actions">
      <button aria-label={t.title+' 북마크'} aria-pressed={bookmarks.has(k)} onClick={() => toggleBookmark(k)}>
        <Bookmark size={17} fill={bookmarks.has(k)?'currentColor':'none'}/>
      </button>
      <button aria-label={t.title+' 완료'} aria-pressed={completed.has(k)} onClick={() => toggleCompleted(k)}>
        <Check size={18} strokeWidth={completed.has(k)?3:1.7}/>
      </button>
    </div>;
  }

  return <div className="subject-desk panel-enter">
    <header className="desk-hero">
      <div className="desk-intro">
        <span className="eyebrow">{subject.english}</span>
        <h1>{subject.headline}</h1>
        <p>{subject.description}</p>
      </div>
      <div className="desk-today">
        <time>{today.format(new Date())}</time>
        <button onClick={() => navigate('#/study/mine')}>
          <span className="eyebrow">MY LEARNING JOURNEY</span>
          <strong>{snap.state.completed.length.toLocaleString()}개 완료</strong>
          <span>내 공부 <ChevronRight size={14}/></span>
        </button>
      </div>
    </header>
    <div className="study-switch" role="group" aria-label="학습 방식">
      <button aria-pressed={!practice} onClick={()=>pick(learningSections.includes(section)?section:learningSections[0],false)}><BookOpen size={18}/>학습</button>
      <button aria-pressed={practice} onClick={()=>pick(quizSections.includes(section)?section:quizSections[0],true)}><Brain size={18}/>퀴즈</button>
    </div>
    <div className="desk-body">
      <aside className="desk-sidebar">
        <div className="eyebrow">{practice?'PRACTICE':'LEARN'} · {subject.name}</div>
        <nav className="desk-sections no-scrollbar" aria-label={subject.name+' 단원'}>
          {sections.map(sec => <button key={sec} aria-pressed={section===sec} onClick={e=>{pick(sec);e.currentTarget.scrollIntoView({block:'nearest',inline:'nearest'});}}>
            {sec} <ChevronRight size={16}/>
          </button>)}
        </nav>
        <div className="desk-progress">
          <b>나의 {subject.name} 학습</b>
          <p>{done.toLocaleString()} / {topics.length.toLocaleString()}개 완료</p>
          <progress value={done} max={topics.length || 1} aria-label="과목 진도"/>
          <details><summary>학습 단계</summary>기초 · 개념 이해<br/>핵심 · 관계 파악<br/>심화 · 관점 확장<br/>응용 · 직접 적용</details>
        </div>
      </aside>
      <div ref={head} className="desk-panel">
        {selected && selected.kind!=='timeline' && detail ? detail : isReading && !practice ? <ReadingDesk subject={subject.id}/> :
          section==='내 단어장' && !practice ? <WordBook/> : <>
          <div className="desk-title">
            <h2>{section}{practice?' 퀴즈':''}</h2>
            <span>{practice ? pool.length.toLocaleString()+'문항' : '완료 '+cards.filter(t=>completed.has(key(t))).length+' / '+cards.length.toLocaleString()}</span>
          </div>
          {groups.length>1 && <div className="desk-groups no-scrollbar" ref={filters}>
            {['',...groups].map(g => <button key={g} aria-pressed={group===g}
              onClick={e=>{setGroup(g);setPage(1);setExpanded('');e.currentTarget.scrollIntoView({block:'nearest',inline:'nearest'});}}>{g||'전체'}</button>)}
          </div>}
          <div className="desk-tools">
            {!practice && <label><Search size={17}/><input type="search" value={search} placeholder={timeline?'사건, 연도, 시대 검색':'개념, 단어 검색'}
              aria-label={subject.name+' 검색'} onChange={e=>{setSearch(e.target.value);setPage(1);}}/></label>}
            <select aria-label="학습 단계" value={level} onChange={e=>{setLevel(Number(e.target.value));setPage(1);}}>
              {levels.map((s,i)=><option key={i} value={i}>{s}</option>)}
            </select>
            {!practice && <button aria-label="북마크만 보기" aria-pressed={saved} onClick={()=>{setSaved(!saved);setPage(1);}}>
              <Bookmark size={16}/><span>북마크</span>
            </button>}
          </div>
          {practice ? <section className="quiz-pick">
            <span className="eyebrow">KNOWLEDGE CHECK</span>
            <h3>{pool.length?'문항 수 선택':'이 조건의 문제가 없어요.'}</h3>
            {pool.length>0 && <div className="desk-actions">{[...new Set([5,10,20].map(n=>Math.min(n,pool.length)))].map(n=>
              <button key={n} aria-pressed={n===Math.min(size,pool.length)} onClick={()=>setSize(n)}>{n}문항</button>)}</div>}
            <button className="primary-action" disabled={!pool.length} onClick={()=>{
              const copy=[...pool];
              for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1)); [copy[i],copy[j]]=[copy[j],copy[i]];}
              start(section,copy.slice(0,size));
            }}>퀴즈 시작 <ArrowRight size={16}/></button>
            <button className="more-link" onClick={()=>navigate('#/study/review')}>오늘의 복습</button>
          </section> : !rows.length ? <div className="empty-result">
            <p>{saved?'북마크한 항목이 없어요.':'검색 결과가 없어요.'}</p><button onClick={reset}>전체 보기</button>
          </div> : <>

            {timeline ? <div className="timeline">
              <div className="timeline-head">
                <b>{pageRange(current)}</b>
                <span aria-live="polite">{(current-1)*perPage+1}–{(current-1)*perPage+rows.length} / {visible.length.toLocaleString()}</span>
              </div>
              <ol start={(current-1)*perPage+1}>
                {rows.map(t => <li key={t.id} data-year={t.sortYear}>
                  <div className="timeline-line">
                    <button className="event-button" aria-expanded={expanded===t.id} onClick={()=>setExpanded(expanded===t.id?'':t.id)}>
                      <span className="event-year">{t.year}</span><span className="event-dot"/>
                      <span className="event-name"><strong>{t.title}</strong><small>{groups.length>1 && !group ? t.group+' · ' : ''}{t.era}</small></span>
                    </button>
                    {controls(t)}
                  </div>
                  {expanded===t.id && <div className="event-description">
                    {t.explanation.map((line,i)=><p key={i}>{line}</p>)}
                    <button onClick={()=>addCardToSrs(t)}><Plus size={14}/>복습에 추가</button>
                    {t.sources?.map((s,i)=><a key={i} href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a>)}
                  </div>}
                </li>)}
              </ol>
            </div> : <div className="desk-list">
              {rows.map(t => <article key={t.id} className="desk-entry">
                {t.image?.url && <img src={resolveAssetUrl(t.image.url)} alt={t.image.title || t.title} loading="lazy"/>}
                <div>
                  <div className="entry-meta"><small>{levels[t.level]}</small>{[t.group,t.era].filter(Boolean).join(' · ')}</div>
                  <button className="tile-open" onClick={()=>navigate('#/study/'+subject.id+'?card='+encodeURIComponent(t.id))}>
                    <h3>{t.title}</h3><p>{t.summary}</p>
                  </button>
                  <details>
                    <summary>상세</summary>
                    {t.explanation.filter(line=>line!==t.summary).map((line,i)=><p key={i}>{line}</p>)}
                    {t.examples?.map((v,i)=><p key={i}>{v.text} {v.translation}</p>)}
                    <button className="more-link" onClick={()=>addCardToSrs(t)}>복습에 추가</button>
                  </details>
                </div>
                {controls(t)}
              </article>)}
            </div>}
            <nav aria-label="페이지 이동" className="desk-pages">
              <button disabled={current<=1} onClick={()=>turn(current-1)}><ArrowLeft size={16}/> 이전</button>
              <select aria-label="페이지 선택" value={current} onChange={e=>turn(Number(e.target.value))}>
                {Array.from({length:pages},(_,i)=><option key={i} value={i+1}>{i+1} / {pages}{timeline && i+1!==current ? ' · '+pageRange(i+1):''}</option>)}
              </select>
              <button disabled={current>=pages} onClick={()=>turn(current+1)}>다음 <ArrowRight size={16}/></button>
            </nav>
          </>}
        </>}
      </div>
    </div>
  </div>;
}
