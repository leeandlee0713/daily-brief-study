import { wordPractice } from '../lib/dataLoader';
import { QuestionMedia } from './QuestionMedia';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, RotateCcw } from 'lucide-react';
import type { SrsItem, SrsRating, StudyQuestion, StudyTopic, SubjectId } from '../types/app';
import { fetchSubjectQuestions, fetchSubjectTopics, resolveAssetUrl } from '../lib/dataLoader';
import { scheduleSm2 } from '../lib/srs';
import { useAppStore } from '../lib/storeContext';

interface SrsSessionProps {
  items: SrsItem[];
  onClose: () => void;
}

interface ResolvedCard {
  srs: SrsItem;
  topic?: StudyTopic;
  question?: StudyQuestion;
}

export function SrsSession({ items, onClose }: SrsSessionProps) {
  const { rateSrsItem } = useAppStore();
  const [queue] = useState<SrsItem[]>(() => items);
  const [resolved, setResolved] = useState<ResolvedCard[]>([]);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function loadNeededSubjects() {
      setLoading(true);
      const subjects = Array.from(new Set(queue.map((i) => i.subject)));
      const topicMap = new Map<SubjectId, Map<string, StudyTopic>>();
      const qMap = new Map<SubjectId, Map<string, StudyQuestion>>();

      await Promise.all(
        subjects.map(async (sub) => {
          const [ts, qs] = await Promise.all([fetchSubjectTopics(sub), fetchSubjectQuestions(sub)]);
          topicMap.set(sub, new Map(ts.map((t) => [t.id, t])));
          qMap.set(sub, new Map([...qs,...wordPractice(ts)].map((q) => [q.id, q])));
        })
      );

      if (cancelled) return;
      const list: ResolvedCard[] = queue.map((item) => ({
        srs: item,
        topic: item.kind === 'card' ? topicMap.get(item.subject)?.get(item.id) : undefined,
        question: item.kind === 'q' ? qMap.get(item.subject)?.get(item.id) : undefined,
      }));
      setResolved(list);
      setLoading(false);
    }
    loadNeededSubjects().catch(() => { if (!cancelled) setFailed(true); });
    return () => {
      cancelled = true;
    };
  }, [queue, retry]);

  const current = resolved[index];

  const handleRate = useCallback(
    (rating: SrsRating) => {
      if (!current || !revealed) return;
      rateSrsItem(
        {
          kind: current.srs.kind,
          subject: current.srs.subject,
          id: current.srs.id,
          section: current.srs.section,
          title: current.srs.title,
        },
        rating
      );
      const remaining = resolved.length - (index + 1);
      setAnnouncement(remaining > 0 ? `평가 저장됨. 남은 복습 ${remaining}건.` : '오늘의 복습 세션을 모두 완료했습니다.');
      setRevealed(false);
      setIndex((i) => i + 1);
    },
    [current, revealed, rateSrsItem, resolved.length, index]
  );

  // Keyboard shortcuts: Space to reveal, 1-4 to rate
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      if (e.code === 'Space' && e.target instanceof HTMLElement && e.target.closest('button, summary, a')) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space' && !revealed && current) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
        e.preventDefault();
        handleRate(Number(e.code.replace('Digit', '')) as SrsRating);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [revealed, current, handleRate]);

  if (failed) {
    return <div role="alert" className="surface-card p-6 text-center">
      <p>복습 자료를 불러오지 못했어요.</p>
      <button className="primary-action mt-4" onClick={() => {setFailed(false); setRetry(i => i + 1);}}>다시 시도</button>
    </div>;
  }

  if (loading) {
    return (
      <div className="surface-card p-6 text-center">
        <p className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
          복습 큐에 필요한 과목 데이터를 불러오는 중입니다…
        </p>
      </div>
    );
  }

  if (!current || index >= resolved.length) {
    return (
      <div className="surface-card p-6 sm:p-8 text-center max-w-xl mx-auto">
        <CheckCircle2 size={40} className="mx-auto" style={{ color: 'var(--ok)' }} />
        <h2 className="mt-3 text-xl font-bold">{resolved.length ? '복습 완료' : '지금은 복습할 카드가 없어요'}</h2>
        <p className="mt-2 text-sm" style={{ color: 'var(--ink-secondary)' }}>
          {resolved.length ? resolved.length + '개를 복습했어요.' : '카드에서 ‘복습에 추가’를 눌러 보세요.'}
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-5 rounded-lg px-5 py-2.5 text-sm font-semibold border-0 cursor-pointer"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
        >
          홈
        </button>
      </div>
    );
  }

  const previews = ([1, 2, 3, 4] as SrsRating[]).map((r) => {
    const next = scheduleSm2(
      current.srs,
      {
        kind: current.srs.kind,
        subject: current.srs.subject,
        id: current.srs.id,
        section: current.srs.section,
        title: current.srs.title,
      },
      r
    );
    return {
      rating: r,
      label: r === 1 ? '다시' : r === 2 ? '어려움' : r === 3 ? '보통' : '쉬움',
      interval: `${next.intervalDays}일`,
    };
  });

  return (
    <div className="max-w-2xl mx-auto space-y-4 panel-enter">
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium border-0 bg-transparent cursor-pointer"
          style={{ color: 'var(--ink-secondary)' }}
        >
          <ArrowLeft size={16} /> 복습 종료
        </button>
        <div className="text-sm font-semibold tnum" style={{ color: 'var(--ink-secondary)' }}>
          {index + 1} / {resolved.length}
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-sunk)' }}>
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${((index + 1) / resolved.length) * 100}%`, backgroundColor: 'var(--accent)' }}
        />
      </div>

      <article className="surface-card p-5 sm:p-7 space-y-4">
        <div className="flex items-center justify-between gap-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
          <span>
            {current.srs.kind === 'q' ? '오답 문항 복습' : '개념 카드 복습'} · {current.srs.section}
          </span>
          <span className="tnum">반복 {current.srs.reps}회</span>
        </div>

        {/* Prompt Side */}
        {current.topic && (
          <div>
            <h1 className="text-2xl font-bold" tabIndex={-1}>
              {current.topic.title}
            </h1>
            {current.topic.subtitle && (
              <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
                {current.topic.subtitle}
              </p>
            )}
            <p className="mt-3 text-sm" style={{ color: 'var(--ink-secondary)' }}>
              뜻을 먼저 떠올려 보세요.
            </p>
          </div>
        )}

        {current.question && (
          <div className="space-y-3">
            <h1 className="text-lg sm:text-xl font-bold leading-relaxed" tabIndex={-1}>
              {current.question.prompt}
            </h1>
            <QuestionMedia key={current.question.id} question={current.question} />
            <ol className="space-y-2 text-sm">
              {current.question.options.map((opt, idx) => (
                <li
                  key={idx}
                  className="rounded-lg px-3.5 py-2.5"
                  style={{
                    backgroundColor:
                      revealed && idx === current.question?.answer ? 'var(--ok-soft)' : 'var(--bg-sunk)',
                    border: `1px solid ${
                      revealed && idx === current.question?.answer ? 'var(--ok)' : 'var(--border-hairline)'
                    }`,
                  }}
                >
                  {!current.question?.exam && <span className="font-semibold mr-2">{idx + 1}.</span>}
                  {opt}
                </li>
              ))}
            </ol>
          </div>
        )}

        {!current.topic && !current.question && (
          <div>
            <h1 className="text-xl font-bold" tabIndex={-1}>
              {current.srs.title}
            </h1>
            <p className="mt-2 text-sm" style={{ color: 'var(--ink-muted)' }}>
              항목 ID: {current.srs.id}
            </p>
          </div>
        )}

        {/* Reveal Button or Answer Side */}
        {!revealed ? (
          <div className="pt-4">
            <button
              type="button"
              onClick={() => setRevealed(true)}
              aria-expanded={false}
              className="w-full flex items-center justify-center gap-2 rounded-lg py-3 text-sm font-semibold border-0 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
            >
              <Eye size={16} /> 정답 및 해설 보기 (Space)
            </button>
          </div>
        ) : (
          <div className="pt-4 space-y-4" style={{ borderTop: '1px solid var(--border-hairline)' }}>
            {current.topic && (
              <div className="space-y-3 text-sm leading-relaxed">
                {current.topic.image?.url && (
                  <img
                    src={resolveAssetUrl(current.topic.image.url)}
                    alt={current.topic.image.title || current.topic.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full max-h-60 object-contain rounded-lg"
                    style={{ backgroundColor: 'var(--bg-sunk)' }}
                  />
                )}
                <p className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  {current.topic.summary}
                </p>
                {current.topic.explanation?.slice(0, 3).map((para, i) => (
                  <p key={i} style={{ color: 'var(--ink-secondary)' }}>
                    {para}
                  </p>
                ))}
              </div>
            )}

            {current.question && (
              <div className="surface-sunk p-4 text-sm leading-relaxed space-y-2">
                <div className="font-bold" style={{ color: 'var(--ok)' }}>
                  정답: {!current.question.exam && (current.question.answer + 1)+'번 · '}{current.question.options[current.question.answer]}
                </div>
                <p style={{ color: 'var(--ink-secondary)' }}>{current.question.explanation}</p>
              </div>
            )}

            {/* 4-button Modified SM-2 Rating Bar */}
            <div>
              <p className="text-xs mb-2" style={{ color: 'var(--ink-muted)' }}>
                기억 난이도를 선택하세요 (단축키 1–4):
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {previews.map((p) => (
                  <button
                    key={p.rating}
                    type="button"
                    onClick={() => handleRate(p.rating)}
                    className="flex flex-col items-center justify-center rounded-lg py-2.5 px-2 min-h-[52px] cursor-pointer"
                    style={{
                      backgroundColor: p.rating === 1 ? 'var(--danger-soft)' : p.rating === 3 ? 'var(--accent-soft)' : 'var(--bg-sunk)',
                      border: `1px solid ${p.rating === 3 ? 'var(--accent-border)' : 'var(--border-strong)'}`,
                      color: p.rating === 1 ? 'var(--danger)' : 'var(--ink-primary)',
                    }}
                  >
                    <span className="text-sm font-bold">
                      {p.rating}. {p.label}
                    </span>
                    <span className="text-[11px] tnum" style={{ color: 'var(--ink-muted)' }}>
                      {p.interval} 후
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </article>

      <div className="flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
        <RotateCcw size={12} />
        <span>오답은 내일 다시 복습해요.</span>
      </div>
    </div>
  );
}
