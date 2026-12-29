import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const data=new URL('../../public/data/',import.meta.url);
const map={OperatingRevenue:'revenue',OperatingIncome:'profit',NetInterestIncome:'interest'};
const intervals=['annual','quarterly'];
export function parseSeries(payload) {
  const data={annual:[],quarterly:[]};
  for(const series of payload.timeseries.result??[]){
    const key=series.meta.type[0];
    const period=intervals.find(p=>key.startsWith(p));
    const field=period&&map[key.slice(period.length)];
    if(!field)continue;
    for(const item of series[key]??[]){
      if(!item || item.periodType!==(period==='annual'?'12M':'3M') || !item.currencyCode || !Number.isFinite(item.reportedValue?.raw))continue;
      const date=item.asOfDate;
      if(!date||Date.parse(date)>Date.now())continue;
      let row=data[period].find(r=>r.date===date);
      if(!row){ row={date,currency:item.currencyCode};data[period].push(row); }
      if(row.currency===item.currencyCode)row[field]=item.reportedValue.raw;
    }
  }
  for(const key of intervals)data[key]=data[key].filter(r=>r.revenue!=null||r.profit!=null).sort((a,b)=>a.date.localeCompare(b.date)).slice(key==='annual'?-4:-5);
  return data;
}
async function run(){
  const companies=JSON.parse(await readFile(new URL('industries.json',data)));
  const output=new URL('fundamentals.json',data);
  const old=JSON.parse(await readFile(output,'utf8').catch(()=>'{}'));
  const symbols=[...new Set(companies.flatMap(s=>[...s.cap.rows,...s.sales.rows].map(r=>r.ticker)))];
  const types=intervals.flatMap(p=>Object.keys(map).map(f=>p+f)).join(',');
  let updates=0,errors=0,empty=0;
  for(const ticker of symbols){
    if(old[ticker]&&Date.now()-Date.parse(old[ticker].checked)<86400000*7)continue;
    if(errors>=12||updates>=100) break;
    await new Promise(r=>setTimeout(r,400));
    try{
      const code=encodeURIComponent(ticker);
      const url='https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/'+code+'?symbol='+code+'&type='+types+'&period1=1609459200&period2='+Math.floor(Date.now()/1000);
      const res=await fetch(url,{signal:AbortSignal.timeout(8500)});
      if(res.status===429){console.log('Rate limit, keeping verified data');break;}
      if(!res.ok)throw Error(String(res.status));
      const parsed=parseSeries(await res.json());
      if(!parsed.annual.length&&!parsed.quarterly.length){empty++;continue}
      const prev=old[ticker];
      for(const key of intervals){
        if(!prev?.[key]?.length)continue;
        const last=prev[key].at(-1);
        const next=parsed[key].at(-1);
        if(!next||next.date<last.date||next.revenue==null||next.date===last.date&&last.profit!=null&&next.profit==null)parsed[key]=prev[key];
      }
      if(prev?.source&&parsed.annual===prev.annual)continue;
      old[ticker]={...parsed,checked:new Date().toISOString()};
      if(++updates%40===0){
        console.log('Updated',updates, ticker);
        await writeFile(output,JSON.stringify(old)+'\n');
      }
    }catch(e){errors++;console.warn(ticker,e.message)}
  }
  await writeFile(output,JSON.stringify(old)+'\n');
  console.log({updates,empty,errors,available:Object.keys(old).length});
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await run();
