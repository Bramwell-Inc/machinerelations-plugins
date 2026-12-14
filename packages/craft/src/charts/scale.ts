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

/** Smooth log10(v + 1) transform that maps 0 cleanly to 0 while separating multi-order-of-magnitude series. */
export function logTransform(v: number): number {
  return Math.log10(Math.max(0, v) + 1);
}

/** Round base-10 ticks covering [0, max] for a log10(v + 1) axis. */
export function niceLogTicks(max: number, maxTicks = 6): number[] {
  if (!Number.isFinite(max) || max <= 0) return [0, 10];
  const topExp = Math.max(1, Math.ceil(Math.log10(max + 1)));
  const all: number[] = [0];
  for (let e = 1; e <= topExp; e++) all.push(10 ** e);
  if (all.length <= maxTicks) return all;
  const stride = Math.ceil((all.length - 1) / (maxTicks - 1));
  const picked = [0];
  for (let i = stride; i < all.length - 1; i += stride) picked.push(all[i]);
  picked.push(all[all.length - 1]);
  return picked;
}

export interface FormatOptions { unit?: string; digits?: number; compact?: boolean }
export function fmt(n: number | null | undefined, { unit = '', digits, compact }: FormatOptions = {}): string {
  if (n == null || !Number.isFinite(n)) return '—';
  const neg = n < 0;
  let v = Math.abs(n); let suffix = '';
  if (compact && v >= 1e9) { v /= 1e9; suffix = 'B'; } else if (compact && v >= 1e6) { v /= 1e6; suffix = 'M'; } else if (compact && v >= 1e4) { v /= 1e3; suffix = 'k'; }
  const d = digits ?? (Number.isInteger(v) ? 0 : v < 10 ? 1 : 0);
  const s = v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const sign = neg && v !== 0 ? '-' : '';
  return unit === '$' || unit === '€' || unit === '£' ? `${sign}${unit}${s}${suffix}` : `${sign}${s}${suffix}${unit}`;
}

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
