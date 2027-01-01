import assert from 'node:assert/strict';
import test from 'node:test';
import {
  blank,
  chatChanges,
  fixedOverview,
  inMonth,
  issue,
  move,
  shift,
  summary,
  validDate,
} from '../src/planner/records';
import { ingest, parseChat, won } from '../src/planner/imports';

const date = '2027-01-02';
test('Fixed plans have a single due amount even with an alternate day, and keep actuals independent', async () => {
  const plan = {
    kind: 'fixed',
    date: '2027-01-09',
    alternateDay: 11,
    cadence: 'monthly',
    title: '정기 후원금',
    amount: 8700,
  };
  const yearly = { kind: 'fixed', date: '2027-11-18', cadence: 'yearly', title: '연회비', amount: 18000 };
  const input = parseChat(JSON.stringify({ items: [plan, yearly, plan] }));
  const saved = chatChanges(input, []);
  assert.equal(saved.length, 2);
  assert.equal(chatChanges(input, saved).length, 0);
  assert.equal(saved[0].category, '기부');
  assert.equal(summary(saved, '2027-01').out, 0);
  assert.equal(summary(saved, '2027-01').net, 0);
  const first = fixedOverview(saved, '2027-01');
  assert.equal(first.monthly, 8700);
  assert.equal(first.annual, 18000);
  assert.equal(first.due, 8700);
  assert.equal(first.paid, 0);
  assert.equal(first.rows.length, 1);
  assert.deepEqual(first.rows[0].dates, ['2027-01-09', '2027-01-11']);
  assert.equal(fixedOverview(saved, '2026-12').due, 0);
  assert.equal(fixedOverview(saved, '2028-11').due, 26700);
  const paid = chatChanges(
    parseChat(
      JSON.stringify({
        items: [{ kind: 'expense', title: plan.title, amount: plan.amount, date: '2027-01-11' }],
      }),
    ),
    saved,
  );
  assert.equal(paid[0].category, '기부');
  const all = saved.concat(paid);
  assert.equal(fixedOverview(all, '2027-01').paid, 8700);
  assert.equal(fixedOverview(all, '2027-02').paid, 0);
  assert.equal(summary(all, '2027-01').out, 8700);
  assert.throws(() => chatChanges([{ ...saved[0], amount: 9800 }], saved));
  assert.throws(() => parseChat(JSON.stringify({ items: [{ ...plan, alternateDay: 32 }] })));
  assert.throws(() => parseChat(JSON.stringify({ items: [{ ...plan, cadence: 'once' }] })));
  const restored = await ingest(JSON.stringify({ backupVersion: 1, items: all }), date, true, []);
  assert.equal(fixedOverview(restored.items, '2027-01').paid, 8700);
  assert.equal(restored.items[0].alternateDay, 11);
  const monthEnd = { ...saved[0], date: '2027-01-31', alternateDay: 30 };
  assert.deepEqual(fixedOverview([monthEnd], '2028-02').rows[0].dates, ['2028-02-29']);
});
test('Two independent income axes survive imports, reclassification, and backup without changing totals', async () => {
  const raw = JSON.stringify({
    items: [
      { kind: 'income', title: '정기 용돈', date, amount: 200 },
      { kind: 'income', title: '기타 원고료', date, amount: 400, frequency: '변동', incomeType: '자체수입' },
      { kind: 'income', title: '정산', date, amount: 40 },
      { kind: 'income', title: '기타 용돈', date, amount: 100, frequency: '변동', incomeType: '용돈' },
      { kind: 'income', title: '월급', date, amount: 300 },
    ],
  });
  const rows = chatChanges(parseChat(raw), []);
  const stats = summary(rows, '2027-01');
  assert.equal(stats.income, 1040);
  assert.equal(stats.net, 0);
  assert.deepEqual(stats.incomeBreakdown.frequency, { 고정: 500, 변동: 500, 미지정: 40 });
  assert.deepEqual(stats.incomeBreakdown.incomeType, { 용돈: 300, 자체수입: 700, 미지정: 40 });
  const restored = await ingest(JSON.stringify({ backupVersion: 1, items: rows }), date, true, []);
  assert.deepEqual(summary(restored.items, '2027-01').incomeBreakdown, stats.incomeBreakdown);
  assert.equal(chatChanges(parseChat(raw), rows).length, 0);
  const old = { ...blank('income', date), title: '정산', category: '용돈', amount: 1400 };
  assert.equal(summary([old], '2027-01').incomeBreakdown.incomeType.용돈, 1400);
  assert.equal(summary([old], '2027-01').incomeBreakdown.frequency.미지정, 1400);
  const csv = '날짜,구분,항목,금액,지급주기,수입출처\n2027-01-02,수입,테스트,5000,고정,용돈';
  const imported = await ingest(csv, date, true, [], 'entries.csv');
  const next = chatChanges(
    parseChat(
      JSON.stringify({ items: [{ title: '테스트', kind: 'income', date: '2027-02-01', amount: 5000 }] }),
    ),
    imported.items,
  );
  assert.equal(next[0].frequency, '고정');
  assert.equal(next[0].incomeType, '용돈');
});
test('Expenses reuse personal categories, classify familiar purposes and add new purposes when distinct', async () => {
  const previous = { ...blank('expense', date), amount: 2000, title: '테스트 카페', category: '모임비' };
  const { items } = await ingest(
    '테스트카페 5100원\n아메리카노 4700원\n웹툰 600원\n축의금 10000원\n도시락 7500원',
    date,
    true,
    [previous],
  );
  assert.deepEqual(
    items.map((i) => i.category),
    ['모임비', '카페', '문화·여가', '경조사', '식비'],
  );
  const chat = parseChat(
    JSON.stringify({
      items: [
        { kind: 'expense', date, title: '동물병원', amount: 15000 },
        { kind: 'expense', date, title: '아메리카노', category: '개인 취향', amount: 6000 },
      ],
    }),
  );
  assert.deepEqual(
    chatChanges(chat, []).map((i) => i.category),
    ['반려동물', '개인 취향'],
  );
});
test('Chat ignores supplied IDs and notes, validates and reconciles balances', () => {
  const row = { kind: 'asset', date, title: '예금', id: 'injected', amount: 42000, note: 'private' };
  const read = (r: object) => parseChat(JSON.stringify({ items: [r] }));
  const saved = read(row);
  assert.notEqual(saved[0].id, row.id);
  assert.equal(saved[0].source, '채팅');
  assert.equal(saved[0].note, '');
  assert.deepEqual(chatChanges(read(row), saved), []);
  assert.throws(() => read({ ...row, amount: null }));
  assert.throws(() => read({ ...row, date: '2027-02-30' }));
  const latest = read({ ...row, date: '2027-01-03', amount: 99000 });
  assert.equal(chatChanges(latest, saved)[0].id, saved[0].id);
  assert.throws(() => chatChanges(saved, latest));
  assert.throws(() => chatChanges(latest, [...saved, ...read(row)]));
});
test('Planner dates use calendar days and recurring weekday rules', () => {
  assert.equal(move('2026-12', 1), '2027-01');
  assert.equal(shift('2028-02-28', 1), '2028-02-29');
  assert.equal(validDate('2027-02-29'), false);
  const sample = { ...blank('event', date), title: '연습' };
  assert.equal(inMonth({ ...sample, repeat: 'mwf' }, '2027-01-01', '2027-01-31').length, 12);
  assert.equal(inMonth({ ...sample, repeat: 'weekly' }, '2027-02-01', '2027-02-28').length, 4);
  assert.ok(issue({ ...sample, time: '19:00', until: '10:00' }));
});
test('Money excludes balances from cash flow and leaves net worth independent of month', async () => {
  const input =
    '점심 9000원\n오늘 커피 4,500원\n수입 월급 250만원\n자산 통장 520만원\n대출 잔액 90만원\n2026-12-31 교통비 1000원';
  const { items } = await ingest(input, date, true, []);
  assert.equal(items.length, 6);
  const month = summary(items, '2027-01');
  assert.equal(month.delta, 2486500);
  assert.equal(month.net, 4300000);
  assert.deepEqual(month.categories, [
    ['식비', 9000],
    ['카페', 4500],
  ]);
  assert.equal(summary(items, '2026-12').net, month.net);
  assert.equal((await ingest(input, date, true, items)).duplicates, 6);
  assert.equal(won('1만 3천원'), 13000);
  assert.equal((await ingest('생활비 1.5만원', date, true, [])).items[0].amount, 15000);
  assert.equal((await ingest('내일 오후 3시~4시 회의', date, false, [])).items[0].until, '16:00');
  assert.ok(Number.isNaN(won('1e5')));
  const backup = JSON.stringify({ backupVersion: 1, items });
  assert.equal((await ingest(backup, date, false, [], 'test.json')).items.length, 6);
  assert.equal((await ingest(backup, date, false, items, 'test.json')).items.length, 0);
});
test('Chat exports ignore generated answers and use the local date of user messages', async () => {
  const raw = JSON.stringify([
    {
      mapping: {
        a: {
          id: 'a',
          message: {
            author: { role: 'user' },
            create_time: Date.parse('2026-12-31T17:00Z') / 1000,
            content: { parts: ['내일 오후 3시 회의'] },
          },
        },
        b: {
          id: 'b',
          parent: 'a',
          message: { author: { role: 'assistant' }, content: { parts: ['내일 7시 약속'] } },
        },
      },
      current_node: 'b',
    },
  ]);
  const { items } = await ingest(raw, date, false, [], 'conversations.json');
  assert.deepEqual(
    items.map((x) => [x.date, x.time, x.title]),
    [['2027-01-02', '15:00', '회의']],
  );
});
test('Calendar imports handle exclusive end dates, exceptions and KST', async () => {
  const raw =
    'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:test\r\nDTSTART;VALUE=DATE:20270101\r\nDTEND;VALUE=DATE:20270103\r\nRRULE:FREQ=WEEKLY;COUNT=3\r\nEXDATE;VALUE=DATE:20270108\r\nSUMMARY:워크숍\r\nEND:VEVENT\r\nEND:VCALENDAR';
  const { items } = await ingest(raw, date, false, [], 'calendar.ics');
  assert.deepEqual(
    items.map((i) => [i.date, i.end]),
    [
      ['2027-01-01', '2027-01-02'],
      ['2027-01-15', '2027-01-16'],
    ],
  );
  const g = await ingest(
    JSON.stringify({
      items: [
        {
          summary: '일정',
          start: { dateTime: '2027-01-01T22:00:00Z' },
          end: { dateTime: '2027-01-01T23:00:00Z' },
        },
      ],
    }),
    date,
    false,
    [],
    'cal.json',
  );
  assert.equal(g.items[0].date, date);
  assert.equal(g.items[0].time, '07:00');
});
test('Korean CSV accepts quoted amounts and skips bad rows', async () => {
  const raw = '날짜,구분,항목,금액,분류\n2027.01.02,지출,한식,"8,000",식비\n2027.02.30,수입,테스트,5500,기타';
  const result = await ingest(raw, date, true, [], 'test.csv');
  assert.equal(result.items[0].amount, 8000);
  assert.equal(result.invalid, 1);
});
