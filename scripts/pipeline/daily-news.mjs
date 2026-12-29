import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {XMLParser} from 'fast-xml-parser';

const day=86400000;
const fields=[
  ['ai','AI','오픈AI OR 앤트로픽 OR 제미나이 OR 챗GPT OR AI모델 OR 엔비디아 OR AI에이전트',/인공지능|AI|앤트로픽|클로드|오픈에이아이|GPT|제미나이|엔비디아|딥시크|LLM/i],
  ['space','우주·천문','천문학 OR 은하 OR 소행성 OR 우주망원경 OR 우주탐사 OR 달탐사 OR 우주선',/천문|은하|소행성|우주|나사|NASA|블랙홀|외계|발사체|누리호|위성|달 탐사/i],
  ['life','생명·의학','유전자 OR 줄기세포 OR 단백질 OR 면역세포 OR 뇌과학 OR 임상시험',/유전|세포|단백질|면역|뇌과학|신약|임상|게놈|치료제|DNA|바이러스/i],
  ['physics','물리·양자','(양자컴퓨터 OR 양자컴퓨팅 OR 큐비트 OR 초전도체 OR 양자기술 OR 양자센서 OR 입자가속기) (기술 OR 실험 OR 연구진 OR 개발)',/양자컴|양자역학|양자광|양자센|양자과학|양자물리|양자기술|초전도|원자시계|가속기|입자물리|중력파|중성미자|물리학|물리법칙|양자얽힘|큐비트|반물질|중성자|암흑물질|양자 컴/],
  ['robot','로봇·자율주행','휴머노이드 OR 로봇개 OR 자율주행 OR 로보틱스 OR 수술로봇',/로봇|로보틱스|휴머노이드|자율주행|로보택시/],
  ['energy','에너지·배터리','전고체 OR 이차전지 OR 핵융합 OR 태양전지 OR 수소전지 OR 차세대배터리 OR 소형모듈원전',/배터리|전고체|핵융합|전지|에너지|원자로|SMR|원전|수소|태양광/i],
  ['earth','지구·기후','해수면 OR 빙하 OR 지구온난화 OR 기후변화 OR 해양생태계 OR 생물다양성',/해수면|온난화|기후변화|기후위기|극한기후|지구온난화|지구과학|빙하|빙상|해양생태|해양온도|기후 변화|기후 위기|기후재난|폭염|기상이변|해수면|영구동토|극지방|해빙|해수온|생태계|생물다양성|북극|남극/],
  ['materials','소재·반도체','신소재 OR 나노소재 OR 반도체공정 OR 탄소나노튜브 OR 그래핀 OR 나노기술',/반도체|나노|신소재(?!연구소)|첨단소재|그래핀|HBM|웨이퍼|파운드리|트랜지스터/i],
  ['computing','정보통신·보안','6G OR 정보보안 OR 사이버보안 OR 보안취약점 OR 광통신 OR 위성통신',/6G|데이터센터|보안|사이버|통신|네트워크|데이터 센터/i]
];
const parser=new XMLParser({parseTagValue:false,processEntities:false,ignoreAttributes:true,trimValues:true});
function decode(t) {
  return String(t??'').replace(/&amp;/g,'&').replace(/&quot;|&#34;/g,'"').replace(/&#39;|&apos;/g,"'")
    .replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ').replace(/&#(\d{2,5});/g,(_,n)=>String.fromCharCode(+n))
    .replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
}
export function readFeed(xml,source='') {
  if(/<!DOCTYPE/i.test(xml)||xml.length>4000000) return [];
  const items=parser.parse(xml)?.rss?.channel?.item ?? [];
  return [items].flat().flatMap(it=>{
    const from=decode(it.source||source);
    let title=decode(it.title);
    if(title.endsWith(' - '+from)) title=title.slice(0,-from.length-3).trim();
    const url=decode(it.link);
    const at=Date.parse(/^\d{4}-\d\d-\d\d /.test(it.pubDate)?it.pubDate.replace(' ','T')+'+09:00':it.pubDate);
    if(!from||!/^https?:\/\//.test(url)||!Number.isFinite(at)||title.length<15||title.length>128) return [];
    return [{title,url,source:from,at:new Date(at).toISOString()}];
  });
}
const normalize=s=>s.toLowerCase().normalize('NFKC').replace(/\[[^\]]*\]/g,' ').replace(/인공지능|에이아이/g,'ai')
  .replace(/open\s?ai|오픈에이아이/g,'오픈ai').replace(/anthropic/g,'앤트로픽').replace(/chatgpt/g,'챗gpt')
  .replace(/google/g,'구글').replace(/claude/g,'클로드').replace(/gemini/g,'제미나이').replace(/nvidia/g,'엔비디아')
  .replace(/[^a-z0-9가-힣]/g,' ').trim();
function pieces(s) {
  const clean=normalize(s).replace(/\s/g,'');
  return new Set(Array.from({length:Math.max(0,clean.length-1)},(_,i)=>clean.slice(i,i+2)));
}
const overlap=(a,b)=>[...a].filter(x=>b.has(x)).length/Math.max(1,Math.min(a.size,b.size));
const terms=s=>new Set(normalize(s).split(/\s+/).map(x=>x.replace(/(으로|에서|까지|은|는|을|를|의|와|과|도|에)$/,'')).filter(x=>x.length>1&&x!=='ai'));
export function sameStory(a,b) {
  if(a.url===b.url || normalize(a.title)===normalize(b.title)) return true;
  const t=terms(a.title),u=terms(b.title);
  const shared=[...t].filter(w=>u.has(w)).length;
  return overlap(pieces(a.title),pieces(b.title))>=0.36 ||
    (shared>=2 && overlap(t,u)>=0.45) || shared>=4;
}
const offTopic=/지캐시|디지털자산|양자컴퓨터 위협|방송|의회|연구모임|의정 혁신|해독한다|물리학자|도전자|지적 반려자|물리학도|영화|감독으로|펀딩|수혜|아웃도어|키워드|국방과학자|자서전|에세이|기후테크|맞손|양자컴퓨터 해킹|보험|근력 개선|피부 건강|인재교류|공동연구·|인재 양성|기업 설립|합격자|채용|임용|근로자|면접|공고|신청자|공시\]|수험|구인|박람회|전시회|산학협력|홍보관|국방과학연구소|조선해양|연구소 출범|협력 시동|컨설팅|PRNewswire|전술통신|보도자료|인턴|우수기관|준공|상담회|학과장|협력 강화|조형물|기념물|발전기금|국민성장펀드|농지 사들여|공공기관|사장단|신설|계획입지|성금|예산 재배분|양자내성|금융권|해킹 막는|건립|기공식|수익률|목표가|포토|인사\]|부고|주가|테마주|관련주|특징주|주식|우수성과|기금 전달|환원|포상|협약|해킹 대응|해킹 공포|비트코인|가상자산|암호화폐|추모|故 |플래그십|출판기념|기부|성금|장학금|연말결산|올해 성과|투자 더|시상식|수료|박물관에서|베스트|구독자|마무리|특강|산업융합사업단|재테크|홍보대사|대상 수상|수상자|전달식|성과보고|교육과정|모집|종합순위|코인|무기 개발|도입사 책임|표창|수상|칼럼|포상|당선|사설|수혜 기대|교수 연구팀$|교수$|중국증시|인재상|체크포인트|연구비|종무식|ETF|특별전|광고|협회장|인사발령|체결|투자의견|자사주|발대식|주민|세미나|농업인|공청회|시무식|송년|준공식|개소식|이사회|퇴임|사장단|설명회|흑자전환|고향사랑|우수상|투자유치|선정|본격 추진|포럼 개최|전망치|목표가|증시|주도주|상한가|매수|시황|수혜주|주간운세|수익률|투자전략|신고가|인기종목|마감\]|오늘의 운세|구독 이벤트|증권\]|코스닥|코스피|ETF|특별강연|수강생|공모전|교육생|테마株|테마주|종목|총동문|조류인플루엔자|조류독감|조류 인플루엔자|테마 동향|기획전|지원자 모집|랭킹|베스트셀러|이벤트 진행|강좌|강연회/;
export function pick(list,field,used,limit,now=Date.now()){
  const candidates=list.filter(n=>field[3].test(n.title)&&!/브런치|블로그|인사이트코리아|코인리더스|디시인사이드|네이트|뽐뿌|디지털투데이 증권|증권|데일리대구|더쿠|루리웹|나무위키|인벤|클리앙|핀포인트뉴스|토큰포스트/.test(n.source)&&!offTopic.test(n.title)&& Date.parse(n.at)<=now && now-Date.parse(n.at)<7*day);
  const selected=[];
  const score=n=>{
    const age=(now-Date.parse(n.at))/day;
    const quality=/개발|첫 |최초|연구|발견|관측|출시|공개|성공|승인|도입|실증|실험|입증|발표|돌파|상용화|발사|지원 중단|투자|시연|양산|규제|인수|오픈소스|수주|대규모/.test(n.title)?1.45:0;
    const authority=/동아사이언스|과학|연합뉴스|전자신문|사이언스|AI타임스|한겨레|ZDNet|지디넷|로봇신문|KBS|SBS|MBC|YTN|한국경제|조선비즈|IT동아|디지털데일리|MIT|Newsis/i.test(n.source)?0.65:0;
    const research=/큐비트|바이오공정|실험 결과|기술 개발|연구팀|과학자|국제학술지|학술지|분석 결과|첫 관측|세계 최초|임상시험|실험|발견|규명|논문|국내 최초|첫 성공|상용화|검출|밝혀|원리|기술 공개|구현|첫 공개|발사 성공|양산|효율|신기록|사이테크/.test(n.title)?1.6:0;
    return quality+authority+research*1.5-age*0.87;
  };
  const ranked=candidates.sort((a,b)=>score(b)-score(a));
  const firms=/오픈AI|앤트로픽|클로드|구글|제미나이|엔비디아|챗GPT|메타|애플|마이크로소프트|삼성전자|SK하이닉스|네이버|카카오|테슬라|퍼플렉시티|딥시크|머스크|알리바바/gi;
  const entities=s=>new Set((s.match(firms)||[]).map(w=>normalize(w).replace('클로드','앤트로픽').replace('챗gpt','오픈ai').replace('제미나이','구글')));
  for(const cap of [1,2,limit]){
    for(const item of ranked){
      if(selected.length>=limit) break;
      if(cap===1 && now-Date.parse(item.at)>day*3) continue;
      if(selected.filter(v=>v.source===item.source).length>=(field[0]==='ai'?Math.max(4,cap):cap)) continue;
      if(selected.some(v=>overlap(entities(item.title),entities(v.title))>0)) continue;
      if(cap===1 && selected.some(v=>overlap(terms(item.title),terms(v.title))>0)) continue;
      if([...used,...selected].some(other=>sameStory(item,other))) continue;
      selected.push(item);
    }
  }
  return selected;
}
async function request(url,source=''){
  try{
    await new Promise(resolve=>setTimeout(resolve,1300));
    const r=await fetch(url,{signal:AbortSignal.timeout(13000)});
    if(!r.ok) throw Error(String(r.status));
    return readFeed(await r.text(),source);
  }catch(e){console.warn('Feed unavailable',source||url.slice(0,45),e.message);return [];}
}
const rss=q=>'https://news.google.com/rss/search?'+new URLSearchParams({q:q+' when:7d',hl:'ko',gl:'KR',ceid:'KR:ko'});
async function run(){
  const file=new URL('../../public/data/daily-news.json',import.meta.url);
  const old=JSON.parse(await readFile(file,'utf8').catch(()=> '[]'));
  const desk=JSON.parse(await readFile(new URL('../../public/data/desk.json',import.meta.url),'utf8'));
  const used=desk.topics.map(t=>({title:t.title}));
  const result=[];
  for(const field of fields){
    const [id,name,query]=field;
    const n=id==='ai'?10:3;
    const extra=id==='ai'?await request('https://www.aitimes.com/rss/allArticle.xml','AI타임스'):[];
    const targeted={
      ai:'인공지능 OR AI 신기술 OR 생성형AI OR AI반도체',
      space:'우주 OR 은하 OR 우주망원경 OR 블랙홀',
      physics:'큐비트 OR 양자컴퓨터 OR 입자물리 OR 초전도체 OR 양자물리 OR 원자시계 OR 양자기술',
      energy:'핵융합 OR 이차전지 OR 전고체 OR 태양전지 OR 수소',
      robot:'휴머노이드 OR 로봇 OR 자율주행',
      materials:'반도체 OR 그래핀 OR 나노 OR 신소재 OR 촉매',
      earth:'지구 OR 기후 OR 해양 OR 북극',
      computing:'통신 OR 보안 OR 6G OR 네트워크 OR 위성통신',
      life:'세포 OR 유전자 OR 단백질 OR 신약'
    };
    const inDepth=await request(rss('('+targeted[id]+') (site:dongascience.com OR site:yna.co.kr OR site:hellodd.com OR site:sciencetimes.co.kr OR site:zdnet.co.kr OR site:etnews.com)'));
    const science=id==="ai"?[]:await request(rss("("+targeted[id]+") (연구팀 OR 과학자 OR 세계최초 OR 연구진 OR 연구소)"));
    const list=[...extra,...science,...inDepth];
    if(['ai','physics','earth','materials','energy'].includes(id)||pick(list,field,used,n).length<n) list.push(...await request(rss(query)));
    const prior=old.find(f=>f.id===id);
    let items=pick(list,field,used,n);
    if(items.length<n) items=pick([...list,...(prior?.items||[])],field,used,n);
    if(items.length===n) {
      const section={id,name,items,asOf:list.length?new Date().toISOString():prior.asOf};
      result.push(section);
      used.push(...items);
    }else if(prior) {
      result.push(prior);
      used.push(...prior.items);
    }
    console.log(id,list.length,items.length);
  }
  if(result.length===fields.length) await writeFile(file,JSON.stringify(result)+'\n');
  if(result.length!==fields.length) throw Error('Missing news sections');
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) await run();
