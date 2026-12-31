import { Analysis, Original } from './Analysis';
import { useEffect, useState, useMemo, type ReactNode } from 'react';
import {
  ArrowRight,
  Bookmark,
  ChevronRight,
  Search,
  Globe2,
  Landmark,
  ChartNoAxesCombined,
  ScanSearch,
  Vote,
  X,
  ArrowLeft,
} from 'lucide-react';
import {
  byCount,
  codes,
  nations,
  day as dayMs,
  dateKey,
  keyOf,
  linked,
  matches,
  lists,
  normal,
  rank,
  scopeOf,
  topics,
  tag,
  pages,
  sections,
  uri,
  type Story,
  type Feed,
  type Scope,
  type Roll,
} from './model';
import {
  useDesk,
  Title,
  Links,
  Link,
  Jump,
  Context,
  Save,
  Source,
  Calendar,
  Stories,
  Counts,
  type Saved,
} from './ui';
import { Country, World, WorldMap, mapCounts, Japan } from './World';
import { ElectionData, Korea, Person, Party } from './Korea';
import './politics.css';

const paths = Object.entries(lists).flatMap(([scope, names]) =>
  names.map((title, i) => ({ title, to: scope + '/' + i })),
);
const titles: Record<string, string> = {
  today: '오늘의 정세보고',
  dom: '국내정치',
  world: '국제정치',
  data: '데이터센터',
  lab: '정세분석실',
  saved: '내가 저장한 자료',
  story: '이슈 읽기',
  country: '국가별 정치 프로필',
  member: '정치인 인물사전',
  party: '정당별 프로필',
  elections: '선거 데이터',
  weekly: '주간 정세보고',
  agenda: '주요 일정',
};
titles.risks = '잠재적 정치 리스크';
const storage = 'dbs:v2:politics-bookmarks';
const memberHref = (m: Roll['members'][number]) => 'member/' + encodeURIComponent(m.name + '-' + m.district);
const readHash = () => location.hash.split('?')[0].split('/').slice(3).join('/') || 'today';
function decode(s = '') {
  try {
    return decodeURIComponent(s);
  } catch {
    return '';
  }
}
function SearchBox() {
  const { feed, roll, saved } = useDesk();
  const [q, set] = useState('');
  const key = normal(q);
  const found = (s: string) => normal(s).includes(key);
  const results = key
    ? [
        ...codes
          .filter((k) => found(k + nations[k].name))
          .slice(0, 6)
          .map((k) => ['국가', nations[k].name, 'country/' + k]),
        ...roll.members
          .filter((m) => found(m.name + m.district))
          .slice(0, 5)
          .map((m) => ['국회의원', m.name + ' · ' + m.district, memberHref(m)]),
        ...codes
          .flatMap((k) =>
            nations[k].people.flatMap((p, i) =>
              found(p) ? [['지도자', nations[k].name + ' · ' + p, 'country/' + k + '/person/' + i]] : [],
            ),
          )
          .slice(0, 5),
        ...[...new Set(roll.members.map((m) => m.party))]
          .filter(found)
          .map((n) => ['정당', n, 'party/' + encodeURIComponent(n)]),
        ...paths.filter((p) => found(p.title)).map((p) => ['항목', p.title, p.to]),
        ...[...(feed.top || []), ...feed.items]
          .filter((i, index, all) => found(i.title) && all.findIndex((x) => x.title === i.title) === index)
          .slice(0, 8)
          .map((n) => ['기사', n.title, 'story/' + keyOf(n)]),
      ]
    : [];
  return (
    <div className="po-finder">
      <div className="po-field">
        <Search size={17} />
        <input
          aria-label="정치 통합 검색"
          type="search"
          value={q}
          placeholder="인물, 국가, 뉴스 검색"
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') set('');
            if (e.key === 'Enter' && results.length) {
              location.hash = uri(results[0][2]);
              set('');
            }
          }}
        />
        {q && (
          <button aria-label="검색 닫기" onClick={() => set('')}>
            <X size={15} />
          </button>
        )}
      </div>
      <Link to="saved" cls="po-stash">
        <Bookmark size={18} />
        <span>보관함</span>
        {saved.length > 0 && <b>{saved.length}</b>}
      </Link>
      {key && (
        <div className="po-results" onClick={() => set('')}>
          {!results.length && <p>검색 결과가 없어요.</p>}
          {results.map(([kind, title, path], i) => (
            <Link to={path} key={i} cls="po-row">
              <small>{kind}</small>
              <strong>{title}</strong>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
function StoryView({ story: s }: { story: Story }) {
  const { feed, roll } = useDesk();
  const focus = topics(s);
  const places = linked(s.title);
  const persons = roll.members.filter(
    (m) => s.title.includes(m.name) && roll.members.filter((x) => x.name === m.name).length === 1,
  );
  const links = [
    ...new Set([
      ...focus.map((t) => t[2]),
      ...places.slice(0, 4).map((c) => 'country/' + c),
      scopeOf(s) === 'dom' ? 'dom/23' : 'world/23',
    ]),
  ];
  const relevant = places.filter((k) => k !== 'KOR');
  const other = feed.items.filter(
    (n) =>
      n.url !== s.url &&
      (relevant.length
        ? relevant.some((k) => matches(n.title, k))
        : tag(n) === tag(s) && scopeOf(n) === scopeOf(s)),
  );
  return (
    <div className="po-panel po-reading an-reader">
      <div className="po-heading">
        <small>
          {s.source} · {s.at.slice(0, 16).replace('T', ' ')} KST
        </small>
        <Save story={s} name={s.title} />
      </div>
      <h2>{s.title}</h2>
      {s.brief ? (
        <Analysis data={s.brief} />
      ) : (
        <div className="po-summary">
          <small>읽을 때 확인할 점</small>
          <p>{focus[0]?.[3] || '발표 주체와 시행 일정을 확인하고 다른 매체의 보도와 비교해 보세요.'}</p>
        </div>
      )}
      <Title>배경을 이어서 살펴보세요</Title>
      {s.brief && <div className="po-links">
        {/총선|여론조사|긍정평가/.test(s.title) && <Jump to="dom/12" name="기관별 여론조사" />}
        {/반도체|엔비디아|철강/.test(s.title) && <a className="po-jump" href="#/briefing/market/quotes/sectors">분야별 대표주 <ChevronRight size={15}/></a>}
        {places.filter(k=>['KOR','USA','CHN','JPN','FRA','CAN','DEU','IND','GBR','BRA','AUS','IDN','ISR','ITA','SAU'].includes(k)).map(k=>
          <a className="po-jump" key={k} href={'#/briefing/market/economy/country/'+k}>{nations[k].name} 경제 <ChevronRight size={15}/></a>)}
      </div>}
      <Links paths={links} />
      <div className="po-links">
        {persons.map((m) => (
          <Jump key={m.district} to={memberHref(m)} name={m.name + ' · ' + m.party} />
        ))}
        {/이재명|이 대통령|李|李대통령/.test(s.title) && <Jump to="member/이재명" name="이재명 대통령" />}
        {places.includes('JPN') && <Jump to="country/JPN/person/1" name="다카이치 사나에" />}
        {places.includes('CHN') && <Jump to="country/CHN/person/0" name="중국 국가주석" />}
        {places.includes('PRK') && <Jump to="country/PRK/person/0" name="북한 국무위원장" />}
        {scopeOf(s) === 'dom' && /과표|소득세/.test(s.title) && (
          <Jump to="dom/22" name="세법 개정안 팩트체크" />
        )}
        {scopeOf(s) === 'dom' &&
          [...new Set(roll.members.map((m) => m.party))]
            .filter((p) => p !== '무소속' && s.title.includes(p.replace('더불어', '')))
            .map((p) => <Jump key={p} name={p} to={'party/' + p} />)}
        {places.includes('USA') && <Jump to="country/USA/person/0" name="미국 대통령" />}
      </div>
      <Title>관련 보도</Title>
      <Stories items={other.filter((n) => n.title !== s.title)} limit={3} />
      <Original url={s.url} source={s.source} />
    </div>
  );
}
function Ranking({ scope }: { scope: Scope }) {
  const { feed } = useDesk();
  return (
    <>
      <small className="po-caption">{feed.topDate} 선정 · 원문 기반 분석</small>
      <Stories ranked items={rank(feed, scope)} limit={5} />
      <details className="po-how">
        <summary>어떻게 선정했나요?</summary>
        <p>
          원문을 확인한 보도 중 주요 결정, 영향 범위, 발행 시점과 주제 다양성을 고려해 분야별 다섯 건을
          선정합니다. 기사 시각은 한국 시간입니다.
        </p>
      </details>
    </>
  );
}
function Today() {
  const { feed } = useDesk();
  const values = useMemo(() => mapCounts(feed), [feed]);
  const most = Object.entries(values)
    .filter(([k, n]) => n && k !== 'KOR')
    .sort((a, b) => b[1] - a[1]);
  const [code, n] = most[0] || ['JPN', 0];
  const country = nations[code];
  return (
    <>
      <div className="po-feature">
        <section className="po-globe po-panel">
          <div className="po-lead">
            <Link cls="po-kicker" to="world/1">
              <Globe2 size={17} />
              세계 정세 지도
              <ChevronRight size={15} />
            </Link>
            <Link to={'country/' + code}>
              <h2>
                {country.name} <b>{n}건</b>
              </h2>
            </Link>
            <p>국제 기사에서 가장 많이 언급된 주요국</p>
            <div className="po-links">
              {most.slice(1, 4).map(([k, num]) => (
                <Link key={k} to={'country/' + k}>
                  {nations[k].name} <b>{num}</b>
                </Link>
              ))}
            </div>
          </div>
          <WorldMap values={values} mini />
          <div className="po-globe-bottom">
            <Link to="world/1">
              뉴스와 지도를 함께 보기 <ArrowRight size={17} />
            </Link>
            <small>수집 제목 기준 · 중복 국가 포함</small>
          </div>
        </section>
        <section className="po-panel">
          <Calendar compact />
          <Link cls="po-more" to="agenda">
            일정 전체 보기 <ChevronRight size={15} />
          </Link>
        </section>
      </div>
      <div className="po-duo">
        {(['dom', 'world'] as const).map((scope) => (
          <section className="po-panel" key={scope}>
            <Link cls="po-heading" to={scope}>
              <h2>
                {scope === 'dom' ? <Landmark size={21} /> : <Globe2 size={21} />}
                {pages[scope]} <em>TOP 5</em>
              </h2>
              <ChevronRight size={20} />
            </Link>
            <Ranking scope={scope} />
          </section>
        ))}
      </div>
    </>
  );
}
function Explorer({ scope, index }: { scope: Scope; index: number }) {
  const isWorld = scope === 'world';
  const { feed } = useDesk();
  const list = lists[scope];
  const i = index >= 0 && index < 24 ? index : 0;
  return (
    <div className="po-explorer">
      <div className="po-catalog">
        <div className="po-groups" data-no-swipe>
          {sections[scope].map((name, idx) => (
            <Link cls={Math.floor(i / 6) === idx ? 'is-on' : ''} key={name} to={scope + '/' + idx * 6}>
              {name}
            </Link>
          ))}
        </div>
        <div className="po-menu">
          {list.map((name, j) => (
            <a
              key={j}
              href={uri(scope + '/' + j)}
              hidden={Math.floor(j / 6) !== Math.floor(i / 6)}
              aria-current={i === j ? 'page' : undefined}
            >
              <small>{String(j + 1).padStart(2, '0')}</small>
              {name}
              <ChevronRight size={16} />
            </a>
          ))}
        </div>
        <div className="po-all">
          <select
            aria-label="전체 24개 항목"
            value={i}
            onChange={(e) => (location.hash = uri(scope + '/' + e.target.value))}
          >
            {list.map((name, j) => (
              <option key={j} value={j}>
                {String(j + 1).padStart(2, '0')} · {name}
              </option>
            ))}
          </select>
        </div>
        <div className="po-catalog-end">
          <small>전체 24개 항목</small>
        </div>
      </div>
      <section className="po-panel po-reading">
        <div className="po-heading">
          <h2>{list[i]}</h2>
          <Save name={list[i]} />
        </div>
        {i === 0 ? (
          <>
            <Ranking scope={scope} />
            <Counts items={feed.items.filter((s) => scopeOf(s) === scope)} />
          </>
        ) : isWorld ? (
          <World i={i} />
        ) : (
          <Korea i={i} />
        )}
        <div className="po-next">
          {i > 0 && <Link to={scope + '/' + (i - 1)}>이전</Link>}
          {i < 23 && (
            <Link to={scope + '/' + (i + 1)}>
              {list[i + 1]}
              <ArrowRight size={16} />
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}
function Risks() {
  const { feed } = useDesk();
  const watch: [string, RegExp, string, string, string][] = [
    [
      '입법 지연',
      /일몰|협상 결렬|본회의 연기|처리 무산/,
      '본회의 안건에서 법안이 빠지면 적용 공백이 생길 수 있습니다.',
      '연장안 가결과 부칙의 적용일 확인',
      'dom/18',
    ],
    [
      '외교·안보 긴장',
      /휴전|공습|미사일|군사훈련/,
      '휴전 위반이 이어지면 협상 재개와 물자 수송이 늦어질 수 있습니다.',
      '당사국의 공동 발표와 감시 절차 시행',
      'world/13',
    ],
    [
      '공급망 차질',
      /제재|수출통제|관세|희토류/,
      '규제 대상에 핵심 부품이 포함되면 국내 생산비와 납기가 달라질 수 있습니다.',
      '품목별 예외나 유예 기간 발표',
      'world/19',
    ],
  ];
  return (
    <>
      <p>
        최근 보도와 함께 위험이 커질 조건과 완화될 신호를 정리했습니다. 발생 가능성을 수치로 예측하지
        않습니다.
      </p>
      {watch.map(([name, regex, risk, relief, path]) => (
        <section className="po-summary" key={path}>
          <Jump name={name} to={path} />
          <p>{risk}</p>
          <small>완화 신호 · {relief}</small>
          <Stories items={feed.items.filter((n) => regex.test(n.title))} limit={2} />
        </section>
      ))}
    </>
  );
}
function Center({ lab }: { lab: boolean }) {
  const targets = lab
    ? ['weekly', 'risks', 'dom/23', 'world/22', 'world/23']
    : [
        'dom/12',
        'world/11',
        'elections',
        'dom/8',
        'dom/10',
        'dom/20',
        'world/16',
        'world/20',
        'dom/18',
        'world/3',
      ];
  const { feed } = useDesk();
  return (
    <>
      <div className="po-grid">
        {targets.map((t) => {
          const name = titles[t] || paths.find((x) => x.to === t)?.title || t;
          const Icon = lab ? ScanSearch : t === 'elections' ? Vote : ChartNoAxesCombined;
          return (
            <Link key={t} to={t} cls="po-tile">
              <Icon size={19} />
              {name}
              <ChevronRight size={16} />
            </Link>
          );
        })}
      </div>
      <div className="po-duo">
        {lab ? (
          <>
            <section className="po-panel">
              <Counts items={feed.items} />
              <Jump to="weekly" name="주간 정세보고" />
            </section>
            <section className="po-panel">
              <Japan />
            </section>
          </>
        ) : (
          <>
            <section className="po-panel">
              <Title>국회 구성도</Title>
              <Korea i={7} />
            </section>
            <section className="po-panel">
              <Title>여론조사</Title>
              <Korea i={12} />
            </section>
          </>
        )}
      </div>
    </>
  );
}
function Main() {
  const { feed, path, saved, save } = useDesk();
  const [part, id, mode, p] = path.split('/');
  const scope = part === 'world' ? 'world' : 'dom';
  let content: ReactNode;
  if (part === 'dom' || part === 'world') return <Explorer scope={scope} index={Number(id) || 0} />;
  if (part === 'data' || part === 'lab') return <Center lab={part === 'lab'} />;
  if (part === 'story') {
    const s =
      feed.top?.find((n) => 'story/' + keyOf(n) === path) ||
      feed.priorBriefs?.find((n) => 'story/' + keyOf(n) === path) ||
      saved.find((x) => x.path === path && x.story?.brief)?.story ||
      feed.items.find((n) => 'story/' + keyOf(n) === path) ||
      feed.history[id]?.find((n) => 'story/' + keyOf(n) === path) ||
      saved.find((x) => x.path === path)?.story;
    return s ? (
      <StoryView story={s} />
    ) : (
      <p>
        수집 기간이 지난 기사입니다. <Jump to="today" name="오늘의 기사" />
      </p>
    );
  }
  if (part === 'member') content = <Person id={decode(id)} />;
  else if (part === 'party') content = <Party name={decode(id)} />;
  else if (part === 'country')
    content = Object.hasOwn(nations, id) ? (
      <Country
        code={id}
        person={mode === 'person' ? p : undefined}
        section={mode === 'power' ? '정당·권력' : undefined}
      />
    ) : (
      <div className="po-summary">
        <p>현재 제공하는 국가별 정치 프로필에 포함되지 않은 곳입니다.</p>
        <Jump to="world/6" name="주요 국가 보기" />
      </div>
    );
  else if (part === 'elections') content = <ElectionData />;
  else if (part === 'agenda') content = <Calendar />;
  else if (part === 'risks') content = <Risks />;
  else if (part === 'weekly')
    content = (
      <>
        <Title hint={'최근 7일 · ' + feed.items.length + '건'}>국내외 주요 흐름</Title>
        <Counts items={feed.items} />
        {(['dom', 'world'] as const).map((s) => (
          <section key={s}>
            <Title>{pages[s]}</Title>
            {byCount(feed.items.filter((n) => scopeOf(n) === s).map(tag))
              .slice(0, 3)
              .map(([t, n]) => (
                <div className="po-summary" key={t}>
                  <b>
                    {t} · {n}건
                  </b>
                  <Stories items={feed.items.filter((x) => tag(x) === t && scopeOf(x) === s)} limit={1} />
                </div>
              ))}
          </section>
        ))}
        <Links paths={['dom/23', 'world/22', 'world/23']} />
      </>
    );
  else if (part === 'saved')
    content = (
      <>
        <p>이 브라우저에 저장합니다. 사이트 데이터를 지우면 보관함도 비워집니다.</p>
        {!saved.length && (
          <div className="po-summary">뉴스와 프로필에서 ‘저장’을 누르면 이곳에 모입니다.</div>
        )}
        {saved.map((s) => (
          <div className="po-row" key={s.path}>
            <Link to={s.path}>{s.name}</Link>
            <button onClick={() => save(s)} aria-label={s.name + ' 삭제'}>
              <X size={18} />
            </button>
          </div>
        ))}
      </>
    );
  else return <Today />;
  return <section className="po-panel po-reading solo">{content}</section>;
}
async function load<T>(name: string): Promise<T> {
  const res = await fetch(import.meta.env.BASE_URL + 'data/' + name + '.json', { cache: 'no-cache' });
  if (!res.ok) throw Error(name);
  return res.json();
}
export default function Politics() {
  const [path, set] = useState(readHash);
  const [data, apply] = useState<[Feed, Roll]>();
  const [error, fail] = useState(false);
  const [bookmarks, update] = useState<Saved[]>(() => {
    try {
      const items = JSON.parse(localStorage.getItem(storage) || '[]');
      return Array.isArray(items) ? items.filter((item) => typeof item?.path === 'string') : [];
    } catch {
      return [];
    }
  });
  const saved = bookmarks.filter(
    ({ path }) => !path.startsWith('country/') || Object.hasOwn(nations, path.split('/')[1]),
  );
  const [warn, warning] = useState(false);
  useEffect(() => {
    function change() {
      set(readHash());
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  useEffect(() => {
    let live = true;
    function refresh() {
      Promise.all([load<Feed>('politics'), load<Roll>('assembly')])
        .then((r) => {
          if (live) {
            apply(r);
            fail(false);
          }
        })
        .catch(() => {
          if (live) fail(true);
        });
    }
    refresh();
    const timer = setInterval(refresh, 30 * 60 * 1000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, []);
  const [part] = path.split('/');
  const active = pages[part]
    ? part
    : part === 'country'
      ? 'world'
      : ['member', 'party'].includes(part)
        ? 'dom'
        : part === 'elections'
          ? 'data'
          : ['weekly', 'risks'].includes(part)
            ? 'lab'
            : 'today';
  const title = titles[part] || titles.today;
  useEffect(() => {
    document.title = title + ' | 정치·사회';
  }, [title]);
  function save(x: Saved) {
    const list = saved.some((i) => i.path === x.path)
      ? bookmarks.filter((i) => i.path !== x.path)
      : [x, ...bookmarks];
    try {
      localStorage.setItem(storage, JSON.stringify(list));
      update(list);
      warning(false);
    } catch {
      warning(true);
    }
  }
  if (!data)
    return (
      <p role="status">
        {error ? '정치 데이터를 열 수 없습니다. 새로고침해 주세요.' : '정세보고를 불러오고 있어요.'}
      </p>
    );
  const [feed, roll] = data;
  const day = dateKey(new Date());
  return (
    <Context.Provider value={{ feed, roll, day, path, saved, save }}>
      <div className="politics">
        <header className="po-header">
          <div>
            <small>{feed.updated.slice(0, 16).replace('T', ' ').replaceAll('-', '.')} KST 수집</small>
            <h1>{title}</h1>
          </div>
          <SearchBox key={path} />
        </header>
        <nav aria-label="정치·사회 메뉴" className="po-nav" data-no-swipe>
          {Object.entries(pages).map(([k, name]) => (
            <a key={k} href={uri(k)} aria-current={active === k ? 'page' : undefined}>
              {name}
            </a>
          ))}
        </nav>
        {warn && <p role="alert">브라우저 저장 공간을 확인하세요.</p>}
        {(error || Date.parse(day) - Date.parse(feed.updated.slice(0, 10)) > dayMs) && (
          <p className="po-caption">마지막으로 확인한 수집본입니다. 게시일을 확인하세요.</p>
        )}
        {!pages[part] && (
          <div className="po-links">
            <Link to={active} cls="po-back">
              <ArrowLeft size={16} />
              {pages[active]}
            </Link>
          </div>
        )}
        <div className="po-stack panel-enter" key={path}>
          <Main />
        </div>
        <p className="po-caption po-foot">
          기사 제목과 발행 시각은 각 언론사 기준입니다. 주제 연결과 정렬은 자동으로 처리하며, 시나리오는
          조건부 해석입니다. 지표와 프로필은 각 자료의 기준일을 확인하세요.
        </p>
      </div>
    </Context.Provider>
  );
}
