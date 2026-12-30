import { useEffect, useState } from 'react';
import { ArrowUpRight, ChevronDown, Megaphone } from 'lucide-react';
import { resolveAssetUrl } from '../lib/dataLoader';

const portal = 'https://www.bizinfo.go.kr/sii/siia/selectSIIA200View.do?target=PR';
interface Notice { id: string; title: string; agency: string; field: string; start: string; end: string }
interface NoticeFeed { date: string; items: Notice[] }
const kstDate = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0,10);

export function CareerNotices() {
  const [feed, setFeed] = useState<NoticeFeed | null>();
  const [today, setToday] = useState(kstDate);
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setInterval(() => setToday(kstDate()), 60000);
    fetch(resolveAssetUrl('data/career-notices.json'), { signal: controller.signal, cache: 'no-cache' })
      .then(res => res.ok ? res.json() : null)
      .then(data => setFeed(Array.isArray(data?.items) ? data : null))
      .catch(() => { if (!controller.signal.aborted) setFeed(null); });
    return () => { controller.abort(); clearInterval(timer); };
  }, []);
  const age = feed ? Date.parse(today) - Date.parse(feed.date) : Infinity;
  const items = feed && age >= 0 && age < 7 * 86400000
    ? feed.items.filter(row => row.end >= today).slice(0,6) : [];
  if (feed === undefined) return <div className="cr-notices" role="status">지원사업 공고 확인 중</div>;
  if (!items.length) return <a className="cr-notices cr-direct" href={portal} target="_blank" rel="noopener noreferrer">
    기업마당에서 최신 지원사업 공고 확인 <ArrowUpRight size={16} />
  </a>;
  return <details className="cr-notices">
    <summary><Megaphone size={18} aria-hidden />기업마당 지원사업 공고 <b>{items.length}</b>
      <span>{feed!.date.replaceAll('-', '. ')} 수집</span><ChevronDown size={17} />
    </summary>
    <ul>{items.map(row => <li key={row.id}>
      <a target="_blank" rel="noopener noreferrer"
        href={'https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=' + encodeURIComponent(row.id)}>
        <span><strong>{row.title}</strong><small>{row.agency} · {row.field}</small></span>
        <time dateTime={row.end}>{row.start > today ? '접수 예정 · ' : ''}{row.start} ~ {row.end}</time>
        <ArrowUpRight size={16} />
      </a>
    </li>)}</ul>
    <div><span>신청 기간이 명시된 공고 중 일부예요. 접수 여부와 마감 시각은 원문에서 확인하세요.</span>
      <a href={portal} target="_blank" rel="noopener noreferrer">전체 공고 <ArrowUpRight size={14} /></a></div>
  </details>;
}
