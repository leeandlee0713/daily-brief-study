import test from 'node:test';
import assert from 'node:assert/strict';
import { historyTopics } from '../study-src/data/history/index.ts';

test('chronology keeps traditional dates on the correct side of the era boundary', () => {
  for (const [label,year] of [['기원전 509년 전승',-509],['862년 전승',862],['988년 전승',988],['1325년 전승',1325]] as const) {
    const matching = historyTopics.filter(t => t.year === label);
    assert.ok(matching.length > 0);
    for (const t of matching) assert.equal(t.sortYear, year, label);
  }
});
