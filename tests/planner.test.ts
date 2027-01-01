import assert from 'node:assert/strict';
import test from 'node:test';
import { blank, chatChanges, inMonth, issue, move, shift, summary, validDate } from '../src/planner/records';
import { ingest, parseChat, won } from '../src/planner/imports';

const date = '2027-01-02';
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
