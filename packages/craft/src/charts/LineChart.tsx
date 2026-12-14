import type { CSSProperties, ReactNode } from 'react';
import { fmt, logTransform, niceLogTicks, niceTicks, type FormatOptions } from './scale.js';

export interface Series {
  name: string;
  values: Array<number | null>;
  className?: string;
  /** Optional CSS color override for this series stroke/area/dot. */
  color?: string;
}
export interface LineChartProps extends FormatOptions {
  series: Series[];
  /** One label per point. Up to six are shown, spread; the first and last always. */
  labels: string[];
  title?: ReactNode;
  note?: ReactNode;
  height?: string;
  area?: boolean;
  /** Force the y floor (e.g. 0). */
  yMin?: number;
  yMax?: number;
  ticks?: number;
  /** Linear (default) or log10(v + 1) scale. */
  scale?: 'linear' | 'log';
  summary?: string;
  className?: string;
}

const W = 1000;
const H = 400;
const PAD_X = 12;
const PAD_Y = 10;

export function LineChart({
  series,
  labels,
  title,
  note,
  height,
  area = true,
  yMin,
  yMax,
  ticks = 4,
  scale = 'linear',
  summary,
  unit,
  digits,
  compact,
  className,
}: LineChartProps) {
  const all = series.flatMap((s) => s.values).filter((v): v is number => v != null && Number.isFinite(v));
  const lo = scale === 'log' ? 0 : (yMin ?? Math.min(0, ...all));
  const hi = yMax ?? Math.max(...all, lo + 1);
  const tk = scale === 'log' ? niceLogTicks(hi, Math.max(4, ticks + 2)) : niceTicks(lo, hi, ticks);
  const y0 = tk[0];
  const y1 = tk[tk.length - 1] || y0 + 1;
  const n = Math.max(1, labels.length - 1);
  const x = (i: number) => (i / n) * W;
  const y = (v: number) => {
    if (scale === 'log') {
      const ly0 = logTransform(y0);
      const ly1 = logTransform(y1) || 1;
      return H - ((logTransform(v) - ly0) / (ly1 - ly0)) * H;
    }
    return H - ((v - y0) / (y1 - y0)) * H;
  };
  const path = (vals: Array<number | null>) =>
    vals
      .map((v, i) => (v == null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`))
      .reduce<string>((acc, p, i, arr) => (p == null ? acc : acc + (i === 0 || arr[i - 1] == null ? ` M${p}` : ` L${p}`)), '')
      .trim();
  const show =
    labels.length <= 6
      ? labels.map((l, i) => [i, l] as const)
      : [0, 1, 2, 3, 4, 5].map((k) => Math.round((k * (labels.length - 1)) / 5)).map((i) => [i, labels[i]] as const);
  const style = height ? ({ '--craft-line-h': height } as CSSProperties) : undefined;
  const sentence =
    summary ??
    series.map((s) => `${s.name}: ${s.values.filter((v) => v != null).map((v) => fmt(v, { unit, digits, compact })).join(', ')}`).join('. ');
  return (
    <div className={['craft-chart', className].filter(Boolean).join(' ')} role="figure" aria-label={typeof title === 'string' ? title : undefined}>
      {title ? <div className="craft-chart__title">{title}</div> : null}
      <span className="craft-sr">{sentence}</span>
      <div className="craft-line" aria-hidden="true" style={style}>
        <div className="craft-line__y">
          {[...tk].reverse().map((t) => (
            <span key={t}>{fmt(t, { unit, digits, compact })}</span>
          ))}
        </div>
        <svg className="craft-line__plot" viewBox={`${-PAD_X} ${-PAD_Y} ${W + PAD_X * 2} ${H + PAD_Y * 2}`} preserveAspectRatio="none">
          {tk.map((t) => (
            <line key={t} className="craft-line__grid" x1="0" x2={W} y1={y(t)} y2={y(t)} />
          ))}
          {series.map((s, si) => {
            const d = path(s.values);
            const firstIdx = s.values.findIndex((v) => v != null);
            const lastIdx = s.values.map((v, i) => (v == null ? -1 : i)).reduce((a, b) => Math.max(a, b), -1);
            const cls = s.className ?? `craft-series-${(si % 6) + 1}`;
            const gStyle = s.color ? ({ '--craft-series': s.color } as CSSProperties) : undefined;
            return (
              <g key={s.name} className={cls} style={gStyle}>
                {area && si === 0 && d && firstIdx >= 0 && lastIdx >= 0 ? (
                  <path className="craft-line__area" d={`${d} L${x(lastIdx).toFixed(1)},${H} L${x(firstIdx).toFixed(1)},${H} Z`} />
                ) : null}
                {d ? <path className="craft-line__path" d={d} /> : null}
                {lastIdx >= 0 ? <circle className="craft-line__end" cx={x(lastIdx)} cy={y(s.values[lastIdx] as number)} r="5" /> : null}
              </g>
            );
          })}
        </svg>
        <div className="craft-line__x">
          {show.map(([i, l]) => (
            <span key={i}>{l}</span>
          ))}
        </div>
        {series.length > 1 ? (
          <div className="craft-line__legend">
            {series.map((s, si) => (
              <span
                key={s.name}
                className={s.className ?? `craft-series-${(si % 6) + 1}`}
                style={s.color ? ({ '--craft-series': s.color } as CSSProperties) : undefined}
              >
                <span className="craft-line__swatch" />
                {s.name}
              </span>
            ))}
          </div>
        ) : null}
      </div>
      {note ? <div className="craft-chart__note">{note}</div> : null}
    </div>
  );
}
