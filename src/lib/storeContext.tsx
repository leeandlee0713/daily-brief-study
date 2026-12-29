import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  KEYS,
  epochDayKst04,
  exportBackupJson,
  getDueQueue,
  getWeaknessGroups,
  importBackupJson,
  makeStudyKey,
  migrateFromLegacyV1,
  readStore,
  scheduleSm2,
  writeStore,
  type StoreSnapshot,
} from './srs';
import type { DbsState, GroupStat, SrsItem, SrsRating, StudyKey, SubjectId } from '../types/app';

interface StoreContextValue {
  snap: StoreSnapshot;
  dueQueue: SrsItem[];
  weaknessGroups: GroupStat[];
  toast: string | null;
  notify: (msg: string) => void;
  addCardToSrs: (meta: { subject: SubjectId; id: string; section: string; title: string }) => void;
  rateSrsItem: (
    meta: { kind: 'card' | 'q'; subject: SubjectId; id: string; section: string; title: string },
    rating: SrsRating
  ) => void;
  recordQuizSession: (params: {
    subject: SubjectId;
    section: string;
    answers: {
      questionId: string;
      group: string;
      title: string;
      ok: boolean;
    }[];
  }) => void;
  toggleBookmark: (key: StudyKey) => void;
  toggleCompleted: (key: StudyKey) => void;
  updateSettings: (patch: { dailyGoal?: number; dailyReviewCap?: number; lastSubject?: SubjectId; vocabulary?: DbsState['vocabulary']; readings?: DbsState['readings'] }) => void;
  exportBackup: () => string;
  importBackup: (raw: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [snap, setSnap] = useState<StoreSnapshot>(() => {
    migrateFromLegacyV1();
    return readStore();
  });
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Cross-tab sync via storage event
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (!e.key || !e.key.startsWith('dbs:v2:')) return;
      setSnap(readStore());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const bumpStudyActivity = useCallback((current: StoreSnapshot['state'], countDelta: number) => {
    const today = epochDayKst04();
    const isSameDay = current.todayReviewDay === today;
    const isConsecutive = current.lastStudyDay === today - 1;
    const streakDays =
      current.lastStudyDay === today
        ? Math.max(1, current.streakDays)
        : isConsecutive
        ? current.streakDays + 1
        : 1;
    return {
      ...current,
      lastStudyDay: today,
      streakDays,
      todayReviewDay: today,
      todayReviewedCount: (isSameDay ? current.todayReviewedCount : 0) + countDelta,
    };
  }, []);

  const addCardToSrs = useCallback(
    (meta: { subject: SubjectId; id: string; section: string; title: string }) => {
      const key = makeStudyKey('card', meta.subject, meta.id);
      const latest = readStore();
      if (latest.srs[key]) {
        notify('이미 추가한 카드예요.');
        return;
      }
      const today = epochDayKst04();
      const item: SrsItem = {
        key,
        kind: 'card',
        subject: meta.subject,
        id: meta.id,
        section: meta.section,
        title: meta.title,
        dueDay: today, // Due immediately for today's review queue
        intervalDays: 0,
        ease: 2.5,
        reps: 0,
        lapses: 0,
        lastReviewedAt: new Date().toISOString(),
        algorithmVersion: 2,
      };
      const next = writeStore({ srs: { ...latest.srs, [key]: item } });
      setSnap(next);
      notify('복습에 추가했어요.');
    },
    [notify]
  );

  const rateSrsItem = useCallback(
    (meta: { kind: 'card' | 'q'; subject: SubjectId; id: string; section: string; title: string }, rating: SrsRating) => {
      const latest = readStore();
      const key = makeStudyKey(meta.kind, meta.subject, meta.id);
      const updated = scheduleSm2(latest.srs[key], meta, rating);
      const nextState = bumpStudyActivity(latest.state, 1);
      const next = writeStore({
        state: nextState,
        srs: { ...latest.srs, [key]: updated },
      });
      setSnap(next);
    },
    [bumpStudyActivity]
  );

  const recordQuizSession = useCallback(
    (params: {
      subject: SubjectId;
      section: string;
      answers: { questionId: string; group: string; title: string; ok: boolean }[];
    }) => {
      const latest = readStore();
      const srs = { ...latest.srs };
      const stats = { ...latest.stats };
      const today = epochDayKst04();
      let score = 0;

      for (const a of params.answers) {
        if (a.ok) score += 1;
        const statKey = `${params.subject}|${params.section}|${a.group}`;
        const prevStat = stats[statKey] ?? {
          subject: params.subject,
          section: params.section,
          group: a.group,
          attempts: 0,
          wrong: 0,
          lastWrongDay: null,
        };
        stats[statKey] = {
          ...prevStat,
          attempts: prevStat.attempts + 1,
          wrong: prevStat.wrong + (a.ok ? 0 : 1),
          lastWrongDay: a.ok ? prevStat.lastWrongDay : today,
        };

        const key = makeStudyKey('q', params.subject, a.questionId);
        // Wrong answers automatically enter SRS queue; already-queued questions advance on correct
        if (!a.ok || srs[key]) {
          srs[key] = scheduleSm2(
            srs[key],
            {
              kind: 'q',
              subject: params.subject,
              id: a.questionId,
              section: params.section,
              title: a.title,
            },
            a.ok ? 3 : 1
          );
        }
      }

      const logEntry = {
        id: `quiz-${Date.now()}`,
        date: new Date().toISOString(),
        subject: params.subject,
        section: params.section,
        score,
        total: params.answers.length,
      };

      const nextState = bumpStudyActivity(latest.state, params.answers.length);
      const next = writeStore({
        state: nextState,
        srs,
        stats,
        log: [logEntry, ...latest.log],
      });
      setSnap(next);
    },
    [bumpStudyActivity]
  );

  const toggleBookmark = useCallback((key: StudyKey) => {
    const latest = readStore();
    const exists = latest.state.bookmarks.includes(key);
    const bookmarks = exists
      ? latest.state.bookmarks.filter((k) => k !== key)
      : [key, ...latest.state.bookmarks];
    setSnap(writeStore({ state: { ...latest.state, bookmarks } }));
  }, []);

  const toggleCompleted = useCallback(
    (key: StudyKey) => {
      const latest = readStore();
      const exists = latest.state.completed.includes(key);
      const completed = exists
        ? latest.state.completed.filter((k) => k !== key)
        : [key, ...latest.state.completed];
      const nextState = exists ? { ...latest.state, completed } : bumpStudyActivity({ ...latest.state, completed }, 1);
      setSnap(writeStore({ state: nextState }));
    },
    [bumpStudyActivity]
  );

  const updateSettings = useCallback(
    (patch: { dailyGoal?: number; dailyReviewCap?: number; lastSubject?: SubjectId; vocabulary?: DbsState['vocabulary']; readings?: DbsState['readings'] }) => {
      const latest = readStore();
      setSnap(writeStore({ state: { ...latest.state, ...patch } }));
    },
    []
  );

  const exportBackup = useCallback(() => exportBackupJson(), []);

  const importBackup = useCallback(
    (raw: string) => {
      const next = importBackupJson(raw);
      setSnap(next);
      notify('기록을 복원했어요.');
    },
    [notify]
  );

  const [studyDay, setStudyDay] = useState(() => epochDayKst04());
  useEffect(() => {
    const refresh = () => setStudyDay(epochDayKst04());
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const dueQueue = useMemo(() => getDueQueue(snap.srs, snap.state.dailyReviewCap), [snap.srs, snap.state.dailyReviewCap, studyDay]);
  const weaknessGroups = useMemo(() => getWeaknessGroups(snap.stats, 3), [snap.stats]);

  const value = useMemo(
    () => ({
      snap,
      dueQueue,
      weaknessGroups,
      toast,
      notify,
      addCardToSrs,
      rateSrsItem,
      recordQuizSession,
      toggleBookmark,
      toggleCompleted,
      updateSettings,
      exportBackup,
      importBackup,
    }),
    [
      snap,
      dueQueue,
      weaknessGroups,
      toast,
      notify,
      addCardToSrs,
      rateSrsItem,
      recordQuizSession,
      toggleBookmark,
      toggleCompleted,
      updateSettings,
      exportBackup,
      importBackup,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useAppStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useAppStore must be used inside StoreProvider');
  return ctx;
}

export { KEYS };
