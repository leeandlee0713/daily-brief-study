// Deterministic Modified SM-2 SRS Engine + Same-Origin Safe Storage (dbs:v2:*)
// - KST 04:00 day boundary so late-night study belongs to the same study day
// - Composite StudyKey `${kind}:${subject}:${id}` prevents cross-subject/card-vs-question collision
// - Read-only, idempotent migration from `etc-study:v1` (NEVER mutates or deletes `etc-study:v1`)
// - Cumulative group stats (`dbs:v2:stats`) separated from 500-item ring buffer (`dbs:v2:log`)

import type { DbsState, GroupStat, QuizLogEntry, SrsItem, SrsRating, StudyKey, SubjectId } from '../types/app';

export const KEYS = {
  STATE: 'dbs:v2:state',
  SRS: 'dbs:v2:srs',
  STATS: 'dbs:v2:stats',
  LOG: 'dbs:v2:log',
  MIGRATION: 'dbs:v2:migration',
  LEGACY_V1: 'etc-study:v1',
} as const;

export const MAX_INTERVAL_DAYS = 365;
export const MIN_EASE = 1.3;
export const DEFAULT_EASE = 2.5;
export const MAX_LOG_ENTRIES = 500;

/** Epoch day using KST 04:00 rollover (UTC+9 minus 4h = UTC+5) */
export function epochDayKst04(nowMs: number = Date.now()): number {
  const shiftedMs = nowMs + 5 * 3600 * 1000;
  return Math.floor(shiftedMs / 86400000);
}

export function makeStudyKey(kind: 'card' | 'q', subject: SubjectId, id: string): StudyKey {
  return `${kind}:${subject}:${id}`;
}

/** Deterministic Modified SM-2 scheduling (algorithmVersion = 2) */
export function scheduleSm2(
  prev: SrsItem | undefined,
  meta: { kind: 'card' | 'q'; subject: SubjectId; id: string; section: string; title: string },
  rating: SrsRating,
  nowMs: number = Date.now()
): SrsItem {
  const today = epochDayKst04(nowMs);
  const key = makeStudyKey(meta.kind, meta.subject, meta.id);
  const baseEase = prev?.ease ?? DEFAULT_EASE;
  const baseReps = prev?.reps ?? 0;
  const baseInterval = prev?.intervalDays ?? 0;
  const baseLapses = prev?.lapses ?? 0;

  let ease = baseEase;
  let reps = baseReps;
  let intervalDays = baseInterval;
  let lapses = baseLapses;

  if (rating === 1) {
    // Again
    reps = 0;
    lapses = baseLapses + 1;
    intervalDays = 1;
    ease = Math.max(MIN_EASE, Number((baseEase - 0.2).toFixed(2)));
  } else if (rating === 2) {
    // Hard
    reps = Math.max(1, baseReps);
    intervalDays = baseReps <= 1 ? 1 : Math.min(MAX_INTERVAL_DAYS, Math.max(baseInterval + 1, Math.round(baseInterval * 1.2)));
    ease = Math.max(MIN_EASE, Number((baseEase - 0.15).toFixed(2)));
  } else if (rating === 3) {
    // Good
    reps = baseReps + 1;
    if (reps === 1) intervalDays = 1;
    else if (reps === 2) intervalDays = 6;
    else intervalDays = Math.min(MAX_INTERVAL_DAYS, Math.max(baseInterval + 1, Math.round(baseInterval * baseEase)));
  } else {
    // Easy (4)
    reps = baseReps + 1;
    if (reps === 1) intervalDays = 4;
    else intervalDays = Math.min(MAX_INTERVAL_DAYS, Math.max(baseInterval + 1, Math.round(baseInterval * baseEase * 1.3)));
    ease = Number((baseEase + 0.15).toFixed(2));
  }

  return {
    key,
    kind: meta.kind,
    subject: meta.subject,
    id: meta.id,
    section: meta.section,
    title: meta.title,
    dueDay: today + intervalDays,
    intervalDays,
    ease,
    reps,
    lapses,
    lastReviewedAt: new Date(nowMs).toISOString(),
    algorithmVersion: 2,
  };
}

export function defaultState(): DbsState {
  return {
    version: 2,
    dailyReviewCap: 60,
    dailyGoal: 20,
    bookmarks: [],
    completed: [],
    streakDays: 0,
    lastStudyDay: null,
    todayReviewedCount: 0,
    todayReviewDay: null,
  };
}

export interface StoreSnapshot {
  state: DbsState;
  srs: Record<string, SrsItem>;
  stats: Record<string, GroupStat>;
  log: QuizLogEntry[];
  migratedFromV1: boolean;
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function readStore(storage: Storage = window.localStorage): StoreSnapshot {
  const state = { ...defaultState(), ...safeParse<Partial<DbsState>>(storage.getItem(KEYS.STATE), {}) };
  const srs = safeParse<Record<string, SrsItem>>(storage.getItem(KEYS.SRS), {});
  const stats = safeParse<Record<string, GroupStat>>(storage.getItem(KEYS.STATS), {});
  const log = safeParse<QuizLogEntry[]>(storage.getItem(KEYS.LOG), []);
  const migratedFromV1 = Boolean(storage.getItem(KEYS.MIGRATION));
  return { state, srs, stats, log, migratedFromV1 };
}

/** Read-only, idempotent one-time migration from etc-study:v1 (NEVER mutates etc-study:v1) */
export function migrateFromLegacyV1(storage: Storage = window.localStorage, nowMs: number = Date.now()): boolean {
  if (storage.getItem(KEYS.MIGRATION)) return false;
  const raw = storage.getItem(KEYS.LEGACY_V1);
  if (!raw) return false;

  const legacy = safeParse<Record<string, unknown> | null>(raw, null);
  if (!legacy || legacy.version !== 1) return false;

  const current = readStore(storage);
  const srs = { ...current.srs };
  const stats = { ...current.stats };
  const log = [...current.log];
  const state = { ...current.state };

  const leitnerIntervals = [1, 1, 3, 7];

  // Migrate reviews (preserve due date & convert step to SM-2)
  if (Array.isArray(legacy.reviews)) {
    for (const r of legacy.reviews as Record<string, unknown>[]) {
      const subject = String(r.subject || '') as SubjectId;
      const questionId = String(r.questionId || '');
      const section = String(r.section || '');
      if (!subject || !questionId) continue;
      const key = makeStudyKey('q', subject, questionId);
      if (srs[key]) continue;
      const dueMs = Date.parse(String(r.dueAt || ''));
      const step = Number(r.step ?? 0);
      const intervalDays = leitnerIntervals[Math.max(0, Math.min(3, step))] ?? 1;
      srs[key] = {
        key,
        kind: 'q',
        subject,
        id: questionId,
        section,
        title: String(r.group || section || questionId),
        dueDay: Number.isFinite(dueMs) ? epochDayKst04(dueMs) : epochDayKst04(nowMs),
        intervalDays,
        ease: DEFAULT_EASE,
        reps: Number(r.correctCount ?? 0),
        lapses: step === 0 ? 1 : 0,
        lastReviewedAt: String(r.wrongAt || new Date(nowMs).toISOString()),
        algorithmVersion: 2,
      };
    }
  }

  // Migrate results -> cumulative stats & recent log
  if (Array.isArray(legacy.results)) {
    const existingLogIds = new Set(log.map((e) => e.id));
    for (const res of legacy.results as Record<string, unknown>[]) {
      const id = String(res.id || '');
      const subject = String(res.subject || '') as SubjectId;
      const section = String(res.section || '');
      const date = String(res.date || new Date(nowMs).toISOString());
      if (id && !existingLogIds.has(id)) {
        log.push({
          id,
          date,
          subject,
          section,
          score: Number(res.score ?? 0),
          total: Number(res.total ?? 0),
        });
      }
      if (Array.isArray(res.answers)) {
        for (const a of res.answers as Record<string, unknown>[]) {
          const group = String(a.group || section);
          const statKey = `${subject}|${section}|${group}`;
          const prev = stats[statKey] ?? { subject, section, group, attempts: 0, wrong: 0, lastWrongDay: null };
          prev.attempts += 1;
          if (!a.ok) {
            prev.wrong += 1;
            const dMs = Date.parse(date);
            prev.lastWrongDay = Number.isFinite(dMs) ? epochDayKst04(dMs) : epochDayKst04(nowMs);
          }
          stats[statKey] = prev;
        }
      }
    }
  }

  if (typeof legacy.dailyGoal === 'number' && legacy.dailyGoal >= 5 && legacy.dailyGoal <= 500) {
    state.dailyGoal = legacy.dailyGoal;
  }

  try {
    storage.setItem(KEYS.STATE, JSON.stringify(state));
    storage.setItem(KEYS.SRS, JSON.stringify(srs));
    storage.setItem(KEYS.STATS, JSON.stringify(stats));
    storage.setItem(KEYS.LOG, JSON.stringify(log.slice(0, MAX_LOG_ENTRIES)));
    // Verify write before setting completion flag
    if (storage.getItem(KEYS.SRS)) {
      storage.setItem(KEYS.MIGRATION, JSON.stringify({ version: 2, migratedAt: new Date(nowMs).toISOString() }));
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function writeStore(patch: Partial<StoreSnapshot>, storage: Storage = window.localStorage): StoreSnapshot {
  // Re-read latest before writing to reduce multi-tab race conditions
  const latest = readStore(storage);
  const next: StoreSnapshot = {
    state: patch.state ? { ...latest.state, ...patch.state } : latest.state,
    srs: patch.srs ? { ...latest.srs, ...patch.srs } : latest.srs,
    stats: patch.stats ? { ...latest.stats, ...patch.stats } : latest.stats,
    log: patch.log ? patch.log.slice(0, MAX_LOG_ENTRIES) : latest.log,
    migratedFromV1: latest.migratedFromV1,
  };

  try {
    storage.setItem(KEYS.STATE, JSON.stringify(next.state));
    storage.setItem(KEYS.SRS, JSON.stringify(next.srs));
    storage.setItem(KEYS.STATS, JSON.stringify(next.stats));
    storage.setItem(KEYS.LOG, JSON.stringify(next.log));
  } catch {
    // QuotaExceededError recovery: trim log buffer and retry
    next.log = next.log.slice(0, 100);
    storage.setItem(KEYS.LOG, JSON.stringify(next.log));
    storage.setItem(KEYS.STATE, JSON.stringify(next.state));
    storage.setItem(KEYS.SRS, JSON.stringify(next.srs));
    storage.setItem(KEYS.STATS, JSON.stringify(next.stats));
  }
  return next;
}

export function getDueQueue(srs: Record<string, SrsItem>, cap: number = 60, nowMs: number = Date.now()): SrsItem[] {
  const today = epochDayKst04(nowMs);
  return Object.values(srs)
    .filter((item) => item.dueDay <= today)
    .sort((a, b) => a.dueDay - b.dueDay || b.lapses - a.lapses || a.ease - b.ease)
    .slice(0, cap);
}

export function getWeaknessGroups(stats: Record<string, GroupStat>, minAttempts: number = 3): GroupStat[] {
  return Object.values(stats)
    .filter((g) => g.attempts >= minAttempts && g.wrong > 0)
    .sort((a, b) => b.wrong / b.attempts - a.wrong / a.attempts || b.wrong - a.wrong);
}

export function exportBackupJson(storage: Storage = window.localStorage): string {
  const snap = readStore(storage);
  return JSON.stringify({ exportedAt: new Date().toISOString(), schema: 'daily-brief-study:v2', ...snap }, null, 2);
}

export function importBackupJson(rawJson: string, storage: Storage = window.localStorage): StoreSnapshot {
  const parsed = JSON.parse(rawJson);
  const record = (value: unknown): value is Record<string, unknown> =>
    Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  if (!parsed || parsed.schema !== 'daily-brief-study:v2' ||
      !record(parsed.state) || !record(parsed.srs) || !record(parsed.stats) || !Array.isArray(parsed.log) ||
      (parsed.state.vocabulary !== undefined && (!Array.isArray(parsed.state.vocabulary) ||
        !parsed.state.vocabulary.every((w:unknown) => record(w) && typeof w.term === 'string' && typeof w.meaning === 'string'))) ||
      (parsed.state.readings !== undefined && (!Array.isArray(parsed.state.readings) ||
        !parsed.state.readings.every((r:unknown) => record(r) && typeof r.url === 'string' && typeof r.label === 'string' && typeof r.date === 'string'))) ||
      (parsed.state.savedCareers !== undefined && (!Array.isArray(parsed.state.savedCareers) ||
        !parsed.state.savedCareers.every((id:unknown) => typeof id === 'string'))) ||
      !Array.isArray(parsed.state.completed) || !Array.isArray(parsed.state.bookmarks) ||
      ![...parsed.state.completed, ...parsed.state.bookmarks].every(k => typeof k === 'string') ||
      !Object.values(parsed.srs).every(item => record(item) && typeof item.id === 'string' && typeof item.subject === 'string' && typeof item.dueDay === 'number') ||
      !Object.values(parsed.stats).every(item => record(item) && typeof item.wrong === 'number' && typeof item.attempts === 'number')) {
    throw new Error('올바른 Daily Brief × Study v2 백업 파일이 아닙니다.');
  }
  storage.setItem(KEYS.STATE, JSON.stringify({ ...defaultState(), ...parsed.state }));
  storage.setItem(KEYS.SRS, JSON.stringify(parsed.srs));
  storage.setItem(KEYS.STATS, JSON.stringify(parsed.stats ?? {}));
  storage.setItem(KEYS.LOG, JSON.stringify(Array.isArray(parsed.log) ? parsed.log.slice(0, MAX_LOG_ENTRIES) : []));
  return readStore(storage);
}
