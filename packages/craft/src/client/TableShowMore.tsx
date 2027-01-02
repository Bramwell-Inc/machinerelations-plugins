'use client';
import { useState } from 'react';

export interface TableShowMoreProps {
  tbodyId: string;
  rowsHtml: string[];
  shown: number;
  total: number;
  step?: number;
  label?: string;
}

/** Appends the next slice of pre-rendered rows so the initial HTML stays bounded. */
export function TableShowMore({ tbodyId, rowsHtml, shown, total, step = 25, label }: TableShowMoreProps) {
  const [offset, setOffset] = useState(0);
  const left = rowsHtml.length - offset;
  if (left <= 0) return null;
  const take = Math.min(step, left);
  const visible = shown + offset;
  const text = label ?? `Show ${take.toLocaleString('en-US')} more`;
  return (
    <div className="craft-show-more-wrap">
      <button
        type="button"
        className="craft-show-more craft-pill craft-press"
        onClick={() => {
          const body = document.getElementById(tbodyId);
          if (!body) return;
          const chunk = rowsHtml.slice(offset, offset + take).join('');
          body.insertAdjacentHTML('beforeend', chunk);
          setOffset((n) => n + take);
        }}
      >
        {text}
      </button>
      <p className="craft-sr" aria-live="polite">
        Showing {visible.toLocaleString('en-US')} of {total.toLocaleString('en-US')} rows
      </p>
    </div>
  );
}
