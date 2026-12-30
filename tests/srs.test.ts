import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KEYS,
  epochDayKst04,
  exportBackupJson,
  importBackupJson,
  migrateFromLegacyV1,
  readStore,
  scheduleSm2,
} from '../src/lib/srs.ts';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  key(index: number) {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
}

test('KST 04:00 day boundary rolls over at 04:00 KST, not midnight', () => {
  // 2026-12-29 03:59 KST = 2026-12-28 18:59 UTC
  const before4am = epochDayKst04(Date.parse('2026-12-28T18:59:00.000Z'));
  // 2026-12-29 04:01 KST = 2026-12-28 19:01 UTC
  const after4am = epochDayKst04(Date.parse('2026-12-28T19:01:00.000Z'));
  assert.equal(after4am, before4am + 1);
});

test('Modified SM-2 produces deterministic intervals across Again/Hard/Good/Easy', () => {
  const now = Date.parse('2026-12-29T05:00:00.000Z');
  const meta = { kind: 'card' as const, subject: 'business' as const, id: 'biz-1', section: '핵심개념', title: '기회비용' };

  const firstGood = scheduleSm2(undefined, meta, 3, now);
  assert.equal(firstGood.intervalDays, 1);
  assert.equal(firstGood.reps, 1);
  assert.equal(firstGood.ease, 2.5);

  const secondGood = scheduleSm2(firstGood, meta, 3, now);
  assert.equal(secondGood.intervalDays, 6);
  assert.equal(secondGood.reps, 2);

  const thirdGood = scheduleSm2(secondGood, meta, 3, now);
  assert.equal(thirdGood.intervalDays, 15);
  assert.equal(thirdGood.reps, 3);

  const lapse = scheduleSm2(thirdGood, meta, 1, now);
  assert.equal(lapse.intervalDays, 1);
  assert.equal(lapse.reps, 0);
  assert.equal(lapse.lapses, 1);
  assert.equal(lapse.ease, 2.3);

  const firstEasy = scheduleSm2(undefined, meta, 4, now);
  assert.equal(firstEasy.intervalDays, 4);
  assert.equal(firstEasy.ease, 2.65);
});

test('legacy etc-study:v1 migration is read-only and idempotent', () => {
  const storage = new MemoryStorage();
  const legacyRaw = JSON.stringify({
    version: 1,
    dailyGoal: 30,
    reviews: [
      {
        questionId: 'q-101',
        topicId: 't-101',
        subject: 'business',
        section: '핵심개념',
        group: '거시경제',
        wrongAt: '2026-12-28T05:00:00.000Z',
        dueAt: '2026-12-29T05:00:00.000Z',
        step: 1,
        correctCount: 1,
      },
    ],
    results: [
      {
        id: 'res-1',
        subject: 'business',
        section: '핵심개념',
        date: '2026-12-28T05:00:00.000Z',
        score: 2,
        total: 3,
        wrongIds: ['q-101'],
        answers: [
          { id: 'q-101', group: '거시경제', ok: false },
          { id: 'q-102', group: '거시경제', ok: true },
          { id: 'q-103', group: '거시경제', ok: true },
        ],
      },
    ],
  });

  storage.setItem(KEYS.LEGACY_V1, legacyRaw);

  const firstRun = migrateFromLegacyV1(storage);
  assert.equal(firstRun, true);
  // Original etc-study:v1 must remain byte-for-byte untouched
  assert.equal(storage.getItem(KEYS.LEGACY_V1), legacyRaw);

  const snap1 = readStore(storage);
  assert.equal(snap1.state.dailyGoal, 30);
  assert.ok(snap1.srs['q:business:q-101']);
  assert.equal(snap1.stats['business|핵심개념|거시경제'].attempts, 3);
  assert.equal(snap1.stats['business|핵심개념|거시경제'].wrong, 1);

  // Second run must be a no-op (idempotent)
  const secondRun = migrateFromLegacyV1(storage);
  assert.equal(secondRun, false);
  const snap2 = readStore(storage);
  assert.deepEqual(snap2, snap1);

  // Export/Import roundtrip
  const backup = exportBackupJson(storage);
  const freshStorage = new MemoryStorage();
  const restored = importBackupJson(backup, freshStorage);
  assert.equal(restored.state.dailyGoal, 30);
  assert.ok(restored.srs['q:business:q-101']);
});

test('incomplete backup cannot replace current study history', () => {
  const storage = new MemoryStorage();
  storage.setItem(KEYS.LOG, JSON.stringify([{ id:'existing' }]));
  const before = readStore(storage);
  for (const missing of ['log', 'stats', 'srs', 'state']) {
    const partial = JSON.parse(exportBackupJson(storage));
    partial.state.dailyGoal = 100;
    delete partial[missing];
    assert.throws(() => importBackupJson(JSON.stringify(partial), storage));
    assert.deepEqual(readStore(storage), before);
  }
});

test('personal study records survive backup and malformed lists do not replace them', () => {
  const storage = new MemoryStorage();
  const data = JSON.parse(exportBackupJson(storage));
  data.state.vocabulary = [{term:'hello', meaning:'안녕'}];
  data.state.readings = [{url:'https://example.org', label:'글', date:'2026-01-01'}];
  data.state.savedCareers = ['sports-coach'];
  const before = importBackupJson(JSON.stringify(data), storage);
  assert.deepEqual(before.state.savedCareers, ['sports-coach']);
  for (const key of ['vocabulary','readings','savedCareers']) {
    const invalid = JSON.parse(exportBackupJson(storage));
    invalid.state[key] = [null];
    assert.throws(() => importBackupJson(JSON.stringify(invalid), storage));
    assert.deepEqual(readStore(storage).state, before.state);
  }
});
