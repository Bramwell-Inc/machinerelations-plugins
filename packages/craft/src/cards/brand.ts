/** One brand per property. Colours are the site's own light tokens; fonts are names the caller loads into satori. */
export interface CardBrand {
  name: string;        // "Machine Relations"
  domain: string;      // "machinerelations.ai"
  bg: string;
  fg: string;
  muted: string;
  accent: string;
  line: string;
  display: string;     // font family name for titles and numbers
  body: string;        // font family name for running text
  mono: string;        // font family name for labels
}

export const CARD = { width: 1200, height: 630, pad: 64 } as const;

/** Trim to a length a 1200px card can set at the template's size; satori has no overflow guard. */
export function fit(text: string, max: number): string {
  const t = text.trim().replace(/\s+/g, ' ');
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 16))}…`;
}
