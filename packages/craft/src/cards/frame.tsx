import type { CSSProperties, ReactNode } from 'react';
import { CARD, type CardBrand } from './brand.js';

type Props = { style?: CSSProperties; children?: ReactNode };
/** satori needs display:flex on every box with more than one child; Box never forgets. */
export const Box = ({ style, children }: Props) => <div style={{ display: 'flex', ...style }}>{children}</div>;

export function Kicker({ brand, children, color }: { brand: CardBrand; children: ReactNode; color?: string }) {
  return <div style={{ display: 'flex', fontFamily: brand.mono, fontSize: 22, letterSpacing: 2.2, textTransform: 'uppercase', color: color ?? brand.muted, lineHeight: 1.2 }}>{children}</div>;
}

export interface FrameProps { brand: CardBrand; kicker?: ReactNode; meta?: ReactNode; children: ReactNode; accentRule?: boolean }
/** The card's chrome: brand line on top, content in the middle, domain and meta on the bottom rule. */
export function Frame({ brand, kicker, meta, children, accentRule = true }: FrameProps) {
  return (
    <Box style={{ width: CARD.width, height: CARD.height, backgroundColor: brand.bg, color: brand.fg, fontFamily: brand.body, flexDirection: 'column', padding: CARD.pad, justifyContent: 'space-between' }}>
      <Box style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Box style={{ alignItems: 'center', gap: 14 }}>
          {accentRule ? <div style={{ display: 'flex', width: 28, height: 4, backgroundColor: brand.accent }} /> : null}
          <Kicker brand={brand} color={brand.fg}>{brand.name}</Kicker>
        </Box>
        {kicker ? <Kicker brand={brand}>{kicker}</Kicker> : null}
      </Box>
      <Box style={{ flexDirection: 'column', flexGrow: 1, justifyContent: 'center', paddingTop: 36, paddingBottom: 36 }}>{children}</Box>
      <Box style={{ justifyContent: 'space-between', alignItems: 'flex-end', borderTop: `1px solid ${brand.line}`, paddingTop: 22 }}>
        <Kicker brand={brand}>{brand.domain}</Kicker>
        {meta ? <div style={{ display: 'flex', fontFamily: brand.mono, fontSize: 20, color: brand.muted, lineHeight: 1.2 }}>{meta}</div> : null}
      </Box>
    </Box>
  );
}
