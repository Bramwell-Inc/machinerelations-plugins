import { parseNumber } from '../article/directives.js';

export type ColumnAlign = 'left' | 'right' | 'center';

export interface ColumnLike<T> {
  key: string;
  num?: boolean;
  numeric?: boolean;
  align?: ColumnAlign;
  lead?: boolean;
  primary?: boolean;
  metric?: boolean;
  hideOnMobile?: boolean;
}

export interface ResolvedColumn<T> extends ColumnLike<T> {
  numeric: boolean;
  align: ColumnAlign;
  primary: boolean;
  metric: boolean;
  hideOnMobile: boolean;
}

const text = (v: unknown): string => (v == null ? '' : typeof v === 'object' ? '' : String(v));

function looksNumeric(value: unknown): boolean {
  if (typeof value === 'number') return Number.isFinite(value);
  const s = text(value).trim();
  if (!s) return false;
  return parseNumber(s) !== null;
}

/** Fill numeric, align, primary, and metric from explicit flags or from the row data. */
export function resolveColumns<T extends Record<string, unknown>>(columns: ColumnLike<T>[], rows: T[]): ResolvedColumn<T>[] {
  const inferred = columns.map((c) => {
    const flagged = c.numeric ?? c.num;
    if (flagged != null) return Boolean(flagged);
    const sample = rows.map((r) => r[c.key]).filter((v) => v != null && text(v) !== '');
    return sample.length > 0 && sample.every(looksNumeric);
  });
  const primaryIndex = columns.findIndex((c) => c.primary || c.lead);
  const fallbackPrimary = primaryIndex >= 0 ? primaryIndex : inferred.findIndex((n) => !n);
  const metricIndex = columns.findIndex((c) => c.metric);
  const fallbackMetric = metricIndex >= 0 ? metricIndex : inferred.findIndex(Boolean);
  return columns.map((c, i) => {
    const numeric = inferred[i] ?? false;
    return {
      ...c,
      numeric,
      align: c.align ?? (numeric ? 'right' : 'left'),
      primary: i === fallbackPrimary,
      metric: i === fallbackMetric,
      hideOnMobile: Boolean(c.hideOnMobile),
    };
  });
}
