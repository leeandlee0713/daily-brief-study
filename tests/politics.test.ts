import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ago,
  agenda,
  codes,
  dateKey,
  keyOf,
  label,
  linked,
  lists,
  nations,
  rank,
  scopeOf,
  topics,
  type Feed,
  type Roll,
  type Story,
} from '../src/politics/model';

const feed: Feed = JSON.parse(readFileSync('public/data/politics.json', 'utf8'));
const roll: Roll = JSON.parse(readFileSync('public/data/assembly.json', 'utf8'));
const sample = (title: string, scope = 'dom'): Story => ({
  title,
  scope,
  at: feed.updated,
  tags: [],
  source: 'sample',
  url: 'https://example.org/' + encodeURIComponent(title),
});

test('politics navigation has two sets of 24 topics', () => {
  for (const scope of ['dom', 'world'] as const) {
    assert.equal(new Set(lists[scope]).size, 24);
    lists[scope].forEach((s, i) => assert.equal(label(scope + '/' + i), s));
  }
  for (const s of feed.items) for (const [, , path] of topics(s)) assert.ok(label(path), path);
});
test('politics distinguishes governments and links country profiles', () => {
  assert.equal(scopeOf(sample('미국 민주당, 상원 선거 결과 발표')), 'world');
  assert.equal(scopeOf(sample('여야 국회 본회의 일정 합의', 'world')), 'dom');
  assert.ok(!linked('미국 민주당, 상원 선거 결과 발표').includes('KOR'));
  assert.ok(linked('한일 정상회담 일정 조율').includes('JPN'));
  assert.ok(!linked('추가 협상 가능한가나').includes('GHA'));
  assert.ok(!topics(sample('국무총리 간담회')).some((t) => t[0] === '외교·정상'));
  assert.equal(topics(sample('국내 총선 후보'))[0][2], 'elections');
  assert.ok(!rank({ ...feed, top: [], items: [sample('정부 우수기관 국무총리 표창 수상')] }, 'dom').length);
});
test('politics limits profiles, article links and election events to the same major countries', () => {
  const economy = JSON.parse(readFileSync('public/data/economies.json', 'utf8'));
  assert.equal(codes.length, 50);
  for (const k of [...Object.keys(economy.countries), 'RUS', 'UKR', 'TWN', 'PRK', 'IRN', 'PSE', 'ARG'])
    assert.ok(codes.includes(k) && label('country/' + k), k);
  for (const k of ['GNB', 'FJI', 'GIN', 'GHA', 'MLI', 'TUV', 'PLW']) {
    assert.equal(nations[k], undefined);
    assert.equal(label('country/' + k), undefined);
  }
  assert.deepEqual(linked('기니비사우 · 피지 · 가나 · 말리 정부와 일본의 협상'), ['JPN']);
  const elections = ['Guinea-Bissau', 'Fiji', 'Nigeria', 'South Korea', 'Japan'].map((country) => ({
    country,
    title: 'Parliament',
    date: '2027-01-01',
    url: 'https://example.org/',
    tentative: false,
  }));
  const titles = agenda({ ...feed, elections }).filter((e) => e.kind === '선거').map((e) => e.title);
  assert.deepEqual(titles, ['나이지리아 의회 선거', '대한민국 의회 선거', '일본 의회 선거']);
});
test('politics ranks different stories, uses KST dates and supports Unicode bookmarks', () => {
  assert.equal(dateKey(new Date('2026-12-31T15:00:00Z')), '2027-01-01');
  assert.equal(ago('2027-01-01', 30), '2026-12-02');
  const story = sample('가'.repeat(71) + '🌏');
  assert.equal(decodeURIComponent(keyOf(story).split('/')[1]), story.title);
  for (const side of ['dom', 'world'] as const) {
    const list = rank(feed, side);
    assert.equal(new Set(list.map(keyOf)).size, list.length);
    assert.ok(list.length <= 5);
    assert.ok(list.every((s) => scopeOf(s) === side && s.url.startsWith('https://')));
  }
});
test('politics profiles and published observations have sources and valid ranges', () => {
  assert.ok(roll.members.length >= 260 && roll.members.length <= 300);
  assert.equal(roll.members.length, new Set(roll.members.map((m) => m.name + '-' + m.district)).size);
  assert.ok(nations.JPN.people.length >= 2);
  for (const code of codes)
    for (const [year, v] of Object.values(nations[code].metrics)) {
      assert.ok(year >= 2000 && Number.isFinite(v) && v >= 0, code);
    }
  for (const poll of feed.polls) {
    assert.ok(poll.sample && poll.response && poll.margin && poll.url.startsWith('https://'));
    assert.equal(poll.values.length, 4);
    assert.ok(poll.values.every((x) => x >= 0 && x <= 100));
  }
  for (const group of [feed.elections, feed.schedule, feed.papers, feed.bills]) {
    for (const entry of group)
      assert.ok(entry.url.startsWith('https://') && Number.isFinite(Date.parse(entry.date)));
  }
});
