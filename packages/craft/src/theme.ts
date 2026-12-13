export type ThemeMode = 'attribute' | 'class';
export interface ThemeScriptOptions { mode?: ThemeMode; storageKey?: string }

/**
 * Inline in <head> before any stylesheet paints so a pinned theme never flashes.
 * attribute mode sets html[data-theme=light|dark]; class mode toggles html.light / html.dark.
 * No stored choice means the system decides (tokens.css already follows prefers-color-scheme).
 */
export function themeScript({ mode = 'attribute', storageKey = 'theme' }: ThemeScriptOptions = {}): string {
  // The key is spliced into a script: only a plain identifier is accepted, so nothing can close the string.
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(storageKey)) throw new Error(`themeScript: storageKey must match [A-Za-z0-9_-]{1,64}, got ${JSON.stringify(storageKey)}`);
  const apply = mode === 'class'
    ? `h.classList.remove('light','dark');if(t)h.classList.add(t);`
    : `if(t)h.setAttribute('data-theme',t);else h.removeAttribute('data-theme');`;
  return `(function(){try{var h=document.documentElement,t=localStorage.getItem('${storageKey}');if(t!=='light'&&t!=='dark')t='';${apply}h.style.colorScheme=t||'light dark';}catch(e){}})();`;
}
