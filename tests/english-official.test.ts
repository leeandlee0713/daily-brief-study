import test from 'node:test';
import assert from 'node:assert/strict';
import { officialQuestions } from '../study-src/data/english/official.ts';

test('public English questions have stable IDs, valid pages and scorable choices',()=>{
  assert.equal(new Set(officialQuestions.map(q=>q.id)).size,89);
  for (const q of officialQuestions) {
    assert.ok(q.exam && q.exam.pages.length && q.exam.pages.every(n=>Number.isInteger(n) && n>0));
    assert.ok(q.options[q.answer] && q.explanation, q.id);
    assert.equal(new URL(q.exam.url).protocol,'https:');
    assert.equal(q.subject,'english');
  }
});

test('reading includes each available exercise once across seven EBS editions',()=>{
  const reading = officialQuestions.filter(q=>q.section==='독해');
  assert.equal(reading.length,29);
  assert.equal(new Set(reading.map(q=>q.exam!.url+'#'+q.exam!.pages[0])).size,29);
  const counts=[5,6,6,5,1,4,2];
  counts.forEach((count,index)=>{
    const year=reading.filter(q=>q.group===String(2020+index)+'학년도');
    assert.equal(year.length,count);
    assert.equal(new Set(year.map(q=>q.exam!.url)).size,1);
    assert.ok(year.every(q=>q.options.length===5 && q.exam!.url.startsWith('https://lwdw.ebsi.co.kr/')));
  });
});

test('ETS samples cover all parts, with official recordings and script pages for LC only',()=>{
  const lc=officialQuestions.filter(q=>q.section==='토익 LC');
  const rc=officialQuestions.filter(q=>q.section==='토익 RC');
  assert.equal(lc.length,30);
  assert.equal(rc.length,30);
  assert.equal(new Set(lc.map(q=>q.exam!.audio)).size,14);
  assert.ok(lc.every(q=>q.exam!.audio?.endsWith('.mp3') && q.exam!.scriptPage===q.exam!.pages[0]+23));
  assert.ok(rc.every(q=>!q.exam!.audio));
  assert.deepEqual(Array.from(new Set([...lc,...rc].map(q=>q.group))),[1,2,3,4,5,6,7].map(p=>'Part '+p));
  assert.ok(lc.filter(q=>q.group==='Part 2').every(q=>q.options.length===3));
  assert.deepEqual(rc.find(q=>q.id==='ets-lr-sample-176')?.exam?.pages,[17,18]);
});
