'use client';
import { useCallback, useEffect, useState } from 'react';
import type { ThemeMode } from '../theme.js';
import { applyTheme, type ThemeChoice } from './ThemeToggle.js';

export interface UseThemeOptions {
  mode?: ThemeMode;
  storageKey?: string;
  defaultTheme?: 'light' | 'dark';
}

export interface UseThemeReturn {
  choice: ThemeChoice;
  resolved: 'light' | 'dark';
  ready: boolean;
  setChoice: (next: ThemeChoice) => void;
  toggle: () => void;
}

function readStored(storageKey: string): ThemeChoice {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw === 'light' || raw === 'dark' ? raw : 'system';
  } catch {
    return 'system';
  }
}

/** Headless theme persistence hook with zero imposed visual chrome. */
export function useTheme({
  mode = 'attribute',
  storageKey = 'theme',
  defaultTheme = 'light',
}: UseThemeOptions = {}): UseThemeReturn {
  const [choice, setChoiceState] = useState<ThemeChoice>('system');
  const [systemDark, setSystemDark] = useState(defaultTheme === 'dark');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setChoiceState(readStored(storageKey));
    const mq = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-color-scheme: dark)') : null;
    if (mq) {
      setSystemDark(mq.matches);
      const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
      mq.addEventListener?.('change', onChange);
      setReady(true);
      return () => mq.removeEventListener?.('change', onChange);
    }
    setReady(true);
    return undefined;
  }, [storageKey]);

  const resolved: 'light' | 'dark' = choice === 'system' ? (systemDark ? 'dark' : 'light') : choice;

  const setChoice = useCallback(
    (next: ThemeChoice) => {
      setChoiceState(next);
      applyTheme(next, mode, storageKey);
    },
    [mode, storageKey],
  );

  const toggle = useCallback(() => {
    const next: ThemeChoice = resolved === 'dark' ? 'light' : 'dark';
    setChoice(next);
  }, [resolved, setChoice]);

  return { choice, resolved, ready, setChoice, toggle };
}
