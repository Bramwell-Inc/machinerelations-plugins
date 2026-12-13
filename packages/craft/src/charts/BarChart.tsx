import type { CSSProperties, ReactNode } from 'react';
import { fmt, type FormatOptions } from './scale.js';

export interface BarItem { label: ReactNode; value: number | null; display?: string; href?: string; hl?: boolean; muted?: boolean; key?: string }
export interface BarChartProps extends FormatOptions {
  items: BarItem[];
  /** Scale ceiling. Defaults to the largest value. */
  max?: number;
  title?: ReactNode;
  note?: ReactNode;
  ranked?: boolean;
  /** CSS length for the label column. */
  labelWidth?: string;
  /** Sentence for screen readers. Defaults to "label value" pairs. */
  summary?: string;
  className?: string;
}

/** Ranked horizontal bars. Real text for labels and values; the bar is a width. */
export function BarChart({ items, max, title, note, ranked, labelWidth, summary, unit, digits, compact, className }: BarChartProps) {
  const top = max ?? Math.max(0, ...items.map((i) => i.value ?? 0));
  const style = labelWidth ? ({ '--craft-bars-label': labelWidth } as CSSProperties) : undefined;
  // A linked row stays in the accessibility tree so its link can be reached; its drawn track is what gets hidden.
  const linked = items.some((i) => i.href);
  const sentence = summary ?? items.map((i) => `${typeof i.label === 'string' ? i.label : ''} ${i.display ?? fmt(i.value, { unit, digits, compact })}`.trim()).join('; ');
  return (
    <div className={['craft-chart', className].filter(Boolean).join(' ')} role="figure" aria-label={typeof title === 'string' ? title : undefined}>
      {title ? <div className="craft-chart__title">{title}</div> : null}
      <div className="craft-bars" style={style}>
        {linked ? null : <span className="craft-sr">{sentence}</span>}
        {items.map((it, i) => {
          const w = top > 0 && it.value != null ? Math.max(0, Math.min(100, (it.value / top) * 100)) : 0;
          return (
            <div className="craft-bars__row" key={it.key ?? i} data-hl={it.hl ? '' : undefined} data-muted={it.muted ? '' : undefined} aria-hidden={linked ? undefined : 'true'}>
              <span className="craft-bars__label">{ranked ? <span className="craft-bars__rank" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span> : null}{it.href ? <a href={it.href}>{it.label}</a> : it.label}</span>
              <span className="craft-bars__track" aria-hidden="true"><span className="craft-bars__fill" style={{ '--w': `${Math.round(w * 100) / 100}%` } as CSSProperties} /></span>
              <span className="craft-bars__value">{it.display ?? fmt(it.value, { unit, digits, compact })}</span>
            </div>
          );
        })}
      </div>
      {note ? <div className="craft-chart__note">{note}</div> : null}
    </div>
  );
}
