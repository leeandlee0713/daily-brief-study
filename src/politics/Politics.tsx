import { useEffect, useState, useMemo, type ReactNode } from 'react';
import {
  ArrowRight,
  Bookmark,
  ChevronRight,
  Search,
  Globe2,
  Landmark,
  ChartNoAxesCombined,
  BookOpen,
  ScanSearch,
  Network as Nodes,
  CalendarDays,
  ScrollText,
  Vote,
  Newspaper,
  X,
  ArrowLeft,
  Lightbulb,
  UsersRound,
} from 'lucide-react';
import type { BriefingBundle } from '../types/app';
import {
  byCount,
  codes,
  nations,
  day as dayMs,
  dateKey,
  ago,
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
  specials,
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

type Issues = BriefingBundle['issues'];
const paths = Object.entries(lists).flatMap(([scope, names]) =>
  names.map((title, i) => ({ title, to: scope + '/' + i })),
);
const leaders = [
  'JPN',
  'USA',
  'CHN',
  'DEU',
  'FRA',
  'GBR',
  'CAN',
  'AUS',
  'IND',
  'BRA',
  'UKR',
  'ITA',
  'IDN',
  'TUR',
  'MEX',
  'ZAF',
  'RUS',
];
const terms = [
  [
    '필리버스터',
    '소수파가 표결을 늦추기 위해 진행하는 무제한 토론입니다. 한국에서는 재적 의원 3분의 1 이상이 요구할 수 있습니다.',
    'dom/18',
    'https://www.law.go.kr/법령/국회법/제106조의2',
  ],
  [
    '셔틀외교',
    '정상이 상대국을 번갈아 방문하며 현안을 지속적으로 조율하는 방식입니다. 다음 방문보다 실무 협의가 이어지는지를 함께 보세요.',
    'world/23',
    'https://www.president.go.kr/speeches/dqZcmJE3',
  ],
  [
    '의결정족수',
    '안건을 의결하는 데 필요한 최소 인원입니다. 일반 법률안과 헌법 개정은 기준이 다릅니다.',
    'dom/10',
    'https://www.law.go.kr/법령/대한민국헌법/제49조',
  ],
  [
    '집단방위',
    '한 회원국에 대한 무력 공격에 다른 회원국들이 함께 대응하는 안보 체제입니다. 조약마다 대상과 대응 절차가 다릅니다.',
    'world/12',
    'https://www.nato.int/cps/en/natohq/topics_110496.htm',
  ],
  [
    '관세',
    '수입 상품 등에 부과하는 세금입니다. 적용 품목, 원산지, 무역협정에 따라 같은 물건도 세율이 달라집니다.',
    'world/19',
    'https://www.wto.org/english/tratop_e/tariffs_e/tariffs_e.htm',
  ],
];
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
  extra: '오늘의 정치 노트',
  elections: '선거 데이터',
  weekly: '주간 정세보고',
  agenda: '주요 일정',
  archive: '지난 쟁점 기록',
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
        ...specials.flatMap((s, i) => (found(s) ? [['노트', s, 'extra/' + i]] : [])),
        ...feed.items
          .filter((i) => found(i.title))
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
    <div className="po-panel po-reading">
      <div className="po-heading">
        <small>
          {s.source} · {s.at.slice(0, 16).replace('T', ' ')} KST
        </small>
        <Save story={s} name={s.title} />
      </div>
      <h2>{s.title}</h2>
      <div className="po-summary">
        <small>읽을 때 확인할 점</small>
        <p>{focus[0]?.[3] || '발표 주체와 시행 일정을 확인하고 다른 매체의 보도와 비교해 보세요.'}</p>
      </div>
      <Source url={s.url}>{s.source} 기사 원문 보기</Source>
      <Title>배경을 이어서 살펴보세요</Title>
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
      <Stories items={other} limit={5} />
    </div>
  );
}
function Ranking({ scope }: { scope: Scope }) {
  const { feed } = useDesk();
  return (
    <>
      <Stories ranked items={rank(feed, scope)} limit={5} />
      <details className="po-how">
        <summary>어떻게 선정했나요?</summary>
        <p>
          최근 7일 안에 수집한 기사 제목에서 의결·정상회담·휴전 등 주요 사건, 보도 시점, 출처와 주제 다양성을
          반영해 자동 정렬합니다. 제목이 비슷한 보도는 하나로 줄입니다.
        </p>
      </details>
    </>
  );
}
function Today() {
  const { feed, day } = useDesk();
  const values = useMemo(() => mapCounts(feed), [feed]);
  const most = Object.entries(values)
    .filter(([k, n]) => n && k !== 'KOR')
    .sort((a, b) => b[1] - a[1]);
  const [code, n] = most[0] || ['JPN', 0];
  const country = nations[code];
  const top = rank(feed, 'dom')[0];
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
            <p>국제 기사에서 가장 많이 언급된 해외 국가</p>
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
      {top && (
        <Link to="extra/9" cls="po-focus">
          <Lightbulb size={21} />
          <b>주목할 변수 · {tag(top)}</b>
          <span>{topics(top)[0]?.[3] || top.title}</span>
          <ChevronRight size={16} />
        </Link>
      )}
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
      <Title hint={day}>오늘의 정치 노트</Title>
      <div className="po-grid">
        {specials.map((t, i) => {
          const Icon = [
            UsersRound,
            Globe2,
            Nodes,
            CalendarDays,
            ScanSearch,
            ChartNoAxesCombined,
            Newspaper,
            BookOpen,
            ScrollText,
            Lightbulb,
          ][i];
          return (
            <Link to={'extra/' + i} key={t} cls="po-tile">
              <Icon size={21} />
              {t}
              <ChevronRight size={17} />
            </Link>
          );
        })}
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
          <Link to={'archive/' + scope}>
            지난 쟁점 기록 <ChevronRight size={15} />
          </Link>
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
function Extras({ i }: { i: number }) {
  const { feed, roll, day } = useDesk();
  const index = Math.floor(Date.parse(day) / dayMs);
  const list = feed.items;
  const now = list.filter((s) => s.at.startsWith(day));
  const prev = ago(day, 30);
  const other = feed.history[prev] || [];
  const term = terms[index % terms.length];
  const home = rank(feed, 'dom')[0],
    world = rank(feed, 'world')[0];
  if (i === 0) {
    const people = [
      ...roll.members.map((m) => [m.name, memberHref(m)]),
      ['이재명', 'member/이재명'],
      ['트럼프', 'country/USA/person/0'],
      ['다카이치', 'country/JPN/person/1'],
      ['김정은', 'country/PRK/person/0'],
      ['푸틴', 'country/RUS/person/0'],
      ['시진핑', 'country/CHN/person/0'],
    ];
    const seen = new Set<string>();
    const picks = people
      .flatMap(([name, to]) => {
        if (seen.has(name) || roll.members.filter((m) => m.name === name).length > 1) return [];
        seen.add(name);
        const news = list.filter((s) => s.title.includes(name) && s.at.slice(0, 10) >= ago(day, 1));
        return news.length ? [{ name, to, news }] : [];
      })
      .sort((a, b) => b.news.length - a.news.length)
      .slice(0, 3);
    return (
      <>
        {picks.map((p) => (
          <section className="po-summary" key={p.name}>
            <Jump name={p.name + ' · ' + p.news.length + '건'} to={p.to} />
            <Stories items={p.news} limit={1} />
          </section>
        ))}
        <p className="po-caption">
          오늘과 어제 수집한 기사 제목에서 이름이 자주 등장한 인물 순입니다. 이름이 같은 의원은 제외합니다.
        </p>
      </>
    );
  }
  if (i === 1) return <Country code={leaders[index % leaders.length]} />;
  if (i === 2) return <Korea i={8} />;
  if (i === 3) {
    const leading = (rows: Story[]) =>
      byCount(rows.map(tag))
        .slice(0, 3)
        .map(([name]) => name);
    const past = leading(other),
      present = leading(now);
    return (
      <>
        <p>
          각 날짜에 수집한 기사 중 제목에서 자주 나타난 의제 세 가지를 비교합니다. 수집 범위가 달라 기사 수로
          여론 변화를 판단할 수 없습니다.
        </p>
        {past.length > 0 && present.length > 0 && (
          <div className="po-summary">
            <small>두 날짜에 공통으로 등장한 주요 의제</small>
            <h3>{present.filter((t) => past.includes(t)).join(' · ') || '공통 의제 없음'}</h3>
            <p>오늘만 상위에 오른 의제 · {present.filter((t) => !past.includes(t)).join(' · ') || '없음'}</p>
          </div>
        )}
        <div className="po-duo">
          {(
            [
              [prev, other],
              [day, now],
            ] as const
          ).map(([d, rows]) => (
            <div key={d}>
              <Title>{d}</Title>
              <p>{leading(rows).join(' · ')}</p>
              <Stories items={rows} limit={5} />
            </div>
          ))}
        </div>
      </>
    );
  }
  if (i === 4) {
    const media = list.map((s) => s.title);
    const candidates = feed.bills
      .map((b) => ({
        b,
        mentions: media.filter((t) => t.includes(b.title.split('법')[0].slice(0, 8))).length,
      }))
      .filter(({ b, mentions }) => b.title.includes('법') && mentions === 0)
      .slice(0, 5);
    return (
      <>
        <p>
          수집한 기사 제목에서 법안명의 앞부분을 찾지 못한 최근 의안입니다. 실제 전체 보도량은 다를 수
          있습니다.
        </p>
        {candidates.map(({ b }) => (
          <div key={b.number} className="po-summary">
            <small>
              {b.stage} · {b.date}
            </small>
            <Source url={b.url}>{b.title}</Source>
          </div>
        ))}
        <Links paths={['dom/18']} />
      </>
    );
  }
  if (i === 5 || i === 6)
    return (
      <>
        <p>
          {i === 5
            ? '임명과 지명, 회담 연기, 외교 일정 변경을 언급한 기사입니다. 실제 결정 여부는 발표문과 비교하세요.'
            : '해외 매체의 한반도 관련 보도를 원문 제목으로 표시합니다.'}
        </p>
        <Stories
          items={list.filter((n) =>
            i === 5
              ? /임명|지명|회담.{0,10}(연기|취소)|일정 변경|내정|교체|사퇴/.test(n.title)
              : n.tags.includes('abroad'),
          )}
          limit={10}
        />
      </>
    );
  if (i === 7)
    return (
      <>
        <div className="po-summary">
          <h2>{term[0]}</h2>
          <p>{term[1]}</p>
          <Source url={term[3]}>근거 자료</Source>
        </div>
        <Links paths={[term[2]]} />
      </>
    );
  if (i === 8)
    return (
      <>
        <h3>총리 교체와 내각의 연속성</h3>
        <p>
          일본의 2024년 10월 내각 출범과 2026년 2월 제2차 다카이치 내각 출범은 모두 국회의 총리 지명 절차를
          거쳤습니다. 총리가 바뀌었는지와 총리가 다시 지명됐는지는 구분해야 합니다.
        </p>
        <Links paths={['country/JPN', 'country/JPN/power']} />
        <Japan />
      </>
    );
  return (
    <>
      {[home, world].filter(Boolean).map((s) => (
        <section className="po-summary" key={s.url}>
          <small>{tag(s)}</small>
          <h3>
            {/국회|법안/.test(s.title)
              ? '시한을 넘기면 어느 조항의 효력이 달라질까?'
              : /휴전|공습/.test(s.title)
                ? '협상 발표를 실제 이행으로 판단할 근거는 뭘까?'
                : '이 보도에서 다음으로 확인할 공식 결정은 뭘까?'}
          </h3>
          <p>{topics(s)[0]?.[3] || '발표 시점과 실제 시행 여부를 분리해 보세요.'}</p>
          <Stories items={[s]} />
        </section>
      ))}
    </>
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
    ? [
        'weekly',
        'risks',
        'dom/23',
        'world/22',
        'world/23',
        'extra/3',
        'extra/4',
        'extra/5',
        'extra/6',
        'extra/8',
        'extra/9',
      ]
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
          const [, i] = t.split('/');
          const name = titles[t] || paths.find((x) => x.to === t)?.title || specials[+i];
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
function Main({ issues }: { issues: Issues }) {
  const { feed, path, saved, save } = useDesk();
  const [part, id, mode, p] = path.split('/');
  const scope = part === 'world' ? 'world' : 'dom';
  let content: ReactNode;
  if (part === 'dom' || part === 'world') return <Explorer scope={scope} index={Number(id) || 0} />;
  if (part === 'data' || part === 'lab') return <Center lab={part === 'lab'} />;
  if (part === 'story') {
    const s =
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
  else if (part === 'country' && nations[id])
    content = (
      <Country
        code={id}
        person={mode === 'person' ? p : undefined}
        section={mode === 'power' ? '정당·권력' : undefined}
      />
    );
  else if (part === 'elections') content = <ElectionData />;
  else if (part === 'agenda') content = <Calendar />;
  else if (part === 'risks') content = <Risks />;
  else if (part === 'extra')
    content = (
      <>
        <Title>{specials[+id]}</Title>
        <Extras i={+id} />
      </>
    );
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
  else if (part === 'archive')
    content = (
      <>
        <p>기존 쟁점 정리 · {issues?.reviewed_at} 당시의 분석으로 이후 상황이 달라졌을 수 있습니다.</p>
        {(id === 'world' ? issues?.international || issues?.global : issues?.domestic)?.map((n) => (
          <details key={n.id}>
            <summary>{n.title}</summary>
            <p>{n.what}</p>
            {n.sides?.map((x) => (
              <p key={x.who}>
                <b>{x.who}</b> {x.says}
              </p>
            ))}
            <p>{n.why}</p>
            <p>{n.next}</p>
          </details>
        ))}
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
export default function Politics({ issues }: { issues: Issues }) {
  const [path, set] = useState(readHash);
  const [data, apply] = useState<[Feed, Roll]>();
  const [error, fail] = useState(false);
  const [saved, update] = useState<Saved[]>(() => {
    try {
      const items = JSON.parse(localStorage.getItem(storage) || '[]');
      return Array.isArray(items) ? items : [];
    } catch {
      return [];
    }
  });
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
      ? saved.filter((i) => i.path !== x.path)
      : [x, ...saved];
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
          <Main issues={issues} />
        </div>
        <p className="po-caption po-foot">
          기사 제목과 발행 시각은 각 언론사 기준입니다. 주제 연결과 정렬은 자동으로 처리하며, 시나리오는
          조건부 해석입니다. 지표와 프로필은 각 자료의 기준일을 확인하세요.
        </p>
      </div>
    </Context.Provider>
  );
}
