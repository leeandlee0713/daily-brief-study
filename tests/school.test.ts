import assert from 'node:assert/strict';
import test from 'node:test';
import { events, notices } from '../scripts/pipeline/school.mjs';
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
    assert.ok(source.items.length);
    for(const item of source.items) assert.ok(item.url.startsWith(source.url+'&mode=V&no='));
  }
  assert.deepEqual(notices('<tr><td>Invalid</td></tr>','0702'),[]);
});
