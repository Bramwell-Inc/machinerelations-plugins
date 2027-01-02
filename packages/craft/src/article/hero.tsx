import type { ReactNode } from 'react';

export interface EditorialHeroStat {
  value: ReactNode;
  label?: ReactNode;
}

export interface EditorialHeroProps {
  eyebrow?: ReactNode;
  /** Plain text only. Child spans concatenated without whitespace fail the design gate. */
  title: string;
  /** At most about two lines. Longer copy is clamped by CSS. */
  deck?: string;
  /**
   * Optional. Omit when the H1 already is the verdict.
   * A string that restates the title is dropped so generators cannot triple-repeat the answer.
   */
  verdict?: ReactNode;
  /** Key figure. Pass a string, or `{ value, label }` for a large tabular number plus a short label. */
  stat?: ReactNode | EditorialHeroStat;
  statLabel?: ReactNode;
  cta?: ReactNode;
  className?: string;
  id?: string;
}

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

function norm(v: string): string {
  let s = v.replace(/\s+/g, ' ').trim().toLowerCase();
  while (s.endsWith('.') || s.endsWith('!') || s.endsWith('?')) s = s.slice(0, -1);
  return s;
}

function isStatObject(stat: ReactNode | EditorialHeroStat | undefined): stat is EditorialHeroStat {
  return !!stat && typeof stat === 'object' && !Array.isArray(stat) && 'value' in stat;
}

function verdictAddsInfo(verdict: ReactNode, title: string, statValue: ReactNode): boolean {
  if (verdict == null || verdict === false) return false;
  if (typeof verdict !== 'string') return true;
  const v = norm(verdict);
  if (!v) return false;
  if (v === norm(title)) return false;
  if (typeof statValue === 'string' && v === norm(statValue)) return false;
  return true;
}

/** Answer-first page head: eyebrow, plain H1, short deck, optional verdict, key figure, CTA. */
export function EditorialHero({ eyebrow, title, deck, verdict, stat, statLabel, cta, className, id }: EditorialHeroProps) {
  const heading = typeof title === 'string' ? title.replace(/\s+/g, ' ').trim() : String(title ?? '');
  const figure = isStatObject(stat) ? stat.value : stat;
  const label = isStatObject(stat) ? (stat.label ?? statLabel) : statLabel;
  const showVerdict = verdictAddsInfo(verdict, heading, figure);
  return (
    <header className={cx('craft-hero', className)} id={id}>
      {eyebrow ? <p className="craft-hero__eyebrow">{eyebrow}</p> : null}
      <h1>{heading}</h1>
      {deck ? <p className="craft-hero__deck">{deck}</p> : null}
      {showVerdict ? <p className="craft-hero__verdict">{verdict}</p> : null}
      {figure != null && figure !== false ? (
        <p className="craft-hero__stat">
          <span className="craft-hero__stat-value">{figure}</span>
          {label ? <span className="craft-hero__stat-label">{label}</span> : null}
        </p>
      ) : null}
      {cta ? <div className="craft-hero__cta">{cta}</div> : null}
    </header>
  );
}
