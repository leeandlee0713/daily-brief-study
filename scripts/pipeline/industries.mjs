import {readFile, writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {parse} from 'csv-parse/sync';

export const industries = [
  ['world','전체',''],
  ['chip','반도체','semiconductors/largest-semiconductor-companies'],
  ['code','소프트웨어','software/largest-software-companies'],
  ['car','자동차','automakers/largest-automakers'],
  ['bank','은행','banks/largest-banks'],
  ['pill','제약','pharmaceuticals/largest-pharmaceutical-companies'],
  ['energy','석유·가스','oil-gas/largest-oil-and-gas-companies'],
  ['power','전력','electricity/largest-electricity-companies'],
  ['retail','유통','retail/largest-retail-companies'],
  ['food','식품','food/largest-food-companies'],
  ['radio','통신','telecommunication/largest-telecommunication-companies'],
  ['building','건설','construction/largest-construction-companies'],
  ['plane','항공','airlines/largest-airlines'],
];

export function top50(raw,metric) {
  const data=parse(raw,{to:50,columns:true,bom:true,skip_empty_lines:true,trim:true});
  const rows=data.slice(0,50).map(row=>({
    name:row.Name?.trim(),ticker:row.Symbol?.trim(),country:row.country?.trim(),
    value:Number(row[metric==='cap'?'marketcap':metric==='assets'?'total_assets':'revenue_ttm'])
  }));
  if(rows.length!==50 || new Set(rows.map(r=>r.ticker)).size!==50 ||
      rows.some((r,i)=>!r.ticker||!r.name||!r.country||!(r.value>0)||!Number.isFinite(r.value)
      ||Number(data[i].Rank)!==i+1||(i>0&&r.value>rows[i-1].value))) throw Error('Invalid top 50: '+metric);
  return rows;
}

const base='https://companiesmarketcap.com/';
async function panel(path,metric) {
  const url=base+(metric==='assets'?'banks/top-banks-by-total-assets/':path ? path+'-by-'+(metric==='cap'?'market-cap':'revenue')+'/' :
    metric==='cap'?'':'largest-companies-by-revenue/');
  const res=await fetch(url+'?download=csv',{signal:AbortSignal.timeout(15000)});
  if(!res.ok) throw Error(res.status+' '+url);
  const rows=top50(await res.text(),metric);
  return {url,rows};
}
async function run(){
  const file=new URL('../../public/data/industries.json',import.meta.url);
  const old=JSON.parse(await readFile(file,'utf8').catch(()=> '[]'));
  const out=[];
  for(const [id,name,path] of industries){
    try {
      const cap=await panel(path,'cap');
      const sales=await panel(path,id==='bank'?'assets':'sales');
      console.log(id,cap.rows[0].name,sales.rows[0].name);
      out.push({id,name,comparison:id==='bank'?'assets':'sales',asOf:new Date().toISOString(),cap,sales});
    } catch(e) {
      console.warn(id,e.message);
      const prior=old.find(s=>s.id===id);
      if(prior) out.push(prior);
    }
  }
  if(out.length) await writeFile(file,JSON.stringify(out)+'\n');
  if(out.length!==industries.length) throw Error('Missing sectors: '+out.length);
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) await run();
