import { createContext, useContext, useState, type ReactNode } from 'react';
import { ArrowUpRight, ChevronRight, Bookmark, Check, CalendarDays } from 'lucide-react';
import { agenda, diverse, keyOf, tag, uri, type Story, type Feed, type Roll, label, byCount } from './model';

export const Context = createContext<{
  feed: Feed;
  roll: Roll;
  day: string;
  path: string;
  saved: Saved[];
  save: (item: Saved) => void;
}>(null!);
export type Saved = { path: string; name: string; story?: Story };
export const useDesk = () => useContext(Context);
export const Link = ({ to, children, cls = '' }: { to: string; children: ReactNode; cls?: string }) => (
  <a className={cls} href={uri(to)}>
    {children}
  </a>
);
export const Source = ({ url, children }: { url: string; children: ReactNode }) => (
  <a href={url} target="_blank" rel="noreferrer" className="po-source">
    {children}
    <ArrowUpRight size={14} />
  </a>
);
export const Jump = ({ to, name }: { to: string; name?: string }) => (
  <Link cls="po-jump" to={to}>
    {name || label(to)}
    <ChevronRight size={15} />
  </Link>
);
export const Links = ({ paths }: { paths: string[] }) => (
  <div className="po-links">
    {paths.map((to) => (
      <Jump key={to} to={to} />
    ))}
  </div>
);
export const Title = ({ children, hint }: { children: ReactNode; hint?: string }) => (
  <div className="po-heading">
    <h2>{children}</h2>
    {hint && <small>{hint}</small>}
  </div>
);
export function Save({ name, story, target }: { name: string; story?: Story; target?: string }) {
  const { path: current, saved, save } = useDesk();
  const path = target || current;
  const on = saved.some((x) => x.path === path);
  return (
    <button className="po-save" aria-pressed={on} onClick={() => save({ path, name, story })}>
      {on ? <Check size={17} /> : <Bookmark size={17} />}
      {on ? '저장됨' : '저장'}
    </button>
  );
}
export function Toggle({
  items,
  active,
  pick,
}: {
  items: string[];
  active: string;
  pick: (v: string) => void;
}) {
  return (
    <div className="po-toggle">
      {items.map((n) => (
        <button key={n} aria-pressed={n === active} onClick={() => pick(n)}>
          {n}
        </button>
      ))}
    </div>
  );
}
export function Bars({
  values,
  unit = '',
  to,
  accent = 0,
}: {
  values: [string, number][];
  unit?: string;
  to?: (s: string) => string;
  accent?: number;
}) {
  const max = Math.max(1, ...values.map((x) => x[1]));
  return (
    <div className="po-bars">
      {values.map(([name, value], i) => {
        const row = (
          <>
            <span>{name}</span>
            <div>
              <i className={i === accent ? 'pop' : ''} style={{ width: (100 * value) / max + '%' }} />
            </div>
            <b>
              {value.toLocaleString('ko-KR')}
              {unit}
            </b>
          </>
        );
        return to ? (
          <Link key={name} to={to(name)} cls="po-bar">
            {row}
          </Link>
        ) : (
          <div key={name} className="po-bar">
            {row}
          </div>
        );
      })}
    </div>
  );
}
export function Stories({
  items,
  limit = 6,
  ranked = false,
}: {
  items: Story[];
  limit?: number;
  ranked?: boolean;
}) {
  const [more, set] = useState(false);
  const list = ranked ? items : diverse(items, limit + 10);
  if (!list.length) return <p className="po-muted">최근 수집한 기사 중 이 주제에 해당하는 보도가 없어요.</p>;
  return (
    <>
      <ol className={'po-news' + (ranked ? ' ranked' : '')}>
        {list.slice(0, more ? undefined : limit).map((s, i) => (
          <li key={s.url}>
            <Link to={'story/' + keyOf(s)}>
              {ranked && <b>{i + 1}</b>}
              <div>
                <strong>{s.title}</strong>
                <small>
                  <em>{tag(s)}</em> · {s.source} · {s.at.slice(5, 16).replace('T', ' ').replace('-', '.')}
                </small>
              </div>
              <ChevronRight size={16} />
            </Link>
          </li>
        ))}
      </ol>
      {list.length > limit && (
        <button className="po-more" onClick={() => set(!more)}>
          {more ? '접기' : '기사 더 보기'}
        </button>
      )}
    </>
  );
}
export function Calendar({ compact = false, only = '' }: { compact?: boolean; only?: string }) {
  const { feed, day } = useDesk();
  const all = agenda(feed).filter((s) => !only || s.kind === only);
  const future = all.filter((s) => s.date >= day);
  const list = future.slice(0, compact ? 3 : 16);
  const today = list.filter((s) => s.date === day);
  return (
    <div className="po-calendar">
      {compact && (
        <Title hint={today.length ? '오늘 ' + today.length + '건' : '예정 일정'}>
          <CalendarDays size={19} /> 주요 일정
        </Title>
      )}
      {!today.length && (
        <p className="po-caption">
          오늘 확인된 {only} 일정이 없어요.{!future.length ? ' 공식 일정을 확인하세요.' : ''}
        </p>
      )}
      {list.map((s) => (
        <a key={s.url + s.title} href={s.url} target="_blank" rel="noreferrer">
          <time dateTime={s.date}>{s.date.slice(compact ? 5 : 0).replaceAll('-', '.')}</time>
          <strong>{s.title}</strong>
          <ArrowUpRight size={15} />
        </a>
      ))}
      {!compact && (
        <div className="po-links">
          <Source url="https://www.president.go.kr/schedule">청와대 공개일정</Source>
          <Source url="https://www.electionguide.org/elections/">IFES · 선거 일정</Source>
          <Source url="https://www.mofa.go.kr/">외교부</Source>
        </div>
      )}
    </div>
  );
}
export function Counts({ items }: { items: Story[] }) {
  const values = byCount(items.map(tag)).slice(0, 6);
  return (
    <>
      <Title hint="수집 기사 기준">가장 많이 다룬 의제</Title>
      <Bars values={values} unit="건" />
      <p className="po-caption">
        기사 제목의 첫 일치 주제별로 집계했습니다. 같은 사건을 다룬 서로 다른 보도도 각각 포함합니다.
      </p>
    </>
  );
}
export function Network({ center, items }: { center: string; items: [string, string, string][] }) {
  const nodes = items.slice(0, 6);
  return (
    <div className="po-network">
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
        {nodes.map(([name], i) => (
          <line
            key={name}
            x1="50"
            y1="50"
            x2={i % 2 ? 82 : 18}
            y2={nodes.length <= 2 ? 50 : 12 + (Math.floor(i / 2) * 76) / (Math.ceil(nodes.length / 2) - 1)}
          />
        ))}
      </svg>
      <b>{center}</b>
      {nodes.map(([name, role, to], i) => (
        <a
          href={uri(to)}
          key={name}
          style={{
            left: (i % 2 ? 82 : 18) + '%',
            top:
              (nodes.length <= 2 ? 50 : 12 + (Math.floor(i / 2) * 76) / (Math.ceil(nodes.length / 2) - 1)) +
              '%',
          }}
        >
          <strong>{name}</strong>
          <small>{role}</small>
        </a>
      ))}
    </div>
  );
}
export function Timeline({ steps }: { steps: string[] }) {
  return (
    <ol className="po-line">
      {steps.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ol>
  );
}
