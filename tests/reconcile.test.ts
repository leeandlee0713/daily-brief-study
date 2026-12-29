import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectHeadlineContradiction,
  normalizeQuote,
  reconcileTodayAndMarket,
} from '../scripts/pipeline/reconcile.mjs';

test('catches real KOSPI -1.61% headline vs +1.93% live market contradiction', () => {
  const todayRaw = {
    generated_at: '2026-12-28T22:27:26.235Z',
    headline: '미국 반도체 규제 우려에 코스피가 하락 마감했다.',
    summary: '코스피 지수는 전일 대비 1.61% 내린 5,139.09로 마감했다.',
  };
  const marketRaw = {
    updatedAt: Date.parse('2026-12-29T07:05:02.626Z'),
    quotes: [
      {
        symbol: '^KS11',
        label: '코스피',
        price: 5238.44,
        changePct: 1.93,
        marketTime: Date.parse('2026-12-29T06:30:00.000Z'),
      },
      {
        symbol: '^GSPC',
        label: 'S&P 500',
        price: 7418.97,
        changePct: -0.16,
        marketTime: Date.parse('2026-12-28T21:00:00.000Z'),
      },
    ],
  };

  const { today } = reconcileTodayAndMarket(todayRaw, marketRaw);
  assert.equal(today.headline_mode, 'rule');
  assert.equal(today.mismatches.length, 1);
  assert.equal(today.mismatches[0].symbol, '^KS11');
  assert.match(today.headline, /코스피 \+1\.93% 상승/);
  assert.ok(today.reconciliation_note?.includes('불일치'));
});

test('does NOT falsely reject KOSPI up while KOSDAQ down', () => {
  const quotes = [
    normalizeQuote({ symbol: '^KS11', label: '코스피', price: 5200, changePct: 1.2, marketTime: Date.now() }),
    normalizeQuote({ symbol: '^KQ11', label: '코스닥', price: 980, changePct: -0.8, marketTime: Date.now() }),
  ];
  const mismatches = detectHeadlineContradiction(
    '코스피가 상승 마감한 반면 코스닥은 하락 마감했다.',
    quotes,
    new Date().toISOString()
  );
  assert.equal(mismatches.length, 0);
});

test('respects +/-0.05% flat band without sign flip false positives', () => {
  const quotes = [
    normalizeQuote({ symbol: '^GSPC', label: 'S&P 500', price: 7400, changePct: -0.02, marketTime: Date.now() }),
  ];
  assert.equal(quotes[0].direction, 'flat');
  const mismatches = detectHeadlineContradiction('S&P 500 강보합 상승 마감', quotes, new Date().toISOString());
  assert.equal(mismatches.length, 0);
});

test('preserves missing/null quotes without converting to 0%', () => {
  const q = normalizeQuote({ symbol: '^TNX', label: '미 국채 10년', price: null, changePct: null });
  assert.equal(q.status, 'missing');
  assert.equal(q.changePct, null);
  assert.equal(q.direction, 'unknown');
});
