export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0];
  if (min === max) return [min];
  const span = max - min;
  const rough = span / Math.max(1, count);
  const mag = 10 ** Math.floor(Math.log10(rough));
  const norm = rough / mag;
  const step = (norm >= 7.5 ? 10 : norm >= 3.5 ? 5 : norm >= 1.5 ? 2 : 1) * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(Number(v.toFixed(10)));
  return out;
}

export interface FormatOptions { unit?: string; digits?: number; compact?: boolean }
export function fmt(n: number | null | undefined, { unit = '', digits, compact }: FormatOptions = {}): string {
  if (n == null || !Number.isFinite(n)) return '—';
  let v = n; let suffix = '';
  if (compact && Math.abs(v) >= 1e9) { v /= 1e9; suffix = 'B'; } else if (compact && Math.abs(v) >= 1e6) { v /= 1e6; suffix = 'M'; } else if (compact && Math.abs(v) >= 1e4) { v /= 1e3; suffix = 'k'; }
  const d = digits ?? (Number.isInteger(v) ? 0 : Math.abs(v) < 10 ? 1 : 0);
  const s = v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  return unit === '$' || unit === '€' || unit === '£' ? `${unit}${s}${suffix}` : `${s}${suffix}${unit}`;
}

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
