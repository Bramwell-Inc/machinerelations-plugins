import type { ReactNode } from 'react';

export interface EditorialHeroProps {
  eyebrow?: ReactNode;
  /** Plain text only. Child spans concatenated without whitespace fail the design gate. */
  title: string;
  /** At most about two lines. Longer copy is clamped by CSS. */
  deck?: string;
  verdict?: ReactNode;
  stat?: ReactNode;
  cta?: ReactNode;
  className?: string;
  id?: string;
}

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

/** Answer-first page head: eyebrow, plain H1, short deck, verdict or key stat, then the call to action. */
export function EditorialHero({ eyebrow, title, deck, verdict, stat, cta, className, id }: EditorialHeroProps) {
  const heading = typeof title === 'string' ? title.replace(/\s+/g, ' ').trim() : String(title ?? '');
  return (
    <header className={cx('craft-hero', className)} id={id}>
      {eyebrow ? <p className="craft-hero__eyebrow">{eyebrow}</p> : null}
      <h1>{heading}</h1>
      {deck ? <p className="craft-hero__deck">{deck}</p> : null}
      {verdict ? <p className="craft-hero__verdict">{verdict}</p> : null}
      {stat ? <p className="craft-hero__stat">{stat}</p> : null}
      {cta ? <div className="craft-hero__cta">{cta}</div> : null}
    </header>
  );
}
