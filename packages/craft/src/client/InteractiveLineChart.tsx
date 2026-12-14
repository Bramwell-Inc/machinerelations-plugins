'use client';
import { useCallback, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { fmt, logTransform, niceLogTicks, niceTicks, type FormatOptions } from '../charts/scale.js';
import type { Series } from '../charts/LineChart.js';

export interface InteractiveSeries extends Series, FormatOptions {
  /** Optional description displayed in tooltip or legend title. */
  description?: string;
}

export interface ChartTab {
  id: string;
  label: string;
  series: InteractiveSeries[];
  unit?: string;
  digits?: number;
  compact?: boolean;
  area?: boolean;
  yMin?: number;
  yMax?: number;
  defaultScale?: 'linear' | 'log';
  allowScaleToggle?: boolean;
  note?: ReactNode;
}

export interface InteractiveLineChartProps extends FormatOptions {
  series?: InteractiveSeries[];
  /** Optional multi-metric tab switcher (each tab provides its own series & formatting). */
  tabs?: ChartTab[];
  defaultTabId?: string;
  /** One label per x-axis point. */
  labels: string[];
  title?: ReactNode;
  subtitle?: ReactNode;
  note?: ReactNode;
  height?: string;
  area?: boolean;
  yMin?: number;
  yMax?: number;
  ticks?: number;
  defaultScale?: 'linear' | 'log';
  /** Show a Log / Linear segmented switch in the chart header. */
  allowScaleToggle?: boolean;
  /** Allow clicking series legend chips to isolate/toggle series (defaults true when >1 series). */
  interactiveLegend?: boolean;
  /** Optional externally synchronized active index (e.g. linked range scrubber). */
  activeIndex?: number | null;
  /** Called when pointer hover or keyboard stepping changes the inspected point. */
  onActiveIndexChange?: (index: number | null) => void;
  /** Called whenever the set of hidden series names changes via legend toggles. */
  onHiddenChange?: (hiddenNames: string[]) => void;
  /** Hide the built-in readout strip when an external synchronized readout is rendered below/above. */
  hideReadout?: boolean;
  /** Format readout & tooltip values compactly (defaults to `compact`; set false to abbreviate Y-axis ticks only). */
  compactReadout?: boolean;
  summary?: string;
  className?: string;
}

const W = 1000;
const H = 400;
const PAD_X = 14;
const PAD_Y = 14;

export function InteractiveLineChart({
  series: propSeries,
  tabs,
  defaultTabId,
  labels,
  title,
  subtitle,
  note: propNote,
  height,
  area: propArea = true,
  yMin: propYMin,
  yMax: propYMax,
  ticks = 4,
  defaultScale: propDefaultScale = 'linear',
  allowScaleToggle: propAllowScaleToggle = false,
  interactiveLegend,
  activeIndex,
  onActiveIndexChange,
  onHiddenChange,
  hideReadout = false,
  compactReadout,
  summary,
  unit: propUnit,
  digits: propDigits,
  compact: propCompact,
  className,
}: InteractiveLineChartProps) {
  const [tabId, setTabId] = useState<string>(() => defaultTabId ?? tabs?.[0]?.id ?? '');
  const activeTab = useMemo(() => (tabs?.length ? tabs.find((t) => t.id === tabId) ?? tabs[0] : undefined), [tabs, tabId]);

  const activeSeries = activeTab?.series ?? propSeries ?? [];
  const unit = activeTab?.unit ?? propUnit;
  const digits = activeTab?.digits ?? propDigits;
  const compact = activeTab?.compact ?? propCompact;
  const area = activeTab?.area ?? propArea;
  const yMin = activeTab?.yMin ?? propYMin;
  const yMax = activeTab?.yMax ?? propYMax;
  const allowScaleToggle = activeTab?.allowScaleToggle ?? propAllowScaleToggle;
  const note = activeTab?.note ?? propNote;

  const [scaleMap, setScaleMap] = useState<Record<string, 'linear' | 'log'>>({});
  const scaleKey = activeTab?.id ?? '__default';
  const scale: 'linear' | 'log' = scaleMap[scaleKey] ?? activeTab?.defaultScale ?? propDefaultScale;
  const setScale = (next: 'linear' | 'log') => setScaleMap((prev) => ({ ...prev, [scaleKey]: next }));

  const [hiddenMap, setHiddenMap] = useState<Record<string, string[]>>({});
  const hidden = hiddenMap[scaleKey] ?? [];

  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const plotRef = useRef<HTMLDivElement | null>(null);

  const visibleSeries = useMemo(() => {
    const vis = activeSeries.filter((s) => !hidden.includes(s.name));
    return vis.length > 0 ? vis : activeSeries;
  }, [activeSeries, hidden]);

  const toggleSeries = useCallback(
    (name: string) => {
      setHiddenMap((prev) => {
        const cur = prev[scaleKey] ?? [];
        const isHidden = cur.includes(name);
        let nextList: string[];
        if (isHidden) {
          nextList = cur.filter((x) => x !== name);
        } else {
          // Prevent hiding the last visible series
          const remaining = activeSeries.filter((s) => s.name !== name && !cur.includes(s.name));
          if (remaining.length === 0) return prev;
          nextList = [...cur, name];
        }
        onHiddenChange?.(nextList);
        return { ...prev, [scaleKey]: nextList };
      });
    },
    [activeSeries, scaleKey, onHiddenChange],
  );

  const resetSeries = useCallback(() => {
    setHiddenMap((prev) => ({ ...prev, [scaleKey]: [] }));
    onHiddenChange?.([]);
  }, [scaleKey, onHiddenChange]);

  const allVals = visibleSeries.flatMap((s) => s.values).filter((v): v is number => v != null && Number.isFinite(v));
  const lo = scale === 'log' ? 0 : (yMin ?? Math.min(0, ...allVals));
  const hi = yMax ?? Math.max(...allVals, lo + 1);
  const tk = scale === 'log' ? niceLogTicks(hi, Math.max(4, ticks + 2)) : niceTicks(lo, hi, ticks);
  const y0 = tk[0];
  const y1 = tk[tk.length - 1] || y0 + 1;
  const n = Math.max(1, labels.length - 1);

  const xPx = (i: number) => PAD_X + (i / n) * (W - PAD_X * 2);
  const yPx = (v: number) => {
    let t: number;
    if (scale === 'log') {
      const ly0 = logTransform(y0);
      const ly1 = logTransform(y1) || 1;
      t = (logTransform(v) - ly0) / (ly1 - ly0);
    } else {
      t = (v - y0) / (y1 - y0 || 1);
    }
    return PAD_Y + (1 - Math.max(0, Math.min(1, t))) * (H - PAD_Y * 2);
  };
  const pctX = (i: number) => (xPx(i) / W) * 100;
  const pctY = (v: number) => (yPx(v) / H) * 100;

  const buildPath = (vals: Array<number | null>) =>
    vals
      .map((v, i) => (v == null ? null : `${xPx(i).toFixed(1)},${yPx(v).toFixed(1)}`))
      .reduce<string>((acc, p, i, arr) => (p == null ? acc : acc + (i === 0 || arr[i - 1] == null ? ` M${p}` : ` L${p}`)), '')
      .trim();

  const buildAreaPath = (vals: Array<number | null>, baseY: number) => {
    const segments: string[] = [];
    let segStart = -1;
    let pts: string[] = [];
    for (let i = 0; i <= vals.length; i++) {
      const v = i < vals.length ? vals[i] : null;
      if (v != null && Number.isFinite(v)) {
        if (segStart < 0) segStart = i;
        pts.push(`${xPx(i).toFixed(1)},${yPx(v).toFixed(1)}`);
      } else if (pts.length > 0) {
        const segEnd = i - 1;
        if (pts.length >= 2) {
          segments.push(`M${pts.join(' L')} L${xPx(segEnd).toFixed(1)},${baseY} L${xPx(segStart).toFixed(1)},${baseY} Z`);
        }
        segStart = -1;
        pts = [];
      }
    }
    return segments.join(' ');
  };

  const showLabels =
    labels.length <= 6
      ? labels.map((l, i) => [i, l] as const)
      : [0, 1, 2, 3, 4, 5].map((k) => Math.round((k * (labels.length - 1)) / 5)).map((i) => [i, labels[i]] as const);

  const setInspect = (next: number | null) => {
    setHoverIdx(next);
    if (next != null) onActiveIndexChange?.(next);
  };

  const updatePointer = (e: PointerEvent<HTMLDivElement>) => {
    const el = plotRef.current;
    if (!el || labels.length === 0) return;
    const rect = el.getBoundingClientRect();
    const padRatio = PAD_X / W;
    const innerLeft = rect.left + rect.width * padRatio;
    const innerWidth = Math.max(1, rect.width * (1 - padRatio * 2));
    const rel = Math.max(0, Math.min(1, (e.clientX - innerLeft) / innerWidth));
    const idx = Math.round(rel * (labels.length - 1));
    setInspect(idx);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (labels.length === 0) return;
    const cur = hoverIdx ?? activeIndex ?? null;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setInspect(cur == null ? 0 : Math.min(labels.length - 1, cur + 1));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setInspect(cur == null ? labels.length - 1 : Math.max(0, cur - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setInspect(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setInspect(labels.length - 1);
    } else if (e.key === 'Escape') {
      setHoverIdx(null);
      onActiveIndexChange?.(null);
    }
  };

  const readoutCompact = compactReadout ?? compact;
  const formatSeriesVal = (s: InteractiveSeries, v: number | null | undefined) =>
    fmt(v, { unit: s.unit ?? unit, digits: s.digits ?? digits, compact: s.compact ?? readoutCompact });

  const latestIdx = labels.length - 1;
  const clampedActive = activeIndex != null && labels.length > 0 ? Math.max(0, Math.min(latestIdx, activeIndex)) : null;
  const focusIdx = hoverIdx ?? clampedActive;
  const inspectedIdx = focusIdx ?? (latestIdx >= 0 ? latestIdx : null);
  const canToggleLegend = interactiveLegend ?? activeSeries.length > 1;
  const style = height ? ({ '--craft-line-h': height } as CSSProperties) : undefined;
  const sentence =
    summary ??
    activeSeries
      .map((s) => `${s.name}: ${s.values.filter((v) => v != null).map((v) => formatSeriesVal(s, v)).join(', ')}`)
      .join('. ');

  const tooltipFlip = hoverIdx != null && pctX(hoverIdx) > 58;

  return (
    <div
      className={['craft-chart', 'craft-iline', className].filter(Boolean).join(' ')}
      role="figure"
      aria-label={typeof title === 'string' ? title : undefined}
    >
      <div className="craft-iline__header">
        <div className="craft-iline__titles">
          {title ? <div className="craft-chart__title">{title}</div> : null}
          {subtitle ? <div className="craft-iline__subtitle">{subtitle}</div> : null}
        </div>
        <div className="craft-iline__controls">
          {tabs && tabs.length > 1 ? (
            <div className="craft-segmented" role="tablist" aria-label="Chart metric">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={t.id === activeTab?.id}
                  className="craft-segmented__btn craft-press"
                  onClick={() => {
                    setTabId(t.id);
                    setHoverIdx(null);
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          ) : null}
          {allowScaleToggle ? (
            <div className="craft-segmented" role="group" aria-label="Y-axis scale">
              <button
                type="button"
                aria-pressed={scale === 'log'}
                className="craft-segmented__btn craft-press"
                onClick={() => setScale('log')}
                data-scale="log"
              >
                Log
              </button>
              <button
                type="button"
                aria-pressed={scale === 'linear'}
                className="craft-segmented__btn craft-press"
                onClick={() => setScale('linear')}
                data-scale="linear"
              >
                Linear
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {!hideReadout && inspectedIdx != null && labels[inspectedIdx] ? (
        <div className="craft-iline__readout" aria-live="polite">
          <span className="craft-iline__readout-date">{labels[inspectedIdx]}</span>
          <div className="craft-iline__readout-items">
            {visibleSeries.map((s) => {
              const origIdx = activeSeries.indexOf(s);
              const val = s.values[inspectedIdx];
              const cls = s.className ?? `craft-series-${(origIdx % 6) + 1}`;
              return (
                <span
                  key={s.name}
                  className={['craft-iline__readout-item', cls].join(' ')}
                  style={s.color ? ({ '--craft-series': s.color } as CSSProperties) : undefined}
                >
                  <span className="craft-iline__dot-inline" aria-hidden="true" />
                  <span className="craft-iline__readout-name">{s.name}</span>
                  <strong className="craft-iline__readout-val">{formatSeriesVal(s, val)}</strong>
                </span>
              );
            })}
          </div>
        </div>
      ) : null}

      <span className="craft-sr">{sentence}</span>

      <div className="craft-line craft-iline__grid" style={style}>
        <div className="craft-line__y" aria-hidden="true">
          {[...tk].reverse().map((t) => (
            <span key={t}>{fmt(t, { unit, digits, compact })}</span>
          ))}
        </div>

        <div
          ref={plotRef}
          className="craft-iline__stage"
          tabIndex={0}
          role="application"
          aria-label={typeof title === 'string' ? `${title}. Use left and right arrow keys to inspect data points.` : 'Interactive chart. Use arrow keys to inspect points.'}
          onPointerMove={updatePointer}
          onPointerDown={updatePointer}
          onPointerLeave={() => setHoverIdx(null)}
          onKeyDown={handleKeyDown}
        >
          <svg className="craft-line__plot" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
            {tk.map((t) => (
              <line key={t} className="craft-line__grid" x1={PAD_X} x2={W - PAD_X} y1={yPx(t)} y2={yPx(t)} />
            ))}
            {visibleSeries.map((s) => {
              const origIdx = activeSeries.indexOf(s);
              const d = buildPath(s.values);
              const cls = s.className ?? `craft-series-${(origIdx % 6) + 1}`;
              const gStyle = s.color ? ({ '--craft-series': s.color } as CSSProperties) : undefined;
              const baseY = H - PAD_Y;
              const areaD = area && visibleSeries.length <= 2 && origIdx === 0 ? buildAreaPath(s.values, baseY) : '';
              return (
                <g key={s.name} className={cls} style={gStyle}>
                  {areaD ? <path className="craft-line__area" d={areaD} /> : null}
                  {d ? <path className="craft-line__path" d={d} /> : null}
                </g>
              );
            })}
          </svg>

          {/* Perfect-circle HTML endpoint / active point markers — never stretched or SVG-clipped */}
          <div className="craft-iline__markers" aria-hidden="true">
            {focusIdx != null ? (
              <div className="craft-iline__crosshair" style={{ left: `${pctX(focusIdx)}%` }} />
            ) : null}
            {visibleSeries.map((s) => {
              const origIdx = activeSeries.indexOf(s);
              const cls = s.className ?? `craft-series-${(origIdx % 6) + 1}`;
              const markerIdx =
                focusIdx != null
                  ? focusIdx
                  : s.values.map((v, i) => (v == null ? -1 : i)).reduce((a, b) => Math.max(a, b), -1);
              if (markerIdx < 0) return null;
              const val = s.values[markerIdx];
              if (val == null || !Number.isFinite(val)) return null;
              return (
                <span
                  key={s.name}
                  className={['craft-iline__marker', focusIdx != null ? 'is-active' : '', cls].filter(Boolean).join(' ')}
                  style={{
                    left: `${pctX(markerIdx)}%`,
                    top: `${pctY(val)}%`,
                    ...(s.color ? { '--craft-series': s.color } : {}),
                  } as CSSProperties}
                />
              );
            })}
          </div>

          {hoverIdx != null && labels[hoverIdx] ? (
            <div
              className={['craft-iline__tooltip', tooltipFlip ? 'is-left' : 'is-right'].join(' ')}
              style={{ left: `${pctX(hoverIdx)}%` }}
              role="tooltip"
            >
              <div className="craft-iline__tooltip-head">{labels[hoverIdx]}</div>
              <div className="craft-iline__tooltip-rows">
                {visibleSeries.map((s) => {
                  const origIdx = activeSeries.indexOf(s);
                  const cls = s.className ?? `craft-series-${(origIdx % 6) + 1}`;
                  const v = s.values[hoverIdx];
                  const prev = hoverIdx > 0 ? s.values[hoverIdx - 1] : null;
                  const delta = v != null && prev != null && Number.isFinite(v) && Number.isFinite(prev) ? v - prev : null;
                  return (
                    <div
                      key={s.name}
                      className={['craft-iline__tooltip-row', cls].join(' ')}
                      style={s.color ? ({ '--craft-series': s.color } as CSSProperties) : undefined}
                    >
                      <span className="craft-iline__tooltip-label">
                        <span className="craft-iline__dot-inline" aria-hidden="true" />
                        {s.name}
                      </span>
                      <span className="craft-iline__tooltip-val">
                        {formatSeriesVal(s, v)}
                        {delta != null && delta !== 0 ? (
                          <span className={delta > 0 ? 'craft-delta-pos' : 'craft-delta-neg'}>
                            {' '}
                            ({delta > 0 ? '+' : ''}
                            {formatSeriesVal(s, delta)})
                          </span>
                        ) : null}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>

        <div className="craft-line__x" aria-hidden="true">
          {showLabels.map(([i, l]) => (
            <span key={i}>{l}</span>
          ))}
        </div>

        {activeSeries.length > 1 ? (
          <div className="craft-line__legend craft-iline__legend" role="group" aria-label="Toggle chart series">
            {activeSeries.map((s, si) => {
              const isHidden = hidden.includes(s.name);
              const cls = s.className ?? `craft-series-${(si % 6) + 1}`;
              const chipStyle = s.color ? ({ '--craft-series': s.color } as CSSProperties) : undefined;
              return canToggleLegend ? (
                <button
                  key={s.name}
                  type="button"
                  className={['craft-iline__legend-btn', cls, isHidden ? 'is-muted' : ''].filter(Boolean).join(' ')}
                  style={chipStyle}
                  aria-pressed={!isHidden}
                  onClick={() => toggleSeries(s.name)}
                >
                  <span className="craft-line__swatch" aria-hidden="true" />
                  <span>{s.name}</span>
                </button>
              ) : (
                <span key={s.name} className={cls} style={chipStyle}>
                  <span className="craft-line__swatch" aria-hidden="true" />
                  {s.name}
                </span>
              );
            })}
            {canToggleLegend && hidden.length > 0 ? (
              <button type="button" className="craft-iline__reset" onClick={resetSeries}>
                Show all
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {note ? <div className="craft-chart__note">{note}</div> : null}
    </div>
  );
}
