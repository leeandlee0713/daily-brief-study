import { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Brain,
  CheckCircle2,
  Flame,
  Plus,
  Search,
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
import { SubjectArt, StudyBooks } from './SubjectArt';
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
  const [subjectLoading, setSubjectLoading] = useState(mode === 'subject');
  const [attempt, setAttempt] = useState(0);
  const [savedOnly, setSavedOnly] = useState(false);
  const [quizError, setQuizError] = useState('');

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
    setManifestErr('');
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
  }, [attempt]);

  // Notify parent when full-screen focus session (SRS or Quiz) is active so mobile dock hides
  useEffect(() => {
    onSessionActive(mode === 'review' || Boolean(quizState));
    return () => onSessionActive(false);
  }, [mode, quizState, onSessionActive]);

  // Lazy-load active subject topics + questions when entering a subject
  useEffect(() => {
    if (mode !== 'subject' || !activeSubject || !manifest) return;
    let cancelled = false;
    setSubjectLoading(true);
    Promise.all([fetchSubjectTopics(activeSubject), fetchSubjectQuestions(activeSubject)])
      .then(([ts, qs]) => {
        if (cancelled) return;
        setTopics(ts);
        setQuestions(qs);
        setSubjectLoading(false);
        updateSettings({ lastSubject: activeSubject });
      })
      .catch(() => {
        if (!cancelled) setManifestErr('과목을 불러오지 못했어요.');
      });
    return () => { cancelled = true; };
  }, [mode, activeSubject, manifest, updateSettings, attempt]);

  useEffect(() => {
    const card = topics.find(t => t.id === initialCardId);
    setSelectedCard(card ?? null);
    if (card) setSection(card.section);
  }, [initialCardId, topics]);

  useEffect(() => {
    if (quizState) window.scrollTo({ top: 0 });
  }, [quizState]);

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

  const availableSections = useMemo(() => {
    const names = new Set(topics.map(t => t.section));
    const ordered = manifest?.subjects.find(s => s.id === activeSubject)?.sections ?? [];
    return [...new Set([...ordered.filter(s => names.has(s)), ...names])];
  }, [topics, activeSubject, manifest]);
  const activeSec = availableSections.includes(section) ? section : availableSections[0] ?? '';

  const filteredTopics = useMemo(() => {
    const q = query.trim().toLowerCase();
    return topics.filter((t) => {
      if (savedOnly) {
        if (!snap.state.bookmarks.includes(makeStudyKey('card', t.subject, t.id))) return false;
      } else if (activeSec && t.section !== activeSec) return false;
      if (levelFilter > 0 && t.level !== levelFilter) return false;
      if (q) {
        const hay = `${t.title} ${t.subtitle ?? ''} ${t.group} ${t.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [topics, activeSec, levelFilter, query, savedOnly, snap.state.bookmarks]);

  const startClinicQuiz = async (subject: SubjectId, sec: string, group?: string) => {
    setQuizError('');
    try {
      const qs = await fetchSubjectQuestions(subject);
      const actual = qs.some(q => q.section === sec) ? sec : qs[0]?.section;
      const inSection = qs.filter(q => q.section === actual);
      const specific = group ? inSection.filter(q => q.group === group) : inSection;
      const pool = specific.length ? specific : inSection;
      if (!pool.length) throw new Error();
      setQuizState({
        subject, section: actual,
        title: group && specific.length ? group + ' 복습' : actual,
        questions: [...pool].sort(() => Math.random() - 0.5).slice(0, 5),
      });
    } catch {
      setQuizError('문제를 불러오지 못했어요. 다시 시도해 주세요.');
    }
  };

  if (manifestErr) {
    return (
      <div className="surface-card p-6" role="alert">
        <p className="text-sm font-semibold" style={{ color: 'var(--danger)' }}>
          {manifestErr}
        </p>
        <button className="primary-action mt-4" onClick={() => setAttempt(i => i + 1)}>다시 시도</button>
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

    const last = manifest.subjects.find(s => s.id === (snap.state.lastSubject || 'business'));
    return (
      <div className="panel-enter page-stack">
        <section className="surface-card learning-overview">
          <div className="min-w-0">
            <h1>오늘의 공부</h1>
            <div className="goal-count tnum"><strong>{todayDone}</strong> / {snap.state.dailyGoal}개
              {snap.state.streakDays > 0 && <span><Flame size={15}/> {snap.state.streakDays}일 연속</span>}
            </div>
            <div className="study-meter"><span style={{ width: goalPct + '%' }} /></div>
            {dueQueue.length ? (
              <button className="primary-action" onClick={() => onNavigate('#/study/review')}>복습 {dueQueue.length}개 <ChevronRight size={16}/></button>
            ) : (
              <button className="primary-action" onClick={() => startClinicQuiz(last?.id || 'business', last?.sections[0] || '핵심개념')}>
                5문항 퀴즈 <ChevronRight size={16}/>
              </button>
            )}
          </div>
          <StudyBooks />
        </section>
        {quizError && <p role="alert">{quizError}</p>}
        <section className="surface-card library">
          <div className="block-heading"><h2>과목별 진도</h2><span>완료 {snap.state.completed.length}개 · 북마크 {snap.state.bookmarks.length}개</span></div>
          <div className="library-grid">
            {manifest.subjects.map(sub => {
              const count = snap.state.completed.filter(k => k.startsWith('card:' + sub.id + ':')).length;
              return (
                <button type="button" key={sub.id} onClick={() => onNavigate('#/study/' + sub.id)}>
                  <SubjectArt subject={sub.id} />
                  <span><strong>{sub.name}</strong><small>{count.toLocaleString()} / {sub.topicCount.toLocaleString()}</small></span>
                </button>
              );
            })}
          </div>
        </section>
        <div className="study-extras">
          <section className="surface-card">
            <h2>오답 연습</h2>
            {weaknessGroups.slice(0,3).map(g => (
              <button key={g.subject + g.section + g.group} className="line-action"
                onClick={() => startClinicQuiz(g.subject,g.section,g.group)}>
                <span>{g.group}</span><small>오답 {g.wrong} / {g.attempts}</small><ChevronRight size={16}/>
              </button>
            ))}
            {!weaknessGroups.length && <p className="subtitle">세 번 이상 푼 유형의 오답이 여기에 모여요.</p>}
            <div className="quick-actions">
              <button onClick={() => startClinicQuiz('business', '핵심개념')}>경영경제 5문항</button>
              <button onClick={() => startClinicQuiz('korean', '논리학')}>논리학 5문항</button>
            </div>
          </section>
          {!!briefingBridgeCards.length && (
            <section className="surface-card">
              <h2>브리핑에서 이어 보기</h2>
              {briefingBridgeCards.slice(0,3).map(c => (
                <button key={c.subject+c.id} className="line-action"
                  onClick={() => onNavigate('#/study/' + c.subject + '?card=' + encodeURIComponent(c.id))}>
                  <span>{c.title}</span><small>{manifest.subjects.find(s => s.id === c.subject)?.name}</small><ArrowUpRight size={16}/>
                </button>
              ))}
            </section>
          )}
        </div>
      </div>
    );
  }

  // ── SUBJECT TEXTBOOK VIEWER (#/study/:subject) ─────────────
  const currentSub = manifest.subjects.find((s) => s.id === activeSubject) ?? manifest.subjects[0];

  const totalPages = Math.max(1, Math.ceil(filteredTopics.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredTopics.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const sectionQuestions = questions.filter((q) => !activeSec || q.section === activeSec);

  const sectionPath = '#/study/' + currentSub.id;
  const selectSection = (sec: string, saved = false) => {
    setSection(sec);
    setSavedOnly(saved);
    setPage(1);
    setQuery('');
    setLevelFilter(0);
    if (initialCardId) onNavigate(sectionPath);
  };

  return (
    <div className="panel-enter page-stack">
      {!selectedCard && (
        <section className="surface-card subject-title">
          <div className="subject-head">
            <SubjectArt subject={currentSub.id} />
            <div className="min-w-0">
              <h1>{currentSub.name}</h1>
              <p className="subtitle">카드 {currentSub.topicCount.toLocaleString()} · 문제 {currentSub.questionCount.toLocaleString()}</p>
            </div>
            {!subjectLoading && !savedOnly && sectionQuestions.length > 0 && (
              <button type="button" className="primary-action" onClick={() => setQuizState({
                subject: currentSub.id, section: activeSec, title: currentSub.name + ' · ' + activeSec,
                questions: [...sectionQuestions].sort(() => Math.random() - 0.5).slice(0, 10),
              })}>퀴즈 {Math.min(10, sectionQuestions.length)}문항</button>
            )}
          </div>
          {!subjectLoading && (
            <div className="course-filters" role="group" aria-label="단원 선택">
              {availableSections.map(sec => (
                <button key={sec} type="button" aria-pressed={!savedOnly && activeSec === sec} onClick={() => selectSection(sec)}>{sec}</button>
              ))}
              <button type="button" aria-pressed={savedOnly} onClick={() => selectSection(activeSec, true)}><Bookmark size={15}/> 북마크</button>
            </div>
          )}
        </section>
      )}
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
              onClick={() => onNavigate(sectionPath)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold border-0 bg-transparent cursor-pointer"
              style={{ color: 'var(--accent)' }}
            >
              <ArrowLeft size={16} /> 목록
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
                      <Plus size={14} /> 복습에 추가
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
                      <CheckCircle2 size={14} /> {isCompleted ? '완료됨' : '완료'}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBookmark(key)}
                      aria-label="북마크" aria-pressed={isBookmarked}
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
              {selectedCard.explanation.filter((p, i) => i !== 0 || p !== selectedCard.summary).map((p, i) => (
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

          {!!selectedCard.sources?.length && (
            <details className="text-sm"><summary className="font-semibold">참고 자료</summary>
              {selectedCard.sources.map((source, i) => (
                <a key={i} href={source.url} target="_blank" rel="noopener noreferrer" className="block mt-2 text-[var(--accent)] underline">{source.title}</a>
              ))}
            </details>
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
        <section className="surface-card reading-list">
          <div className="list-tools">
            <label>
              <Search size={18} aria-hidden/>
              <input type="search" value={query} aria-label={currentSub.name + ' 카드 검색'}
                placeholder={(savedOnly ? '북마크' : activeSec) + ' 검색'}
                onChange={e => { setQuery(e.target.value); setPage(1); }} />
            </label>
            <select aria-label="학습 단계" value={levelFilter} onChange={e => { setLevelFilter(Number(e.target.value)); setPage(1); }}>
              {Object.entries(LEVEL_LABELS).map(([level,name]) => <option key={level} value={level}>{name}</option>)}
            </select>
          </div>
          <div className="block-heading list-heading" aria-live="polite">
            <h2>{savedOnly ? '북마크' : activeSec} <span>{filteredTopics.length.toLocaleString()}</span></h2>
            {totalPages > 1 && <span>{safePage} / {totalPages} 페이지</span>}
          </div>
          {!pageItems.length && (
            <div className="empty-result">
              <p>{savedOnly && !query && !levelFilter ? '북마크한 카드가 없어요.' : '검색 결과가 없어요.'}</p>
              <button type="button" onClick={() => selectSection(activeSec)}>전체 보기</button>
            </div>
          )}
          <div className="reading-grid">
            {pageItems.map(t => {
              const key = makeStudyKey('card', t.subject, t.id);
              const isDone = snap.state.completed.includes(key);
              const marked = snap.state.bookmarks.includes(key);
              return (
                <article key={t.id} className="read-tile">
                  <button type="button" className="tile-open" onClick={() => onNavigate(sectionPath + '?card=' + encodeURIComponent(t.id))}>
                    <h3><span className="truncate">{t.title}</span>{isDone && <CheckCircle2 aria-label="완료" size={16} color="var(--ok)"/>}</h3>
                    <p className="truncate">{t.year ? t.year + ' · ' : ''}{t.summary}</p>
                  </button>
                  <button type="button" className="tile-save" aria-label={t.title + ' 북마크'} aria-pressed={marked}
                    onClick={() => toggleBookmark(key)}>
                    <Bookmark size={19} fill={marked ? 'currentColor' : 'none'} />
                  </button>
                </article>
              );
            })}
          </div>
          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => { window.scrollTo({top:0}); setPage((p) => Math.max(1, p - 1)); }}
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
                onClick={() => { window.scrollTo({top:0}); setPage((p) => Math.min(totalPages, p + 1)); }}
                className="rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-40"
                style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}
              >
                다음
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
