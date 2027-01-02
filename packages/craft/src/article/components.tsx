import type { CSSProperties, ReactNode } from 'react';

const flag = (v: unknown) => v !== undefined && v !== null && v !== false && v !== 'false';
const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

export interface ArticleProps { children: ReactNode; className?: string; style?: CSSProperties; id?: string }
/** The reading surface. Wrap rendered Markdown (or any prose) once. */
export function Article({ children, className, style, id }: ArticleProps) {
  return <div className={cx('craft-article', className)} style={style} id={id}>{children}</div>;
}

export type CalloutKind = 'note' | 'insight' | 'method' | 'evidence' | 'result' | 'warning';
export interface CalloutProps { kind?: CalloutKind | string; title?: ReactNode; children: ReactNode; className?: string }
export function Callout({ kind = 'note', title, children, className }: CalloutProps) {
  return (
    <aside className={cx('craft-callout', className)} data-kind={kind} role="note">
      {title ? <span className="craft-callout__title craft-kicker">{title}</span> : null}
      {typeof children === 'string' ? <p>{children}</p> : children}
    </aside>
  );
}

export interface PullQuoteProps { by?: ReactNode; role?: ReactNode; children: ReactNode; className?: string }
export function PullQuote({ by, role, children, className }: PullQuoteProps) {
  return (
    <figure className={cx('craft-pullquote', className)}>
      {by ? <figcaption className="craft-pullquote__by">{by}{role ? <em> · {role}</em> : null}</figcaption> : null}
      {typeof children === 'string' ? <p>{children}</p> : children}
    </figure>
  );
}

export interface FigureProps {
  src?: string; alt?: string; width?: string | number; height?: string | number;
  /** Caption. When `src` is set and no caption is given, the children are the caption. */
  caption?: ReactNode; wide?: boolean | string; unnumbered?: boolean | string; loading?: 'lazy' | 'eager';
  children?: ReactNode; className?: string; id?: string;
}
export function Figure({ src, alt = '', width, height, caption, wide, unnumbered, loading = 'lazy', children, className, id }: FigureProps) {
  const captionNode = caption ?? (src ? children : undefined);
  const body = src ? <img src={src} alt={alt} width={width} height={height} loading={loading} decoding="async" /> : children;
  const hasCaption = captionNode !== undefined && captionNode !== null && captionNode !== false && !(Array.isArray(captionNode) && captionNode.length === 0);
  return (
    <figure id={id} className={cx('craft-figure', flag(wide) && 'craft-figure--wide', className)} data-unnumbered={flag(unnumbered) || !hasCaption ? '' : undefined}>
      {body}
      {hasCaption ? <figcaption className="craft-figcaption">{captionNode}</figcaption> : null}
    </figure>
  );
}

export interface TableWrapProps { collapse?: 'cards' | 'scroll' | string; sticky?: boolean | string; cols?: number | string; children: ReactNode; className?: string }
/** Wraps a `<table class="craft-table">`; the hast pass produces this for every GFM table. */
export function TableWrap({ collapse = 'cards', sticky, cols, children, className }: TableWrapProps) {
  return <div className={cx('craft-table-wrap', className)} data-collapse={collapse} data-sticky={flag(sticky) ? '' : undefined} data-cols={cols != null ? String(cols) : undefined}>{children}</div>;
}

export interface StatProps { value: ReactNode; label?: ReactNode; delta?: ReactNode; dir?: 'up' | 'down' | 'flat' | string; className?: string }
export function Stat({ value, label, delta, dir, className }: StatProps) {
  const direction = dir ?? (typeof delta === 'string' ? (delta.trim().startsWith('-') || delta.trim().startsWith('−') ? 'down' : /^\+|^[1-9]/.test(delta.trim()) ? 'up' : 'flat') : undefined);
  return (
    <div className={cx('craft-stat', className)}>
      <span className="craft-stat__value">{value}</span>
      {label ? <span className="craft-stat__label">{label}</span> : null}
      {delta ? <span className="craft-stat__delta" data-dir={direction}>{delta}</span> : null}
    </div>
  );
}

export interface StatRowProps { items: StatProps[]; className?: string }
export function StatRow({ items, className }: StatRowProps) {
  return <div className={cx('craft-stat-row', className)}>{items.map((s, i) => <Stat key={i} {...s} />)}</div>;
}

/** The `:::stats` directive: rows of value | label | delta, as written. */
export function StatsBlock({ spec }: { spec?: string }) {
  if (!spec) return null;
  const rows = JSON.parse(spec) as string[][];
  return <StatRow items={rows.map((r) => ({ value: r[0] ?? '', label: r[1] || undefined, delta: r[2] || undefined }))} />;
}
