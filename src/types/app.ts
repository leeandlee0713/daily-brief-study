export type SubjectId =
  | 'korean'
  | 'english'
  | 'history'
  | 'philosophy'
  | 'business'
  | 'science'
  | 'music'
  | 'art'
  | 'film'
  | 'architecture';

export interface NormalizedQuote {
  symbol: string;
  label: string;
  unit: string;
  group: string;
  currency: string;
  price: number | null;
  prev: number | null;
  change: number | null;
  changePct: number | null;
  direction: 'up' | 'down' | 'flat' | 'unknown';
  exchangeTimeZone: string;
  tradingDate: string;
  session: 'pre' | 'open' | 'closed';
  marketTime: string | null;
  fetchedAt: string;
  status: 'valid' | 'stale' | 'missing';
  fiftyTwoWeekHigh: number | null;
  drawdownPct: number | null;
  series: [number, number][];
}

export interface RelatedCardLink {
  id: string;
  subject: SubjectId;
  section: string;
  title: string;
  summary: string;
  reason: string;
}

export interface BriefingSource {
  title: string;
  url: string;
  source: string;
  published?: number;
}

export interface ConversationQuestion {
  q: string;
  hint: string;
  sources: BriefingSource[];
}

export interface DeskTopic {
  id: string;
  title: string;
  plain: string;
  why_today: string;
  think_about?: string[];
  judgment?: string;
  conversation_question?: string;
  term?: string;
  term_plain?: string;
  roles?: string[];
  sources?: BriefingSource[];
  relatedCards?: RelatedCardLink[];
}

export interface IssueSide {
  who: string;
  says: string;
}

export interface IssueItem {
  id: string;
  title: string;
  what: string;
  sides?: IssueSide[];
  why?: string;
  next?: string;
  heat?: number;
}

export interface FearGreedData {
  score: number;
  zone: string;
  as_of: string;
  fetched_at: string;
  previous?: { close?: number; week?: number; month?: number; year?: number };
  parts?: { key: string; name: string; score: number; zone: string }[];
}

export interface AiTrendsData {
  checked_at?: string;
  rankings_updated_at?: string;
  fields?: { id: string; name: string; basis?: string; unit?: string;
    rows?: { model?: string; name?: string; company?: string; value?: number | null }[] }[];
  models?: Record<string, { name?: string; company?: string }>;
  live?: { headlines?: { title: string; url: string; points?: number }[] };
  note?: string;
  hn?: { title: string; url: string; points?: number; comments?: number }[];
  categories?: {
    id?: string;
    name: string;
    leader?: string;
    note?: string;
    models?: { name: string; org?: string; score?: number }[];
  }[];
  benchmarks?: Record<string, unknown>;
}

export interface BriefingBundle {
  build_id: string;
  schema_version: number;
  generated_at: string;
  status?: {
    startedAt?: string;
    finishedAt?: string;
    ok?: Record<string, number | string>;
    errors?: Record<string, string>;
  };
  market: {
    updatedAt: number;
    updatedAtIso: string;
    quotes: NormalizedQuote[];
  };
  today: {
    instrumentId?: string;
    headline: string;
    summary: string;
    headline_mode: 'editorial' | 'rule';
    market_as_of: string;
    editorial_generated_at: string | null;
    reconciled_at: string;
    reconciliation_note: string | null;
    previous_editorial_headline?: string | null;
    sources?: BriefingSource[];
    questions?: Record<string, ConversationQuestion[]>;
    quote_snapshot?: {
      symbol: string;
      label: string;
      price: number | null;
      changePct: number | null;
      direction: string;
      tradingDate: string;
      session: string;
      marketTime: string | null;
      status: string;
    }[];
    relatedCards?: RelatedCardLink[];
  };
  desk: {
    generated_at?: string;
    topics: DeskTopic[];
  };
  briefing?: {
    briefing_id?: string | null;
    generated_at?: string | null;
    top_insights?: { title: string; domains?: string[]; summary: string }[];
  };
  issues?: {
    reviewed_at?: string;
    domestic?: IssueItem[];
    international?: IssueItem[];
    global?: IssueItem[];
  };
  fearGreed?: FearGreedData | null;
  aiTrends?: AiTrendsData | null;
}

/* ── STUDY TYPES ────────────────────────────────────────────── */
export interface StudyMedia {
  url: string;
  title: string;
  credit: string;
  sourceUrl: string;
  license: string;
}

export interface StudyTopic {
  id: string;
  subject: SubjectId;
  section: string;
  group: string;
  title: string;
  subtitle?: string;
  level: 1 | 2 | 3 | 4;
  kind?: string;
  year?: string;
  sortYear?: number;
  era?: string;
  summary: string;
  explanation: string[];
  examples?: { text: string; translation?: string }[];
  synonyms?: string[];
  related?: string[];
  tags?: string[];
  image?: StudyMedia;
  sources?: { title: string; url: string; note?: string }[];
  practice?: string;
  easyMeaning?: string;
  nuance?: string;
  application?: string;
  coreDetails?: string[];
  biographyDetails?: string[];
}

export interface StudyQuestion {
  exam?: {
    url: string;
    pages: number[];
    year?: number;
    unit?: string;
    preview?: {url:string;page:number};
    audio?: string;
    source?: string;
    scriptPage?: number;
    focus?: [number, number, number, number];
  };
  id: string;
  subject: SubjectId;
  section: string;
  group?: string;
  level?: 1 | 2 | 3 | 4;
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
  topicId?: string;
  image?: StudyMedia;
  transcript?: string;
  passages?: { id: string; title: string; text: string }[];
  optionExplanations?: string[];
  tag?: string;
}

export interface SubjectManifest {
  id: SubjectId;
  name: string;
  english: string;
  description: string;
  headline: string;
  sections: string[];
  accent: string;
  soft: string;
  border: string;
  topicCount: number;
  questionCount: number;
  sectionCounts: Record<string, { topics: number; questions: number }>;
  topicsFile: string;
  questionsFile: string;
}

export interface StudyManifest {
  version: number;
  generatedAt: string;
  totalTopics: number;
  totalQuestions: number;
  subjects: SubjectManifest[];
}

/* ── SRS & STORAGE TYPES (v2) ───────────────────────────────── */
export type SrsRating = 1 | 2 | 3 | 4; // 1=다시, 2=어려움, 3=보통, 4=쉬움
export type StudyKey = `${'card' | 'q'}:${SubjectId}:${string}`;

export interface SrsItem {
  key: StudyKey;
  kind: 'card' | 'q';
  subject: SubjectId;
  id: string;
  section: string;
  title: string;
  dueDay: number; // KST 04:00 epoch day
  intervalDays: number;
  ease: number;
  reps: number;
  lapses: number;
  lastReviewedAt: string;
  algorithmVersion: 2;
}

export interface GroupStat {
  subject: SubjectId;
  section: string;
  group: string;
  attempts: number;
  wrong: number;
  lastWrongDay: number | null;
}

export interface QuizLogEntry {
  id: string;
  date: string;
  subject: SubjectId;
  section: string;
  score: number;
  total: number;
}

export interface DbsState {
  version: 2;
  dailyReviewCap: number;
  dailyGoal: number;
  bookmarks: StudyKey[];
  completed: StudyKey[];
  streakDays: number;
  lastStudyDay: number | null;
  todayReviewedCount: number;
  todayReviewDay: number | null;
  lastSubject?: SubjectId;
  vocabulary?: {term:string; meaning:string}[];
  readings?: {label:string; url:string; date:string}[];
  savedCareers?: string[];
}
