import { readFile, writeFile } from 'node:fs/promises';
import { fetchYahooQuote } from './source-utils.mjs';
import { normalizeQuote } from './reconcile.mjs';
const data = (name) => new URL('../../public/data/' + name + '.json', import.meta.url);
const base = JSON.parse(await readFile(data('market'), 'utf8'));
const previous = JSON.parse(await readFile(data('prices'), 'utf8').catch(() => '{"quotes":[]}'));
const map = new Map(previous.quotes.map((q) => [q.symbol, q]));
const list = base.quotes.concat(
  [
    ['SPY', 'S&P 500 ETF'],
    ['QQQ', '나스닥 100 ETF'],
    ['TLT', '미국 장기 국채 ETF'],
    ['IEF', '미국 중기 국채 ETF'],
    ['GLD', '금 ETF'],
    ['HYG', '하이일드 채권 ETF'],
  ].map(([symbol, label]) => ({ symbol, label, unit: '$', group: 'etf' })),
);
let refreshed = 0;
const now = Date.now();
const quotes = [];
for (let i = 0; i < list.length; i += 3) {
  const group = await Promise.all(
    list.slice(i, i + 3).map(async (row) => {
      const { symbol, label, unit, group } = row;
      const old = map.get(symbol) ?? (row.price ? normalizeQuote(row, base.updatedAt) : null);
      try {
        const raw = await fetchYahooQuote(symbol, now);
        const q = normalizeQuote({ ...raw, label, unit, group }, now);
        if (!q.price || (old && q.tradingDate < old.tradingDate)) throw Error('Old quote');
        refreshed++;
        return q;
      } catch (e) {
        return old ? { ...old, status: 'stale' } : null;
      }
    }),
  );
  quotes.push(...group.filter(Boolean));
  await new Promise((r) => setTimeout(r, 450));
}
console.log('Market refresh', refreshed, '/', quotes.length);
if (refreshed && quotes.length >= base.quotes.length)
  await writeFile(data('prices'), JSON.stringify({ updated: new Date(now).toISOString(), quotes }) + '\n');
