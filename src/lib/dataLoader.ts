import type { BriefingBundle, StudyManifest, StudyQuestion, StudyTopic, SubjectId } from '../types/app';

const BASE = import.meta.env.BASE_URL || '/';

let cachedBriefing: BriefingBundle | null = null;
let cachedManifest: StudyManifest | null = null;
const topicCache = new Map<SubjectId, StudyTopic[]>();
const questionCache = new Map<SubjectId, StudyQuestion[]>();

export function resolveAssetUrl(relPath: string): string {
  if (!relPath) return '';
  if (/^https?:\/\//i.test(relPath) || relPath.startsWith('data:')) return relPath;
  const clean = relPath.replace(/^\/+/, '');
  return `${BASE}${clean}`;
}

export async function fetchBriefingBundle(force = false): Promise<BriefingBundle> {
  if (cachedBriefing && !force) return cachedBriefing;
  const cacheBust = Math.floor(Date.now() / 60000);
  const res = await fetch(`${BASE}data/briefing-bundle.json?t=${cacheBust}`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`브리핑 데이터를 불러오지 못했습니다 (HTTP ${res.status}).`);
  const data = (await res.json()) as BriefingBundle;
  cachedBriefing = data;
  return data;
}

export async function fetchStudyManifest(): Promise<StudyManifest> {
  if (cachedManifest) return cachedManifest;
  const res = await fetch(`${BASE}study/manifest.json`);
  if (!res.ok) throw new Error(`학습 메타데이터를 불러오지 못했습니다 (HTTP ${res.status}).`);
  const data = (await res.json()) as StudyManifest;
  cachedManifest = data;
  return data;
}

export async function fetchSubjectTopics(subject: SubjectId): Promise<StudyTopic[]> {
  const hit = topicCache.get(subject);
  if (hit) return hit;
  const manifest = await fetchStudyManifest();
  const meta = manifest.subjects.find((s) => s.id === subject);
  if (!meta) return [];
  const res = await fetch(`${BASE}${meta.topicsFile}`);
  if (!res.ok) throw new Error(`${meta.name} 학습 카드를 불러오지 못했습니다.`);
  const data = (await res.json()) as StudyTopic[];
  topicCache.set(subject, data);
  return data;
}

export async function fetchSubjectQuestions(subject: SubjectId): Promise<StudyQuestion[]> {
  const hit = questionCache.get(subject);
  if (hit) return hit;
  const manifest = await fetchStudyManifest();
  const meta = manifest.subjects.find((s) => s.id === subject);
  if (!meta) return [];
  const res = await fetch(`${BASE}${meta.questionsFile}`);
  if (!res.ok) throw new Error(`${meta.name} 문항 데이터를 불러오지 못했습니다.`);
  const data = (await res.json()) as StudyQuestion[];
  questionCache.set(subject, data);
  return data;
}

export function formatKst(iso: string | null | undefined, withDate = true): string {
  if (!iso) return '시각 미상';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '시각 미상';
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    ...(withDate ? { month: 'numeric', day: 'numeric', weekday: 'short' } : {}),
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(ms));
}

export function formatSignedPct(pct: number | null | undefined): {
  text: string;
  arrow: string;
  sr: string;
  tone: 'up' | 'down' | 'flat';
} {
  if (typeof pct !== 'number' || !Number.isFinite(pct)) {
    return { text: '—', arrow: '', sr: '데이터 없음', tone: 'flat' };
  }
  if (pct > 0.05) {
    return {
      text: `+${pct.toFixed(2)}%`,
      arrow: '▲',
      sr: `상승 ${pct.toFixed(2)}퍼센트`,
      tone: 'up',
    };
  }
  if (pct < -0.05) {
    return {
      text: `−${Math.abs(pct).toFixed(2)}%`,
      arrow: '▼',
      sr: `하락 ${Math.abs(pct).toFixed(2)}퍼센트`,
      tone: 'down',
    };
  }
  return {
    text: `${pct >= 0 ? '+' : '−'}${Math.abs(pct).toFixed(2)}%`,
    arrow: '—',
    sr: '보합',
    tone: 'flat',
  };
}

// Keep vocabulary question IDs stable when the same word returns for review.
export function wordPractice(topics: StudyTopic[]): StudyQuestion[] {
  const words = topics.filter(t => t.kind === 'word');
  return words.map((word,index) => {
    const options = [word.title];
    for (let j=1; options.length<4 && j<words.length; j++) {
      const other = words[(index+17*j)%words.length];
      if (other.summary !== word.summary && !options.includes(other.title)) options.push(other.title);
    }
    const answer = (index * 7 + Math.floor(index / 4)) % options.length;
    [options[0],options[answer]] = [options[answer],options[0]];
    return { id:'word-'+word.id, subject:word.subject, section:word.section, group:word.group, level:word.level,
      topicId:word.id, prompt:word.summary, options, answer, explanation:word.explanation[0] ?? word.title };
  });
}
