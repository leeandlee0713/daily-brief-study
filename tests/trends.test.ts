import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {top50, industries} from '../scripts/pipeline/industries.mjs';
import {sameStory, readFeed, pick} from '../scripts/pipeline/daily-news.mjs';

const data=(name:string)=> JSON.parse(readFileSync('public/data/'+name+'.json','utf8'));

test('AI deduplication recognises aliases, syndicated coverage and duplicate links',()=>{
  const a={title:'오픈AI, 새 음성 모델 공개…실시간 번역까지 가능',url:'https://example.org/1'};
  assert.ok(sameStory(a,{title:'OpenAI 새 음성 모델 공개, 실시간 번역까지',url:'https://example.org/2'}));
  assert.ok(sameStory(a,{...a,title:'다른 제목'}));
  assert.ok(!sameStory(a,{title:'구글 신형 인공지능 반도체 출시',url:'https://example.org/3'}));
  const now=Date.now();
  const news=[a,{...a,url:'https://example.org/3'}].map(s=>({...s,source:'통신',at:new Date(now).toISOString()}));
  assert.equal(pick(news,['ai','AI','',/AI/],[],10,now).length,1);
  assert.equal(pick(news,['ai','AI','',/AI/],[],10,now+8*86400000).length,0);
});

test('RSS only displays news links and recognises Korean local timestamps',()=>{
  const xml='<rss><channel><item><title>AI: 새 음성 모델 공개 &amp; 기술 시연 소식 - 언론사</title><source>언론사</source><link>https://example.org/</link><pubDate>2026-10-01 10:00:00</pubDate></item></channel></rss>';
  assert.deepEqual(readFeed(xml),[{source:'언론사',title:'AI: 새 음성 모델 공개 & 기술 시연 소식',url:'https://example.org/',at:'2026-10-01T01:00:00.000Z'}]);
  assert.equal(readFeed(xml.replace('https:','file:')).length,0);
});

test('ten AI stories and eight science sections have unique outbound articles',()=>{
  const [ai,...science]=data('daily-news');
  assert.equal(ai.id,'ai');
  assert.equal(ai.items.length,10);
  assert.equal(science.length,8);
  for(const section of science)assert.equal(section.items.length,3);
  const stories=[ai,...science].flatMap(f=>f.items);
  for(const [i,s] of stories.entries()){
    assert.ok(s.title && s.source && Date.parse(s.at) && /^https?:/.test(s.url));
    assert.ok(!stories.slice(0,i).some(other=>sameStory(s,other)),s.title);
  }
});

test('global and sector rankings have 50 unique companies sorted by each metric',()=>{
  type Table={url:string; rows:{ticker:string;name:string;country:string;value:number}[]};
  const groups: {id:string;comparison:string;cap:Table;sales:Table}[]=data('industries');
  assert.deepEqual(groups.map(g=>g.id),industries.map(f=>f[0]));
  for(const g of groups){
    for(const metric of ['cap','sales'] as const){
      const {rows,url}=g[metric];
      assert.ok(url.startsWith('https://companiesmarketcap.com/'));
      assert.equal(rows.length,50);
      assert.equal(new Set(rows.map(r=>r.ticker)).size,50);
      for(const [i,r] of rows.entries()) assert.ok(r.name&&r.country&&r.value>0&&(!i||r.value<=rows[i-1].value));
    }
  }
  assert.equal(groups.find(g=>g.id==='bank')?.comparison,'assets');
  assert.throws(()=>top50('Rank,Name,Symbol,marketcap,country\n1,Test,A,33,Test','cap'));
});
