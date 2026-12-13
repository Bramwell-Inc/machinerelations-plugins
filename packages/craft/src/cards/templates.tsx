import type { ReactNode } from 'react';
import { Box, Frame, Kicker } from './frame.js';
import { fit, type CardBrand, CARD } from './brand.js';

export interface HeadlineCardProps { brand: CardBrand; kicker?: string; title: string; dek?: string; meta?: string }
/** An article, a glossary term, a page: the title carries it. */
export function HeadlineCard({ brand, kicker, title, dek, meta }: HeadlineCardProps) {
  const t = fit(title, 110);
  const size = t.length > 70 ? 56 : t.length > 44 ? 66 : 78;
  return (
    <Frame brand={brand} kicker={kicker} meta={meta}>
      <div style={{ display: 'flex', fontFamily: brand.display, fontSize: size, lineHeight: 1.08, letterSpacing: -1.5, color: brand.fg, maxWidth: 1040 }}>{t}</div>
      {dek ? <div style={{ display: 'flex', fontSize: 28, lineHeight: 1.35, color: brand.muted, marginTop: 28, maxWidth: 940 }}>{fit(dek, 150)}</div> : null}
    </Frame>
  );
}

export interface NumberCardProps { brand: CardBrand; kicker?: string; value: string; label: string; context?: string; meta?: string }
/** One number the reader will quote: "57 of 688", "6.20%". */
export function NumberCard({ brand, kicker, value, label, context, meta }: NumberCardProps) {
  const v = fit(value, 18);
  const size = v.length > 11 ? 150 : v.length > 7 ? 190 : 230;
  return (
    <Frame brand={brand} kicker={kicker} meta={meta}>
      <div style={{ display: 'flex', fontFamily: brand.display, fontSize: size, lineHeight: 0.95, letterSpacing: -6, color: brand.fg, fontVariantNumeric: 'tabular-nums' }}>{v}</div>
      <div style={{ display: 'flex', fontSize: 34, lineHeight: 1.3, color: brand.fg, marginTop: 26, maxWidth: 980 }}>{fit(label, 90)}</div>
      {context ? <div style={{ display: 'flex', fontSize: 24, lineHeight: 1.35, color: brand.muted, marginTop: 14, maxWidth: 980 }}>{fit(context, 120)}</div> : null}
    </Frame>
  );
}

export interface ChartCardBar { label: string; value: number; display: string; hl?: boolean }
export interface ChartCardProps { brand: CardBrand; kicker?: string; title: string; bars: ChartCardBar[]; max?: number; meta?: string }
/** Up to six ranked bars drawn as boxes: the chart is the card. */
export function ChartCard({ brand, kicker, title, bars, max, meta }: ChartCardProps) {
  const rows = bars.slice(0, 6);
  const top = max ?? Math.max(1, ...rows.map((b) => b.value));
  // Fixed pixel columns: Yoga sizes a percentage fill against its parent, and a flex-grown parent beside a
  // shrinkable label can trade label width for fill width. Pixels keep every column where it belongs.
  const LABEL = 300; const VALUE = 120; const GAP = 20;
  const TRACK = CARD.width - CARD.pad * 2 - LABEL - VALUE - GAP * 2;
  return (
    <Frame brand={brand} kicker={kicker} meta={meta}>
      <div style={{ display: 'flex', fontFamily: brand.display, fontSize: 40, lineHeight: 1.15, letterSpacing: -0.8, color: brand.fg, marginBottom: 30, maxWidth: 1040 }}>{fit(title, 80)}</div>
      <Box style={{ flexDirection: 'column', gap: 14 }}>
        {rows.map((b, i) => (
          <Box key={i} style={{ alignItems: 'center', gap: 20 }}>
            <div style={{ display: 'flex', width: LABEL, flexShrink: 0, fontSize: 24, color: b.hl ? brand.fg : brand.muted, fontFamily: brand.body, overflow: 'hidden', whiteSpace: 'nowrap' }}>{fit(b.label, 24)}</div>
            <Box style={{ width: TRACK, flexShrink: 0, height: 18, backgroundColor: brand.line, borderRadius: 2 }}>
              <div style={{ display: 'flex', width: Math.max(4, Math.round(TRACK * Math.min(1, b.value / top))), height: 18, backgroundColor: b.hl ? brand.fg : brand.accent, borderRadius: 2 }} />
            </Box>
            <div style={{ display: 'flex', width: VALUE, flexShrink: 0, justifyContent: 'flex-end', fontFamily: brand.mono, fontSize: 24, color: brand.fg }}>{b.display}</div>
          </Box>
        ))}
      </Box>
    </Frame>
  );
}

export interface ScoreRow { label: string; value: number; max?: number; display?: string }
export interface ScorecardCardProps { brand: CardBrand; kicker?: string; subject: string; score: string; scoreLabel: string; rows: ScoreRow[]; meta?: string }
/** A subject, its headline score and up to five component scores. */
export function ScorecardCard({ brand, kicker, subject, score, scoreLabel, rows, meta }: ScorecardCardProps) {
  // Fixed pixel columns, as in ChartCard: a Yoga flex item does not shrink by default, so a flex-grown column
  // beside a wide label overflows the card and a percentage fill follows it past the edge.
  const SUBJECT = 420; const GAP = 56; const RULE = 1; const PAD = 56;
  const TRACK = CARD.width - CARD.pad * 2 - SUBJECT - GAP - RULE - PAD;
  return (
    <Frame brand={brand} kicker={kicker} meta={meta}>
      <Box style={{ gap: GAP, alignItems: 'stretch' }}>
        <Box style={{ flexDirection: 'column', width: SUBJECT, flexShrink: 0, justifyContent: 'center' }}>
          <div style={{ display: 'flex', fontFamily: brand.mono, fontSize: 22, letterSpacing: 2, textTransform: 'uppercase', color: brand.muted }}>{fit(subject, 30)}</div>
          <div style={{ display: 'flex', fontFamily: brand.display, fontSize: 168, lineHeight: 0.95, letterSpacing: -5, color: brand.fg, marginTop: 12 }}>{fit(score, 6)}</div>
          <div style={{ display: 'flex', fontSize: 26, color: brand.fg, marginTop: 14, lineHeight: 1.3 }}>{fit(scoreLabel, 44)}</div>
        </Box>
        <Box style={{ flexDirection: 'column', width: TRACK + RULE + PAD, flexShrink: 0, justifyContent: 'center', gap: 16, borderLeft: `${RULE}px solid ${brand.line}`, paddingLeft: PAD }}>
          {rows.slice(0, 5).map((r, i) => {
            const share = Math.max(0, Math.min(1, r.value / (r.max ?? 100)));
            return (
              <Box key={i} style={{ flexDirection: 'column', gap: 8 }}>
                <Box style={{ justifyContent: 'space-between', gap: 16 }}>
                  <div style={{ display: 'flex', flexShrink: 1, fontSize: 23, color: brand.fg, overflow: 'hidden', whiteSpace: 'nowrap' }}>{fit(r.label, 34)}</div>
                  <div style={{ display: 'flex', flexShrink: 0, fontFamily: brand.mono, fontSize: 22, color: brand.muted }}>{r.display ?? `${Math.round(r.value)}`}</div>
                </Box>
                <Box style={{ width: TRACK, flexShrink: 0, height: 10, backgroundColor: brand.line, borderRadius: 2 }}>
                  <div style={{ display: 'flex', width: Math.round(TRACK * share), height: 10, backgroundColor: brand.accent, borderRadius: 2 }} />
                </Box>
              </Box>
            );
          })}
        </Box>
      </Box>
    </Frame>
  );
}

export interface EntityFact { k: string; v: string }
export interface EntityCardProps { brand: CardBrand; kicker?: string; name: string; descriptor?: string; facts: EntityFact[]; meta?: string; mark?: ReactNode }
/** A brand, a publication, a founder, a company: a name and up to four facts. */
export function EntityCard({ brand, kicker, name, descriptor, facts, meta, mark }: EntityCardProps) {
  const n = fit(name, 40);
  return (
    <Frame brand={brand} kicker={kicker} meta={meta}>
      <Box style={{ alignItems: 'center', gap: 28 }}>
        {mark ? <Box style={{ width: 96, height: 96, alignItems: 'center', justifyContent: 'center' }}>{mark}</Box> : null}
        <Box style={{ flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontFamily: brand.display, fontSize: n.length > 24 ? 60 : 80, lineHeight: 1.05, letterSpacing: -2, color: brand.fg }}>{n}</div>
          {descriptor ? <div style={{ display: 'flex', fontSize: 27, color: brand.muted, marginTop: 12, lineHeight: 1.3, maxWidth: 940 }}>{fit(descriptor, 110)}</div> : null}
        </Box>
      </Box>
      <Box style={{ gap: 40, marginTop: 46 }}>
        {facts.slice(0, 4).map((f, i) => (
          <Box key={i} style={{ flexDirection: 'column', gap: 8, paddingLeft: i ? 40 : 0, borderLeft: i ? `1px solid ${brand.line}` : 'none' }}>
            <Kicker brand={brand}>{fit(f.k, 22)}</Kicker>
            <div style={{ display: 'flex', fontFamily: brand.display, fontSize: 44, lineHeight: 1.1, letterSpacing: -1, color: brand.fg }}>{fit(f.v, 18)}</div>
          </Box>
        ))}
      </Box>
    </Frame>
  );
}
