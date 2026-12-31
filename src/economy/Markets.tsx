import { useState } from 'react';
import {
  Activity,
  ChartNoAxesCombined,
  Landmark,
  Coins,
  Layers,
  Boxes,
  Flame,
  Factory,
  ChevronDown,
} from 'lucide-react';
import { type BriefingBundle, type NormalizedQuote as Quote } from '../types/app';
import { base, external, fmt, Line, sign, tone, Toggle, useFile } from './shared';
const sectors: Record<string, string[]> = {
  반도체: ['005930.KS', '000660.KS', 'NVDA', 'TSM', 'AVGO', 'ASML'],
  '플랫폼·소프트웨어': ['035420.KS', 'MSFT', 'GOOGL', 'META', 'AMZN', 'AAPL'],
  자동차: ['005380.KS', '000270.KS', 'TSLA', 'TM', 'GM'],
  배터리: ['373220.KS', '006400.KS', '300750.SZ'],
  조선: ['009540.KS', '329180.KS', '042660.KS', '010140.KS'],
  '항공·방산': ['012450.KS', 'LMT', 'RTX', 'RHM.DE'],
  '건설·인프라': ['000720.KS', 'CAT', 'VMC'],
  에너지: ['096770.KS', '010950.KS', 'XOM', 'CVX'],
  '철강·소재': ['005490.KS', 'FCX', 'BHP'],
  금융: ['105560.KS', '055550.KS', 'JPM', 'GS'],
  '제약·바이오': ['207940.KS', '068270.KS', 'LLY', 'NVO'],
};
const groups = ['주요 지수', '금리', '환율', '채권', 'ETF', '원자재', '위험지표', '분야별'];
const paths = ['indices', 'rates', 'fx', 'bonds', 'etf', 'commodities', 'risk', 'sectors'];
const icons = [ChartNoAxesCombined, Landmark, Coins, Layers, Boxes, Flame, Activity, Factory];
const etfs = [
  'IGV',
  'SOXX',
  'LIT',
  'ITA',
  'PAVE',
  'XLE',
  'XLB',
  'XLF',
  'XBI',
  'SPY',
  'QQQ',
  'TLT',
  'IEF',
  'GLD',
  'HYG',
];
type Rate = { label: string; url: string; points: [string, number][] };
type Rates = Record<string, Rate>;
function category(q: Quote) {
  const k = q.symbol;
  if (etfs.includes(k)) return 4;
  if (Object.values(sectors).some((row) => row.includes(k))) return 7;
  if (['^TNX', '^IRX', '^FVX', '^TYX'].includes(k)) return 3;
  if (['^VIX', 'BTC-USD'].includes(k)) return 6;
  if (k.endsWith('=F')) return 5;
  if (k.endsWith('=X') || k === 'DX-Y.NYB') return 2;
  return 0;
}
const asPrice = (q: Quote) =>
  q.price == null
    ? '—'
    : (q.unit === '$' || q.unit === '€' ? q.unit : '') +
      fmt(q.price, q.symbol.endsWith('=X') ? 4 : 2) +
      (!q.unit || ['$', '€', 'pt'].includes(q.unit) ? '' : q.unit);
const change = (q: Quote) => (q.changePct == null ? '—' : sign(q.changePct) + fmt(q.changePct) + '%');
const color = (value: number) => (value >= 0 ? '#ff7177' : '#599bff');
function QuoteList({ quotes }: { quotes: Quote[] }) {
  return (
    <div className="ec-rows">
      {quotes.map((q) => {
        const values = (q.series || []).map((p) => p[1]);
        return (
          <details key={q.symbol}>
            <summary>
              <div>
                <b>{q.label}</b>
                <small>
                  {q.symbol} · {q.tradingDate}
                  {q.status === 'stale' ? ' · 이전 수집' : ''}
                </small>
              </div>
              <Line values={values} label={q.label + ' 추이'} tint={color(q.changePct || 0)} />
              <div className="ec-value">
                <b>{asPrice(q)}</b>
                <small className={tone(q.changePct || 0)}>{change(q)}</small>
              </div>
              <ChevronDown size={16} />
            </summary>
            <div className="ec-expand">
              <Line values={values} large label={q.label + ' 가격 추이'} tint={color(q.changePct || 0)} />
              <div className="ec-spread">
                <small>{q.series.length ? new Date(q.series[0][0]).toISOString().slice(0, 10) : ''}</small>
                <small>{q.tradingDate}</small>
              </div>
              <div className="ec-spread">
                <span>
                  전일 종가 <b>{q.prev == null ? '—' : fmt(q.prev, 4)}</b>
                </span>
                <span>
                  52주 고점 대비 <b>{q.drawdownPct == null ? '—' : fmt(q.drawdownPct) + '%'}</b>
                </span>
              </div>
              {external(
                'https://finance.yahoo.com/quote/' + encodeURIComponent(q.symbol) + '/',
                'Yahoo Finance · ' + q.currency,
              )}
            </div>
          </details>
        );
      })}
    </div>
  );
}
function Interest({ series, bonds }: { series: Rates; bonds: boolean }) {
  const options = Object.keys(series).filter((k) => k.startsWith('BC_') === bonds);
  const [picked, set] = useState('');
  const k = options.includes(picked) ? picked : options[0];
  const current = series[k];
  if (!current) return <p>금리 자료가 없습니다.</p>;
  const last = (key: string) => series[key].points.at(-1)![1];
  const rates = options.map(last);
  const spread = series.BC_10YEAR && series.BC_2YEAR ? last('BC_10YEAR') - last('BC_2YEAR') : null;
  const values = current.points.map((p) => p[1]);
  const delta = values.at(-1)! - values.at(-2)!;
  const [date, v] = current.points.at(-1)!;
  return (
    <>
      {bonds && (
        <section className="ec-card">
          <div className="ec-spread">
            <h2>미국 국채 수익률 곡선</h2>
            <small>{date}</small>
          </div>
          {spread != null && (
            <p>
              10년물과 2년물 차이 <b>{sign(spread) + fmt(spread)}%p</b>
            </p>
          )}
          <div className="ec-curve">
            {options.map((id, i) => (
              <button key={id} aria-pressed={id === k} onClick={() => set(id)}>
                <small>{fmt(rates[i])}</small>
                <i style={{ height: Math.max(4, (rates[i] / Math.max(...rates)) * 98) + 'px' }} />
                <span>{series[id].label.slice(5)}</span>
              </button>
            ))}
          </div>
          <small>단위 % · 만기를 누르면 아래에서 해당 수익률 추이를 볼 수 있어요.</small>
        </section>
      )}
      {!bonds && (
        <div className="ec-ratecards">
          {options.map((id) => (
            <button key={id} aria-pressed={id === k} onClick={() => set(id)}>
              <small>{series[id].label}</small>
              <strong>{fmt(last(id))}%</strong>
              <small>{series[id].points.at(-1)![0]}</small>
            </button>
          ))}
        </div>
      )}
      <section className="ec-card">
        <h2>{current.label} 추이</h2>
        <div className="ec-number">
          {fmt(v)}%{' '}
          <small className={tone(delta)}>
            직전 {k === 'BOK' ? '변경' : '관측'} 대비 {sign(delta)}
            {fmt(delta)}%p
          </small>
        </div>
        <Line values={values} label={current.label + ' 추이'} large />
        <div className="ec-spread">
          <small>{current.points[0][0]}</small>
          <small>{date}</small>
        </div>
        <p>
          {bonds
            ? '미 재무부가 발표한 만기별 국채 수익률입니다.'
            : k === 'BOK'
              ? '한국은행 기준금리가 바뀐 날짜별로 표시합니다.'
              : k === 'EFFR'
                ? '미국 은행권이 무담보로 하루 동안 자금을 빌리는 거래의 실효금리입니다.'
                : '미 국채를 담보로 하루 동안 자금을 빌리는 거래의 기준금리입니다.'}
        </p>
        {external(current.url, bonds ? '미 재무부' : k === 'BOK' ? '한국은행' : '뉴욕 연방준비은행')}
      </section>
    </>
  );
}
const zones: Record<string, string> = {
  'extreme fear': '극심한 공포',
  fear: '공포',
  neutral: '중립',
  greed: '탐욕',
  'extreme greed': '극심한 탐욕',
};
function Risk({ info }: { info: NonNullable<BriefingBundle['fearGreed']> }) {
  return (
    <section className="ec-card">
      <h2>공포·탐욕 지수</h2>
      <div className="ec-number">
        {fmt(info.score, 1)} <small>{zones[info.zone] || info.zone}</small>
      </div>
      <div className="ec-gauge">
        <i style={{ left: info.score + '%' }} />
      </div>
      <div className="ec-spread">
        <small>0 공포</small>
        <small>100 탐욕</small>
      </div>
      <details>
        <summary>세부 지표와 과거 수치</summary>
        {info.previous && (
          <p>
            전일 {info.previous.close} · 1주 전 {info.previous.week} · 한 달 전 {info.previous.month} · 1년 전{' '}
            {info.previous.year}
          </p>
        )}
        {info.parts?.map((p) => (
          <div className="ec-spread" key={p.key}>
            <span>{p.name}</span>
            <b>{fmt(p.score, 1)}</b>
          </div>
        ))}
      </details>
      <small>CNN · {info.as_of.slice(0, 10)}</small>
    </section>
  );
}
export default function Markets({ bundle, path }: { bundle: BriefingBundle; path: string }) {
  const index = Math.max(0, paths.indexOf(path));
  const prices = useFile<{ quotes: Quote[]; updated: string }>('prices');
  const rates = useFile<Rates>('rates');
  const quotes = prices.data?.quotes || bundle.market.quotes;
  const [sector, set] = useState('전체');
  const rows = quotes.filter((q) => category(q) === index);
  const selected =
    index === 7 ? Object.entries(sectors).filter(([name]) => sector === '전체' || name === sector) : [];
  const focus = ['^KS11', '^KQ11', '^GSPC', '^IXIC']
    .map((sym) => quotes.find((q) => q.symbol === sym))
    .filter((q): q is Quote => !!q);
  return (
    <>
      <nav className="ec-menu" aria-label="시세 분류">
        {groups.map((group, i) => {
          const Icon = icons[i];
          return (
            <a
              aria-current={index === i ? 'page' : undefined}
              key={group}
              href={base + '/quotes/' + paths[i]}
            >
              <Icon size={21} />
              {group}
            </a>
          );
        })}
      </nav>
      {index === 0 && (
        <div className="ec-big">
          {focus.map((q) => (
            <article key={q.symbol}>
              <div className="ec-spread">
                <b>{q.label}</b>
                <small>{q.tradingDate.slice(5)}</small>
              </div>
              <strong>{asPrice(q)}</strong>
              <span className={tone(q.changePct || 0)}>{change(q)}</span>
              <Line
                values={q.series.map((p) => p[1])}
                label={q.label + ' 추이'}
                tint={color(q.changePct || 0)}
              />
            </article>
          ))}
        </div>
      )}
      {(index === 1 || index === 3) &&
        (rates.data ? (
          <Interest key={index} series={rates.data} bonds={index === 3} />
        ) : (
          <p>{rates.error ? '금리 자료를 불러오지 못했습니다.' : '금리 자료를 불러오는 중입니다.'}</p>
        ))}
      {index === 6 && bundle.fearGreed && <Risk info={bundle.fearGreed} />}
      {index === 7 ? (
        <>
          <Toggle active={sector} set={set} values={['전체', ...Object.keys(sectors)]} />
          <div className="ec-sector-grid">
            {selected.map(([name, ids]) => (
              <section className="ec-card" key={name}>
                <div className="ec-spread">
                  <h2>{name}</h2>
                  <small>{ids.length}종목</small>
                </div>
                <QuoteList quotes={rows.filter((q) => ids.includes(q.symbol))} />
              </section>
            ))}
          </div>
        </>
      ) : (
        !!rows.length && (
          <section className="ec-card">
            <div className="ec-spread">
              <h2>{index === 3 ? '시장 수익률 지표' : groups[index]}</h2>
              <small>{rows.length}개 · 전일 대비</small>
            </div>
            <QuoteList quotes={rows} />
          </section>
        )
      )}
      {index !== 1 && (
        <small>
          Yahoo Finance · 거래일은 종목별로 표시합니다.{' '}
          {index === 3
            ? '시장 지표 등락률은 전일 수익률 대비 변화율입니다.'
            : index === 6
              ? '비트코인은 참고용 위험자산입니다.'
              : '종목을 누르면 추이와 52주 고점 대비 변동률을 볼 수 있습니다.'}{' '}
          {prices.error ? '저장된 이전 시세를 표시합니다.' : ''}
        </small>
      )}
    </>
  );
}
