import { useState } from 'react';
import {
  ChevronRight,
  Search,
  Globe2,
  ArrowUpRight,
  Landmark,
  Building2,
  Ship,
  ChartNoAxesCombined,
  MapPin,
} from 'lucide-react';
import { base, countryPath, fmt, sign, tone, external, Toggle, Bars, Line, useFile } from './shared';
type Side = { places: [string, number][]; goods: [string, number][] };
type Country = {
  name: string;
  iso2: string;
  region: string;
  sectors: string;
  series: Record<string, [number, number][]>;
  rank: Record<string, [number, number, number]>;
  trade: { year: number; url: string; in: Side; out: Side };
  companies: { asOf: string; url: string; rows: [string, string, number][] };
};
type File = { countries: Record<string, Country>; indicators: Record<string, string>; asOf: string };
const head = base + '/economy';
const names: Record<string, string> = {
  gdp: '명목 GDP',
  real: '실질 GDP',
  growth: '실질 성장률',
  pp: '1인당 GDP',
  pop: '인구',
  inflation: '물가 상승률',
  jobs: '실업률',
  account: '경상수지 / GDP',
  exGoods: '상품 수출',
  imGoods: '상품 수입',
  exports: '상품·서비스 수출',
  imports: '상품·서비스 수입',
  industry: '산업 비중',
  manufacturing: '제조업 비중',
  services: '서비스업 비중',
  farm: '농림어업 비중',
};
const units: Record<string, string> = {
  gdp: '미 달러',
  real: '2015년 불변 미 달러',
  pp: '미 달러',
  pop: '명',
  exGoods: '미 달러',
  imGoods: '미 달러',
  exports: '미 달러',
  imports: '미 달러',
};
const note: Record<string, string> = {
  real: '물가 변화를 제거한 생산 규모입니다. 2015년 가격과 환율을 기준으로 환산합니다.',
  gdp: '해당 연도 가격과 환율로 계산한 국내총생산입니다. 환율 변동에 따라서도 달러 환산액이 달라집니다.',
  growth: '전년 대비 실질 GDP 증감률입니다.',
  inflation: '소비자물가지수의 전년 대비 변화율입니다.',
  jobs: '전체 노동력에서 실업자가 차지하는 비중입니다. 국제노동기구의 모형 추정치입니다.',
  account: '상품·서비스 거래와 본원소득, 이전소득을 합친 경상수지의 명목 GDP 대비 비율입니다.',
  industry: '광업·제조업·건설업 등을 포함한 산업 부가가치의 GDP 비중입니다.',
  manufacturing: '제조업은 산업에 포함됩니다. 산업 비중에 제조업 비중을 더하지 않습니다.',
};
function money(value: number) {
  const v = Math.abs(value),
    p = value < 0 ? '−' : '';
  return p + (v >= 1e12 ? fmt(v / 1e12, 3) + '조' : v >= 1e8 ? fmt(v / 1e8, 1) + '억' : fmt(v)) + ' 달러';
}
const format = (k: string, v: number) =>
  k === 'pop'
    ? fmt(v / 1e4, 1) + '만 명'
    : k === 'pp'
      ? fmt(v, 0) + ' 달러'
      : units[k]
        ? money(v)
        : fmt(v) + '%';
const latest = (c: Country, key: string) => c.series[key]?.at(-1);
function annual(c: Country, k: string) {
  const a = c.series[k];
  if (!a || a.length < 2) return '';
  const [y, last] = a.at(-1)!,
    [yr, prev] = a.at(-2)!;
  if (y - yr !== 1 || !prev) return '';
  const delta = units[k] ? (last / prev - 1) * 100 : last - prev;
  return sign(delta) + fmt(delta) + (units[k] ? '%' : '%p');
}
function selectCountry(data: File, pick: string) {
  return (
    <select
      value={pick}
      aria-label="경제 국가 선택"
      onChange={(e) => (location.hash = countryPath(e.target.value))}
    >
      {Object.entries(data.countries).map(([k, c]) => (
        <option value={k} key={k}>
          {c.name}
        </option>
      ))}
    </select>
  );
}
function Overview({ data }: { data: File }) {
  const [region, setRegion] = useState('전체');
  const [metric, pick] = useState('growth');
  const [query, setQuery] = useState('');
  const countries = Object.entries(data.countries);
  const labels = ['gdp', 'growth', 'inflation', 'jobs', 'pp', 'exGoods', 'imGoods', 'account'];
  const rows = countries
    .filter(
      ([id, c]) =>
        (region === '전체' || c.region === region) &&
        (id + c.name + c.sectors).toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort(([a, c], [b, d]) =>
      a === 'KOR'
        ? -1
        : b === 'KOR'
          ? 1
          : (latest(d, metric)?.[1] ?? -Infinity) - (latest(c, metric)?.[1] ?? -Infinity),
    );
  const c = data.countries.KOR;
  const compare = ['gdp', 'growth', 'exGoods', 'imGoods'];
  return (
    <>
      <a className="ec-card ec-hero" href={countryPath('KOR')}>
        <div className="ec-spread">
          <h2>
            <span className="ec-flag">KR</span> 대한민국
          </h2>
          <span>
            상세 보기 <ChevronRight size={16} />
          </span>
        </div>
        <div className="ec-metrics">
          {compare.map((k) => (
            <div key={k}>
              <small>
                {names[k]} · {latest(c, k)?.[0]}
              </small>
              <b>{format(k, latest(c, k)![1])}</b>
            </div>
          ))}
        </div>
      </a>
      <section className="ec-card">
        <div className="ec-spread">
          <h2>
            <Globe2 size={21} />
            국가경제동향
          </h2>
          <small>{rows.length}개국</small>
        </div>
        <div className="ec-search">
          <label>
            <Search size={17} />
            <input
              value={query}
              type="search"
              aria-label="국가 또는 산업 검색"
              placeholder="국가 또는 산업 검색"
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <select aria-label="경제 권역" value={region} onChange={(e) => setRegion(e.target.value)}>
            {['전체', ...new Set(countries.map(([, v]) => v.region))].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </div>
        <Toggle
          values={labels.map((k) => names[k])}
          active={names[metric]}
          set={(n) => pick(labels.find((k) => names[k] === n)!)}
        />
        <p className="ec-hint">
          한국을 맨 위에 두고 나머지는 {names[metric]} 순으로 표시합니다. 국가를 누르면 상세 지표가 열립니다.
        </p>
        <div className="ec-countries">
          {rows.map(([code, c]) => {
            const point = latest(c, metric);
            return (
              <a className="ec-nation" key={code} href={countryPath(code)}>
                <div>
                  <b>{c.name}</b>
                  <small>
                    {c.region} · {code}
                  </small>
                </div>
                <Line
                  values={(c.series[metric] || []).map((v) => v[1])}
                  label={c.name + ' ' + names[metric] + ' 추이'}
                />
                <div className="ec-tradepair">
                  {['exGoods', 'imGoods'].map((k, i) => (
                    <small key={k}>
                      {i ? '수입' : '수출'} {format(k, latest(c, k)![1])} · {latest(c, k)![0]}
                    </small>
                  ))}
                </div>
                <div className="ec-value">
                  <b>{point ? format(metric, point[1]) : '자료 없음'}</b>
                  <small>
                    {point?.[0]} {annual(c, metric) && ' · 전년 ' + annual(c, metric)}
                  </small>
                </div>
                <ChevronRight size={16} />
              </a>
            );
          })}
          {!rows.length && <p>조건에 맞는 국가가 없습니다.</p>}
        </div>
        {external(
          'https://data.worldbank.org/indicator/' + data.indicators[metric],
          '세계은행 · ' + names[metric],
        )}
      </section>
    </>
  );
}
function Detail({ data, code }: { data: File; code: string }) {
  const c = data.countries[code];
  const [metric, choose] = useState('gdp');
  const [direction, switchSide] = useState('수출');
  const [regional, setRegion] = useState('growth');
  const [year, selectYear] = useState<number>();
  const [local, setLocal] = useState('권역 내 비교');
  const years = c.series.exGoods.filter(([y]) => c.series.imGoods.some(([x]) => x === y)).map(([y]) => y);
  const tradeYear = year || years.at(-1)!;
  const exportsOf = (key: string, y: number) => c.series[key].find(([d]) => d === y)?.[1];
  const ex = exportsOf('exGoods', tradeYear)!,
    im = exportsOf('imGoods', tradeYear)!;
  const rows = c.series[metric] || [];
  const last = rows.at(-1);
  const side = direction === '수출' ? c.trade.out : c.trade.in;
  const countries = Object.entries(data.countries);
  const peers = countries.filter(([, v]) => local === '전체 국가' || v.region === c.region);
  const peersYear = latest(c, regional)![0];
  const comparison = peers
    .flatMap(([, v]) => {
      const point = v.series[regional]?.find(([y]) => y === peersYear);
      return point ? [[v.name, point[1]] as [string, number]] : [];
    })
    .sort((a, b) => b[1] - a[1]);
  function dest(name: string) {
    const entry = countries.find(([, s]) => s.name === name);
    return entry ? countryPath(entry[0]) : undefined;
  }
  const groups = ['gdp', 'real', 'growth', 'pop', 'pp', 'inflation', 'jobs', 'account'];
  const tradeKeys = ['exGoods', 'imGoods', 'exports', 'imports'];
  const small = ['gdp', 'pop', 'pp', 'exGoods', 'imGoods'];
  const values = rows.map((a) => a[1]);
  const dataSource = (key: string) =>
    external(
      'https://data.worldbank.org/indicator/' + data.indicators[key] + '?locations=' + c.iso2,
      '세계은행 · ' + names[key],
    );
  return (
    <>
      <div className="ec-spread">
        <a className="ec-return" href={head}>
          ← 국가 목록
        </a>
        {selectCountry(data, code)}
      </div>
      <section className="ec-card ec-hero">
        <div className="ec-spread">
          <div>
            <small>
              {c.region} · {code}
            </small>
            <h1>{c.name} 경제</h1>
          </div>
          <a className="ec-return" href={'#/briefing/policy/country/' + code}>
            정치 프로필 <ChevronRight size={15} />
          </a>
        </div>
        <div className="ec-metrics">
          {['pop', 'gdp', 'real', 'pp'].map((k) => (
            <div key={k}>
              <small>
                {names[k]} · {latest(c, k)?.[0]}
              </small>
              <b>{format(k, latest(c, k)![1])}</b>
            </div>
          ))}
        </div>
        <small>실질 GDP는 2015년 불변 달러 기준입니다.</small>
      </section>
      <div className="ec-columns">
        <section className="ec-card">
          <h2>
            <ChartNoAxesCombined size={20} />
            경제지표 추이
          </h2>
          <div className="ec-indicator-tabs">
            <Toggle
              values={[...groups, ...tradeKeys, 'industry', 'manufacturing', 'services', 'farm']
                .filter((k) => c.series[k]?.length)
                .map((k) => names[k])}
              active={names[metric]}
              set={(n) => choose(Object.keys(names).find((k) => names[k] === n)!)}
            />
          </div>
          <select
            aria-label="분석 지표"
            className="ec-indicator-select"
            value={metric}
            onChange={(e) => choose(e.target.value)}
          >
            {Object.entries(names)
              .filter(([k]) => c.series[k]?.length)
              .map(([k, n]) => (
                <option value={k} key={k}>
                  {n}
                </option>
              ))}
          </select>
          {last && (
            <>
              <div className="ec-number">{format(metric, last[1])}</div>
              <small>
                {last[0]}년 · 전년 대비 {annual(c, metric) || '비교 자료 없음'}
              </small>
              <Line large values={values} label={names[metric] + ' 연도별 추이'} />
              <div className="ec-spread">
                <small>{rows[0][0]}년</small>
                <small>{last[0]}년</small>
              </div>
              <p>{note[metric] || names[metric] + '의 연도별 변화입니다.'}</p>
              <details>
                <summary>연도별 수치 보기</summary>
                {rows
                  .slice()
                  .reverse()
                  .map(([y, v]) => (
                    <div key={y} className="ec-spread">
                      <small>{y}</small>
                      <b>{format(metric, v)}</b>
                    </div>
                  ))}
              </details>
              {dataSource(metric)}
            </>
          )}
        </section>
        <section className="ec-card">
          <h2>
            <Landmark size={20} />
            세계 경제 규모 순위
          </h2>
          {small.map((k) => {
            const [y, rank, total] = c.rank[k];
            return (
              <div className="ec-rank" key={k}>
                <div className="ec-spread">
                  <span>
                    {names[k]} <small>{y}</small>
                  </span>
                  <b>
                    {rank}위 <small>/ {total}</small>
                  </b>
                </div>
                <div>
                  <i style={{ width: ((total - rank + 1) / total) * 100 + '%' }} />
                </div>
              </div>
            );
          })}
          <small>
            세계은행이 같은 연도에 수치를 공개한 국가·경제권의 내림차순입니다. 지역 합계는 제외했습니다.
          </small>
          <h2 className="ec-sub">강한 분야</h2>
          <div className="ec-tags">
            {c.sectors.split('·').map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
          <small>주요 수출 품목과 상장 기업을 토대로 정리했습니다.</small>
        </section>
      </div>
      <section className="ec-card">
        <div className="ec-spread">
          <h2>
            <Ship size={21} />
            상품 수출입 동향
          </h2>
          <select value={tradeYear} aria-label="무역 기준 연도" onChange={(e) => selectYear(+e.target.value)}>
            {years.map((y) => (
              <option value={y} key={y}>
                {y}년
              </option>
            ))}
          </select>
        </div>
        <div className="ec-number">
          {money(Math.abs(ex - im))} {ex >= im ? '흑자' : '적자'}
        </div>
        <div className="ec-tradebar">
          <i style={{ width: (100 * ex) / (ex + im) + '%' }} />
        </div>
        <div className="ec-spread">
          <span>수출 {money(ex)}</span>
          <span>수입 {money(im)}</span>
        </div>
        <div className="ec-yearbars">
          {years.map((y) => (
            <button key={y} onClick={() => selectYear(y)} aria-pressed={tradeYear === y}>
              {['exGoods', 'imGoods'].map((k) => (
                <i
                  key={k}
                  style={{
                    height:
                      Math.max(
                        3,
                        (100 * exportsOf(k, y)!) /
                          Math.max(...tradeKeys.slice(0, 2).flatMap((t) => c.series[t].map((p) => p[1]))),
                      ) + 'px',
                  }}
                />
              ))}
              <small>{y}</small>
            </button>
          ))}
        </div>
        <p>
          파랑은 상품 수출, 민트색은 상품 수입입니다. 막대를 누르면 선택한 해의 상품 무역수지를 볼 수
          있습니다.
        </p>
        <div className="ec-spread">
          {dataSource('exGoods')}
          {dataSource('imGoods')}
        </div>
      </section>
      <section className="ec-card">
        <div className="ec-spread">
          <h2>주요 무역국과 품목</h2>
          <small>{c.trade.year}년 · WITS</small>
        </div>
        <Toggle values={['수출', '수입']} active={direction} set={switchSide} />
        <div className="ec-columns">
          <div>
            <h3>{direction} 상대국·지역 비중</h3>
            <Bars rows={side.places} format={(n) => fmt(n) + '%'} link={dest} />
          </div>
          <div>
            <h3>{direction} 품목별 금액</h3>
            <Bars rows={side.goods} format={(n) => money(n * 1e9)} />
          </div>
        </div>
        <p>
          세계은행 WITS가 공개한 {c.trade.year}년 상품 무역 상위 5개 항목입니다. 품목은 HS 6단위 분류로, 세부
          규격이 다른 같은 종류의 상품이 포함될 수 있습니다.
        </p>
        {external(c.trade.url, '세계은행 WITS · 국가별 무역 통계')}
      </section>
      <section className="ec-card">
        <div className="ec-spread">
          <h2>
            <Building2 size={20} />
            핵심 기업 {c.companies.rows.length}곳
          </h2>
          <small>{c.companies.asOf} 수집</small>
        </div>
        <p>CompaniesMarketCap의 국가 분류와 시가총액 순입니다. 기업을 누르면 종목 페이지가 열립니다.</p>
        <div className="ec-firms">
          {c.companies.rows.map(([name, ticker, value], i) => (
            <a
              key={ticker}
              href={'https://finance.yahoo.com/quote/' + encodeURIComponent(ticker) + '/'}
              target="_blank"
              rel="noreferrer"
            >
              <i>{i + 1}</i>
              <div>
                <b>{name}</b>
                <small>{ticker}</small>
              </div>
              <strong>{money(value * 1e9)}</strong>
              <ArrowUpRight size={14} />
            </a>
          ))}
        </div>
        {external(c.companies.url, '국가별 기업 시가총액 원자료')}
      </section>
      {code === 'KOR' && (
        <section className="ec-card">
          <div className="ec-spread">
            <h2>
              <MapPin size={20} />
              국내 지역별 경제동향
            </h2>
            <small>2025년 지역소득 잠정치</small>
          </div>
          <div className="ec-columns">
            <div>
              <h3>실질 지역내총생산 성장률</h3>
              <Bars
                rows={[
                  ['수도권', 2],
                  ['전국', 1.1],
                  ['비수도권', 0.2],
                ]}
                format={(n) => fmt(n) + '%'}
              />
            </div>
            <div>
              <h3>수도권의 생산 비중 53.3%</h3>
              <p>
                서울·인천·경기의 생산 비중은 전년보다 0.5%p 커졌습니다. 충북·경기·울산은 제조업 등이 성장을
                이끌었고, 충남과 대구는 제조업·건설업 등의 생산이 줄었습니다.
              </p>
            </div>
          </div>
          {external(
            'https://www.korea.kr/briefing/policyBriefingView.do?newsId=156795751',
            '국가데이터처 · 지역소득 발표',
          )}
        </section>
      )}
      <section className="ec-card">
        <div className="ec-spread">
          <h2>
            <MapPin size={20} />
            {c.region} 경제동향
          </h2>
          <small>{peersYear}년</small>
        </div>
        <Toggle values={['권역 내 비교', '전체 국가']} active={local} set={setLocal} />
        <Toggle
          values={['growth', 'gdp', 'pp', 'jobs', 'exGoods', 'imGoods'].map((k) => names[k])}
          active={names[regional]}
          set={(n) => setRegion(Object.keys(names).find((k) => names[k] === n)!)}
        />
        <Bars rows={comparison} format={(n) => format(regional, n)} link={dest} />
        <small>
          같은 연도에 수치가 있는 {comparison.length}개국을 비교합니다. 막대 길이는 절댓값에 비례합니다.
        </small>
        {dataSource(regional)}
      </section>
    </>
  );
}
export default function Countries({ code }: { code?: string }) {
  const { data, error } = useFile<File>('economies');
  if (!data)
    return (
      <p role="status">
        {error
          ? '국가 통계를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'
          : '국가별 지표를 불러오는 중입니다.'}
      </p>
    );
  return (
    <>
      <nav className="ec-secondary" aria-label="경제 하위 메뉴">
        <a href={head} aria-current={!code ? 'page' : undefined}>
          국가경제동향
        </a>
        <a href={countryPath(code || 'KOR')} aria-current={code ? 'page' : undefined}>
          국가별 상세
        </a>
      </nav>
      {code && data.countries[code] ? (
        <Detail data={data} key={code} code={code} />
      ) : (
        <Overview data={data} />
      )}
      <small>통계 수집일 {data.asOf} · 연간 통계는 국가·지표별로 발표 시차가 있습니다.</small>
    </>
  );
}
