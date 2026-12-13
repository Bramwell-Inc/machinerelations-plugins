'use client';
import { useEffect, useState } from 'react';
import type { ThemeMode } from '../theme.js';

export type ThemeChoice = 'light' | 'dark' | 'system';
export interface ThemeToggleProps {
  mode?: ThemeMode;
  storageKey?: string;
  /** Visible labels; the control is a three-way segmented switch. */
  labels?: { light: string; dark: string; system: string };
  className?: string;
  /** Hide the system option and flip between light and dark only. */
  binary?: boolean;
}

function read(storageKey: string): ThemeChoice {
  try { const t = localStorage.getItem(storageKey); return t === 'light' || t === 'dark' ? t : 'system'; } catch { return 'system'; }
}
export function applyTheme(choice: ThemeChoice, mode: ThemeMode, storageKey: string) {
  const h = document.documentElement;
  const t = choice === 'system' ? '' : choice;
  if (mode === 'class') { h.classList.remove('light', 'dark'); if (t) h.classList.add(t); }
  else if (t) h.setAttribute('data-theme', t); else h.removeAttribute('data-theme');
  h.style.colorScheme = t || 'light dark';
  try { if (t) localStorage.setItem(storageKey, t); else localStorage.removeItem(storageKey); } catch { /* private mode */ }
}

/** Light / dark / system. Pair with `themeScript()` in <head>. */
export function ThemeToggle({ mode = 'attribute', storageKey = 'theme', labels = { light: 'Light', dark: 'Dark', system: 'Auto' }, className, binary }: ThemeToggleProps) {
  const [choice, setChoice] = useState<ThemeChoice>('system');
  const [ready, setReady] = useState(false);
  useEffect(() => { setChoice(read(storageKey)); setReady(true); }, [storageKey]);
  const pick = (c: ThemeChoice) => { setChoice(c); applyTheme(c, mode, storageKey); };
  const options: ThemeChoice[] = binary ? ['light', 'dark'] : ['light', 'system', 'dark'];
  const effective = (): ThemeChoice => {
    if (choice !== 'system' || !binary) return choice;
    return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  };
  const current = effective();
  return (
    <div className={['craft-theme', className].filter(Boolean).join(' ')} role="group" aria-label="Colour theme" data-ready={ready ? '' : undefined}>
      {options.map((o) => (
        <button key={o} type="button" className="craft-theme__option craft-press" aria-pressed={current === o} onClick={() => pick(o)} data-choice={o}>
          <span className="craft-theme__icon" aria-hidden="true" data-icon={o} />
          <span className="craft-theme__label">{labels[o]}</span>
        </button>
      ))}
    </div>
  );
}
