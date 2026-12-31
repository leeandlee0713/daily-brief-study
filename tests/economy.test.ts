import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Feed } from '../src/politics/model';
const data = (name: string) => JSON.parse(readFileSync('public/data/' + name + '.json', 'utf8'));
const feed: Feed = data('politics');
test('The two top fives have publisher URLs and complete article analyses', () => {
  const articles = feed.top || [];
  assert.equal(articles.length, 10);
  assert.equal(new Set(articles.map((a) => a.url)).size, 10);
  for (const side of ['dom', 'world']) assert.equal(articles.filter((a) => a.scope === side).length, 5);
  for (const a of articles) {
    const url = new URL(a.url);
    assert.equal(url.protocol, 'https:');
    assert.notEqual(url.hostname, 'news.google.com');
    const b = a.brief;
    assert.ok(
      b?.summary &&
        b.issue &&
        b.head &&
        b.question &&
        b.next &&
        b.people.length > 0 &&
        b.history.length >= 2 &&
        b.figures.length > 0,
    );
  }
});
test('country dashboards have trade, annual indicators, ranks and ten or more distinct issuers', () => {
  const { countries } = data('economies');
  assert.ok(Object.keys(countries).length >= 31);
  assert.equal(Object.keys(countries)[0], 'KOR');
  for (const code of Object.keys(countries)) {
    const c = countries[code];
    assert.ok(c.name && c.sectors && c.region && c.iso2.length === 2);
    for (const k of ['gdp', 'real', 'growth', 'pp', 'pop', 'exGoods', 'imGoods']) {
      assert.ok(c.series[k].length >= 4);
      for (const [i, [y, v]] of c.series[k].entries()) {
        assert.ok(Number.isFinite(v) && (!i || c.series[k][i - 1][0] < y));
      }
    }
    for (const k of ['gdp', 'pp', 'pop', 'exGoods', 'imGoods']) {
      const [y, pos, total] = c.rank[k];
      assert.ok(y >= 2023 && pos <= total && total > 140 && pos > 0);
    }
    for (const side of [c.trade.out, c.trade.in]) {
      assert.equal(side.places.length, 5);
      assert.equal(side.goods.length, 5);
      for (const [n, p] of side.places) assert.ok(n && p > 0 && p <= 100);
      for (const [n, v] of side.goods) assert.ok(n && v > 0);
    }
    assert.ok(new Set(c.companies.rows.map((r: [string, string, number]) => r[1])).size >= 10);
  }
});
test('rates have dated points, and refreshed quotes cover every legacy instrument', () => {
  const rates = data('rates');
  for (const k of ['BOK', 'SOFR', 'EFFR', 'BC_10YEAR', 'BC_2YEAR']) assert.ok(rates[k].points.length >= 2);
  const quotes = new Map(data('prices').quotes.map((q: { symbol: string }) => [q.symbol, q]));
  for (const q of data('market').quotes) assert.ok(quotes.has(q.symbol), q.symbol);
  for (const sym of ['QQQ', 'SPY', 'TLT', 'SOXX', 'XLF']) assert.ok(quotes.has(sym));
});
