import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight, ChevronDown, X, type LucideIcon} from 'lucide-react';
import {resolveAssetUrl} from '../lib/dataLoader';

export type Profile={ko:string;en:string;tags:string[];sector:string;focus:string;control?:{label:string;note:string;source:string}};
type Point={date:string;currency:string;revenue?:number;profit?:number;interest?:number};
type RecordSet={annual:Point[];quarterly:Point[];checked:string;source?:string};
type Key='profit'|'revenue'|'interest';
const names={profit:'영업이익',revenue:'매출',interest:'순이자이익'};
const units:Record<string,string>={USD:'달러',KRW:'원',JPY:'엔',TWD:'대만달러',EUR:'유로',CNY:'위안',GBP:'파운드',INR:'루피'};
export function useDirectory(){
  const [directory,setProfiles]=useState<Record<string,Profile>>({});
  const [financials,setFacts]=useState<Record<string,RecordSet>>();
  const [error,fail]=useState(false);
  useEffect(()=>{
    const ctl=new AbortController();
    const load=(name:string,cb:(result:any)=>void)=>fetch(resolveAssetUrl('data/'+name+'.json'),{signal:ctl.signal,cache:'no-cache'})
      .then(r=>{if(!r.ok)throw Error();return r.json();}).then(cb).catch(()=>{if(!ctl.signal.aborted)fail(true);});
    load('profiles',setProfiles);
    load('fundamentals',setFacts);
    return ()=>ctl.abort();
  },[]);
  return {directory,financials,error};
}
function number(v:number){
  return v.toLocaleString('ko-KR',{maximumFractionDigits:2});
}
function money(v:number|undefined,c:string){
  if(v==null)return '미확인';
  const n=Math.abs(v);
  const scale=n>=1e12?1e12:n>=1e8?1e8:n>=1e4?1e4:1;
  return number(v/scale)+(scale===1e12?'조':scale===1e8?'억':scale===1e4?'만':'')+' '+(units[c]||c);
}
function compare(points:Point[],k:Key){
  const last=points.at(-1);
  if(!last)return '';
  const prev=points.find(p=>p.date.slice(5,7)===last.date.slice(5,7)&&Number(p.date.slice(0,4))===Number(last.date.slice(0,4))-1&&p.currency===last.currency);
  const x=last[k],y=prev?.[k];
  if(x==null||y==null)return '';
  if(x>=0&&y<0)return x>0?'흑자 전환':'손익분기';
  if(x<0&&y>=0)return '적자 전환';
  if(x===y)return '변동 없음';
  if(y===0)return '증가';
  return (x<0?'적자 ':'')+number(Math.abs((x-y)/y*100))+'% '+(x<0?(x<y?'확대':'축소'):(x>y?'증가':'감소'));
}

function Bars({points,field}:{points:Point[];field:Key}){
  const last=points.at(-1)!;
  const values=points.map(p=>p.currency===last.currency?p[field]:undefined);
  const hi=Math.max(0,...values.map(v=>v??0)),lo=Math.min(0,...values.map(v=>v??0));
  const range=hi-lo||1;
  const zero=hi/range*100;
  return <figure className="profit-plot">
    <figcaption>{names[field]}<b>{money(last[field],last.currency)}</b></figcaption>
    <div className="plot-columns">{values.map((v,i)=><div key={points[i].date}>
      <div className="plot-slot" title={money(v,last.currency)}>
        <i style={{top:zero+'%'}}/>
        {v==null?<span>–</span>:<b style={{height:100*Math.abs(v)/range+'%',top:(v>=0?zero-100*v/range:zero)+'%'}}/>}
      </div>
      <small>{points[i].date.slice(2,7).replace('-','.')}</small>
    </div>)}</div>
  </figure>;
}
function Report({data,ticker,name}:{data:RecordSet;ticker:string;name:string}){
  const [mode,setMode]=useState<'annual'|'quarterly'>((!data.annual.length||data.quarterly.length>1)&&data.quarterly.at(-1)!.date>(data.annual.at(-1)?.date||'')?'quarterly':'annual');
  const points=data[mode].length?data[mode]:data.quarterly;
  const latest=points.at(-1)!;
  const profit=latest.profit!=null;
  const field:Key=!profit&&latest.interest!=null?'interest':'profit';
  const changes=(['revenue',field] as Key[]).map(k=>[names[k],compare(points,k)]).filter(a=>a[1]);
  const margin=profit&&latest.revenue&&latest.revenue>0?number(100*latest.profit!/latest.revenue)+'%':'';
  return <>
    <div className="sheet-row">
      <h3>실적 추이</h3>
      <div className="metric-switch">{(['annual','quarterly'] as const).map(m=>
        <button key={m} disabled={!data[m].length} aria-pressed={mode===m} onClick={()=>setMode(m)}>{m==='annual'?'연간':'분기'}</button>)}</div>
    </div>
    <div className="plots"><Bars points={points} field="revenue"/><Bars points={points} field={field}/></div>
    {!profit&&<p className="quiet">영업이익은 자료에서 확인되지 않았습니다.{field==='interest'&&' 순이자이익은 이자수익에서 이자비용을 뺀 별도 지표입니다.'}</p>}
    <details className="report-table">
      <summary>기간별 수치 · {latest.currency} 백만 단위 <ChevronDown size={14}/></summary>
      <table><thead><tr><th>결산월</th><th>매출</th><th>{names[field]}</th></tr></thead>
        <tbody>{points.map(p=><tr key={p.date}><td>{p.date.slice(0,7)}</td>
          {(['revenue',field] as Key[]).map(k=><td key={k}>{p[k]==null?'–':number(p[k]!/1e6)+(p.currency===latest.currency?'':' '+p.currency)}</td>)}</tr>)}</tbody>
      </table>
    </details>
    <h3>최근 경영동향</h3>
    <p className="quiet">{latest.date.slice(0,7).replace('-','년 ')}월 결산 · {mode==='annual'?'연간':'분기'}</p>
    {changes.length>0?<p>전년 동기 대비 {changes.map(a=>a.join(' ')).join(' · ')}</p>:<p>전년 동기와 비교 가능한 수치가 없습니다.</p>}
    {margin&&<p>영업이익률 {margin}</p>}
    <div className="sheet-sources">
      <a target="_blank" rel="noopener noreferrer" href={data.source||'https://finance.yahoo.com/quote/'+encodeURIComponent(ticker)+'/financials/'}>{data.source?.includes('x5.ru')?'기업 실적 발표':data.source?'Stock Analysis':'Yahoo Finance'} <ArrowUpRight size={14}/></a>
      <a href={'https://news.google.com/search?q='+encodeURIComponent('"'+name+'" earnings')+'&hl=en-US&gl=US&ceid=US:en'} target="_blank" rel="noopener noreferrer">관련 보도 <ArrowUpRight size={14}/></a>
    </div>
  </>;
}

export function CompanySheet({row,profile:p,nation,icon:Icon,records,loaded,close}:{
  row:{ticker:string};profile:Profile;nation:string;icon:LucideIcon;records?:RecordSet;loaded:boolean;close:()=>void;
}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    const before=document.body.style.overflow;
    document.body.style.overflow='hidden';
    return ()=>{el.close();document.body.style.overflow=before;};
  },[]);
  return <dialog ref={dialog} aria-labelledby="issuer-name" data-no-swipe className="company-sheet"
    onCancel={close} onClick={e=>{if(e.target===dialog.current)close();}}>
    <div>
      <header className="sheet-row"><span>{row.ticker} · {nation} 기반</span><button onClick={close} aria-label="기업 상세 닫기"><X size={21}/></button></header>
      <div className="sheet-content">
        <div className="firm-title">
          <div><h2 id="issuer-name">{p.ko}</h2><p lang="en">{p.en}</p></div>
          <div className="firm-emblem"><Icon size={39} strokeWidth={1.45}/></div>
        </div>
        <h3>기업 소개</h3>
        <p>{p.focus?nation+' 기반 '+(p.sector==='bank'?'금융기관':'기업')+' · '+p.focus:'기업 소개를 확인하고 있습니다.'}</p>
        <div className="business-tags">{p.tags.map(tag=><span key={tag}>{tag}</span>)}</div>
        <div className="owner-info"><b>소유·지배 구조</b>
          {p.control?<><strong>{p.control.label}</strong><p>{p.control.note}</p><small className="quiet">자료 확인 2026. 12. 29.</small><br/>
            <a href={p.control.source} target="_blank" rel="noopener noreferrer">{p.control.source.includes('gleif.org')?'GLEIF 기록':'지분 근거'} <ArrowUpRight size={14}/></a>
          </>:<p>실질 지배국 미확인 · 기업 정보상 국가만 확인했습니다.</p>}
        </div>
        {records?<Report data={records} ticker={row.ticker} name={p.en}/>:<p role="status">{loaded?'확인 가능한 재무 자료가 없습니다.':'재무 자료를 불러오고 있습니다.'}</p>}
      </div>
    </div>
  </dialog>;
}
