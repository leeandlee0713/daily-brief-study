import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Brain,
  CheckCircle2,
  Flame,
  Layers,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import type {
  BriefingBundle,
  RelatedCardLink,
  StudyManifest,
  StudyQuestion,
  StudyTopic,
  SubjectId,
} from '../types/app';
import {
  fetchStudyManifest,
  fetchSubjectQuestions,
  fetchSubjectTopics,
  resolveAssetUrl,
} from '../lib/dataLoader';
import { epochDayKst04, makeStudyKey } from '../lib/srs';
import { useAppStore } from '../lib/storeContext';
import { SrsSession } from './SrsSession';
import { QuizSession } from './QuizSession';

interface StudyViewProps {
  briefing: BriefingBundle | null;
  activeSubject: SubjectId | null;
  initialCardId: string | null;
  mode: 'hub' | 'review' | 'subject';
  onNavigate: (hash: string) => void;
  onSessionActive: (active: boolean) => void;
}

const LEVEL_LABELS: Record<number, string> = {
  0: '전체 단계',
  1: '기초',
  2: '핵심',
  3: '심화',
  4: '응용',
};

const PAGE_SIZE = 12;

export function StudyView({
  briefing,
  activeSubject,
  initialCardId,
  mode,
  onNavigate,
  onSessionActive,
}: StudyViewProps) {
  const { snap, dueQueue, weaknessGroups, addCardToSrs, toggleBookmark, toggleCompleted, updateSettings } = useAppStore();
  const [manifest, setManifest] = useState<StudyManifest | null>(null);
  const [manifestErr, setManifestErr] = useState('');

  // Active subject data (lazy-loaded on demand)
  const [topics, setTopics] = useState<StudyTopic[]>([]);
  const [questions, setQuestions] = useState<StudyQuestion[]>([]);
  const [subjectLoading, setSubjectLoading] = useState(false);

  // Textbook viewer filters
  const [section, setSection] = useState<string>('');
  const [levelFilter, setLevelFilter] = useState<number>(0);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selectedCard, setSelectedCard] = useState<StudyTopic | null>(null);

  // Active quiz state (subject quiz or weakness clinic)
  const [quizState, setQuizState] = useState<{
    subject: SubjectId;
    section: string;
    title: string;
    questions: StudyQuestion[];
  } | null>(null);

  // Load lightweight study manifest (~5KB) once Study tab opens
  useEffect(() => {
    let cancelled = false;
    fetchStudyManifest()
      .then((m) => {
        if (!cancelled) setManifest(m);
      })
      .catch((e) => {
        if (!cancelled) setManifestErr(e instanceof Error ? e.message : '학습 색인을 불러오지 못했습니다.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Notify parent when full-screen focus session (SRS or Quiz) is active so mobile dock hides
  useEffect(() => {
    onSessionActive(mode === 'review' || Boolean(quizState));
    return () => onSessionActive(false);
  }, [mode, quizState, onSessionActive]);

  // Lazy-load active subject topics + questions when entering a subject
  useEffect(() => {
    if (mode !== 'subject' || !activeSubject) return;
    let cancelled = false;
    setSubjectLoading(true);
    setSelectedCard(null);
    setPage(1);
    setQuery('');
    setLevelFilter(0);
    updateSettings({ lastSubject: activeSubject });

    Promise.all([fetchSubjectTopics(activeSubject), fetchSubjectQuestions(activeSubject)])
      .then(([ts, qs]) => {
        if (cancelled) return;
        setTopics(ts);
        setQuestions(qs);
        const sections = Array.from(new Set(ts.map((t) => t.section)));
        if (initialCardId) {
          const found = ts.find((t) => t.id === initialCardId);
          if (found) {
            setSection(found.section);
            setSelectedCard(found);
          } else {
            setSection(sections[0] ?? '');
          }
        } else {
          setSection(sections[0] ?? '');
        }
        setSubjectLoading(false);
      })
      .catch(() => {
        if (!cancelled) setSubjectLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mode, activeSubject, initialCardId, updateSettings]);

  // Precomputed Briefing-to-Study bridge cards from briefing-bundle.json (zero extra fetch!)
  const briefingBridgeCards = useMemo(() => {
    if (!briefing) return [];
    const seen = new Set<string>();
    const list: (RelatedCardLink & { topicTitle: string })[] = [];
    for (const c of briefing.today.relatedCards ?? []) {
      const k = `${c.subject}:${c.id}`;
      if (!seen.has(k)) {
        seen.add(k);
        list.push({ ...c, topicTitle: '오늘의 시황 브리핑' });
      }
    }
    for (const t of briefing.desk.topics ?? []) {
      for (const c of t.relatedCards ?? []) {
        const k = `${c.subject}:${c.id}`;
        if (!seen.has(k)) {
          seen.add(k);
          list.push({ ...c, topicTitle: t.title });
        }
      }
    }
    return list.slice(0, 6);
  }, [briefing]);

  const availableSections = useMemo(() => Array.from(new Set(topics.map((t) => t.section))), [topics]);
  const activeSec = availableSections.includes(section) ? section : availableSections[0] ?? '';

  const filteredTopics = useMemo(() => {
    const q = query.trim().toLowerCase();
    return topics.filter((t) => {
      if (activeSec && t.section !== activeSec) return false;
      if (levelFilter > 0 && t.level !== levelFilter) return false;
      if (q) {
        const hay = `${t.title} ${t.subtitle ?? ''} ${t.group} ${t.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [topics, activeSec, levelFilter, query]);

  const startClinicQuiz = async (subject: SubjectId, sec: string, group?: string) => {
    const qs = await fetchSubjectQuestions(subject);
    const filtered = qs.filter((q) => q.section === sec && (!group || q.group === group));
    const pool = filtered.length >= 5 ? filtered : qs.filter((q) => q.section === sec);
    const picked = [...(pool.length ? pool : qs)].sort(() => Math.random() - 0.5).slice(0, 5);
    setQuizState({
      subject,
      section: sec,
      title: group ? `약점 클리닉 · ${group}` : `${sec} 핵심 퀴즈`,
      questions: picked,
    });
  };

  if (manifestErr) {
    return (
      <div className="surface-card p-6" role="alert">
        <p className="text-sm font-semibold" style={{ color: 'var(--danger)' }}>
          {manifestErr}
        </p>
      </div>
    );
  }

  if (!manifest) {
    return (
      <div className="space-y-4 panel-enter">
        <div className="surface-card p-6 h-36 animate-pulse" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="surface-card p-4 h-28 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  // Active Quiz Runner
  if (quizState) {
    return (
      <QuizSession
        subject={quizState.subject}
        section={quizState.section}
        title={quizState.title}
        questions={quizState.questions}
        onFinish={() => setQuizState(null)}
      />
    );
  }

  // Active SRS Review Session
  if (mode === 'review') {
    return <SrsSession items={dueQueue} onClose={() => onNavigate('#/study')} />;
  }

  // ── STUDY DASHBOARD HUB (#/study) ──────────────────────────
  if (mode === 'hub' || !activeSubject) {
    const todayDay = epochDayKst04();
    const todayDone = snap.state.todayReviewDay === todayDay ? snap.state.todayReviewedCount : 0;
    const goalPct = Math.min(100, Math.round((todayDone / Math.max(1, snap.state.dailyGoal)) * 100));

    return (
      <div className="space-y-6 panel-enter">
        {/* Top Study Command Header */}
        <section className="surface-card p-5 sm:p-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="min-w-0">
              <span className="text-xs font-semibold tracking-wide" style={{ color: 'var(--accent)' }}>
                DAILY STUDY · {manifest.totalTopics.toLocaleString()} CARDS · {manifest.totalQuestions.toLocaleString()} QUESTIONS
              </span>
              <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold" tabIndex={-1}>
                오늘의 간격 반복학습 &amp; 서재
              </h1>
              <p className="mt-1.5 text-sm" style={{ color: 'var(--ink-secondary)' }}>
                10개 분야의 교재를 백지 집중 환경에서 읽고, 수정형 SM-2 복습 큐와 약점 클리닉으로 장기 기억을 고정합니다.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div className="surface-sunk px-3.5 py-2 text-center min-w-[84px]">
                <div className="flex items-center justify-center gap-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  <Flame size={13} style={{ color: 'var(--up)' }} /> 연속
                </div>
                <div className="text-lg font-bold tnum">{snap.state.streakDays}일</div>
              </div>
              <div className="surface-sunk px-3.5 py-2 text-center min-w-[100px]">
                <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  오늘 목표
                </div>
                <div className="text-lg font-bold tnum">
                  {todayDone} / {snap.state.dailyGoal}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 h-2 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-sunk)' }}>
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${goalPct}%`, backgroundColor: 'var(--accent)' }}
            />
          </div>
        </section>

        {/* SRS Pillars: Today's Review Queue + Weakness Clinic */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Pillar 1: Today's SRS Review Queue */}
          <section className="surface-card p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Brain size={18} style={{ color: 'var(--accent)' }} />
                  오늘의 복습 큐 (SM-2)
                </h2>
                <span
                  className="rounded-full px-2.5 py-0.5 text-xs font-bold tnum"
                  style={{
                    backgroundColor: dueQueue.length > 0 ? 'var(--accent-soft)' : 'var(--ok-soft)',
                    color: dueQueue.length > 0 ? 'var(--accent)' : 'var(--ok)',
                  }}
                >
                  대기 {dueQueue.length}건
                </span>
              </div>
              <p className="mt-2 text-sm" style={{ color: 'var(--ink-secondary)' }}>
                {dueQueue.length > 0
                  ? `오늘 복습할 항목 ${dueQueue.length}건이 대기 중입니다. (일일 상한 ${snap.state.dailyReviewCap}건)`
                  : '현재 마감된 복습 항목이 없습니다. 교재 카드에서 "복습 큐 추가"를 누르거나 퀴즈를 풀어 큐를 채워 보세요.'}
              </p>
              {dueQueue.length > 0 && (
                <ul className="mt-3 space-y-1.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {dueQueue.slice(0, 3).map((item) => (
                    <li key={item.key} className="flex items-center justify-between gap-2 surface-sunk px-3 py-2">
                      <span className="truncate font-medium" style={{ color: 'var(--ink-primary)' }}>
                        {item.title}
                      </span>
                      <span className="shrink-0">{item.section}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-4 pt-3 flex flex-wrap gap-2" style={{ borderTop: '1px solid var(--border-hairline)' }}>
              {dueQueue.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onNavigate('#/study/review')}
                  className="flex-1 rounded-lg py-2.5 px-4 text-sm font-semibold border-0 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
                >
                  오늘의 복습 시작 ({dueQueue.length}건)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => startClinicQuiz(snap.state.lastSubject || 'business', manifest.subjects.find((s) => s.id === (snap.state.lastSubject || 'business'))?.sections[0] || '핵심개념')}
                  className="flex-1 rounded-lg py-2.5 px-4 text-sm font-semibold border-0 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
                >
                  빠른 5문항 진단 퀴즈 시작
                </button>
              )}
            </div>
          </section>

          {/* Pillar 2: Weakness Clinic */}
          <section className="surface-card p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Activity size={18} style={{ color: 'var(--danger)' }} />
                  약점 클리닉
                </h2>
                <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  최소 3회 풀이 기준
                </span>
              </div>
              {weaknessGroups.length > 0 ? (
                <div className="mt-3 space-y-2">
                  {weaknessGroups.slice(0, 3).map((g) => {
                    const errRate = Math.round((g.wrong / g.attempts) * 100);
                    const subName = manifest.subjects.find((s) => s.id === g.subject)?.name ?? g.subject;
                    return (
                      <div
                        key={`${g.subject}-${g.section}-${g.group}`}
                        className="surface-sunk p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">
                            {subName} · {g.group}
                          </div>
                          <div className="text-xs tnum" style={{ color: 'var(--ink-muted)' }}>
                            오답 {g.wrong} / {g.attempts}회 (오답률 {errRate}%)
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => startClinicQuiz(g.subject, g.section, g.group)}
                          className="shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold border-0 cursor-pointer"
                          style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
                        >
                          클리닉 5문항
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  아직 3회 이상 풀이한 약점 그룹이 없습니다. 관심 분야에서 5문항 퀴즈를 풀면 오답률이 높은 개념이 이곳에 자동 집계됩니다.
                </p>
              )}
            </div>

            <div className="mt-4 pt-3 flex flex-wrap gap-2" style={{ borderTop: '1px solid var(--border-hairline)' }}>
              <button
                type="button"
                onClick={() => startClinicQuiz('business', '핵심개념')}
                className="rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--bg-sunk)', border: '1px solid var(--border-strong)' }}
              >
                경영경제 5문항 진단
              </button>
              <button
                type="button"
                onClick={() => startClinicQuiz('korean', '논리학')}
                className="rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--bg-sunk)', border: '1px solid var(--border-strong)' }}
              >
                논리학 5문항 진단
              </button>
            </div>
          </section>
        </div>

        {/* Pillar 3: Briefing-Study Bridge */}
        {briefingBridgeCards.length > 0 && (
          <section className="surface-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Sparkles size={18} style={{ color: 'var(--accent)' }} />
                오늘 브리핑 연계 학습
              </h2>
              <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                오늘 시사·시장 화두와 직결된 개념 카드
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {briefingBridgeCards.map((c) => {
                const sub = manifest.subjects.find((s) => s.id === c.subject);
                return (
                  <button
                    key={`${c.subject}-${c.id}`}
                    type="button"
                    onClick={() => onNavigate(`#/study/${c.subject}?card=${encodeURIComponent(c.id)}`)}
                    className="text-left surface-sunk p-3.5 cursor-pointer flex flex-col justify-between"
                    style={{ borderLeft: `3px solid ${sub?.accent ?? 'var(--accent)'}` }}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                        <span>{sub?.name} · {c.section}</span>
                        <ArrowUpRight size={13} />
                      </div>
                      <div className="mt-1 text-sm font-bold">{c.title}</div>
                      <p className="mt-1 text-xs line-clamp-2" style={{ color: 'var(--ink-secondary)' }}>
                        {c.summary}
                      </p>
                    </div>
                    <div className="mt-2 pt-2 text-[11px]" style={{ borderTop: '1px solid var(--border-hairline)', color: 'var(--ink-muted)' }}>
                      연결 근거: {c.reason}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Pillar 4: 10-Domain Mastery Matrix */}
        <section aria-label="10개 분야 마스터리 진도">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Layers size={18} style={{ color: 'var(--accent)' }} />
              10개 분야 마스터리 서재
            </h2>
            <span className="text-xs tnum" style={{ color: 'var(--ink-muted)' }}>
              완료 카드 {snap.state.completed.length} · 북마크 {snap.state.bookmarks.length}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {manifest.subjects.map((sub) => {
              const completedCount = snap.state.completed.filter((k) => k.startsWith(`card:${sub.id}:`)).length;
              const pct = sub.topicCount ? Math.round((completedCount / sub.topicCount) * 100) : 0;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => onNavigate(`#/study/${sub.id}`)}
                  className="surface-card p-4 text-left cursor-pointer flex flex-col justify-between transition-transform hover:-translate-y-0.5"
                  style={{ borderLeft: `3px solid ${sub.accent}` }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base font-bold">{sub.name}</span>
                      <span className="text-[11px] font-semibold tnum" style={{ color: 'var(--ink-muted)' }}>
                        {pct}%
                      </span>
                    </div>
                    <p className="mt-1 text-xs line-clamp-2" style={{ color: 'var(--ink-secondary)' }}>
                      {sub.description}
                    </p>
                  </div>
                  <div className="mt-3 pt-2.5" style={{ borderTop: '1px solid var(--border-hairline)' }}>
                    <div className="flex items-center justify-between text-[11px] tnum" style={{ color: 'var(--ink-muted)' }}>
                      <span>카드 {sub.topicCount.toLocaleString()}</span>
                      <span>문항 {sub.questionCount.toLocaleString()}</span>
                    </div>
                    <div className="mt-1.5 h-1 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-sunk)' }}>
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: sub.accent }} />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // ── SUBJECT TEXTBOOK VIEWER (#/study/:subject) ─────────────
  const currentSub = manifest.subjects.find((s) => s.id === activeSubject) ?? manifest.subjects[0];

  const totalPages = Math.max(1, Math.ceil(filteredTopics.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredTopics.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const sectionQuestions = questions.filter((q) => !activeSec || q.section === activeSec);

  return (
    <div className="space-y-5 panel-enter">
      {/* Top Back + Subject Rail */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => onNavigate('#/study')}
          className="flex shrink-0 items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer min-h-[38px]"
          style={{ backgroundColor: 'var(--bg-sunk)', border: '1px solid var(--border-hairline)' }}
        >
          <ArrowLeft size={14} /> 대시보드
        </button>
        {manifest.subjects.map((sub) => {
          const isCur = sub.id === currentSub.id;
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => onNavigate(`#/study/${sub.id}`)}
              aria-current={isCur ? 'page' : undefined}
              className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer min-h-[38px]"
              style={{
                backgroundColor: isCur ? 'var(--accent)' : 'var(--bg-surface)',
                color: isCur ? 'var(--on-accent)' : 'var(--ink-secondary)',
                border: `1px solid ${isCur ? 'var(--accent)' : 'var(--border-hairline)'}`,
              }}
            >
              {sub.name}
            </button>
          );
        })}
      </div>

      {/* Subject Header */}
      <section className="surface-card p-5" style={{ borderLeft: `4px solid ${currentSub.accent}` }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
              {currentSub.english}
            </span>
            <h1 className="mt-1 text-2xl font-bold" tabIndex={-1}>
              {currentSub.name} 교재 &amp; 퀴즈
            </h1>
            <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>
              {currentSub.description}
            </p>
          </div>
          {sectionQuestions.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setQuizState({
                  subject: currentSub.id,
                  section: activeSec,
                  title: `${currentSub.name} · ${activeSec}`,
                  questions: [...sectionQuestions].sort(() => Math.random() - 0.5).slice(0, 10),
                })
              }
              className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold border-0 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
            >
              <Brain size={16} /> 이 섹션 퀴즈 10문항 ({sectionQuestions.length.toLocaleString()})
            </button>
          )}
        </div>

        {/* Section Tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {availableSections.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => {
                setSection(sec);
                setSelectedCard(null);
                setPage(1);
              }}
              className="rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer border-0"
              style={{
                backgroundColor: activeSec === sec ? 'var(--accent-soft)' : 'var(--bg-sunk)',
                color: activeSec === sec ? 'var(--accent)' : 'var(--ink-secondary)',
              }}
            >
              {sec}
            </button>
          ))}
        </div>
      </section>

      {subjectLoading ? (
        <div className="surface-card p-8 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
          {currentSub.name} 학습 카드를 불러오는 중입니다…
        </div>
      ) : selectedCard ? (
        /* ── EXPERT CARD DETAIL READER ──────────────────────── */
        <article className="surface-card p-5 sm:p-7 space-y-5 max-w-3xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSelectedCard(null)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold border-0 bg-transparent cursor-pointer"
              style={{ color: 'var(--accent)' }}
            >
              <ArrowLeft size={16} /> 목록으로 돌아가기
            </button>
            <div className="flex flex-wrap items-center gap-2">
              {(() => {
                const key = makeStudyKey('card', selectedCard.subject, selectedCard.id);
                const isBookmarked = snap.state.bookmarks.includes(key);
                const isCompleted = snap.state.completed.includes(key);
                return (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        addCardToSrs({
                          subject: selectedCard.subject,
                          id: selectedCard.id,
                          section: selectedCard.section,
                          title: selectedCard.title,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border-0 cursor-pointer"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
                    >
                      <Plus size={14} /> 복습 큐 추가
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCompleted(key)}
                      className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: isCompleted ? 'var(--ok-soft)' : 'var(--bg-sunk)',
                        color: isCompleted ? 'var(--ok)' : 'var(--ink-secondary)',
                        border: '1px solid var(--border-hairline)',
                      }}
                    >
                      <CheckCircle2 size={14} /> {isCompleted ? '완료됨' : '완료 표시'}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBookmark(key)}
                      aria-label="북마크 토글"
                      className="inline-flex items-center justify-center rounded-lg h-8 w-8 cursor-pointer"
                      style={{
                        backgroundColor: isBookmarked ? 'var(--accent-soft)' : 'var(--bg-sunk)',
                        color: isBookmarked ? 'var(--accent)' : 'var(--ink-secondary)',
                        border: '1px solid var(--border-hairline)',
                      }}
                    >
                      <Bookmark size={14} />
                    </button>
                  </>
                );
              })()}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
              {selectedCard.section} · {selectedCard.group} · {LEVEL_LABELS[selectedCard.level] ?? '핵심'}
              {selectedCard.year ? ` · ${selectedCard.year}` : ''}
            </div>
            <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold">{selectedCard.title}</h2>
            {selectedCard.subtitle && (
              <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
                {selectedCard.subtitle}
              </p>
            )}
          </div>

          {selectedCard.image?.url && (
            <figure className="space-y-1.5">
              <img
                src={resolveAssetUrl(selectedCard.image.url)}
                alt={selectedCard.image.title || selectedCard.title}
                loading="lazy"
                decoding="async"
                className="w-full max-h-80 object-contain rounded-lg"
                style={{ backgroundColor: 'var(--bg-sunk)' }}
              />
              <figcaption className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                {selectedCard.image.title} · {selectedCard.image.credit} ({selectedCard.image.license})
              </figcaption>
            </figure>
          )}

          <div className="surface-sunk p-4 text-base font-medium leading-relaxed">{selectedCard.summary}</div>

          {selectedCard.explanation && selectedCard.explanation.length > 0 && (
            <div className="space-y-3 text-base leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              {selectedCard.explanation.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          )}

          {selectedCard.coreDetails && selectedCard.coreDetails.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-bold">핵심 정리</h3>
              <ul className="list-disc pl-5 space-y-1.5 text-sm" style={{ color: 'var(--ink-secondary)' }}>
                {selectedCard.coreDetails.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>
          )}

          {selectedCard.examples && selectedCard.examples.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-bold">예문 및 사례</h3>
              <div className="space-y-2">
                {selectedCard.examples.map((ex, i) => (
                  <div key={i} className="surface-sunk p-3 text-sm">
                    <p className="font-medium">{ex.text}</p>
                    {ex.translation && (
                      <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                        {ex.translation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {selectedCard.practice && (
            <div className="rounded-lg p-4 text-sm" style={{ backgroundColor: 'var(--accent-soft)', border: '1px solid var(--accent-border)' }}>
              <strong className="font-semibold" style={{ color: 'var(--accent)' }}>
                적용 과제:
              </strong>{' '}
              <span>{selectedCard.practice}</span>
            </div>
          )}
        </article>
      ) : (
        /* ── CARD LIST & SEARCH ─────────────────────────────── */
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--ink-muted)' }} />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={`${currentSub.name} 카드 검색…`}
                aria-label={`${currentSub.name} 카드 검색`}
                className="w-full rounded-lg pl-9 pr-3 py-2 text-sm"
                style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}
              />
            </div>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {[0, 1, 2, 3, 4].map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => {
                    setLevelFilter(lv);
                    setPage(1);
                  }}
                  className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer border-0"
                  style={{
                    backgroundColor: levelFilter === lv ? 'var(--accent)' : 'var(--bg-sunk)',
                    color: levelFilter === lv ? 'var(--on-accent)' : 'var(--ink-secondary)',
                  }}
                >
                  {LEVEL_LABELS[lv]}
                </button>
              ))}
            </div>
          </div>

          <div className="text-xs tnum" style={{ color: 'var(--ink-muted)' }}>
            검색 결과 {filteredTopics.length.toLocaleString()}개 카드 (페이지 {safePage} / {totalPages})
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pageItems.map((t) => {
              const key = makeStudyKey('card', t.subject, t.id);
              const isDone = snap.state.completed.includes(key);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedCard(t)}
                  className="surface-card p-4 text-left cursor-pointer flex flex-col justify-between min-w-0"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                      <span className="truncate">{t.group} · {LEVEL_LABELS[t.level]}</span>
                      {isDone && <CheckCircle2 size={14} style={{ color: 'var(--ok)' }} />}
                    </div>
                    <h3 className="mt-1.5 text-base font-bold line-clamp-1">{t.title}</h3>
                    <p className="mt-1.5 text-xs line-clamp-2 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                      {t.summary}
                    </p>
                  </div>
                  <div className="mt-3 pt-2 flex items-center justify-between text-[11px]" style={{ borderTop: '1px solid var(--border-hairline)', color: 'var(--ink-muted)' }}>
                    <span className="inline-flex items-center gap-1">
                      <BookOpen size={12} /> 자세히 읽기
                    </span>
                    {t.year && <span className="tnum">{t.year}</span>}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-40"
                style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}
              >
                이전
              </button>
              <span className="text-xs font-semibold tnum px-2">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-40"
                style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}
              >
                다음
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
