import { useState, useEffect, type ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
export const base = '#/briefing/market';
export const countryPath = (code: string) => base + '/economy/country/' + code;
export function read<T>(name: string) {
  return fetch(import.meta.env.BASE_URL + 'data/' + name + '.json', { cache: 'no-cache' }).then((r) => {
    if (!r.ok) throw Error(name);
    return r.json() as Promise<T>;
  });
}
export function useFile<T>(name: string) {
  const [data, set] = useState<T>();
  const [error, fail] = useState(false);
  useEffect(() => {
    let active = true;
    function load() {
      read<T>(name)
        .then((v) => {
          if (active) {
            set(v);
            fail(false);
          }
        })
        .catch(() => {
          if (active) fail(true);
        });
    }
    load();
    const timer = setInterval(load, 30 * 60 * 1000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [name]);
  return { data, error };
}
export const fmt = (value: number, digits = 2) =>
  value.toLocaleString('ko-KR', { maximumFractionDigits: digits });
export const sign = (v: number) => (v > 0 ? '+' : '');
export const tone = (v: number) => (v > 0 ? 'positive' : v < 0 ? 'negative' : 'flat');
export const external = (url: string, children: ReactNode) => (
  <a href={url} target="_blank" rel="noopener noreferrer" className="ec-source">
    {children}
    <ArrowUpRight size={15} />
  </a>
);
export function Toggle({
  values,
  active,
  set,
}: {
  values: string[];
  active: string;
  set: (s: string) => void;
}) {
  return (
    <div className="ec-toggle">
      {values.map((v) => (
        <button key={v} type="button" aria-pressed={active === v} onClick={() => set(v)}>
          {v}
        </button>
      ))}
    </div>
  );
}
export function Line({
  values,
  tint = '#68acff',
  large = false,
  label,
}: {
  values: number[];
  tint?: string;
  large?: boolean;
  label: string;
}) {
  if (values.length < 2) return null;
  const low = Math.min(...values),
    high = Math.max(...values);
  const w = large ? 470 : 112,
    h = large ? 128 : 32,
    g = large ? 9 : 3;
  const pts = values.map((v, i) => [
    g + (i * (w - g * 2)) / (values.length - 1),
    high > low ? h - g - ((v - low) * (h - g * 2)) / (high - low) : h / 2,
  ]);
  const d = 'M' + pts.map(([x, y]) => x.toFixed(2) + ',' + y.toFixed(2)).join(' L');
  return (
    <svg
      className={'ec-line ' + (large ? 'large' : '')}
      viewBox={'0 0 ' + w + ' ' + h}
      role="img"
      aria-label={label}
    >
      {large &&
        [0.25, 0.5, 0.75].map((p) => (
          <path key={p} d={'M0 ' + h * p + 'H' + w} stroke="#374358" strokeDasharray="4 6" />
        ))}
      <path fill={tint} fillOpacity=".09" d={d + ' V' + h + ' H' + g + ' Z'} />
      <path
        d={d}
        stroke={tint}
        strokeWidth={large ? 3 : 2}
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {large && pts.length < 15 && pts.map(([x, y]) => <circle key={x} cx={x} cy={y} r={4} fill={tint} />)}
      <circle cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r={large ? 5 : 2.5} fill={tint} />
    </svg>
  );
}
export function Bars({
  rows,
  format,
  link,
}: {
  rows: [string, number][];
  format: (n: number) => string;
  link?: (label: string) => string | undefined;
}) {
  const max = Math.max(...rows.map((r) => Math.abs(r[1])), 0.00001);
  return (
    <div className="ec-bars">
      {rows.map(([n, v], i) => {
        const dest = link?.(n);
        const row = (
          <>
            <span>{n}</span>
            <div>
              <i style={{ width: (Math.abs(v) / max) * 100 + '%' }} />
            </div>
            <b>{format(v)}</b>
          </>
        );
        return dest ? (
          <a href={dest} key={n + i}>
            {row}
          </a>
        ) : (
          <div key={n + i}>{row}</div>
        );
      })}
    </div>
  );
}
