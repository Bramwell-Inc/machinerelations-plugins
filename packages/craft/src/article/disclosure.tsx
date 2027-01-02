import type { ReactNode } from 'react';

export interface DisclosureProps {
  summary: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  id?: string;
}

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

/** Native progressive disclosure for methodology, caveats, provenance, archives, and secondary tables. */
export function Disclosure({ summary, children, defaultOpen, className, id }: DisclosureProps) {
  return (
    <details className={cx('craft-disclosure', className)} id={id} open={defaultOpen || undefined}>
      <summary>{summary}</summary>
      <div className="craft-disclosure__body">{children}</div>
    </details>
  );
}
