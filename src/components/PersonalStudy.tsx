import { MaskControls, MaskedWord, clearMask } from './WordMask';
import { useEffect, useState } from 'react';
import { ArrowUpRight, ChevronRight } from 'lucide-react';
import type { StudyManifest, StudyTopic, SubjectId } from '../types/app';
import { fetchSubjectTopics, formatKst, resolveAssetUrl } from '../lib/dataLoader';
import { useAppStore } from '../lib/storeContext';
import { makeStudyKey } from '../lib/srs';
import { subjectNames } from './CategoryTabs';

export function PersonalStudy({ manifest, navigate }: { manifest:StudyManifest; navigate:(path:string)=>void }) {
  const { snap, dueQueue } = useAppStore();
  const [kind,setKind] = useState<'bookmarks'|'completed'>('bookmarks');
  const [list,setList] = useState<StudyTopic[]>([]);
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState(false);
  const [limit,setLimit] = useState(10);
  const keys = snap.state[kind];
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    setList([]);
    const subjects = manifest.subjects.filter(s => keys.some(k => k.startsWith('card:' + s.id + ':')));
    Promise.all(subjects.map(s => fetchSubjectTopics(s.id))).then(groups => {
      if (cancelled) return;
      const map = new Map(groups.flat().map(t => [makeStudyKey('card', t.subject,t.id), t]));
      setList(keys.flatMap(k => map.get(k) ?? []));
    }).catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [keys,manifest]);
  const last = snap.state.lastSubject;
  return <div className="page-stack mine-page panel-enter">
    <section className="surface-card">
      <div className="block-heading"><h1>내 공부</h1><button onClick={() => navigate('#/study/review')}>복습 {dueQueue.length}개 <ChevronRight size={16}/></button></div>
      <div className="mine-counts">
        <p>학습 완료<b>{snap.state.completed.length}개</b></p>
        <p>북마크<b>{snap.state.bookmarks.length}개</b></p>
        <p>연속 학습<b>{snap.state.streakDays}일</b></p>
      </div>
      {last && <button className="line-action" onClick={() => navigate('#/study/'+last)}>{subjectNames[last]} 이어서 공부하기 <ChevronRight size={16}/></button>}
    </section>
    <section className="surface-card">
      <div className="course-filters">{(['bookmarks','completed'] as const).map(k =>
        <button key={k} aria-pressed={k===kind} onClick={() => { setKind(k); setLimit(10); }}>{k==='bookmarks'?'북마크':'완료 목록'}</button>
      )}</div>
      {loading || error || !list.length ? <p className="subtitle mt-5">{loading?'불러오는 중…':error?'학습 목록을 불러오지 못했어요.':kind==='bookmarks'?'북마크한 내용이 여기에 모여요.':'완료한 항목이 없어요.'}</p> :
        list.slice(0,limit).map(t => <button className="line-action" key={t.subject+t.id}
          onClick={() => navigate('#/study/'+t.subject+'?card='+encodeURIComponent(t.id))}>
          <span>{t.title}</span><small>{subjectNames[t.subject]} · {t.section}</small><ChevronRight size={16}/>
        </button>)}
      {list.length>limit && <button className="more-link" onClick={() => setLimit(limit+10)}>더 보기</button>}
    </section>
    <section className="surface-card">
      <h2>최근 퀴즈</h2>
      {!snap.log.length && <p className="subtitle mt-3">아직 푼 퀴즈가 없어요.</p>}
      {snap.log.slice(0,10).map(l => <button key={l.id} className="line-action" onClick={() => navigate('#/study/'+l.subject)}>
        <span>{subjectNames[l.subject]} · {l.section}</span><small>{formatKst(l.date).split(' (')[0]}</small><b>{l.score} / {l.total}</b>
      </button>)}
    </section>
  </div>;
}

type Reading = { title:string; group:string; source:string; publishedAt:string; author:string; url:string; paywall?:boolean };

export function ReadingDesk({ subject }: { subject:SubjectId }) {
  const {snap,updateSettings} = useAppStore();
  const [items,setItems] = useState<Reading[]>([]);
  const [step,setStep] = useState(0);
  const [failed,setFailed] = useState(false);
  const [archive,setArchive] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(resolveAssetUrl('study/subjects/'+subject+'.reading.json'), {signal:controller.signal})
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(rows => setItems(rows)).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  },[subject]);
  const day = Math.floor((Date.now()+9*3600000)/86400000);
  const groups = [...new Set(items.map(i => i.group))];
  const picks = groups.map(g => {
    const pool = items.filter(i => i.group===g);
    return pool[(day+step)%pool.length];
  });
  const records = snap.state.readings ?? [];
  const seen = records.filter(r => items.some(i => i.url===r.url));
  return <div>
    <div className="desk-title">
      <h2>{subject==='english'?'오늘의 영어 기사':'오늘의 글'}</h2>
      <div className="desk-actions">
        <button aria-pressed={archive} onClick={() => setArchive(!archive)}>지난 기록</button>
        <button onClick={() => {setStep(step+1);setArchive(false);}}>다른 글</button>
      </div>
    </div>
    {failed ? <p role="alert">목록을 불러오지 못했어요.</p> : !items.length ? <p>불러오는 중…</p> : archive ?
      (seen.length ? seen.map(r => <a className="line-action" key={r.url} href={r.url} rel="noopener noreferrer" target="_blank">{r.label}<small>{r.date}</small></a>) : <p>읽은 글이 없어요.</p>) :
      <div className="readings">{picks.map(a => <article key={a.url}>
        <small>{a.source}{a.paywall?' · 구독 필요':''}</small>
        <h3>{a.title}</h3>
        <p>{[a.author!==a.source && a.author, a.publishedAt].filter(Boolean).join(' · ')}</p>
        <a href={a.url} rel="noopener noreferrer" target="_blank" onClick={() =>
          updateSettings({readings:[{url:a.url,label:a.title,date:new Date(day*86400000).toISOString().slice(0,10)},...records.filter(r => r.url!==a.url)]})}>
          원문 읽기 <ArrowUpRight size={15}/></a>
      </article>)}</div>}
  </div>;
}

export function WordBook() {
  const [mask,setMask] = useState(clearMask);
  const {snap,updateSettings} = useAppStore();
  const words = snap.state.vocabulary ?? [];
  const [editing,setEditing] = useState('');
  const [term,setTerm] = useState('');
  const [meaning,setMeaning] = useState('');
  return <div>
    <div className="desk-title"><h2>내 단어장</h2><span>{words.length}개</span></div>
    <form className="new-word" onSubmit={e => {
      e.preventDefault();
      if (!term.trim() || !meaning.trim()) return;
      updateSettings({ vocabulary:[{term:term.trim(),meaning:meaning.trim()},...words.filter(w => w.term!==term.trim() && w.term!==editing)] });
      setTerm('');setMeaning('');setEditing('');
    }}>
      <input aria-label="영어 표현" placeholder="단어·표현" value={term} onChange={e=>setTerm(e.target.value)} required/>
      <input aria-label="뜻" placeholder="뜻" value={meaning} onChange={e=>setMeaning(e.target.value)} required/>
      <button className="primary-action">{editing?'수정':'저장'}</button>
      {editing && <button type="button" onClick={()=>{setEditing('');setTerm('');setMeaning('');}}>취소</button>}
    </form>
    <MaskControls mask={mask} change={setMask}/>
    {words.map(w => <div key={w.term} className="line-action book-word">
      {mask.en||mask.ko ? <MaskedWord key={Number(mask.en)+2*Number(mask.ko)} mask={mask} term={w.term} meaning={w.meaning}/> :
        <><b>{w.term}</b><span>{w.meaning}</span></>}
      <button className="ml-auto" onClick={() => {setEditing(w.term);setTerm(w.term);setMeaning(w.meaning);}}>편집</button>
      <button onClick={() => { if(confirm('단어장에서 삭제할까요?')) updateSettings({vocabulary:words.filter(i => i.term!==w.term)}); }}>삭제</button>
    </div>)}
  </div>;
}
