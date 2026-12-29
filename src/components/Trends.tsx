import {useEffect, useState, type ReactNode} from 'react';
import {ArrowUpRight, Atom, BatteryCharging, Bot, Building2, Car, ChevronDown, Code2, Cpu, Dna, Factory, Globe2, Landmark, Leaf, Orbit, Pill, Plane, RadioTower, Search, ShoppingBag, Sprout, Telescope, Wifi, Zap} from 'lucide-react';
import {CompanySheet, useDirectory, type Profile} from './CompanySheet';
import {resolveAssetUrl, formatKst} from '../lib/dataLoader';
import '../styles/trends.css';

type Story = {title:string; url:string; source:string; at:string;summary?:string;background?:string;machine?:boolean};
type Field = {id:string; name:string; asOf:string; items:Story[]};
type Company = {name:string; ticker:string; country:string; value:number};
type Metric = 'cap'|'sales';
type Listing = {url:string; rows:Company[]};
type Industry = {id:string; name:string; asOf:string; comparison:'sales'|'assets'; cap:Listing; sales:Listing};

const symbols:Record<string,typeof Atom> = {
  space:Telescope,life:Dna,physics:Atom,robot:Bot,energy:BatteryCharging,earth:Leaf,materials:Cpu,computing:Wifi,
  world:Globe2,chip:Cpu,code:Code2,car:Car,bank:Landmark,pill:Pill,power:Zap,retail:ShoppingBag,food:Sprout,radio:RadioTower,building:Building2,plane:Plane
};
const date = new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric'});
const day = (at:string)=>date.format(new Date(at)).replace(/\s+/g,'').replace(/\.$/,'');
const rank = (i:number)=>String(i+1).padStart(2,'0');

function Data<T>({file,children}:{file:string;children:(items:T[])=>ReactNode}){
  const [data,setData]=useState<T[]>([]);
  const [error,setError]=useState(false);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setError(false);
    fetch(resolveAssetUrl('data/'+file+'.json'),{cache:'no-cache',signal:controller.signal})
      .then(r=>{if(!r.ok)throw Error(); return r.json();})
      .then(items=>{if(!Array.isArray(items)||!items.length) throw Error();setData(items);})
      .catch(()=>{if(!controller.signal.aborted)setError(true);});
    return ()=>controller.abort();
  },[file,attempt]);
  if(!data.length)return <section className="surface-card p-6" role="status">{error?
    <>자료를 불러오지 못했어요. <button className="primary-action" onClick={()=>retry(i=>i+1)}>다시 시도</button></>:'불러오는 중…'}</section>;
  return <>{children(data)}</>;
}

function Headlines({field,numbered=false}:{field:Field;numbered?:boolean}) {
  return <ol className="headlines">
    {field.items.map((item,i)=><li key={item.url}>
      {numbered ? <details name="ai-articles">
        <summary>
          <b className="news-rank">{rank(i)}</b>
          <div><strong>{item.title}</strong><small>{item.source} · <time dateTime={item.at}>{day(item.at)}</time></small></div>
          <ChevronDown size={17}/>
        </summary>
        <div className="news-copy">
          <h3>요약{item.machine?' · 자동 번역':''}</h3><p>{item.summary}</p>
          <h3>배경</h3><p>{item.background}</p>
          <a href={item.url} target="_blank" rel="noreferrer noopener">{item.source} 원문 읽기 <ArrowUpRight size={16}/></a>
        </div>
      </details> :
      <a href={item.url} target="_blank" rel="noreferrer noopener">

        <div><strong>{item.title}</strong>
          <small>{item.source} · <time dateTime={item.at}>{day(item.at)}</time></small>
        </div>
        <ArrowUpRight size={16}/>
      </a>}
    </li>)}
  </ol>;
}

export function AINews(){
  return <section className="surface-card ai-top">
    <Data<Field> file="daily-news">{fields=>{
      const ai=fields.find(f=>f.id==='ai');
      return ai ? <>
        <div className="block-heading"><h1>AI 뉴스 TOP 10</h1><span>{formatKst(ai.asOf)}</span></div>
        <details className="method"><summary>선정 기준 <ChevronDown size={14}/></summary>
          <p className="detail-copy">해외 매체의 AI 보도에서 같은 사안을 걸러내고, 제목과 핵심 내용을 한국어로 옮겼습니다. 날짜는 한국 시간 기준입니다.</p>
        </details>
        <Headlines field={ai} numbered/>
      </> : <p>AI 뉴스를 확인할 수 없어요.</p>;
    }}</Data>
  </section>;
}

export function ScienceView() {
  return <Data<Field> file="daily-news">{all=>{
    const fields=all.filter(f=>f.id!=='ai');
    return <div className="science-page panel-enter">
      <div className="block-heading"><h1>과학동향</h1><span>{fields.length}개 분야 · 분야별 3건</span></div>
      <div className="science-grid">
        {fields.map(field=>{
          const Icon=symbols[field.id] || Orbit;
          return <section key={field.id} className="surface-card science-field">
            <h2><Icon size={23} strokeWidth={1.65}/>{field.name}</h2>
            <Headlines field={field}/>
          </section>;
        })}
      </div>
      <p className="subtitle mt-5">Google 뉴스 · 기사별 날짜는 한국 시간 기준</p>
    </div>;
  }}</Data>;
}

const regions:Record<string,string>={
  'United States':'미국','United Kingdom':'영국','South Korea':'한국','Saudi Arabia':'사우디아라비아','South Africa':'남아프리카공화국',
  'United Arab Emirates':'아랍에미리트','Cayman Islands':'케이맨 제도','New Zealand':'뉴질랜드','Czech Republic':'체코','Hong Kong':'홍콩',
  Canada:'캐나다',France:'프랑스',Germany:'독일',Switzerland:'스위스',China:'중국',Japan:'일본',Taiwan:'대만',Netherlands:'네덜란드',
  Spain:'스페인',Poland:'폴란드',Singapore:'싱가포르',Brazil:'브라질',Italy:'이탈리아',India:'인도',Australia:'호주',Mexico:'멕시코',
  Turkey:'튀르키예',Sweden:'스웨덴',Ireland:'아일랜드',Israel:'이스라엘',Austria:'오스트리아',Denmark:'덴마크',Belgium:'벨기에',
  Norway:'노르웨이',Finland:'핀란드',Malaysia:'말레이시아',Vietnam:'베트남',Russia:'러시아',Thailand:'태국',Indonesia:'인도네시아',
  Portugal:'포르투갈',Greece:'그리스',Chile:'칠레',Bermuda:'버뮤다',Colombia:'콜롬비아',Hungary:'헝가리',Jersey:'저지섬',
  Kazakhstan:'카자흐스탄',Luxembourg:'룩셈부르크',Oman:'오만',Panama:'파나마'
};
const country=(r:Company)=>regions[r.country]??r.country;
const pct=(v:number)=> (v*100).toFixed(1)+'%';
function amount(value:number) {
  const hundredMillion=Math.round(value/1e8);
  const trillion=Math.floor(hundredMillion/10000);
  const last=hundredMillion%10000;
  return [trillion?trillion+'조':'',last?last.toLocaleString('ko-KR')+'억':''].filter(Boolean).join(' ')||'1억 미만';
}

// The five towers share a baseline and a linear height scale relative to the leader.
function Skyline({rows,id}:{rows:Company[];id:string}){
  const Icon=id==='energy'?Factory:symbols[id]||Globe2;
  return <svg className="skyline" viewBox="0 0 326 168" aria-hidden="true" fill="none">
    <defs><linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#bfbfbf"/><stop offset="1" stopColor="#313131"/></linearGradient></defs>
    <path d="M1 138H324M38 25H310M38 82H310" stroke="#383838" strokeDasharray="3 5"/>
    <circle cx="282" cy="37" r="32" fill="#202020" stroke="#484848"/>
    <Icon x={263} y={18} width={38} height={38} strokeWidth={1.35}/>
    {rows.slice(0,5).map((r,i)=>{
      const h=107*r.value/rows[0].value;
      return <g key={r.ticker} transform={'translate('+(17+i*56)+' 138)'}>
        <path d={'M0 0v-'+h+'l26 7v'+h+'Z'} fill="url(#wall)"/>
        <path d={'M26 7v-'+h+'l17 -8v'+h+'Z'} fill="#484848"/>
        <path d={'M0 0l17 -8 26 7 -17 8Z'} transform={'translate(0 -'+h+')'} fill={i===0?'white':'#c9c9c9'}/>
        {Array.from({length:Math.floor(h/9)},(_,k)=><path key={k} d="M4 0l18 5M30 4l9 -4" transform={'translate(0 -'+(k*9+6)+')'} stroke="#171717" strokeWidth="2" strokeDasharray="3 2"/>)}
        <text x="21" y="26" fill="#bbb" textAnchor="middle" fontSize="11">{rank(i)}</text>
      </g>;
    })}
  </svg>;
}

function Rankings({industries}:{industries:Industry[]}) {
  const {directory,financials,error}=useDirectory();
  const [detail,open]=useState<Company|null>(null);
  const [part,refine]=useState('');
  const [selected,select]=useState('world');
  const [metric,change]=useState<Metric>('cap');
  const [query,search]=useState('');
  const sector=industries.find(s=>s.id===selected)??industries[0];
  const listing=sector[metric];
  const alternative=sector.comparison==='assets'?'총자산':'매출';
  const label=metric==='cap'?'시가총액':alternative;
  const {rows}=listing;
  const total=rows.reduce((a,r)=>a+r.value,0);
  const top=rows.slice(0,5).reduce((a,r)=>a+r.value,0);
  const Icon=sector.id==='energy'?Factory:symbols[sector.id]||Globe2;
  const filter=query.toLowerCase().trim();
  const profile=(r:Company):Profile=>directory[r.ticker]??{ko:r.name,en:r.name,tags:[],focus:'',sector:sector.id};
  const tags=(r:Company)=>sector.id==='world' ? [industries.find(i=>i.id===profile(r).sector&&i.id!=='world')?.name||profile(r).tags[0]||'기타'] : profile(r).tags;
  const sectors=Array.from(new Set(rows.flatMap(tags)));
  const display=rows.map((r,i)=>({...r,rank:i+1})).filter(r=>
    (!part||tags(r).includes(part))&&
    [profile(r).ko,profile(r).en,profile(r).control?.label,profile(r).control?.note,profile(r).focus,r.ticker,r.country,country(r)].join(' ').toLowerCase().replace(/\s/g,'').includes(filter.replace(/\s/g,'')));
  const choose=(id:string)=>{select(id);search('');refine('');};
  const swap=(key:Metric)=>{change(key);search('');refine('');};
  return <div className="industry-page panel-enter">
    <div className="block-heading">
      <h1>경영동향</h1><span>수집 {formatKst(sector.asOf)}</span>
    </div>
    <div className="industry-nav no-scrollbar" role="group" aria-label="업종">
      {industries.map(s=><button key={s.id} aria-pressed={sector.id===s.id} onClick={e=>{
        choose(s.id); e.currentTarget.scrollIntoView({block:'nearest',inline:'nearest'});
      }}>{s.name}</button>)}
    </div>
    <div className="industry-compact"><label>
      <Icon size={18}/>
      <select value={sector.id} aria-label="업종 선택" onChange={e=>choose(e.target.value)}>
        {industries.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
    </label></div>
    <section className="surface-card industry-hero">
      <div>
        <h2>{sector.id==='world'?'세계 기업':sector.name} TOP 50</h2>
        <div className="metric-switch" role="group" aria-label="순위 기준">
          <button aria-pressed={metric==='cap'} onClick={()=>swap('cap')}>시가총액</button>
          <button aria-pressed={metric==='sales'} onClick={()=>swap('sales')}>{alternative}</button>
        </div>
        <div className="leader" aria-live="polite">
          <span>{label} 1위</span>
          <button type="button" className="leader-name" onClick={()=>open(rows[0])}><strong>{profile(rows[0]).ko}</strong><small lang="en">{profile(rows[0]).en}</small></button>
          <b>{amount(rows[0].value)} 달러</b>
        </div>
      </div>
      <figure>
        <Skyline rows={rows} id={sector.id}/>
        <figcaption>상위 5개사 비중 <b>{pct(top/total)}</b></figcaption>
      </figure>
    </section>
    <div className="industry-source">
      <a href={listing.url} target="_blank" rel="noreferrer noopener">CompaniesMarketCap.com <ArrowUpRight size={14}/></a>
      <details className="method">
        <summary>집계 기준 <ChevronDown size={14}/></summary>
        <div className="detail-copy">
          <p>세계 상장사 중 자료 제공처가 분류한 {sector.id==='world'?'전체':sector.name} 기업을 {label} 순으로 집계했습니다. 기업 하나가 여러 업종에 속할 수 있습니다.</p>
          <p>{metric==='cap'?'주가에 발행 주식 수를 곱한 값입니다. 거래소별 마감 시각과 시세 지연에 따라 달라집니다.':sector.comparison==='assets'?'은행은 최근 공시한 총자산으로 비교합니다.':'최근 12개월 매출 기준입니다.'} 기업별 결산일과 환산 시점이 다를 수 있습니다.</p>
          <p>기반 국가는 기업 정보 기준입니다. 소유·지배는 모회사와 정부의 지분, 의결권 등 공개 자료를 따로 확인했습니다. 주요 주주의 국적만으로 지배국을 정하지 않습니다. ‘모회사’는 GLEIF에 신고된 최상위 연결 모회사의 본사 국가입니다.</p>
          <p>금액은 미 달러 기준으로 반올림합니다. 건물과 막대는 1위 대비 규모를, 비중은 50개사 합계 중 상위 5개사의 몫을 보여 줍니다.</p>
        </div>
      </details>
    </div>
    <section className="surface-card companies">
      <div className="block-heading">
        <h2>{label} 순위</h2><span>미 달러{filter||part?' · '+display.length+'개사':''}</span>
      </div>
      {error&&<p role="status">일부 자료를 불러오지 못했습니다. <button onClick={()=>location.reload()}>다시 시도</button></p>}
      <div className="sub-industries no-scrollbar" role="group" aria-label="세부 분야">
        {['',...sectors].map(s=><button key={s} aria-pressed={s===part} onClick={e=>{refine(s);e.currentTarget.scrollIntoView({inline:'nearest',block:'nearest'});}}>{s||'전체'}</button>)}
      </div>
      <label className="company-search"><Search size={17}/><input type="search" aria-label="기업 검색" value={query} placeholder="기업명, 사업, 종목 코드, 국가" onChange={e=>search(e.target.value)}/></label>
      <ol aria-label={sector.name+' '+label+' 순위'}>
        {display.map(r=><li key={r.ticker} value={r.rank}>
          <button className="firm-open" type="button" onClick={()=>open(r)}>
          <span className="company-rank">{rank(r.rank-1)}</span>
          <div className="firm">
            <strong>{profile(r).ko}</strong><span lang="en">{profile(r).en}</span>
            <small>{country(r)} 기반 · {r.ticker} · {profile(r).control?.label || '소유국 미확인'}</small>
          </div>
          <span className="size-bar" aria-hidden="true"><i style={{width:100*r.value/rows[0].value+'%'}}/></span>
          <b title={'$'+r.value.toLocaleString('en-US')}>{amount(r.value)}</b>
          </button>
        </li>)}
      </ol>
      {!display.length&&<div className="empty-result"><p>검색 결과가 없어요.</p><button onClick={()=>{search('');refine('')}}>전체 보기</button></div>}
    </section>
    {detail&&<CompanySheet row={detail} profile={profile(detail)} nation={country(detail)}
      icon={symbols[profile(detail).sector]||Icon} records={financials?.[detail.ticker]}
      loaded={!!financials||error} close={()=>open(null)} />}
  </div>;
}
export function IndustryView(){
  return <Data<Industry> file="industries">{items=><Rankings industries={items}/>}</Data>;
}
