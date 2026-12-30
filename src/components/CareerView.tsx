import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Award, Bookmark, BriefcaseBusiness, ChevronRight, Compass, Search, SearchX, Wallet, X } from 'lucide-react';
import { careerTabs, type CareerTab } from './CategoryTabs';
import { CareerArt } from './CareerArt';
import { CareerNotices } from './CareerNotices';
import { careerList, checkedOn, matchesCareer, type CareerEntry } from '../lib/careers';
import { useAppStore } from '../lib/storeContext';
import '../styles/career.css';

const icons = { certificates: Award, activities: Compass, grants: Wallet, programs: BriefcaseBusiness };
const tabName = (tab: CareerTab) => careerTabs.find(t => t.id === tab)!.name;
const narrow = '(max-width: 800px)';

function Save({ item, saved, toggle }: { item: CareerEntry; saved: boolean; toggle: () => void }) {
  return <button type="button" className="cr-save" aria-label={item.title + ' 저장'} title={saved ? '저장 해제' : '저장'}
    aria-pressed={saved} onClick={toggle}>
    <Bookmark size={19} strokeWidth={1.75} fill={saved ? 'currentColor' : 'none'} />
  </button>;
}

function Guide({ item }: { item: CareerEntry }) {
  const isExam = item.category === 'certificates';
  return <>
    <div className="cr-feature">
      <div><span>{tabName(item.category)} · {item.source}</span>
        <h2 id="cr-title">{item.title}</h2>
        <p>{item.summary}</p>
      </div>
      <CareerArt category={item.category} />
    </div>
    <div className="cr-detail-body">
      <dl>
        <div><dt>{isExam ? '응시 대상' : '참여 대상'}</dt><dd>{item.audience}</dd></div>
        <div><dt>{isExam ? '준비 방법' : '참여 방법'}</dt><dd>{item.steps}</dd></div>
        <div><dt>신청 일정</dt><dd>{item.schedule}</dd></div>
      </dl>
      <div className="cr-actions">
        {item.extra && <a href={item.extra.url} target="_blank" rel="noopener noreferrer">{item.extra.title}<ArrowUpRight size={16}/></a>}
        <a href={item.url} target="_blank" rel="noopener noreferrer">
          {isExam ? '시험 안내' : '공식 안내'} 보기 <ArrowUpRight size={17}/>
        </a>
      </div>
      <p className="cr-note">{checkedOn} 확인 · 신청 자격과 일정은 기관의 최신 공고를 확인하세요.</p>
    </div>
  </>;
}

export default function CareerView({ tab, onNavigate }: { tab: CareerTab; onNavigate: (hash: string) => void }) {
  const { snap, updateSettings, notify } = useAppStore();
  const saved = snap.state.savedCareers ?? [];
  const [query,setQuery] = useState('');
  const [field,setField] = useState('');
  const [current,setCurrent] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const [mobile,setMobile] = useState(() => window.matchMedia(narrow).matches);
  const list = careerList(tab, saved);
  const fields = Array.from(new Set(list.flatMap(row => row.tags)));
  const tag = fields.includes(field) ? field : '';
  const results = list.filter(row => matchesCareer(row, query, tag));
  const selected = results.find(row => row.id === current) ?? results[0];
  const title = tab === 'explore' ? '진로&생활' : tab === 'saved' ? '진로 저장함' : tabName(tab);

  useEffect(() => {
    const media = window.matchMedia(narrow);
    const sync = () => {
      if (!media.matches) dialog.current?.close();
      setMobile(media.matches);
    };
    media.addEventListener('change',sync);
    return () => media.removeEventListener('change',sync);
  }, []);
  useEffect(() => {
    if (mobile && dialog.current?.open && selected?.id !== current) dialog.current.close();
  }, [mobile, current, selected]);

  function save(item: CareerEntry) {
    const exists = saved.includes(item.id);
    if (exists && tab === 'saved') dialog.current?.close();
    updateSettings({ savedCareers: exists ? saved.filter(id => id !== item.id) : [item.id, ...saved] });
    notify(exists ? '저장함에서 뺐어요.' : '진로 저장함에 담았어요.');
  }

  function pick(item: CareerEntry) {
    setCurrent(item.id);
    if (mobile) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0,0);
    }
  }

  return <section className="career panel-enter" aria-label={title}>
    <div className="cr-toolbar">
      <h1>{title} <span aria-live="polite">{results.length}개</span></h1>
      {list.length > 0 && <div className="cr-search">
        <Search size={18} aria-hidden/>
        <input type="search" aria-label="진로 검색" placeholder="이름, 분야, 기관 검색" value={query}
          onChange={e => { setCurrent(''); setQuery(e.target.value); }}/>
        {query && <button type="button" onClick={() => setQuery('')} aria-label="검색어 지우기"><X size={17}/></button>}
      </div>}
    </div>
    {fields.length > 1 && <div className="cr-chips no-scrollbar" role="group" aria-label="관심 분야">
      {['', ...fields].map(value => <button key={value} type="button" aria-pressed={tag === value}
        onClick={() => { setCurrent(''); setField(value); }}>{value || '전체 분야'}</button>)}
    </div>}
    {tab === 'programs' && !query && !tag && <CareerNotices/>}
    {results.length > 0 ? <div className="cr-grid">
      <ul className="cr-list">
        {results.map(item => {
          const Icon = icons[item.category];
          const active = !mobile && item.id === selected.id;
          return <li key={item.id} className={active ? 'cr-active' : undefined}>
            <button type="button" className="cr-pick" onClick={() => pick(item)}
              aria-current={active ? 'true' : undefined} aria-haspopup={mobile ? 'dialog' : undefined}>
              <span className={'cr-icon cr-' + item.category}><Icon size={22} strokeWidth={1.8}/></span>
              <span>
                <small>{tab === 'explore' || tab === 'saved' ? tabName(item.category) : item.tags[0]} · {item.source}</small>
                <strong>{item.title}</strong>
                <span className="cr-summary">{item.summary}</span>
              </span>
            </button>
            <Save item={item} saved={saved.includes(item.id)} toggle={() => save(item)} />
            {active && <ChevronRight size={17} aria-hidden />}
          </li>;
        })}
      </ul>
      {mobile ? <dialog className="cr-dialog" ref={dialog} aria-labelledby="cr-title" data-no-swipe=""
        onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
        <div>
          <div className="cr-dialog-tools">
            <Save item={selected} saved={saved.includes(selected.id)} toggle={() => save(selected)}/>
            <button type="button" aria-label="상세 닫기" onClick={() => dialog.current?.close()}><X size={22}/></button>
          </div>
          <Guide item={selected}/>
        </div>
      </dialog> : <article key={selected.id} className="cr-detail" aria-labelledby="cr-title" aria-live="polite">
        <Guide item={selected}/>
      </article>}
    </div> : <div className="cr-empty">
      {list.length ? <>
        <SearchX size={34}/><h2>검색 결과가 없어요</h2>
        <button type="button" onClick={() => { setField(''); setQuery(''); }}>필터 초기화</button>
      </> : <>
        <Bookmark size={34}/><h2>저장한 진로 정보가 없어요</h2>
        <p>목록의 북마크를 누르면 여기에 모여요.</p>
        <button type="button" onClick={() => onNavigate('#/career')}>진로 탐색하기</button>
      </>}
    </div>}
  </section>;
}
