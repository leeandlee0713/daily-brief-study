import { test } from 'node:test';
import assert from 'node:assert/strict';
import { careerList, matchesCareer, guides } from '../src/lib/careers.ts';
import { parseNotices } from '../scripts/pipeline/career-notices.mjs';

test('career guides link to real institutions and support stable bookmark IDs', () => {
  const list = careerList('explore', []);
  assert.equal(new Set(list.map(entry => entry.id)).size, guides.length);
  assert.equal(new Set(list.slice(0,4).map(entry => entry.category)).size,4);
  assert.deepEqual(careerList('saved',['missing',list[2].id,list[1].id]),[list[2],list[1]]);
  for (const entry of list) {
    assert.ok(entry.title && entry.summary && entry.audience && entry.steps && entry.schedule);
    for (const href of [entry.url, entry.extra?.url].filter(Boolean)) {
      const url = new URL(href!);
      assert.equal(url.protocol,'https:');
      assert.match(url.hostname,/\.(go|or)\.kr$/);
    }
  }
  assert.deepEqual(list.filter(e => matchesCareer(e,'축구 국민체육','스포츠')).map(e=>e.id),['sports-coach']);
  assert.equal(list.filter(e => matchesCareer(e,'K디지털','취업')).length,1);
});

test('government notices use explicit valid deadlines and ignore duplicates, expired or unknown dates', () => {
  const row = (id:string, period:string) => '<tr><td>1</td><td>창업</td><td><a href="/detail?pblancId=PBLN_00000000000' + id +
    '">사업 &amp; 교육</a></td><td>' + period + '</td><td>주관기관</td><td>수행기관</td><td>등록일</td></tr>';
  const html = row('1','2026-12-30 ~ 2027-01-01').repeat(2) + row('2','2026-11-20 ~ 2026-12-29')
    + row('3','2026-11-10 ~ 2026-12-30') + row('4','예산 소진 시까지') + row('5','2026-12-30 ~ 2027-02-30')
    + row('6','2027-01-01 ~ 2027-01-03');
  const notices = parseNotices(html,'2026-12-30');
  assert.deepEqual(notices.map(x => x.id.slice(-1)),['3','1','6']);
  assert.equal(notices[0].title,'사업 & 교육');
  assert.deepEqual(parseNotices('<html>unavailable</html>','2026-12-30'),[]);
});
