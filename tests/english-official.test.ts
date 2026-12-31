import test from 'node:test';
import assert from 'node:assert/strict';
import { officialQuestions } from '../study-src/data/english/official.ts';

test('public English questions have stable IDs, valid pages and scorable choices',()=>{
  assert.equal(new Set(officialQuestions.map(q=>q.id)).size,1704);
  for (const q of officialQuestions) {
    assert.ok(q.exam && q.exam.pages.length && q.exam.pages.every(n=>Number.isInteger(n) && n>0));
    assert.ok(q.options[q.answer] && q.explanation, q.id);
    assert.equal(new URL(q.exam.url).protocol,q.exam.year?'book:':'https:');
    assert.equal(q.subject,'english');
  }
});

test('reading includes each available exercise once across seven EBS editions',()=>{
  const reading = officialQuestions.filter(q=>q.section==='독해');
  assert.equal(reading.length,1644);
  assert.equal(reading.filter(q=>q.exam?.preview).length,29);
  for (let year=2020;year<=2026;year++) {
    const questions=reading.filter(q=>q.exam?.year===year);
    assert.equal(questions.length,year===2026?228:236);
    assert.equal(new Set(questions.map(q=>q.exam?.unit)).size,15);
    const pages=new Set(questions.flatMap(q=>q.exam?.pages));
    assert.deepEqual([...pages],Array.from({length:222},(_,i)=>6+i));
    assert.ok(questions.every(q=>q.options.length===5));
    for (const test of [1,2,3]) {
      const mini=questions.filter(q=>q.exam?.unit==='Mini Test '+test);
      assert.equal(mini.length,28);
      assert.deepEqual(mini[25].exam?.pages,[174+26*(test-1),175+26*(test-1)]);
      assert.deepEqual(mini[25].exam?.pages,mini[27].exam?.pages);
    }
    assert.deepEqual(questions[52].exam?.pages,year===2026?[58]:[58,59]);
  }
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
