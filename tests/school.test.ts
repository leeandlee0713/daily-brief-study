import assert from 'node:assert/strict';
import test from 'node:test';
import { events, notices } from '../scripts/pipeline/school.mjs';
import { collectGrants, grantDetails } from '../scripts/pipeline/scholarships.mjs';
import { closesAt, reviewedGrant } from '../src/lib/scholarships.js';
import { academicDates, dateKey, schoolSources } from '../src/lib/school';

test('CNU calendar keeps winter terms in the right year, including the preceding December',()=>{
  const block = (dates:string)=>'<div class="calen_box"><strong>12월</strong><li><strong>'+dates+'</strong><span class="list">동기 계절학기</span></li></div>';
  const html='<strong class="year">2026</strong>'+block('12.22(월) ~ 01.13(화)')+
    '<div class="calen_box"><strong>01월</strong></div>'+block('12.21(월) ~ 01.12(화)');
  assert.deepEqual(events(html,2026),[
    {title:'동기 계절학기',date:'2025-12-22',end:'2026-01-13'},
    {title:'동기 계절학기',date:'2026-12-21',end:'2027-01-12'},
  ]);
  assert.deepEqual(events(html,2027),[]);
  assert.equal(dateKey(new Date(2026,12,1)),'2027-01-01');
});

test('CNU sources supply dated events and links to official posts only',()=>{
  assert.ok(academicDates.length>0);
  for(const e of academicDates) {
    assert.ok(e.date<=e.end && e.title.length>0);
    for(const key of [e.date,e.end]) assert.equal(dateKey(new Date(key+'T12:00:00')),key);
  }
  for(const source of [schoolSources.news,schoolSources.academic,schoolSources.scholarships]) {
    if (source !== schoolSources.scholarships) assert.ok(source.items.length);
    for(const item of source.items) assert.ok(item.url.startsWith(source.url+'&mode=V&no='));
  }
  assert.deepEqual(notices('<tr><td>Invalid</td></tr>','0702'),[]);
});

test('Korean cutoffs expire at the stated minute, or at the next midnight for a date alone',()=>{
  assert.equal(closesAt('2027-01-04T15:00'),Date.parse('2027-01-04T06:00:00Z'));
  assert.equal(closesAt('2027-01-04'),Date.parse('2027-01-04T15:00:00Z'));
  assert.equal(closesAt(),Infinity);
  assert.equal(closesAt('확인 필요'),Infinity);
});

const board = schoolSources.scholarships.url;
const row = (id:string)=>({url:board+'&mode=V&no='+id,date:'2026-12-31',title:'장학금 신청'});
const body = (...lines:string[])=>'<div class="board_viewDetail"><p>'+lines.join('</p><p>')+'</p></div><!-- 게시판 버튼모음 -->';

test('CNU detail parser uses only application dates and handles tables and year changes',()=>{
  const details = grantDetails(body('1. 근로기간: 2026. 12. 21. ~ 2027. 2. 19.',
    '2. 지원대상','1) <b>학부 재학생</b>','2) 직전학기 12학점 이상',
    '추가 모집기간','2026. 11. 28.(토) 09:00 ~ 12. 2.(수) 18:00',
    '신청방법: 온라인 접수','결과발표: 2027. 2. 1.(월) 17시 예정'));
  assert.equal(details.start,'2026-11-28T09:00');
  assert.equal(details.deadline,'2026-12-02T18:00');
  assert.equal(details.eligibility,'학부 재학생\n직전학기 12학점 이상');
  assert.equal(details.method,'온라인 접수');
  assert.equal(grantDetails(body('신청기간: 2026. 12. 28. ~ 1. 4.(월) 15시까지')).deadline,'2027-01-04T15:00');
  assert.equal(grantDetails(body('접수기간: 2026년 12월 14일 ~ 2027년 1월 4일')).deadline,'2027-01-04');
  assert.equal(grantDetails(body('신청기일: 2027. 1. 11.(월) 오후 2시까지')).deadline,'2027-01-11T14:00');
  assert.equal(grantDetails(body('신청기간: 2027. 1. 5.부터', '발표일: 2027. 2. 1.')).deadline,undefined);
  assert.equal(grantDetails(body('신청기한: 2027. 2. 30.')).deadline,undefined);
  assert.equal(grantDetails(body('접수기한: 2026. 12. 4.', '신청기한: 2027. 1. 4.')).deadline,undefined);
});

test('refresh excludes closed grants, keeps upcoming and uncertain entries and permits an empty list',async()=>{
  const ids = ['2516896','2516872','2516830','2516820','2516788','2516700','2516670','2516647','2516588','2516453'];
  const now = Date.parse('2026-12-31T00:00:00+09:00');
  const rows = ids.map(row);
  const active = await collectGrants(rows,[],async()=>'',now);
  assert.deepEqual(active,rows.slice(0,7));
  for (const item of active) {
    const data = reviewedGrant(item.url);
    assert.ok(data?.deadline && data.eligibility && data.benefit && data.method);
  }
  assert.deepEqual(await collectGrants(rows,[],async()=>'',Date.parse('2027-01-26T17:00:00+09:00')),[]);
  const fresh = await collectGrants([row('1'),row('2')],[],async(url:string)=>url.endsWith('1')
    ? body('접수기간: ~ 2026. 12. 16. 17:00') : body('지원자격: 학부생','발표일: 2026. 11. 30.'),now);
  assert.deepEqual(fresh,[{...row('2'),eligibility:'학부생'}]);
});
