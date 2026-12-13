import type { ReactNode } from 'react';
import { Figure } from '../article/components.js';
import { BarChart } from './BarChart.js';
import { LineChart } from './LineChart.js';
import { Heatmap } from './Heatmap.js';
import { Sparkline } from './Sparkline.js';
import type { ChartData, ChartType } from '../article/directives.js';

export interface ChartBlockProps {
  type?: ChartType | string; spec?: string; title?: string; unit?: string; max?: string | number; digits?: string | number;
  ranked?: string | boolean; wide?: string | boolean; note?: string; children?: ReactNode;
}

/** The `:::chart` directive. Chooses the primitive from `type` and the table's shape, inside a numbered figure. */
export function ChartBlock({ type = 'bars', spec, title, unit, max, digits, ranked, wide, note, children }: ChartBlockProps) {
  if (!spec) return null;
  const data = JSON.parse(spec) as ChartData;
  const top = max != null && max !== '' ? Number(max) : undefined;
  const dg = digits != null && digits !== '' ? Number(digits) : undefined;
  const on = (v: unknown) => v !== undefined && v !== false && v !== 'false';
  let chart: ReactNode;
  if (type === 'line') {
    chart = <LineChart title={title} series={data.columns.slice(1).map((name, ci) => ({ name, values: data.rows.map((r) => r.values[ci] ?? null) }))} labels={data.rows.map((r) => r.label)} unit={unit} digits={dg} yMax={top} note={note} />;
  } else if (type === 'heat') {
    chart = <Heatmap title={title} columns={data.columns.slice(1)} rows={data.rows.map((r) => ({ label: r.label, values: r.values, href: r.href }))} unit={unit} digits={dg} max={top} note={note} />;
  } else if (type === 'spark') {
    chart = <div className="craft-chart">{title ? <div className="craft-chart__title">{title}</div> : null}<Sparkline values={data.rows.map((r) => r.values[0] ?? null)} width="100%" height="4rem" label={title ?? data.columns[1] ?? 'trend'} /></div>;
  } else {
    chart = <BarChart title={title} items={data.rows.map((r) => ({ label: r.label, value: r.values[0] ?? null, href: r.href }))} unit={unit} digits={dg} max={top} ranked={on(ranked)} note={note} />;
  }
  return <Figure wide={on(wide)} caption={children}>{chart}</Figure>;
}
