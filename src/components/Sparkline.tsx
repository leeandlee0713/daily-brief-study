interface SparklineProps {
  series: [number, number][];
  tone: 'up' | 'down' | 'flat';
  width?: number;
  height?: number;
}

export function Sparkline({ series, tone, width = 76, height = 24 }: SparklineProps) {
  if (!series || series.length < 2) {
    return <span className="inline-block" style={{ width, height }} aria-hidden="true" />;
  }

  const values = series.map((p) => p[1]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const pad = 2;

  const points = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (width - pad * 2);
    const y = height - pad - ((v - min) / range) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const last = points[points.length - 1].split(',');
  const stroke =
    tone === 'up' ? 'var(--up)' : tone === 'down' ? 'var(--down)' : 'var(--flat)';

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points.join(' ')}
      />
      <circle cx={last[0]} cy={last[1]} r="2.2" fill={stroke} />
    </svg>
  );
}
