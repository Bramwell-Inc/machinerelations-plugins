'use client';
import { Fragment, useState, type CSSProperties, type ReactNode } from 'react';
import { clamp01, fmt, type FormatOptions } from '../charts/scale.js';
import type { HeatRow } from '../charts/Heatmap.js';

export interface HeatCellDetail {
  /** Short headline shown in the inspection card. */
  title?: string;
  /** Observed evidence sentence or context. */
  summary?: string;
  /** Optional metadata (e.g. "42 of 120 answers · Dec 2026"). */
  meta?: string;
  /** Optional deep link for this cell. */
  href?: string;
  ctaLabel?: string;
}

export interface InteractiveHeatRow extends HeatRow {
  /** Optional plain-text name used in screen-reader labels and the inspection panel. */
  plainLabel?: string;
  /** Optional per-column evidence payload. */
  details?: Array<HeatCellDetail | null>;
}

export interface InteractiveHeatmapProps extends FormatOptions {
  columns: string[];
  rows: InteractiveHeatRow[];
  max?: number;
  min?: number;
  title?: ReactNode;
  note?: ReactNode;
  strongAbove?: number;
  summary?: string;
  className?: string;
  /** Prompt shown in the inspection bar when no cell is pinned/hovered. */
  emptyPrompt?: string;
}

export function InteractiveHeatmap({
  columns,
  rows,
  max,
  min = 0,
  title,
  note,
  strongAbove = 0.55,
  summary,
  unit,
  digits,
  compact,
  className,
  emptyPrompt = 'Hover or select any cell to inspect observed evidence.',
}: InteractiveHeatmapProps) {
  const all = rows.flatMap((r) => r.values).filter((v): v is number => v != null && Number.isFinite(v));
  const top = max ?? Math.max(...all, min + 1);
  const style = { '--craft-heat-cols': columns.length } as CSSProperties;

  // Pick strongest non-null cell as initial default inspection so the panel is immediately informative
  const initialCell = (() => {
    let best: { ri: number; ci: number; v: number } | null = null;
    for (let ri = 0; ri < rows.length; ri++) {
      for (let ci = 0; ci < columns.length; ci++) {
        const v = rows[ri].values[ci];
        if (v != null && Number.isFinite(v) && (!best || v > best.v)) {
          best = { ri, ci, v };
        }
      }
    }
    return best ? { ri: best.ri, ci: best.ci } : null;
  })();

  const [hovered, setHovered] = useState<{ ri: number; ci: number } | null>(null);
  const [pinned, setPinned] = useState<{ ri: number; ci: number } | null>(null);

  const active = hovered ?? pinned ?? initialCell;
  const activeIsPinned = Boolean(pinned && active && active.ri === pinned.ri && active.ci === pinned.ci);
  const activeRow = active ? rows[active.ri] : null;
  const activeCol = active ? columns[active.ci] : null;
  const activeVal = active && activeRow ? activeRow.values[active.ci] : null;
  const activeDetail = active && activeRow?.details ? activeRow.details[active.ci] : null;
  const activeRowName = activeRow ? (activeRow.plainLabel ?? (typeof activeRow.label === 'string' ? activeRow.label : '')) : '';

  const sentence =
    summary ??
    rows
      .map(
        (r) =>
          `${r.plainLabel ?? (typeof r.label === 'string' ? r.label : '')}: ${r.values
            .map((v, i) => `${columns[i]} ${fmt(v, { unit, digits, compact })}`)
            .join(', ')}`,
      )
      .join('. ');

  return (
    <div
      className={['craft-chart', 'craft-iheat', className].filter(Boolean).join(' ')}
      role="figure"
      aria-label={typeof title === 'string' ? title : undefined}
    >
      {title ? <div className="craft-chart__title">{title}</div> : null}
      <span className="craft-sr">{sentence}</span>

      <div className="craft-heat craft-iheat__grid" style={style}>
        <span className="craft-heat__corner" aria-hidden="true" />
        {columns.map((c, ci) => (
          <span
            className="craft-heat__col"
            key={c}
            title={c}
            data-active={active?.ci === ci ? '' : undefined}
          >
            {c}
          </span>
        ))}
        {rows.map((r, ri) => {
          const rowName = r.plainLabel ?? (typeof r.label === 'string' ? r.label : `Row ${ri + 1}`);
          return (
            <Fragment key={r.key ?? ri}>
              <span className="craft-heat__row" data-active={active?.ri === ri ? '' : undefined}>
                {r.href ? <a href={r.href}>{r.label}</a> : r.label}
              </span>
              {r.values.map((v, ci) => {
                const isPinned = pinned?.ri === ri && pinned?.ci === ci;
                const isActive = active?.ri === ri && active?.ci === ci;
                const formatted = fmt(v, { unit, digits, compact });
                const t = v == null ? 0 : clamp01((v - min) / (top - min || 1));
                return (
                  <button
                    key={ci}
                    type="button"
                    className="craft-heat__cell craft-iheat__cell"
                    style={v == null ? undefined : ({ '--v': t.toFixed(3) } as CSSProperties)}
                    data-empty={v == null ? '' : undefined}
                    data-strong={v != null && t >= strongAbove ? '' : undefined}
                    data-active={isActive ? '' : undefined}
                    data-pinned={isPinned ? '' : undefined}
                    aria-pressed={isPinned}
                    aria-label={`${rowName}, ${columns[ci]}: ${formatted}`}
                    onMouseEnter={() => setHovered({ ri, ci })}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={() => setHovered({ ri, ci })}
                    onBlur={() => setHovered(null)}
                    onClick={() =>
                      setPinned((prev) => (prev && prev.ri === ri && prev.ci === ci ? null : { ri, ci }))
                    }
                  >
                    {formatted}
                  </button>
                );
              })}
            </Fragment>
          );
        })}
      </div>

      <div className="craft-iheat__inspector" aria-live="polite">
        {activeRow && activeCol ? (
          <>
            <div className="craft-iheat__inspector-head">
              <div className="craft-iheat__inspector-title">
                <strong>{activeDetail?.title ?? activeRowName}</strong>
                <span className="craft-iheat__sep" aria-hidden="true">·</span>
                <span className="craft-iheat__col-badge">{activeCol}</span>
                {activeIsPinned ? <span className="craft-iheat__pin-tag">Pinned</span> : null}
              </div>
              <div className="craft-iheat__inspector-val">{fmt(activeVal, { unit, digits, compact })}</div>
            </div>
            {activeDetail?.summary ? (
              <p className="craft-iheat__inspector-summary">{activeDetail.summary}</p>
            ) : null}
            <div className="craft-iheat__inspector-foot">
              {activeDetail?.meta ? <span className="craft-iheat__inspector-meta">{activeDetail.meta}</span> : <span className="craft-iheat__inspector-meta">{emptyPrompt}</span>}
              {activeDetail?.href ?? activeRow.href ? (
                <a className="craft-iheat__inspector-link" href={activeDetail?.href ?? activeRow.href}>
                  {activeDetail?.ctaLabel ?? 'Inspect full profile →'}
                </a>
              ) : null}
            </div>
          </>
        ) : (
          <p className="craft-iheat__inspector-meta">{emptyPrompt}</p>
        )}
      </div>

      {note ? <div className="craft-chart__note">{note}</div> : null}
    </div>
  );
}
