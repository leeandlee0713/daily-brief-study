import { lazy, Suspense, useMemo, useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronRight } from 'lucide-react';
import type { BriefingBundle, NormalizedQuote, RelatedCardLink, SubjectId } from '../types/app';
import { subjectNames } from './CategoryTabs';
import { formatKst, formatSignedPct } from '../lib/dataLoader';
import { IndustryView, ScienceView, AINews } from './Trends';
import { Sparkline } from './Sparkline';

const Economy = lazy(()=>import('../economy/Economy'));
const Politics = lazy(()=>import('../politics/Politics'));

export type BriefingSubTab = 'overview' | 'market' | 'business' | 'policy' | 'ai' | 'science';

interface BriefingViewProps {
  bundle: BriefingBundle | null;
  loading: boolean;
  error: string;
  subTab: BriefingSubTab;
  onSubTabChange: (tab: BriefingSubTab) => void;
  onOpenStudyCard: (subject: SubjectId, cardId: string) => void;
}
const CORE_SYMBOLS = ['^KS11', '^KQ11', '^GSPC', '^IXIC', 'KRW=X', '^TNX'];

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
      <svg className={'price-line '+formatSignedPct(quote.changePct).tone} viewBox="0 0 320 100" role="img" aria-label={quote.label + ' 추이, ' + values[0] + '에서 ' + values[values.length - 1]}>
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
  const coreQuotes = useMemo(() => {
    if (!bundle) return [];
    return CORE_SYMBOLS.map((sym) => bundle.market.quotes.find((q) => q.symbol === sym)).filter(
      (q): q is NonNullable<typeof q> => Boolean(q)
    );
  }, [bundle]);

  if (subTab === 'policy') return <Suspense fallback={<p role="status">정세보고를 불러오고 있어요.</p>}>
    <Politics/>
  </Suspense>;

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

  const { today, desk, aiTrends } = bundle;


  const lead = bundle.market.quotes.find(q => q.symbol === today.instrumentId);
  const categories = aiTrends?.fields?.map(field => ({
    id:field.id, name:field.name, note:field.basis, unit:field.unit,
    models:(field.rows ?? []).map(row => ({
      name: row.name || aiTrends.models?.[row.model ?? '']?.name || row.model || '—',
      score: row.value,
    })),
  })) ?? aiTrends?.categories?.map(c => ({ ...c, unit:'', models:c.models ?? [] }));

  if (subTab === 'market') return <Suspense fallback={<p role="status">경제동향을 불러오고 있어요.</p>}>
    <Economy bundle={bundle}/>
  </Suspense>;

  if (subTab === 'business') return <IndustryView/>;
  if (subTab === 'science') return <ScienceView/>;

  if (subTab === 'ai') {
    return (
      <div className="page-stack panel-enter">
        <AINews />
        <section className="surface-card fold-list">
          <div className="block-heading"><h2>분야별 모델</h2><span>순위 {formatKst(aiTrends?.rankings_updated_at)}</span></div>
          <p className="subtitle mt-2">수동 검토 {aiTrends?.checked_at?.slice(0, 10) ?? '미확인'}</p>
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

    </div>
  );
}
