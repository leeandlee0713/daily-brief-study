import { ExamPages } from './ExamPages';
import { useEffect, useRef, useState } from 'react';
import { Volume2, Square } from 'lucide-react';
import type { StudyQuestion } from '../types/app';
import { resolveAssetUrl } from '../lib/dataLoader';

export function QuestionMedia({ question }: { question: StudyQuestion }) {
  const { image, transcript } = question;
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(() => () => {
    if (current.current) {
      current.current = null;
      window.speechSynthesis?.cancel();
    }
  }, []);

  function toggleAudio() {
    if (!transcript) return;
    if (current.current) {
      current.current = null;
      window.speechSynthesis.cancel();
      setPlaying(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(transcript);
    utterance.lang = 'en-US';
    utterance.rate = 0.93;
    current.current = utterance;
    const finish = () => { current.current = null; setPlaying(false); };
    utterance.onend = () => { if (current.current === utterance) finish(); };
    utterance.onerror = () => {
      if (current.current !== utterance) return;
      setError(true);
      finish();
    };
    setPlaying(true);
    window.speechSynthesis.speak(utterance);
  }

  if (question.exam) return <ExamPages exam={question.exam}/>;
  if (question.passages?.length) return <div lang="en" className="space-y-4 text-sm">
    {question.passages.map(p => <div key={p.id} className="surface-sunk p-4 whitespace-pre-line">
      <strong>{p.title}</strong><p>{p.text}</p>
    </div>)}
  </div>;
  if (!image?.url && !transcript) return null;
  const canRead = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  return (
    <div className="question-media">
      {image?.url && (
        <details open={Boolean(transcript)}>
          <summary>{transcript ? '사진' : '참고 이미지'}</summary>
          <img src={resolveAssetUrl(image.url)} alt={image.title || '문제 자료'} className="my-2 rounded-xl max-h-64 max-w-full object-contain"/>
          {image.credit && <small className="block text-[var(--ink-muted)]">{image.credit} {image.license}</small>}
        </details>
      )}
      {transcript && (
        <>
          {canRead && !error && (
            <button type="button" className="primary-action" onClick={toggleAudio}>
              {playing ? <><Square size={15}/> 정지</> : <><Volume2 size={17}/> 듣기</>}
            </button>
          )}
          {(!canRead || error) && <p role="status">음성을 재생할 수 없어요. 아래 대본을 확인해 주세요.</p>}
          <details><summary>대본</summary><p lang="en" className="whitespace-pre-line mt-2">{transcript}</p></details>
        </>
      )}
    </div>
  );
}
