import { useState } from 'react';
import { ChevronRight, Minus, Plus } from 'lucide-react';
import shapes from './map.json';
import { nations, codes, matches, normal, number, uri, scopeOf, day as dayMs } from './model';
import {
  Link,
  Links,
  Jump,
  Source,
  Stories,
  Toggle,
  Title,
  Bars,
  Timeline,
  Network,
  Calendar,
  Save,
  useDesk,
} from './ui';

const metric: Record<string, [string, string, string, string]> = {
  wb: ['명목 GDP', '십억 달러', '세계은행', 'https://data.worldbank.org/indicator/NY.GDP.MKTP.CD'],
  vdem: [
    '선거민주주의 지수',
    ' / 1',
    'V-Dem · OWID',
    'https://ourworldindata.org/grapher/electoral-democracy-index',
  ],
  cpi: ['부패인식지수', ' / 100', '국제투명성기구', 'https://www.transparency.org/en/cpi/2025'],
  defense: ['군사비', '십억 달러', '세계은행 · SIPRI', 'https://data.worldbank.org/indicator/MS.MIL.XPND.CD'],
  defgdp: ['군사비 / GDP', '%', '세계은행 · SIPRI', 'https://data.worldbank.org/indicator/MS.MIL.XPND.GD.ZS'],
  troops: ['군 병력', '명', '세계은행 · IISS', 'https://data.worldbank.org/indicator/MS.MIL.TOTL.P1'],
  nuclear: [
    '핵탄두 추정 군사비축량',
    '기',
    'SIPRI 2026 · 퇴역분 제외',
    'https://www.sipri.org/sites/default/files/YB26%2008%20World%20Nuclear%20Forces.pdf#page=29',
  ],
  oil: ['석유', 'TWh', '에너지연구소 · OWID', 'https://ourworldindata.org/grapher/oil-production-by-country'],
  gas: [
    '천연가스',
    'TWh',
    '에너지연구소 · OWID',
    'https://ourworldindata.org/grapher/gas-production-by-country',
  ],
  rare: [
    '희토류',
    '톤',
    'USGS · 산화물 환산',
    'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-rare-earths.pdf',
  ],
  lithium: [
    '리튬',
    '톤',
    'USGS · 리튬 함량',
    'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-lithium.pdf',
  ],
};
const partySource = 'https://www.shugiin.go.jp/internet/itdb_english.nsf/html/statics/english/strength.htm';
const japanSource = 'https://www.president.go.kr/speeches/dqZcmJE3';
export function nationSource(code: string) {
  const n = nations[code];
  return n.id
    ? 'https://www.mofa.go.kr/www/nation/m_3458/view.do?seq=' + n.id
    : code === 'KOR'
      ? 'https://www.president.go.kr/'
      : 'https://nkinfo.unikorea.go.kr/';
}
export function CountrySelect({ value, change }: { value: string; change: (code: string) => void }) {
  return (
    <select aria-label="국가 선택" value={value} onChange={(e) => change(e.target.value)}>
      {codes.map((k) => (
        <option key={k} value={k}>
          {nations[k].name}
        </option>
      ))}
    </select>
  );
}
export function mapCounts(feed: ReturnType<typeof useDesk>['feed']) {
  const result: Record<string, number> = {};
  const world = feed.items.filter((s) => scopeOf(s) === 'world');
  for (const k of codes) result[k] = world.filter((s) => matches(s.title, k)).length;
  return result;
}
const conflicts: Record<string, string> = {
  UKR: '우크라이나 · 2022년 러시아의 전면 침공 이후 영토와 안전 보장이 협상의 핵심입니다.',
  RUS: '러시아 · 우크라이나 전쟁의 휴전 조건, 제재와 에너지 수출이 연결됩니다.',
  ISR: '이스라엘 · 가자지구의 휴전 이행과 민간인 보호, 인질 문제가 주요 쟁점입니다.',
  PSE: '팔레스타인 · 가자지구 구호 접근과 통치 체계에 관한 협상을 살펴보세요.',
  SDN: '수단 · 정부군과 신속지원군의 무력 충돌로 민간인 피란과 구호 문제가 이어집니다.',
  MMR: '미얀마 · 군부와 저항세력, 소수민족 무장단체 사이의 충돌을 살펴보세요.',
  YEM: '예멘 · 정부 측과 후티 세력의 대립은 홍해 해상 운송에도 영향을 줍니다.',
};
// Singapore is too small for the simplified coastlines. Add a point at the same map scale.
const regions = [...shapes, ['SGP', 'M849,251a2.5,2.5 0 1,0 5,0a2.5,2.5 0 1,0 -5,0']];
export function WorldMap({
  values,
  code = '',
  mini = false,
  conflict = false,
  parties = false,
}: {
  values: Record<string, number>;
  code?: string;
  mini?: boolean;
  conflict?: boolean;
  parties?: boolean;
}) {
  const [zoom, setZoom] = useState(1);
  const [hover, show] = useState('');
  const max = Math.max(1, ...Object.values(values));
  return (
    <div className={'po-map' + (mini ? ' mini' : '')}>
      {!mini && (
        <div className="po-zoom">
          <span aria-live="polite">{nations[hover]?.name || `주요 국가·지역 ${codes.length}곳`}</span>
          <button disabled={zoom === 1} aria-label="지도 축소" onClick={() => setZoom(zoom - 1)}>
            <Minus size={16} />
          </button>
          <button disabled={zoom === 4} aria-label="지도 확대" onClick={() => setZoom(zoom + 1)}>
            <Plus size={16} />
          </button>
        </div>
      )}
      <div data-no-swipe className="po-atlas">
        <svg
          viewBox="0 0 1080 432"
          style={{ width: zoom * 100 + '%' }}
          aria-label="세계 지도"
        >
          {regions.map(([k, path]) => {
            if (!nations[k])
              return <path key={k} d={path} fill="#232f40" stroke="#101c30" fillRule="evenodd" aria-hidden />;
            const intensity = values[k] ? Math.max(0.25, Math.pow(values[k] / max, 0.42)) : 0;
            const fill =
              k === hover || code === k
                ? '#5de3cd'
                : intensity
                  ? conflict
                    ? '#ff876e'
                    : '#4c9bff'
                  : '#354459';
            return (
              <a
                href={uri('country/' + k + (parties ? '/power' : ''))}
                key={k}
                aria-label={nations[k].name}
                tabIndex={-1}
                onMouseEnter={() => show(k)}
                onMouseLeave={() => show('')}
              >
                <title>{nations[k].name}</title>
                <path
                  d={path}
                  fill={fill}
                  fillOpacity={k === hover || k === code ? 1 : intensity || 0.77}
                  stroke="#101c30"
                  strokeWidth="1.1"
                  fillRule="evenodd"
                />
              </a>
            );
          })}
        </svg>
      </div>
      {!mini && (
        <div className="po-legend">
          {parties ? (
            <>
              <b />
              정당 자료 수록
            </>
          ) : (
            <>
              <i />
              {conflict ? '주요 분쟁 사례' : '낮음'}
              {!conflict && (
                <>
                  <b /> 높음
                </>
              )}
            </>
          )}
          <span>진회색 · 선택 범위 밖</span>
          <Source url="https://www.naturalearthdata.com/">Natural Earth</Source>
        </div>
      )}
    </div>
  );
}
function MapPanel({ conflict = false }: { conflict?: boolean }) {
  const { feed } = useDesk();
  const [selected, select] = useState(conflict ? 'UKR' : 'JPN');
  const [mode, change] = useState('보도량');
  const values = conflict ? Object.fromEntries(Object.keys(conflicts).map((k) => [k, 1])) : mapCounts(feed);
  const filter = /선거|총선|대선|투표|시위|탄핵|쿠데타|내각|퇴진/;
  if (mode === '선거·시위')
    for (const k of codes)
      values[k] = feed.items.filter((s) => matches(s.title, k) && filter.test(s.title)).length;
  return (
    <>
      {!conflict && <Toggle items={['보도량', '선거·시위']} active={mode} pick={change} />}
      <WorldMap values={values} code={selected} conflict={conflict} />
      {conflict ? (
        <>
          <p className="po-caption">
            분쟁 관련 국가·지역을 표시합니다. 전선과 점령 범위는 표시하지 않습니다.
          </p>
          <Toggle
            items={Object.keys(conflicts).map((k) => nations[k].name)}
            active={nations[selected].name}
            pick={(s) => select(codes.find((k) => nations[k].name === s)!)}
          />
          <p>{conflicts[selected]}</p>
          <Source url="https://www.crisisgroup.org/crisiswatch">국제위기그룹 · CrisisWatch</Source>
        </>
      ) : (
        <>
          <p className="po-caption">
            주요 국가·지역 {codes.length}곳의 이름이나 주요 인물이 기사 제목에 나온 횟수입니다. 한 기사가 여러 곳에 포함될 수 있습니다.
          </p>
          <CountrySelect value={selected} change={select} />
        </>
      )}
      <div className="po-links">
        <Jump to={'country/' + selected} name={nations[selected].name + ' 정치 프로필'} />
      </div>
      <Stories
        items={feed.items.filter(
          (s) => matches(s.title, selected) && (mode === '보도량' || filter.test(s.title)),
        )}
        limit={4}
      />
    </>
  );
}
export function Compare({ kind = 'general' }: { kind?: string }) {
  const keys =
    kind === 'resource'
      ? ['oil', 'gas', 'rare', 'lithium']
      : kind === 'mil'
        ? ['defense', 'defgdp', 'troops', 'nuclear']
        : ['wb', 'vdem', 'cpi', 'defense', 'defgdp'];
  const [k, select] = useState(keys[0]);
  const [countries, set] = useState(['KOR', 'JPN', 'USA', 'CHN']);
  const [add, change] = useState('DEU');
  const [name, unit, source, url] = metric[k];
  const order = codes
    .filter((c) => nations[c].metrics[k])
    .sort((a, b) => nations[b].metrics[k][1] - nations[a].metrics[k][1]);
  const visible = kind === 'general' ? countries.filter((c) => order.includes(c)) : order.slice(0, 8);
  const value = (c: string) => nations[c].metrics[k];
  const chart: [string, number][] = visible.map((c) => [nations[c].name + ' · ' + value(c)[0], value(c)[1]]);
  return (
    <>
      <Toggle
        active={name}
        items={keys.map((c) => metric[c][0])}
        pick={(s) => select(keys.find((c) => metric[c][0] === s)!)}
      />
      {kind === 'general' ? (
        <>
          <div className="po-links">
            <CountrySelect value={add} change={change} />
            <button
              className="po-jump"
              disabled={countries.includes(add) || countries.length >= 8}
              onClick={() => set([...countries, add])}
            >
              비교에 추가
            </button>
          </div>
          <div className="po-links">
            {countries.map((c) => (
              <button className="po-chip" key={c} onClick={() => set(countries.filter((x) => x !== c))}>
                {nations[c].name}
                {!value(c) && ' · 자료 없음'} ×
              </button>
            ))}
          </div>
        </>
      ) : (
        <WorldMap values={Object.fromEntries(order.map((c) => [c, value(c)[1]]))} />
      )}
      <Title hint={'단위 · ' + unit}>
        {name}
        {kind === 'resource' ? ' 생산량' : ''}
      </Title>
      {!!chart.length ? (
        <Bars values={chart} to={(s) => 'country/' + visible[chart.findIndex((x) => x[0] === s)]} />
      ) : (
        <p>비교할 국가를 선택하세요.</p>
      )}
      <p className="po-caption">
        {k === 'cpi'
          ? '점수가 높을수록 공공부문 부패를 낮게 인식합니다.'
          : k === 'vdem'
            ? '선거와 결사·표현의 자유 등 선거민주주의 수준을 0~1로 표시합니다.'
            : kind === 'resource'
              ? '선정한 국가·지역의 2025년 생산량 기준입니다. 석유·가스는 에너지량, 광물은 채굴량 추정치입니다. 주요 생산국과 수출국의 순위는 다를 수 있습니다.'
              : kind === 'mil'
                ? '선정한 국가·지역 중 공개 수치가 높은 8곳입니다. 병력은 2020년 자료이며 군사비·병력만으로 전투력을 판단할 수 없습니다.'
                : '국가명 옆 연도는 관측 연도입니다. 국가를 누르면 프로필이 열려요.'}
      </p>
      <Source url={url}>{source}</Source>
    </>
  );
}
const highlights: Record<string, string[]> = {
  JPN: [
    '의회가 총리를 지명하고 내각은 국회에 공동으로 책임집니다.',
    '총리 선출과 예산 의결에서는 중의원의 결정이 우선하는 경우가 있습니다.',
    'https://japan.kantei.go.jp/constitution_and_government_of_japan/constitution_e.html',
  ],
  USA: [
    '대통령은 행정부를 이끌고 연방의회는 상·하원으로 나뉩니다.',
    '상원은 주요 인사 인준과 조약 동의에 참여합니다.',
    'https://constitution.congress.gov/',
  ],
  KOR: [
    '유권자가 대통령과 국회의원을 각각 직접 선출합니다.',
    '국회는 법률안과 예산안을 의결하고 국정감사를 실시합니다.',
    'https://www.law.go.kr/법령/대한민국헌법',
  ],
  CHN: [
    '당 총서기, 국가주석, 중앙군사위원회 주석은 서로 다른 직책입니다.',
    '당의 결정이 전국인민대표대회 입법과 국무원 집행으로 이어지는 과정을 살펴보세요.',
    'https://english.www.gov.cn/',
  ],
};
export function Country({ code, person, section }: { code: string; person?: string; section?: string }) {
  const country = nations[code];
  const { feed } = useDesk();
  const [tab, set] = useState(section || '개요');
  const { name, people, history, system, chamber, parties, metrics } = country;
  const profile = highlights[code];
  const chosen = person !== undefined ? people[+person] : undefined;
  const path = 'country/' + code;
  const panel = chosen ? '인물' : tab;
  const options = ['개요', '인물', '정당·권력', '정치사', '지표'];
  const title = chosen || name;
  return (
    <>
      <div className="po-heading">
        <h2>{title}</h2>
        <Save name={title} target={chosen ? path + '/person/' + person : path} />
      </div>
      <small>
        {country.region} · {country.capital || '수도 정보 미수록'} · 2026.12.31 수집
      </small>
      <div className="po-links">
        {chosen ? (
          <Jump to={path} name={name + ' 전체 프로필'} />
        ) : (
          <CountrySelect value={code} change={(c) => (location.hash = uri('country/' + c))} />
        )}
        <Source url={nationSource(code)}>
          {country.id ? '외교부 국가정보' : code === 'KOR' ? '청와대' : '통일부 북한정보포털'}
        </Source>
      </div>
      {!chosen && <Toggle items={options} active={panel} pick={set} />}
      {panel === '개요' && (
        <div className="po-summary">
          <small>정치체제</small>
          <h3>{system || '외교부 원문에서 확인'}</h3>
          {chamber && <p>{chamber}</p>}
          {parties && <p>{parties}</p>}
        </div>
      )}
      {['인물', '개요'].includes(panel) && !chosen && (
        <>
          <Title hint="직책별">주요 인물</Title>
          {people.length ? (
            people.map((p, i) => (
              <Link key={p + i} to={path + '/person/' + i} cls="po-row">
                <strong>{p}</strong>
                <ChevronRight size={17} />
              </Link>
            ))
          ) : (
            <p>인물 정보가 공개 자료에 없습니다.</p>
          )}
        </>
      )}
      {chosen && (
        <>
          {code === 'JPN' && chosen.includes('다카이치') ? (
            <>
              <p>
                나라현 제2구를 지역구로 둔 중의원 의원으로 총무대신을 지냈습니다. 자유민주당 총재로서 당을
                이끌고, 총리로서 내각을 지휘합니다.
              </p>
              <Source url="https://www.jimin.jp/member/100414.html">자유민주당 · 의원 약력</Source>
              <Timeline
                steps={[
                  '2025.10.21 다카이치 내각 출범',
                  '2026.02.18 중의원·참의원 지명을 거쳐 제2차 내각 출범',
                  '2026.05.19 안동에서 한일 정상회담과 공동언론발표',
                ]}
              />
              <Source url="https://japan.kantei.go.jp/105/actions/202602/_00001.html">
                일본 총리관저 · 총리 지명
              </Source>
              <div className="po-links">
                <Jump to="country/JPN/power" name="자유민주당 · 연립여당과 의회" />
                <Jump to="world/23/JPN" name="대한국 외교와 한일관계 전망" />
              </div>
            </>
          ) : (
            <>
              {code === 'USA' && chosen.includes('트럼프') && (
                <>
                  <Timeline steps={['2017년 제45대 미국 대통령 취임', '2025년 제47대 미국 대통령 취임']} />
                  <Source url="https://www.whitehouse.gov/presidents/donald-j-trump/">
                    미 백악관 · 대통령 약력
                  </Source>
                </>
              )}
              {code === 'CHN' && chosen.includes('시진핑') && (
                <>
                  <p>2012년 중국 공산당 중앙위원회 총서기로 선출됐습니다.</p>
                  <Source url="https://na.china-embassy.gov.cn/eng/zngx/xwdt/201211/t20121120_7709511.htm">
                    중국 대사관 · 선출 당시 약력
                  </Source>
                </>
              )}
              {code === 'KOR' && <Jump to="member/이재명" name="이재명 대통령 약력과 발언" />}
              <div className="po-summary">
                <small>
                  {name} · {chosen.split(' · ')[0]}
                </small>
                <h3>{system}</h3>
                <p>{chamber}</p>
                <p>{profile?.[0]}</p>
              </div>
              <Jump to={path + '/power'} name="정당과 권력 구조" />
            </>
          )}
          <Title>인물 관련 기사</Title>
          <Stories
            items={feed.items.filter((i) =>
              chosen
                .split(/[ ·(]/)
                .some((x) => x.length >= 3 && !/대통령|장관|총리|국가원수/.test(x) && i.title.includes(x)),
            )}
            limit={4}
          />
        </>
      )}
      {panel === '정당·권력' && (
        <>
          <p>{system}</p>
          <p>{chamber}</p>
          <p>{parties || '정당별 정보는 공식 국가정보에서 확인하세요.'}</p>
          {profile && (
            <>
              <Timeline steps={profile.slice(0, 2)} />
              <Source url={profile[2]}>제도 원문</Source>
            </>
          )}
          {people.length >= 2 && (
            <Network
              center={name}
              items={people
                .slice(0, 6)
                .map((p, i) => [
                  (p.split(' · ')[1] || p).split('(')[0].slice(0, 10),
                  p.split(' · ')[0].slice(0, 9),
                  path + '/person/' + i,
                ])}
            />
          )}
          {code === 'JPN' && (
            <>
              <Title hint="2026.09.24 · 회파">중의원 465석</Title>
              <Bars
                values={[
                  ['자유민주당', 315],
                  ['중도계', 47],
                  ['일본유신회', 36],
                  ['국민민주당', 28],
                  ['그 외 재적', 38],
                  ['공석', 1],
                ]}
                unit="석"
              />
              <p>
                외교부는 자유민주당과 일본유신회를 연립여당으로 분류합니다. 회파와 소속 정당의 인원은 다를 수
                있습니다.
              </p>
              <Source url={partySource}>일본 중의원 회파별 현황</Source>
              <div className="po-links">
                <Jump to="country/JPN/person/1" name="다카이치 사나에" />
                <Jump to="world/23/JPN" name="한일관계 전망" />
              </div>
            </>
          )}
        </>
      )}
      {panel === '정치사' && (
        <>
          {history.length ? (
            <Timeline steps={history} />
          ) : (
            <p>이 국가의 연표는 수록되지 않았습니다. 국가정보 원문을 확인하세요.</p>
          )}
        </>
      )}
      {panel === '지표' && (
        <>
          {Object.entries(metrics).map(([k, [year, v]]) => (
            <div className="po-row" key={k}>
              <div>
                <b>{metric[k][0]}</b>
                <small>
                  {year} · <Source url={metric[k][3]}>{metric[k][2]}</Source>
                </small>
              </div>
              <strong>
                {number(v)} {metric[k][1]}
              </strong>
            </div>
          ))}
          <Links paths={['world/11', 'world/16']} />
        </>
      )}
      {!chosen && (
        <>
          <Title>{name} 관련 보도</Title>
          <Stories items={feed.items.filter((s) => matches(s.title, code))} limit={4} />
        </>
      )}
      <Links paths={['world/1', 'world/23']} />
    </>
  );
}
export function Directory({ i }: { i: number }) {
  const [q, set] = useState('');
  const [region, pick] = useState('전체');
  const [selected, choose] = useState('JPN');
  const scope = codes.filter(
    (k) =>
      (region === '전체' || nations[k].region === region) &&
      (i !== 7 || nations[k].people.length) &&
      (i !== 8 || nations[k].parties) &&
      (i !== 10 || nations[k].history.length),
  );
  const found = scope.filter((k) =>
    normal([nations[k].name, ...nations[k].people, nations[k].parties || '', k].join(' ')).includes(
      normal(q),
    ),
  );
  const active = found.includes(selected) ? selected : found[0];
  return (
    <>
      {i === 8 && (
        <>
          <WorldMap parties values={Object.fromEntries(scope.map((c) => [c, 1]))} />
          <p className="po-caption">
            파란색 국가를 누르면 정당과 의회 정보가 열립니다. 정당별 자료를 수록한 국가만 아래 검색 결과에
            표시합니다.
          </p>
        </>
      )}
      {i === 10 && <p className="po-caption">국가별 정치사 연표를 수록한 곳만 검색 결과에 표시합니다.</p>}
      <div className="po-search">
        <input
          type="search"
          value={q}
          placeholder="국가, 지도자, 정당 검색"
          aria-label="국가 검색"
          onChange={(e) => set(e.target.value)}
        />
        <select value={region} aria-label="권역" onChange={(e) => pick(e.target.value)}>
          {['전체', ...new Set(codes.map((k) => nations[k].region))].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <div className="po-links">
        <small>{q || region !== '전체' ? '검색 결과' : '주요 국가·지역'} {found.length}곳</small>
        {[...new Set(['JPN', 'USA', 'CHN', 'KOR', 'RUS', 'GBR', 'FRA', 'DEU', 'IND', ...found])]
          .filter((k) => found.includes(k))
          .slice(0, 9)
          .map((k) => (
            <button key={k} className="po-chip" aria-pressed={k === active} onClick={() => choose(k)}>
              {nations[k].name}
            </button>
          ))}
      </div>
      {active ? (
        <Country
          key={active}
          code={active}
          section={['개요', '인물', '정당·권력', '정당·권력', '정치사'][i - 6]}
        />
      ) : (
        <p>
          이 항목에서 찾을 수 없습니다. <Jump to="world/6" name="주요 국가 보기" />
        </p>
      )}
    </>
  );
}
export function Japan() {
  return (
    <>
      <Title>한일관계 · 정상 간 합의가 집행으로 이어질까</Title>
      <p>
        2026년 5월 안동 회담에서 두 정상은 공급망 협력을 확대하기로 했습니다. 셔틀외교의 성과를 보려면 다음
        회담 개최 여부와 실무 협의 결과를 함께 봐야 합니다.
      </p>
      <Source url={japanSource}>청와대 · 5월 19일 한일 공동언론발표</Source>
      <div className="po-summary">
        <b>조건별 전망</b>
        <p>
          공동사업의 품목과 담당 부처가 정해지면 기업의 대체 조달 준비가 구체화될 수 있습니다. 일정만 발표되면
          집행 여부는 다음 실무회의까지 열려 있습니다.
        </p>
      </div>
      <div className="po-links">
        <Jump to="country/JPN" name="일본 정치 프로필" />
        <Jump to="country/JPN/power" name="자민당과 중의원" />
        <Jump to="country/JPN/person/1" name="다카이치 사나에" />
      </div>
    </>
  );
}
export function World({ i }: { i: number }) {
  const { feed, day } = useDesk();
  const [sector, choose] = useState('전체');
  if (i === 1 || i === 13) return <MapPanel conflict={i === 13} />;
  if (i === 3 || i === 5) return <Calendar only={i === 3 ? '선거' : '외교'} />;
  if (i >= 6 && i <= 10) return <Directory i={i} />;
  if ([11, 16, 20].includes(i))
    return <Compare kind={i === 16 ? 'mil' : i === 20 ? 'resource' : 'general'} />;
  if (i === 12)
    return (
      <>
        <Network
          center="미국"
          items={[
            ['한국', '상호방위조약', 'country/KOR'],
            ['일본', '안보조약', 'country/JPN'],
            ['캐나다', 'NATO', 'country/CAN'],
            ['독일', 'NATO', 'country/DEU'],
            ['호주', 'ANZUS', 'country/AUS'],
            ['영국', 'NATO', 'country/GBR'],
          ]}
        />
        <p>미국을 중심으로 조약 관계가 확인되는 사례입니다. 조약별 적용 범위와 의사 결정 절차가 다릅니다.</p>
        <div className="po-links">
          <Source url="https://www.nato.int/cps/en/natohq/topics_52044.htm">NATO 회원국</Source>
          <Source url="https://www.state.gov/u-s-collective-defense-arrangements/">
            미 국무부 방위조약 목록
          </Source>
        </div>
        <Links paths={['world/15', 'world/13']} />
      </>
    );
  if (i === 15)
    return (
      <>
        {[
          [
            'UN',
            '총회는 전체 회원국이 참여합니다. 안전보장이사회는 국제 평화와 안전에 관한 결정을 내리고 상임이사국은 실질 사안에 거부권이 있습니다.',
            'https://www.un.org/en/about-us/main-bodies',
          ],
          [
            'NATO',
            '북대서양이사회가 합의로 결정합니다. 조약 제5조는 무력 공격에 대한 집단 방위의 근거입니다.',
            'https://www.nato.int/cps/en/natohq/topics_110496.htm',
          ],
          [
            'EU',
            '유럽위원회가 법안을 제안하고 일반 입법절차에서는 유럽의회와 이사회가 함께 채택합니다.',
            'https://european-union.europa.eu/institutions-law-budget/institutions-and-bodies_en',
          ],
          [
            'BRICS',
            '회원국이 순번제로 의장을 맡아 정상회의와 분야별 협의를 주도합니다. 신개발은행은 인프라 사업 등에 자금을 지원합니다.',
            'https://brics.br/en/about-the-brics',
          ],
          [
            'ASEAN',
            '정상회의를 중심으로 동남아 회원국이 협의하고, 기본적으로 합의를 통해 의사결정을 합니다.',
            'https://asean.org/our-communities/asean-political-security-community/rules-based-people-oriented-people-centred-asean/asean-charter/',
          ],
        ].map(([n, t, u]) => (
          <div className="po-summary" key={n}>
            <Source url={u}>{n}</Source>
            <p>{t}</p>
          </div>
        ))}
      </>
    );
  if (i === 21)
    return (
      <>
        {[
          [
            '호르무즈 해협',
            '페르시아만의 석유·LNG 수출 항로입니다. 통항 제한 시 한국의 원유 도입 단가와 운송 보험료를 확인하세요.',
            'IRN',
          ],
          [
            '대만해협',
            '동아시아 컨테이너 항로와 반도체 공급망에 인접합니다. 항로 변경에 따른 납기 지연이 관건입니다.',
            'TWN',
          ],
          [
            '수에즈 운하',
            '유럽과 아시아를 연결합니다. 홍해 항로의 위험이 커지면 희망봉 우회로 운항일과 비용이 늘어납니다.',
            'EGY',
          ],
        ].map(([name, text, c]) => (
          <div className="po-summary" key={name}>
            <h3>{name}</h3>
            <p>{text}</p>
            <Jump to={'country/' + c} />
          </div>
        ))}
        <Source url="https://www.eia.gov/international/analysis/special-topics/World_Oil_Transit_Chokepoints">
          미 에너지정보청 · 해상 요충지
        </Source>
      </>
    );
  if (i === 22)
    return (
      <>
        {[30, 90].map((n) => (
          <div key={n} className="po-summary">
            <h3>
              향후 {n}일 · {new Date(Date.parse(day) + n * dayMs).toISOString().slice(0, 10)}까지
            </h3>
            <p>
              {n === 30
                ? '회담 공동성명, 휴전 감시체계 합의와 선거일 변경이 첫 변수입니다. 합의문에 이행 시한이 있으면 후속 회의 일정을 확인하세요.'
                : '무역 규제가 실제 통관에 적용되는지, 선거 이후 연정 구성이 정책 기조를 바꾸는지 살펴보세요. 유예기간이 길어지면 영향도 뒤로 밀릴 수 있습니다.'}
            </p>
          </div>
        ))}
        <Calendar />
        <Links paths={['world/23', 'world/19']} />
      </>
    );
  const filter: Record<number, RegExp> = {
    2: /총리|트럼프|시진핑|다카이치|푸틴|정상회담|마크롱/,
    4: /쿠데타|정권|내각|시위|퇴진|탄핵|사임|붕괴|해산/,
    14: /미중|中美|중국|시진핑|반도체|희토류/,
    17: /북한|김정은|北|평양|남북/,
    18: /제재|동결|금수|블랙리스트|수출통제/,
    19: /관세|무역|통상|수출통제|FTA|수출규제/,
    23: /한국|한일|한미|한중|한국산|외교부|공급망/,
  };
  const intro: Record<number, string> = {
    2: '정상 발언과 공동성명, 각국의 후속 조치를 구분해 살펴보세요.',
    4: '시위와 내각 교체는 서로 다른 단계입니다. 사임 수리, 의회 신임 표결, 선거 공고가 있었는지 확인하세요.',
    14: '관세율은 시장 진입 비용에, 반도체와 희토류 수출통제는 생산 가능 여부에 영향을 줍니다. 정상회담에서 합의한 예외와 허가 조건이 관건입니다.',
    17: '북한 매체의 주장, 한국 정부 발표, 제3국의 확인을 구분해 살펴보세요.',
    18: '제재 명단과 금융·수출 제한을 구분하세요. 대상 기업이 추가되면 거래 은행과 공급망을 거쳐 결제 일정에도 영향을 줄 수 있습니다.',
    19: '발표된 관세와 실제 적용세율은 품목·원산지·시행일에 따라 달라집니다.',
    23: '통상 조치는 수출 단가에, 해상 운송 차질은 에너지 조달 비용에 영향을 줍니다. 안보 협의는 공동성명과 후속 회의로 나누어 확인하세요.',
  };
  const rivalry: Record<string, RegExp> = {
    전체: /./,
    통상: /수출|무역|관세|공급망|희토류/,
    기술: /반도체|AI|칩|기술|우주/,
    안보: /대만|군사|미사일|국방|항모|함대/,
    외교: /시진핑|트럼프|회담|외교|순방/,
  };
  const rows = feed.items.filter((s) => {
    if (i === 14) return /미·?중|中美|對中|중국|시진핑|美中/.test(s.title) && rivalry[sector].test(s.title);
    if (i === 4 && /잠실|여야|서울|국민의힘|더불어민주당|대법원장|윤석열/.test(s.title)) return false;
    return filter[i]?.test(s.title) && (i === 17 || i === 23 || scopeOf(s) === 'world');
  });
  return (
    <>
      {i === 23 && <Japan />}
      <p>{intro[i]}</p>
      {i === 14 && <Toggle items={Object.keys(rivalry)} active={sector} pick={choose} />}
      {i === 18 && (
        <div className="po-summary">
          <small>대북 제재 · 유엔 안보리</small>
          <h3>결의 1718호와 후속 결의</h3>
          <Timeline
            steps={[
              '2006년 핵실험 이후 무기 관련 거래 제한과 지정 대상의 자산 동결 등 도입',
              '2017년 후속 결의로 석탄 수출 금지와 정제유 공급 상한 등 확대',
            ]}
          />
          <Source url="https://main.un.org/securitycouncil/en/sanctions/1718">
            유엔 제재위원회 · 결의와 예외
          </Source>
        </div>
      )}
      {i === 23 && (
        <>
          <Title>한국에 미치는 영향과 확인할 지표</Title>
          {[
            [
              '경제 · 해상운송',
              '항로가 길어지면 도입 비용이 늘어날 수 있습니다. 원유 수입 단가와 운임이 함께 오르는지 확인하세요.',
              'world/21',
            ],
            [
              '산업 · 반도체',
              '수출통제가 강화되면 한국 기업의 해외 공장에 장비를 들여오는 시점이 달라질 수 있습니다. 품목별 예외와 허가 기간이 관건입니다.',
              'world/14',
            ],
            [
              '안보 · 한반도',
              '대화 재개 가능성은 실무 접촉과 회담 일정이 확인되는지, 군사 활동에 변화가 있는지 함께 살펴야 합니다.',
              'world/17',
            ],
          ].map(([name, detail, path]) => (
            <div key={name} className="po-summary">
              <Jump name={name} to={path} />
              <p>{detail}</p>
            </div>
          ))}
        </>
      )}
      {i === 18 && (
        <div className="po-links">
          <Source url="https://sanctionssearch.ofac.treas.gov/">미국 OFAC 명단</Source>
          <Source url="https://main.un.org/securitycouncil/en/content/un-sc-consolidated-list">
            유엔 통합 명단
          </Source>
        </div>
      )}
      {i === 19 && (
        <Source url="https://www.wto.org/english/tratop_e/tariffs_e/tariffs_e.htm">WTO 관세 자료</Source>
      )}
      <Stories items={rows} />
      <Links
        paths={
          i === 17
            ? ['country/PRK', 'world/12']
            : i === 14
              ? ['country/USA', 'country/CHN', 'world/20']
              : ['world/6', 'world/1', 'world/22']
        }
      />
    </>
  );
}
