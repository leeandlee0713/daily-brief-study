import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const feed = 'https://www.bizinfo.go.kr/sii/siia/selectSIIA200View.do?target=PR';

function plain(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
}

function validDay(day) {
  const timestamp = Date.parse(day);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0,10) === day;
}

// Only accept records with explicit dates. Keep the link origin and path under our control.
export function parseNotices(html, today) {
  const found = new Map();
  for (const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cols = [...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m => m[1]);
    if (cols.length < 7) continue;
    const id = cols[2].match(/[?&]pblancId=(PBLN_\d{10,20})\b/)?.[1];
    const dates = plain(cols[3]).match(/^(\d{4}-\d\d-\d\d)\s*~\s*(\d{4}-\d\d-\d\d)$/);
    if (!id || !dates) continue;
    const [,start,end] = dates;
    if (![start,end].every(validDay) || start > end || end < today) continue;
    const title = plain(cols[2]), agency = plain(cols[4]), field = plain(cols[1]);
    if (title && agency && title.length <= 200) found.set(id,{id,title,agency,field,start,end});
  }
  return [...found.values()].sort((a,b) => a.end.localeCompare(b.end));
}

async function collect() {
  const response = await fetch(feed, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const html = await response.text();
  const date = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0,10);
  const items = parseNotices(html, date);
  if (!items.length) throw new Error('신청 기간을 확인할 수 있는 공고가 없습니다.');
  await writeFile(new URL('../../public/data/career-notices.json',import.meta.url),JSON.stringify({date,items},null,2) + '\n');
  console.log('기업마당',date,items.length,'건');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  collect().catch(error => {
    console.warn('기업마당 갱신 실패. 이전 수집본을 유지합니다.', error.message);
    process.exitCode = 1;
  });
}
