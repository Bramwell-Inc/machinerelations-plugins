import type { CSSProperties, ReactNode } from 'react';
import { clamp01, fmt, type FormatOptions } from './scale.js';

export interface HeatRow { label: ReactNode; values: Array<number | null>; href?: string; key?: string }
export interface HeatmapProps extends FormatOptions {
  columns: string[];
  rows: HeatRow[];
  max?: number;
  min?: number;
  title?: ReactNode;
  note?: ReactNode;
  /** Normalised value above which the cell text turns light. */
  strongAbove?: number;
  summary?: string;
  className?: string;
}

/** A grid of values coloured by magnitude. Every cell keeps its number. */
export function Heatmap({ columns, rows, max, min = 0, title, note, strongAbove = 0.55, summary, unit, digits, compact, className }: HeatmapProps) {
  const all = rows.flatMap((r) => r.values).filter((v): v is number => v != null && Number.isFinite(v));
  const top = max ?? Math.max(...all, min + 1);
  const style = { '--craft-heat-cols': columns.length } as CSSProperties;
  // Linked rows stay reachable: the grid is exposed and only its drawn cells and column heads are hidden.
  const linked = rows.some((r) => r.href);
  const sentence = summary ?? rows.map((r) => `${typeof r.label === 'string' ? r.label : ''}: ${r.values.map((v, i) => `${columns[i]} ${fmt(v, { unit, digits, compact })}`).join(', ')}`).join('. ');
  return (
    <div className={['craft-chart', className].filter(Boolean).join(' ')} role="figure" aria-label={typeof title === 'string' ? title : undefined}>
      {title ? <div className="craft-chart__title">{title}</div> : null}
      <span className="craft-sr">{sentence}</span>
      <div className="craft-heat" style={style} aria-hidden={linked ? undefined : 'true'}>
        <span className="craft-heat__corner" aria-hidden="true" />
        {columns.map((c) => <span className="craft-heat__col" key={c} title={c} aria-hidden="true">{c}</span>)}
        {rows.map((r, ri) => (
          <RowCells key={r.key ?? ri} row={r} min={min} top={top} strongAbove={strongAbove} unit={unit} digits={digits} compact={compact} hideCells={linked} />
        ))}
      </div>
      {note ? <div className="craft-chart__note">{note}</div> : null}
    </div>
  );
}

function RowCells({ row, min, top, strongAbove, unit, digits, compact, hideCells }: { row: HeatRow; min: number; top: number; strongAbove: number; hideCells?: boolean } & FormatOptions) {
  const hid = hideCells ? 'true' : undefined;
  return (
    <>
      <span className="craft-heat__row">{row.href ? <a href={row.href}>{row.label}</a> : row.label}</span>
      {row.values.map((v, i) => {
        if (v == null) return <span className="craft-heat__cell" data-empty="" key={i} aria-hidden={hid}>—</span>;
        const t = clamp01((v - min) / (top - min || 1));
        return <span className="craft-heat__cell" key={i} style={{ '--v': t.toFixed(3) } as CSSProperties} data-strong={t >= strongAbove ? '' : undefined} aria-hidden={hid}>{fmt(v, { unit, digits, compact })}</span>;
      })}
    </>
  );
}
