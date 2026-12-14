import type { CSSProperties } from 'react';

export interface SparklineProps { values: Array<number | null>; area?: boolean; dot?: boolean; width?: string; height?: string; label: string; className?: string }

export function sparkPath(values: Array<number | null>, w = 100, h = 30, pad = 2): { line: string; area: string; end: { x: number; y: number } | null } {
  const pts = values.map((v, i) => [i, v] as const).filter((p): p is readonly [number, number] => p[1] != null && Number.isFinite(p[1]));
  if (pts.length < 2) return { line: '', area: '', end: null };
  const ys = pts.map((p) => p[1]);
  const lo = Math.min(...ys); const hi = Math.max(...ys);
  const n = values.length - 1 || 1;
  const x = (i: number) => (i / n) * w;
  const y = (v: number) => (hi === lo ? h / 2 : pad + (1 - (v - lo) / (hi - lo)) * (h - pad * 2));
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(2)},${y(p[1]).toFixed(2)}`).join(' ');
  const first = pts[0]; const last = pts[pts.length - 1];
  const area = `${line} L${x(last[0]).toFixed(2)},${h} L${x(first[0]).toFixed(2)},${h} Z`;
  return { line, area, end: { x: x(last[0]), y: y(last[1]) } };
}

/** A text-height trend line. `label` is the sentence a reader hears. */
export function Sparkline({ values, area = true, dot = true, width, height, label, className }: SparklineProps) {
  const { line, area: areaPath, end } = sparkPath(values);
  const style = { ...(width ? { '--craft-spark-w': width } : {}), ...(height ? { '--craft-spark-h': height } : {}) } as CSSProperties;
  return (
    <svg className={['craft-spark', className].filter(Boolean).join(' ')} viewBox="-2 -2 104 34" preserveAspectRatio="none" role="img" aria-label={label} style={style}>
      {area && areaPath ? <path className="craft-spark__area" d={areaPath} /> : null}
      {line ? <path className="craft-spark__line" d={line} /> : null}
      {dot && end ? <circle className="craft-spark__dot" cx={end.x} cy={end.y} r="1.6" vectorEffect="non-scaling-stroke" /> : null}
    </svg>
  );
}
