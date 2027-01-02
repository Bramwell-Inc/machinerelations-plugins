'use client';
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';

export interface EvidenceTab {
  id: string;
  label: string;
  content: ReactNode;
}

export interface EvidenceTabsProps {
  tabs: EvidenceTab[];
  defaultTabId?: string;
  label?: string;
  className?: string;
}

/** Accessible tabs for methodology, caveats, provenance, archives, and secondary tables. */
export function EvidenceTabs({ tabs, defaultTabId, label = 'Evidence', className }: EvidenceTabsProps) {
  const uid = useId();
  const first = tabs[0]?.id;
  const [active, setActive] = useState(defaultTabId && tabs.some((t) => t.id === defaultTabId) ? defaultTabId : first);
  const current = tabs.find((t) => t.id === active) ?? tabs[0];

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex((t) => t.id === current?.id);
    if (i < 0) return;
    let next = i;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    else return;
    e.preventDefault();
    const id = tabs[next]?.id;
    if (!id) return;
    setActive(id);
    const btn = document.getElementById(`${uid}-tab-${id}`);
    btn?.focus();
  };

  if (!tabs.length) return null;
  return (
    <div className={['craft-tabs', className].filter(Boolean).join(' ')}>
      <div className="craft-tabs__list" role="tablist" aria-label={label} onKeyDown={onKey}>
        {tabs.map((tab) => {
          const selected = tab.id === current?.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`${uid}-tab-${tab.id}`}
              className="craft-tabs__tab"
              aria-selected={selected}
              aria-controls={`${uid}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(tab.id)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {tabs.map((tab) => {
        const selected = tab.id === current?.id;
        return (
          <div
            key={tab.id}
            role="tabpanel"
            id={`${uid}-panel-${tab.id}`}
            className="craft-tabs__panel"
            aria-labelledby={`${uid}-tab-${tab.id}`}
            hidden={!selected}
          >
            {tab.content}
          </div>
        );
      })}
    </div>
  );
}
