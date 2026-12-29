import { useMemo, useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronRight } from 'lucide-react';
import type { BriefingBundle, NormalizedQuote, RelatedCardLink, SubjectId } from '../types/app';
import { subjectNames } from './CategoryTabs';
import { formatKst, formatSignedPct } from '../lib/dataLoader';
import { Sparkline } from './Sparkline';

export type BriefingSubTab = 'overview' | 'market' | 'policy' | 'ai';

interface BriefingViewProps {
  bundle: BriefingBundle | null;
  loading: boolean;
  error: string;
  subTab: BriefingSubTab;
  onSubTabChange: (tab: BriefingSubTab) => void;
  onOpenStudyCard: (subject: SubjectId, cardId: string) => void;
}
const CORE_SYMBOLS = ['^KS11', '^KQ11', '^GSPC', '^IXIC', 'KRW=X', '^TNX'];

function DeltaBadge({ pct }: { pct: number | null | undefined }) {
  const f = formatSignedPct(pct);
  const color = f.tone === 'up' ? 'var(--up)' : f.tone === 'down' ? 'var(--down)' : 'var(--flat)';
  const bg = f.tone === 'up' ? 'var(--up-soft)' : f.tone === 'down' ? 'var(--down-soft)' : 'var(--bg-sunk)';
  return (
    <span
      className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold tnum"
      style={{ color, backgroundColor: bg }}
    >
      <span aria-hidden="true">{f.arrow}</span>
      <span>{f.text}</span>
      <span className="sr-only">{f.sr}</span>
    </span>
  );
}

const marketNames: Record<string,string> = {all:'전체',equities:'주식',rates:'금리',fx:'환율',commodities:'원자재',risk:'위험 지표',sector:'업종'};
const zones: Record<string,string> = { 'extreme fear':'극심한 공포', fear:'공포', neutral:'중립', greed:'탐욕', 'extreme greed':'극심한 탐욕' };

function price(q: NormalizedQuote) {
  if (q.price == null) return '—';
  const amount = q.price.toLocaleString('en-US', { maximumFractionDigits: q.unit === '%' ? 3 : 2 });
  if (q.unit === '$' || q.unit === '€') return q.unit + amount;
  return amount + (q.unit && q.unit !== 'pt' ? q.unit : '');
}

function Trend({quote}: {quote: NormalizedQuote}) {
  const points = quote.series;
  if (!points || points.length < 2) return null;
  const values = points.map(p => p[1]);
  const min = Math.min(...values);
  const range = Math.max(...values) - min;
  const date = (at: number) => new Date(at).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric', timeZone: 'UTC' });
  const path = values.map((v,i) => [6 + i/(values.length - 1)*308, range ? 89 - (v-min) / range * 76 : 50]);
  const d = 'M' + path.map(([x,y]) => x.toFixed(2) + ',' + y.toFixed(2)).join(' L');
  return (
    <figure className="trend-chart">
      <svg viewBox="0 0 320 100" role="img" aria-label={quote.label + ' 추이, ' + values[0] + '에서 ' + values[values.length - 1]}>
        <defs>
          <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".20"/><stop offset="1" stopColor="currentColor" stopOpacity=".01"/>
          </linearGradient>
        </defs>
        <path d={d+' L314,100 H6Z'} fill="url(#area)"/>
        <path d={d} fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/>
        <circle cx="314" cy={path[path.length-1][1]} r="5" fill="currentColor" stroke="var(--bg-surface)" strokeWidth="2"/>
      </svg>
      <figcaption><span>{quote.label}</span>{date(points[0][0])} – {date(points[points.length-1][0])}</figcaption>
    </figure>
  );
}

function Related({cards, open}: { cards?: RelatedCardLink[]; open: BriefingViewProps['onOpenStudyCard'] }) {
  if (!cards?.length) return null;
  return <div className="related-links">{cards.map(c =>
    <button key={c.subject + c.id} type="button" onClick={() => open(c.subject, c.id)} title={subjectNames[c.subject] + ' · ' + c.reason}>
      {c.title} <ArrowUpRight size={14}/>
    </button>
  )}</div>;
}

export function BriefingView({
  bundle,
  loading,
  error,
  subTab,
  onSubTabChange,
  onOpenStudyCard,
}: BriefingViewProps) {
  const [expandedTopic, setExpandedTopic] = useState<string | null>(null);
  const [marketGroup, setMarketGroup] = useState<string>('all');
  const [issueScope, setIssueScope] = useState<'domestic' | 'global'>('domestic');
  const [questionDomain, setQuestionDomain] = useState<string>('경제');

  const coreQuotes = useMemo(() => {
    if (!bundle) return [];
    return CORE_SYMBOLS.map((sym) => bundle.market.quotes.find((q) => q.symbol === sym)).filter(
      (q): q is NonNullable<typeof q> => Boolean(q)
    );
  }, [bundle]);

  const marketGroups = useMemo(() => {
    if (!bundle) return ['all'];
    const set = new Set(bundle.market.quotes.map((q) => q.group).filter(Boolean));
    return ['all', ...Array.from(set)];
  }, [bundle]);

  const filteredQuotes = useMemo(() => {
    if (!bundle) return [];
    if (marketGroup === 'all') return bundle.market.quotes;
    return bundle.market.quotes.filter((q) => q.group === marketGroup);
  }, [bundle, marketGroup]);

  if (loading) {
    return (
      <div className="space-y-4 panel-enter">
        <div className="surface-card p-6 h-40 animate-pulse" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="surface-card p-4 h-24 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !bundle) {
    return (
      <div className="surface-card p-6" role="alert">
        <h2 className="text-lg font-bold" style={{ color: 'var(--danger)' }}>
          브리핑 데이터를 불러오지 못했습니다
        </h2>
        <p className="mt-2 text-sm" style={{ color: 'var(--ink-secondary)' }}>
          {error || '잠시 후 다시 시도해 주세요.'}
        </p>
      </div>
    );
  }

  const { today, desk, issues, fearGreed, aiTrends } = bundle;
  const questionDomains = Object.keys(today.questions ?? {});
  const activeQDomain = questionDomains.includes(questionDomain) ? questionDomain : questionDomains[0] ?? '';


  const lead = bundle.market.quotes.find(q => q.symbol === today.instrumentId);
  const international = issues?.international ?? issues?.global;
  const visibleIssues = issueScope === 'domestic' ? issues?.domestic : international;
  const categories = aiTrends?.fields?.map(field => ({
    id:field.id, name:field.name, note:field.basis, unit:field.unit,
    models:(field.rows ?? []).map(row => ({
      name: row.name || aiTrends.models?.[row.model ?? '']?.name || row.model || '—',
      score: row.value,
    })),
  })) ?? aiTrends?.categories?.map(c => ({ ...c, unit:'', models:c.models ?? [] }));
  const articles = aiTrends?.live?.headlines ?? aiTrends?.hn;

  if (subTab === 'market') {
    return (
      <div className="page-stack panel-enter">
        <section className="surface-card">
          <div className="block-heading"><h1>시장·시세</h1><span>{formatKst(bundle.market.updatedAtIso)}</span></div>
          {fearGreed && (
            <details className="fold">
              <summary>공포·탐욕 지수 <b>{fearGreed.score.toFixed(1)} · {zones[fearGreed.zone] ?? fearGreed.zone}</b><ChevronDown size={18}/></summary>
              <div className="detail-copy">
                <p>CNN · {formatKst(fearGreed.as_of)} KST</p>
                {fearGreed.previous && <p>전일 {fearGreed.previous.close} · 1주 전 {fearGreed.previous.week} · 한 달 전 {fearGreed.previous.month} · 1년 전 {fearGreed.previous.year}</p>}
                {fearGreed.parts?.map(item => <p key={item.key}>{item.name} · {item.score.toFixed(1)}</p>)}
              </div>
            </details>
          )}
        </section>
        <section className="surface-card quotes-table">
          <div className="course-filters" role="group" aria-label="지표 분류">
            {marketGroups.map(g => (
              <button key={g} type="button" aria-pressed={marketGroup===g} onClick={() => setMarketGroup(g)}>{marketNames[g] ?? g}</button>
            ))}
          </div>
            <div className="table-scroll">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-strong)', color: 'var(--ink-muted)' }}>
                    <th className="py-2.5 px-2 text-left font-semibold">종목 / 지표</th>
                    <th className="py-2.5 px-2 text-right font-semibold">현재가</th>
                    <th className="py-2.5 px-2 text-right font-semibold">전일 대비</th>
                    <th className="py-2.5 px-2 text-right font-semibold hidden sm:table-cell">52주 고점 대비</th>
                    <th className="py-2.5 px-2 text-right font-semibold hidden md:table-cell">추이</th>
                    <th className="py-2.5 px-2 text-right font-semibold">거래일</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredQuotes.map((q) => {
                    const f = formatSignedPct(q.changePct);
                    return (
                      <tr key={q.symbol} style={{ borderBottom: '1px solid var(--border-hairline)' }}>
                        <td className="py-2.5 px-2">
                          <div className="font-semibold">{q.label}</div>
                          <div className="text-[11px] tnum" style={{ color: 'var(--ink-muted)' }}>
                            {q.symbol}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-semibold tnum whitespace-nowrap">
                          {price(q)}
                        </td>
                        <td className="py-2.5 px-2 text-right whitespace-nowrap">
                          <DeltaBadge pct={q.changePct} />
                        </td>
                        <td className="py-2.5 px-2 text-right tnum hidden sm:table-cell whitespace-nowrap" style={{ color: 'var(--ink-secondary)' }}>
                          {q.drawdownPct !== null ? `${q.drawdownPct.toFixed(1)}%` : '—'}
                        </td>
                        <td className="py-2.5 px-2 hidden md:table-cell">
                          <div className="flex justify-end">
                            <Sparkline series={q.series} tone={f.tone} width={68} height={22} />
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right text-xs tnum whitespace-nowrap" style={{ color: 'var(--ink-muted)' }}>
                          {q.tradingDate}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
    );
  }

  if (subTab === 'policy') {
    return (
      <div className="page-stack panel-enter">
        <section className="surface-card">
          <div className="block-heading"><h1>정책·쟁점</h1><span>{issues?.reviewed_at}</span></div>
          <div className="course-filters" role="group" aria-label="쟁점 범위">
            <button aria-pressed={issueScope==='domestic'} onClick={() => setIssueScope('domestic')}>국내 {issues?.domestic?.length ?? '—'}</button>
            <button aria-pressed={issueScope==='global'} onClick={() => setIssueScope('global')}>국제 {international?.length ?? '—'}</button>
          </div>
        </section>
        <section className="surface-card fold-list" key={issueScope}>
          {!visibleIssues?.length && <p>{visibleIssues ? '등록된 쟁점이 없어요.' : '쟁점 자료를 확인할 수 없어요.'}</p>}
          {visibleIssues?.map(item => (
            <details key={item.id} className="fold">
              <summary><span>{item.title}</span><ChevronDown size={18}/></summary>
              <div className="detail-copy">
                <p>{item.what}</p>
                {item.sides?.map((side, i) => <p key={i}><strong>{side.who}</strong> {side.says}</p>)}
                {item.why && <p><strong>영향</strong> {item.why}</p>}
                {item.next && <p><strong>전망</strong> {item.next}</p>}
                {item.heat != null && <small>주목도 {item.heat} / 4</small>}
              </div>
            </details>
          ))}
        </section>
      </div>
    );
  }

  if (subTab === 'ai') {
    return (
      <div className="page-stack panel-enter">
        <section className="surface-card">
          <div className="block-heading"><h1>AI 트렌드</h1><span>순위 {formatKst(aiTrends?.rankings_updated_at)}</span></div>
          <p className="subtitle mt-2">수동 검토 {aiTrends?.checked_at?.slice(0, 10) ?? '미확인'}</p>
        </section>
        <section className="surface-card fold-list">
          <h2>분야별 모델</h2>
          {!categories?.length && <p>순위를 불러올 수 없어요.</p>}
          {categories?.map(cat => (
            <details key={cat.id ?? cat.name} className="fold">
              <summary><span>{cat.name}</span><b className="truncate">{cat.models[0]?.name}</b><ChevronDown size={18}/></summary>
              <div className="detail-copy">
                <p>{cat.note}</p>
                {cat.models.slice(0,5).map((m,i) => <p key={i}>{i+1}. {m.name}{typeof m.score==='number' && <strong className="float-right">{m.score}{cat.unit}</strong>}</p>)}
              </div>
            </details>
          ))}
        </section>
        <section className="surface-card">
          <h2>Hacker News</h2>
          {!articles?.length && <p>표시할 기사가 없어요.</p>}
          {articles?.map((item,i) => (
            <a key={i} href={item.url} className="line-action" target="_blank" rel="noopener noreferrer">
              <span>{item.title}</span><small>{item.points} pt</small><ArrowUpRight size={16}/>
            </a>
          ))}
        </section>
      </div>
    );
  }

  const summary = today.headline_mode === 'rule' && lead
    ? coreQuotes.filter(q => q.symbol !== lead.symbol && q.changePct != null).slice(0, 2)
        .map(q => q.label + ' ' + formatSignedPct(q.changePct).text).join('  ·  ')
    : '';
  const title = today.headline_mode === 'rule' && lead && lead.changePct != null
    ? lead.label + ' ' + formatSignedPct(lead.changePct).text
    : today.headline;

  return (
    <div className="page-stack panel-enter">
      <section className="surface-card brief-lead">
        <div>
          <span className="subtitle">{formatKst(today.market_as_of || today.editorial_generated_at)} 기준</span>
          <h1>{title}</h1>
          <p>{summary || today.summary}</p>
          <details className="method">
            <summary>{today.reconciliation_note ? '시세 기준 자동 요약' : '브리핑 기준'} <ChevronDown size={15}/></summary>
            <div className="detail-copy">
              {title !== today.headline && <p>{today.headline}</p>}
              {summary && <p>{today.summary}</p>}
              {today.reconciliation_note && <p>{today.reconciliation_note}</p>}
              <small>원고 {formatKst(today.editorial_generated_at)} · 시세 {formatKst(today.market_as_of)} KST</small>
            </div>
          </details>
        </div>
        {lead && <Trend quote={lead}/>}
      </section>

      <section className="surface-card market-summary">
        <div className="block-heading">
          <h2>주요 지표</h2>
          <button type="button" onClick={() => onSubTabChange('market')}>전체 {bundle.market.quotes.length}개 <ChevronRight size={16}/></button>
        </div>
        <div className="quote-list">
          {coreQuotes.map(q => {
            const f = formatSignedPct(q.changePct);
            return (
              <div key={q.symbol} className="quote">
                <span>{q.label}</span>
                <b className="tnum">{price(q)}</b>
                <span className={'change ' + f.tone}>{f.text}</span>
                <Sparkline series={q.series} tone={f.tone} width={76} height={24} />
                <small>{q.tradingDate?.slice(5).replace('-', '.')} · {q.session === 'closed' ? '마감' : q.session === 'pre' ? '장 전' : '장중'}</small>
              </div>
            );
          })}
        </div>
      </section>

      <section className="surface-card topics-panel">
        <div className="block-heading"><h2>오늘의 이슈</h2><span>{desk.topics.length}건</span></div>
        {desk.topics.map((topic,i) => (
          <article key={topic.id} className="fold">
            <button className="topic-title" aria-expanded={expandedTopic === topic.id}
              onClick={() => setExpandedTopic(expandedTopic === topic.id ? null : topic.id)}>
              <span className="issue-no">{String(i + 1).padStart(2,'0')}</span>
              <span>{topic.title}</span>
              <ChevronDown size={18}/>
            </button>
            {expandedTopic === topic.id && (
              <div className="detail-copy">
                <p>{topic.plain}</p>
                <p><strong>배경</strong> {topic.why_today}</p>
                {topic.judgment && <p><strong>전망</strong> {topic.judgment}</p>}
                {topic.term && <p><strong>{topic.term}</strong> {topic.term_plain}</p>}
                {topic.think_about?.map((q,k) => <p key={k}>{q}</p>)}
                {topic.conversation_question && <p>{topic.conversation_question}</p>}
                {!!topic.sources?.length && (
                  <details className="source-list">
                    <summary>출처 {topic.sources.length}건</summary>
                    {topic.sources.map((source,j) => <a key={j} href={source.url} target="_blank" rel="noopener noreferrer">{source.source} · {source.title}</a>)}
                  </details>
                )}
                <Related cards={topic.relatedCards} open={onOpenStudyCard} />
              </div>
            )}
          </article>
        ))}
      </section>

      {!!today.relatedCards?.length && (
        <section className="surface-card"><h2>함께 공부할 개념</h2><Related cards={today.relatedCards} open={onOpenStudyCard} /></section>
      )}

      {activeQDomain && today.questions && (
        <section className="surface-card">
          <div className="block-heading">
            <h2>오늘의 질문</h2>
            <div className="course-filters">
              {questionDomains.map(dom => <button key={dom} aria-pressed={activeQDomain === dom} onClick={() => setQuestionDomain(dom)}>{dom}</button>)}
            </div>
          </div>
          {today.questions[activeQDomain]?.map(item => (
            <details className="fold" key={item.q}>
              <summary><span>{item.q}</span><ChevronDown size={18}/></summary>
              <div className="detail-copy source-list"><p>{item.hint}</p>
                {item.sources?.map((source,j) => <a key={j} href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>)}
              </div>
            </details>
          ))}
        </section>
      )}
    </div>
  );
}
