import { useEffect, useState } from 'react';
import type { BriefingBundle } from '../types/app';
import Countries from './Countries';
import Markets from './Markets';
import { base } from './shared';
import './economy.css';
function current() {
  return location.hash.split('?')[0].split('/').slice(3).join('/');
}
export default function Economy({ bundle }: { bundle: BriefingBundle }) {
  const [route, set] = useState(current);
  const [tab, part, id] = route.split('/');
  const stats = tab === 'economy';
  useEffect(() => {
    function go() {
      set(current());
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', go);
    return () => window.removeEventListener('hashchange', go);
  }, []);
  useEffect(() => {
    document.title = stats ? '경제 · 국가별 경제동향' : '경제동향 · 시장/시세';
  }, [stats]);
  return (
    <div className="economy">
      <header>
        <h1>경제동향</h1>
        <nav aria-label="경제동향 메뉴">
          <a href={base} aria-current={!stats ? 'page' : undefined}>
            시장/시세
          </a>
          <a href={base + '/economy'} aria-current={stats ? 'page' : undefined}>
            경제
          </a>
        </nav>
      </header>
      {stats ? (
        <Countries code={part === 'country' ? id || 'KOR' : undefined} />
      ) : (
        <Markets bundle={bundle} path={part} />
      )}
    </div>
  );
}
