// Collect only public CNU pages. No portal credentials or student data.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { collectGrants } from './scholarships.mjs';

const base = 'https://plus.cnu.ac.kr/_prog/';
const calendar = base + 'academic_calendar/?site_dvs_cd=kr&menu_dvs_cd=05020101';
const boards = { news: '0701', academic: '0702', scholarships: '0713' };
const boardUrl = code => base + '_board/?code=sub07_' + code + '&menu_dvs_cd=' + code + '&site_dvs_cd=kr';
const clean = s => s.replace(/<[^>]*>/g, '').replace(/&nbsp;/g,' ').replace(/&quot;/g,'"')
  .replace(/&#39;/g,"'").replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();

export function notices(html, code) {
  const rows = [];
  for (const [row] of html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)) {
    const link = row.match(/<a\s+href=['"][^'"]*mode=V[^'"]*?no=(\d+)[^'"]*['"][^>]*>([\s\S]*?)<\/a>/i);
    const date = row.match(/<td class=['"]date[^>]*>\s*(\d{4}-\d\d-\d\d)/)?.[1];
    if (!link || !date) continue;
    const title = clean(link[2]);
    if (title) rows.push({title, date, url:boardUrl(code) + '&mode=V&no=' + link[1]});
  }
  return rows.sort((a,b) => b.date.localeCompare(a.date));
}

export function events(html, year) {
  if (!html.includes('class="year">'+year+'</strong>')) return [];
  const list = new Map();
  const parts = html.split('<div class="calen_box">').slice(1);
  for (const [index, part] of parts.entries()) {
    const month = Number(part.match(/<strong>(\d+)월/)?.[1]);
    if (!month) continue;
    for (const [,period, label] of part.matchAll(/<li>\s*<strong>([^<]+)<\/strong>\s*<span class="list">([\s\S]*?)<\/span>/g)) {
      const dates = [...period.matchAll(/(\d\d)\.(\d\d)/g)].map(match => match[1]+'-'+match[2]);
      if (!dates.length) continue;
      const [from, to = from] = dates;
      const startYear = year - Number((index === 0 && month === 12 && parts.length > 1) || +from.slice(0,2) > month);
      const date = startYear + '-' + from;
      const end = (startYear + Number(to < from)) + '-' + to;
      const title = clean(label);
      list.set(date+end+title, {date,end,title});
    }
  }
  return [...list.values()].sort((a,b)=>a.date.localeCompare(b.date));
}

async function collect() {
  const file = new URL('../../src/data/cnu.json', import.meta.url);
  const data = JSON.parse(await readFile(file,'utf8').catch(()=> '{}'));
  const year = Number(new Date().toLocaleDateString('en-US',{timeZone:'Asia/Seoul',year:'numeric'}));
  async function fetchPage(url) {
    const {stdout} = await promisify(execFile)('curl',['-fsSL','--max-time','16','--retry','1',url]);
    return stdout;
  }
  async function refresh(key, url, parse) {
    try {
      const rows = parse(await fetchPage(url));
      if (!rows.length) throw new Error('empty response');
      const items = key === 'scholarships'
        ? await collectGrants(rows, data[key]?.items ?? [], fetchPage)
        : rows;
      data[key] = {url,items};
      console.log(key, items.length);
    } catch (err) {
      console.warn('CNU',key,'keeping previous data:',err.message);
    }
  }
  await Promise.all([
    ...Object.entries(boards).map(([key, code])=>refresh(key,boardUrl(code),html=>notices(html,code))),
    ...[year-1,year,year+1].map(y=>refresh(String(y),calendar+'&year='+y,html=>events(html,y))),
  ]);
  if (!data.news || !data.academic || !data.scholarships || !data[year]) throw new Error('Missing CNU source');
  await writeFile(file, JSON.stringify(data,null,2)+'\n');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await collect();
