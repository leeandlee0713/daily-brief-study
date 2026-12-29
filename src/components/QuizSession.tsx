import { QuestionMedia } from './QuestionMedia';
import { useState } from 'react';
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import type { StudyQuestion, SubjectId } from '../types/app';
import { useAppStore } from '../lib/storeContext';

interface QuizSessionProps {
  subject: SubjectId;
  section: string;
  title: string;
  questions: StudyQuestion[];
  onFinish: () => void;
}

export function QuizSession({ subject, section, title, questions, onFinish }: QuizSessionProps) {
  const { recordQuizSession, notify } = useAppStore();
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answers, setAnswers] = useState<{ questionId: string; group: string; title: string; ok: boolean }[]>([]);
  const [done, setDone] = useState(false);

  const q = questions[idx];

  const handleSelect = (choiceIdx: number) => {
    if (selected !== null || !q) return;
    setSelected(choiceIdx);
  };

  const handleNext = () => {
    if (selected === null || !q) return;
    const ok = selected === q.answer;
    const nextAnswers = [
      ...answers,
      {
        questionId: q.id,
        group: q.group || section,
        title: q.prompt.slice(0, 50),
        ok,
      },
    ];
    setAnswers(nextAnswers);
    setSelected(null);

    if (idx + 1 >= questions.length) {
      recordQuizSession({ subject, section, answers: nextAnswers });
      const wrongCount = nextAnswers.filter((a) => !a.ok).length;
      if (wrongCount > 0) {
        notify(`오답 ${wrongCount}개를 복습에 추가했어요.`);
      }
      setDone(true);
    } else {
      setIdx(idx + 1);
    }
  };

  if (!questions.length) {
    return (
      <div className="surface-card p-6 text-center">
        <p className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
          이 섹션에 출제할 문항이 없습니다.
        </p>
        <button
          type="button"
          onClick={onFinish}
          className="mt-4 rounded-lg px-4 py-2 text-sm font-semibold border-0 cursor-pointer"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
        >
          돌아가기
        </button>
      </div>
    );
  }

  if (done) {
    const score = answers.filter((a) => a.ok).length;
    const wrong = answers.length - score;
    return (
      <div className="surface-card p-6 sm:p-8 max-w-xl mx-auto text-center space-y-4">
        <CheckCircle2 size={42} className="mx-auto" style={{ color: 'var(--ok)' }} />
        <h2 className="text-xl font-bold">{title} 결과</h2>
        <div className="text-3xl font-bold tnum" style={{ color: 'var(--accent)' }}>
          {score} / {answers.length}
        </div>
        <p className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
          {wrong > 0
            ? `틀린 ${wrong}문제는 다음에 다시 풀어보세요.`
            : '모두 맞혔어요!'}
        </p>
        <button
          type="button"
          onClick={onFinish}
          className="rounded-lg px-5 py-2.5 text-sm font-semibold border-0 cursor-pointer"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
        >
          돌아가기
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4 panel-enter">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onFinish}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium border-0 bg-transparent cursor-pointer"
          style={{ color: 'var(--ink-secondary)' }}
        >
          <ArrowLeft size={16} /> 퀴즈 나가기
        </button>
        <span className="text-sm font-semibold tnum" style={{ color: 'var(--ink-secondary)' }}>
          {idx + 1} / {questions.length}
        </span>
      </div>

      <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-sunk)' }}>
        <div
          className="h-full rounded-full"
          style={{ width: `${((idx + 1) / questions.length) * 100}%`, backgroundColor: 'var(--accent)' }}
        />
      </div>

      <article className="surface-card p-5 sm:p-6 space-y-4">
        <div className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
          {title} · {q.group || section}
        </div>
        <h2 className="text-lg sm:text-xl font-bold leading-relaxed">{q.prompt}</h2>

        <QuestionMedia key={q.id} question={q} />
        <div className="space-y-2.5">
          {q.options.map((opt, i) => {
            const isPicked = selected === i;
            const isRight = i === q.answer;
            let bg = 'var(--bg-sunk)';
            let border = 'var(--border-hairline)';
            if (selected !== null) {
              if (isRight) {
                bg = 'var(--ok-soft)';
                border = 'var(--ok)';
              } else if (isPicked && !isRight) {
                bg = 'var(--danger-soft)';
                border = 'var(--danger)';
              }
            }
            return (
              <button
                key={i}
                type="button"
                disabled={selected !== null}
                onClick={() => handleSelect(i)}
                className="w-full text-left rounded-lg px-4 py-3 text-sm cursor-pointer flex items-start gap-2.5 min-h-[46px]"
                style={{ backgroundColor: bg, border: `1px solid ${border}` }}
              >
                <span className="font-bold tnum shrink-0">{i + 1}.</span>
                <span className="flex-1">{opt}</span>
                {selected !== null && isRight && <CheckCircle2 size={16} className="shrink-0 mt-0.5" style={{ color: 'var(--ok)' }} />}
                {selected !== null && isPicked && !isRight && (
                  <XCircle size={16} className="shrink-0 mt-0.5" style={{ color: 'var(--danger)' }} />
                )}
              </button>
            );
          })}
        </div>

        {selected !== null && (
          <div className="space-y-3 pt-3" style={{ borderTop: '1px solid var(--border-hairline)' }}>
            <div className="surface-sunk p-4 text-sm leading-relaxed space-y-1.5">
              <div className="font-bold" style={{ color: selected === q.answer ? 'var(--ok)' : 'var(--danger)' }}>
                {selected === q.answer ? '정답입니다.' : `오답입니다. 정답은 ${q.answer + 1}번입니다.`}
              </div>
              <p style={{ color: 'var(--ink-secondary)' }}>{q.explanation}</p>
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="w-full rounded-lg py-3 text-sm font-semibold border-0 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
            >
              {idx + 1 >= questions.length ? '결과 보기' : '다음 문항'}
            </button>
          </div>
        )}
      </article>
    </div>
  );
}
