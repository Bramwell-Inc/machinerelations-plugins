import type { ReactNode } from 'react';

export interface ChartFrameProps {
  title?: ReactNode;
  summary?: string;
  note?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

/** Shared figure chrome for charts: title, plot, accessible summary, optional note. */
export function ChartFrame({ title, summary, note, children, className, id }: ChartFrameProps) {
  return (
    <figure className={cx('craft-chart-frame', 'craft-chart', className)} id={id}>
      {title ? <figcaption className="craft-chart-frame__title craft-chart__title">{title}</figcaption> : null}
      {summary ? <p className="craft-sr">{summary}</p> : null}
      <div className="craft-chart-frame__plot">{children}</div>
      {note ? <div className="craft-chart-frame__note craft-chart__note">{note}</div> : null}
    </figure>
  );
}
