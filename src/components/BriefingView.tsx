import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  Globe,
  Landmark,
  LineChart,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import type { BriefingBundle, RelatedCardLink, SubjectId } from '../types/app';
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

const SUBJECT_NAMES: Record<SubjectId, string> = {
  korean: '국어',
  english: '영어',
  history: '역사',
  philosophy: '철학',
  business: '경영경제',
  science: '과학',
  music: '음악',
  art: '미술',
  film: '영화',
  architecture: '건축',
};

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

function RelatedCardsStrip({
  cards,
  onOpenStudyCard,
}: {
  cards: RelatedCardLink[];
  onOpenStudyCard: (subject: SubjectId, cardId: string) => void;
}) {
  if (!cards || !cards.length) return null;
  return (
    <div className="mt-3 pt-3" style={{ borderTop: '1px solid var(--border-hairline)' }}>
      <div className="flex items-center gap-1.5 text-xs font-semibold mb-2" style={{ color: 'var(--accent)' }}>
        <BookOpen size={13} />
        <span>스터디 연계 카드 (클릭 시 백지 학습 모드로 이동)</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {cards.map((c) => (
          <button
            key={`${c.subject}-${c.id}`}
            type="button"
            onClick={() => onOpenStudyCard(c.subject, c.id)}
            className="text-left rounded-lg p-2.5 cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--bg-sunk)',
              border: '1px solid var(--border-hairline)',
            }}
          >
            <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              <span>{SUBJECT_NAMES[c.subject] ?? c.subject} · {c.section}</span>
              <ArrowUpRight size={13} style={{ color: 'var(--accent)' }} />
            </div>
            <div className="mt-1 text-sm font-semibold line-clamp-1" style={{ color: 'var(--ink-primary)' }}>
              {c.title}
            </div>
            <div className="mt-0.5 text-[11px] line-clamp-1" style={{ color: 'var(--ink-muted)' }}>
              연결 근거: {c.reason}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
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

  return (
    <div className="space-y-6 panel-enter">
      {/* Sub-navigation rail */}
      <nav aria-label="브리핑 섹션" className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            { id: 'overview', label: '오늘 브리핑', icon: MessageSquare },
            { id: 'market', label: '시장·시세', icon: LineChart },
            { id: 'policy', label: '정책·쟁점', icon: Landmark },
            { id: 'ai', label: 'AI 트렌드', icon: Cpu },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSubTabChange(item.id)}
              aria-current={active ? 'page' : undefined}
              className="flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold cursor-pointer min-h-[40px]"
              style={{
                backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                color: active ? 'var(--on-accent)' : 'var(--ink-secondary)',
                border: `1px solid ${active ? 'var(--accent)' : 'var(--border-hairline)'}`,
              }}
            >
              <Icon size={15} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ── OVERVIEW TAB ─────────────────────────────────────── */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          {/* Hero Headline with explicit Market vs Editorial Timestamp Reconciliation */}
          <section className="surface-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  {today.headline_mode === 'rule' ? '시세 기반 자동 요약' : '에디토리얼 브리핑'}
                </span>
                <span className="inline-flex items-center gap-1 tnum">
                  <Clock size={12} /> 시세 기준 {formatKst(today.market_as_of)} KST
                </span>
                {today.editorial_generated_at && (
                  <span className="tnum">· 원고 생성 {formatKst(today.editorial_generated_at)} KST</span>
                )}
              </div>
              <span className="tnum">build {bundle.build_id}</span>
            </div>

            <h1 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight" tabIndex={-1}>
              {today.headline}
            </h1>
            <p className="mt-2.5 text-base leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              {today.summary}
            </p>

            {today.reconciliation_note && (
              <div
                className="mt-4 flex items-start gap-2.5 rounded-lg p-3 text-xs leading-relaxed"
                style={{ backgroundColor: 'var(--warn-soft)', border: '1px solid var(--accent-border)', color: 'var(--ink-primary)' }}
              >
                <AlertTriangle size={15} className="shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                <div>
                  <strong className="font-semibold">헤드라인-시세 시점 정합성 보정 적용:</strong> {today.reconciliation_note}
                </div>
              </div>
            )}

            <RelatedCardsStrip cards={today.relatedCards ?? []} onOpenStudyCard={onOpenStudyCard} />
          </section>

          {/* Tier 1: Core 6 Market KPI Strip (Inverted Pyramid) */}
          <section aria-label="핵심 시장 지표">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold">핵심 시장 시세</h2>
              <button
                type="button"
                onClick={() => onSubTabChange('market')}
                className="text-xs font-semibold border-0 bg-transparent cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                전체 {bundle.market.quotes.length}개 시세 보기 →
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {coreQuotes.map((q) => {
                const f = formatSignedPct(q.changePct);
                return (
                  <div key={q.symbol} className="surface-card p-3.5 min-w-0">
                    <div className="flex items-center justify-between gap-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                      <span className="truncate font-medium">{q.label}</span>
                      <span className="text-[10px] tnum shrink-0">{q.session === 'closed' ? '마감' : '장중'}</span>
                    </div>
                    <div className="mt-1.5 text-lg font-bold tnum truncate">
                      {q.price !== null
                        ? `${q.price.toLocaleString('en-US', { maximumFractionDigits: q.unit === '%' ? 3 : 2 })}${q.unit === '%' ? '%' : ''}`
                        : '—'}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <DeltaBadge pct={q.changePct} />
                      <Sparkline series={q.series} tone={f.tone} width={54} height={20} />
                    </div>
                    <div className="mt-1.5 text-[11px] tnum" style={{ color: 'var(--ink-muted)' }}>
                      {q.tradingDate}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Desk Topics (오늘 대화 화두 10선) */}
          <section aria-label="오늘의 핵심 화두">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold">오늘의 핵심 화두 ({desk.topics.length})</h2>
              <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                카드를 펼쳐 판단 근거와 연계 학습을 확인하세요
              </span>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {desk.topics.map((topic, idx) => {
                const isOpen = expandedTopic === topic.id;
                return (
                  <article key={topic.id} className="surface-card p-4 sm:p-5 min-w-0 flex flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold tnum" style={{ color: 'var(--accent)' }}>
                          TOPIC {String(idx + 1).padStart(2, '0')}
                        </span>
                        <h3 className="mt-1 text-base sm:text-lg font-bold leading-snug">{topic.title}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setExpandedTopic(isOpen ? null : topic.id)}
                        aria-expanded={isOpen}
                        aria-label={`${topic.title} 상세 ${isOpen ? '접기' : '펼치기'}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-0 cursor-pointer"
                        style={{ backgroundColor: 'var(--bg-sunk)', color: 'var(--ink-secondary)' }}
                      >
                        {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                      </button>
                    </div>

                    <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                      {topic.plain}
                    </p>

                    <div className="mt-3 rounded-lg p-3 text-xs leading-relaxed" style={{ backgroundColor: 'var(--bg-sunk)' }}>
                      <strong className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
                        왜 오늘인가:
                      </strong>{' '}
                      <span style={{ color: 'var(--ink-secondary)' }}>{topic.why_today}</span>
                    </div>

                    {isOpen && (
                      <div className="mt-3 space-y-3 text-sm">
                        {topic.judgment && (
                          <div>
                            <div className="text-xs font-semibold mb-1" style={{ color: 'var(--accent)' }}>
                              조건부 판단 프레임
                            </div>
                            <p style={{ color: 'var(--ink-secondary)' }}>{topic.judgment}</p>
                          </div>
                        )}
                        {topic.think_about && topic.think_about.length > 0 && (
                          <div>
                            <div className="text-xs font-semibold mb-1" style={{ color: 'var(--ink-muted)' }}>
                              함께 짚어볼 질문
                            </div>
                            <ul className="list-disc pl-5 space-y-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                              {topic.think_about.map((q, i) => (
                                <li key={i}>{q}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {topic.term && (
                          <div className="rounded-lg p-2.5 text-xs" style={{ border: '1px solid var(--border-hairline)' }}>
                            <strong>{topic.term}</strong> — {topic.term_plain}
                          </div>
                        )}
                        {topic.sources && topic.sources.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {topic.sources.slice(0, 3).map((s, i) => (
                              <a
                                key={i}
                                href={s.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs wrap-anywhere"
                                style={{ backgroundColor: 'var(--bg-sunk)', color: 'var(--ink-secondary)' }}
                              >
                                {s.source}: {s.title.slice(0, 34)}
                                {s.title.length > 34 ? '…' : ''}
                                <ArrowUpRight size={11} />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <RelatedCardsStrip cards={topic.relatedCards ?? []} onOpenStudyCard={onOpenStudyCard} />
                  </article>
                );
              })}
            </div>
          </section>

          {/* Conversation Questions by Domain */}
          {activeQDomain && today.questions && (
            <section className="surface-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="text-base font-bold">분야별 오늘의 대화 질문</h2>
                <div className="flex flex-wrap gap-1.5">
                  {questionDomains.map((dom) => (
                    <button
                      key={dom}
                      type="button"
                      onClick={() => setQuestionDomain(dom)}
                      className="rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer border-0"
                      style={{
                        backgroundColor: activeQDomain === dom ? 'var(--accent)' : 'var(--bg-sunk)',
                        color: activeQDomain === dom ? 'var(--on-accent)' : 'var(--ink-secondary)',
                      }}
                    >
                      {dom}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {(today.questions[activeQDomain] ?? []).map((item, idx) => (
                  <div key={idx} className="surface-sunk p-3.5">
                    <p className="text-sm font-semibold">{item.q}</p>
                    <p className="mt-1.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {item.hint}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ── MARKET TAB ───────────────────────────────────────── */}
      {subTab === 'market' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h1 className="text-2xl font-bold" tabIndex={-1}>
                시장·시세 대시보드
              </h1>
              <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
                총 {bundle.market.quotes.length}개 글로벌 지표 · 수집 {formatKst(bundle.market.updatedAtIso)} KST
              </p>
            </div>
          </div>

          {/* Fear & Greed Panel */}
          {fearGreed && (
            <section className="surface-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                    CNN FEAR &amp; GREED INDEX
                  </span>
                  <div className="mt-1 flex items-baseline gap-3">
                    <span className="text-3xl font-bold tnum" style={{ color: 'var(--accent)' }}>
                      {fearGreed.score.toFixed(1)}
                    </span>
                    <span className="text-sm font-semibold uppercase" style={{ color: 'var(--ink-secondary)' }}>
                      {fearGreed.zone}
                    </span>
                  </div>
                </div>
                {fearGreed.previous && (
                  <div className="flex flex-wrap gap-3 text-xs tnum" style={{ color: 'var(--ink-muted)' }}>
                    <span>전일 {fearGreed.previous.close ?? '—'}</span>
                    <span>1주전 {fearGreed.previous.week ?? '—'}</span>
                    <span>1달전 {fearGreed.previous.month ?? '—'}</span>
                    <span>1년전 {fearGreed.previous.year ?? '—'}</span>
                  </div>
                )}
              </div>
              <div className="mt-3 h-2 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-sunk)' }}>
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.max(0, Math.min(100, fearGreed.score))}%`, backgroundColor: 'var(--accent)' }}
                />
              </div>
              {fearGreed.parts && fearGreed.parts.length > 0 && (
                <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {fearGreed.parts.map((p) => (
                    <div key={p.key} className="surface-sunk p-2.5 text-xs">
                      <div className="line-clamp-1" style={{ color: 'var(--ink-secondary)' }}>
                        {p.name}
                      </div>
                      <div className="mt-1 flex items-center justify-between font-semibold tnum">
                        <span>{p.score.toFixed(1)}</span>
                        <span style={{ color: 'var(--ink-muted)' }}>{p.zone}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Group Filter + Data Table */}
          <section className="surface-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2 mb-4">
              {marketGroups.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setMarketGroup(g)}
                  className="rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer border-0"
                  style={{
                    backgroundColor: marketGroup === g ? 'var(--accent)' : 'var(--bg-sunk)',
                    color: marketGroup === g ? 'var(--on-accent)' : 'var(--ink-secondary)',
                  }}
                >
                  {g === 'all' ? '전체' : g}
                </button>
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
                          {q.price !== null
                            ? `${q.price.toLocaleString('en-US', { maximumFractionDigits: q.unit === '%' ? 3 : 2 })}${q.unit === '%' ? '%' : ''}`
                            : '—'}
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
      )}

      {/* ── POLICY & ISSUES TAB ──────────────────────────────── */}
      {subTab === 'policy' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold" tabIndex={-1}>
                정책·지정학 핵심 쟁점
              </h1>
              <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
                검토 기준일 {issues?.reviewed_at ?? '최신'} · 양측 논거와 향후 관전 포인트
              </p>
            </div>
            <div className="flex gap-2">
              {(
                [
                  { id: 'domestic', label: `국내 (${issues?.domestic?.length ?? 0})`, icon: Landmark },
                  { id: 'global', label: `국제 (${issues?.global?.length ?? 0})`, icon: Globe },
                ] as const
              ).map((s) => {
                const Icon = s.icon;
                const active = issueScope === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setIssueScope(s.id)}
                    className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer border-0"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                      color: active ? 'var(--on-accent)' : 'var(--ink-secondary)',
                    }}
                  >
                    <Icon size={14} /> {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {((issueScope === 'domestic' ? issues?.domestic : issues?.global) ?? []).map((item) => (
              <article key={item.id} className="surface-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-lg font-bold">{item.title}</h2>
                  {typeof item.heat === 'number' && (
                    <span
                      className="shrink-0 rounded px-2 py-0.5 text-xs font-semibold tnum"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                    >
                      주목도 {item.heat}/4
                    </span>
                  )}
                </div>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  {item.what}
                </p>
                {item.sides && item.sides.length > 0 && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {item.sides.map((s, i) => (
                      <div key={i} className="surface-sunk p-3 text-xs">
                        <div className="font-bold mb-1" style={{ color: 'var(--ink-primary)' }}>
                          {s.who}
                        </div>
                        <p style={{ color: 'var(--ink-secondary)' }}>{s.says}</p>
                      </div>
                    ))}
                  </div>
                )}
                {item.why && (
                  <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    <strong>핵심 영향:</strong> {item.why}
                  </p>
                )}
                {item.next && (
                  <p className="text-xs" style={{ color: 'var(--accent)' }}>
                    <strong>다음 관전:</strong> {item.next}
                  </p>
                )}
              </article>
            ))}
          </div>
        </div>
      )}

      {/* ── AI TRENDS TAB ────────────────────────────────────── */}
      {subTab === 'ai' && (
        <div className="space-y-5">
          <div>
            <h1 className="text-2xl font-bold" tabIndex={-1}>
              AI 모델·기술 트렌드
            </h1>
            <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
              {aiTrends?.note ?? 'LMArena 공개 리더보드 및 Hacker News 화제성 기반 자동 집계'}
            </p>
          </div>

          {aiTrends?.categories && aiTrends.categories.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {aiTrends.categories.map((cat, idx) => (
                <div key={cat.id ?? idx} className="surface-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold">{cat.name}</h2>
                    <Sparkles size={15} style={{ color: 'var(--accent)' }} />
                  </div>
                  {cat.leader && (
                    <div className="mt-2 text-sm font-semibold" style={{ color: 'var(--accent)' }}>
                      1위: {cat.leader}
                    </div>
                  )}
                  {cat.models && cat.models.length > 0 && (
                    <ol className="mt-2 space-y-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                      {cat.models.slice(0, 5).map((m, i) => (
                        <li key={i} className="flex items-center justify-between gap-2">
                          <span className="truncate">
                            {i + 1}. {m.name} {m.org ? `(${m.org})` : ''}
                          </span>
                          {typeof m.score === 'number' && <span className="tnum shrink-0">{m.score}</span>}
                        </li>
                      ))}
                    </ol>
                  )}
                  {cat.note && (
                    <p className="mt-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {cat.note}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {aiTrends?.hn && aiTrends.hn.length > 0 && (
            <section className="surface-card p-5">
              <h2 className="text-base font-bold mb-3">Hacker News AI 화제 글</h2>
              <ul className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                {aiTrends.hn.slice(0, 12).map((item, idx) => (
                  <li key={idx} className="py-2.5 flex items-center justify-between gap-3">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-medium hover:underline wrap-anywhere"
                    >
                      {item.title}
                    </a>
                    <span className="text-xs tnum shrink-0" style={{ color: 'var(--ink-muted)' }}>
                      {item.points ?? 0}pt
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
