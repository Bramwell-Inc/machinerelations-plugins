# @bramwell/craft (v0.4.0 — Headless editorial structure)

Headless shared functional utilities for Bramwell and AuthorityTech properties.

`@bramwell/craft` provides **zero opinionated visual skinning**. Every property owns 100% of its palette, atmosphere, lighting, surfaces, typography, charts, tables, and interactive controls. Version 0.4.0 adds editorial structure: answer-first heroes, progressive disclosure, bounded tables, 44px touch targets, and a 65ch prose measure. Sites keep their brand layer.

## What `@bramwell/craft` owns

- **Markdown directive parser (`@bramwell/craft/article`)**: `renderArticle`, `toPlainMarkdown`, `remarkCraftDirectives`, `rehypeCraft`, `slug`, and semantic structural wrappers (`Article`, `Figure`, `Callout`, `PullQuote`, `Stat`, `EditorialHero`, `Disclosure`).
- **OG / share-card generator (`@bramwell/craft/cards`)**: Satori card primitives (`HeadlineCard`, `NumberCard`, `EntityCard`, `ScorecardCard`, `CARD`, `fit`). A card is 1200×630 under any satori: `Box` is `box-sizing: border-box` (satori sized boxes that way until 0.42 and sizes them content-box since), so a width or height you give a `Box` includes its padding and border. Pass `boxSizing: 'content-box'` in its `style` for the other model.
- **Headless data, scale & theme helpers (`@bramwell/craft/headless` & `@bramwell/craft/client`)**: `filterRows`, `sortRows`, `paginateRows`, `useTableState`, `useTheme`, `themeScript`, `applyTheme`, `fmt`, `niceTicks`, `niceLogTicks`, `logTransform`, `sparkPath`. Client islands: `InteractiveDataTable`, `EvidenceTabs`, `DotPlot`, `TableShowMore`.
- **Charts (`@bramwell/craft/charts`)**: `BarChart`, `LineChart`, `Heatmap`, `Sparkline`, `ChartBlock`, `ChartFrame`.
- **Structural-only CSS (`@bramwell/craft/base.css`)**: `.craft-sr` screen-reader utility, `--touch-min: 44px`, a left-aligned `65ch` prose measure, tabular figures, a spacing/rhythm scale, phone card collapse for tables with more than three columns, and `prefers-reduced-motion` safety — zero hardcoded colors, zero hairlines, zero mono-uppercase kickers, and zero boxed theme toggles.

## Editorial primitives (0.4.0)

```tsx
import { EditorialHero, Disclosure, DataTable, ChartFrame } from '@bramwell/craft';
import { EvidenceTabs, DotPlot } from '@bramwell/craft/client';
import '@bramwell/craft/craft.css';
```

- `EditorialHero`: slots for eyebrow, plain-text `title` (rendered as the H1), deck (clamped to two lines, max 42rem), optional verdict, key figure, and CTA. State the answer once. If the H1 is already the verdict, omit `verdict`. A string verdict that restates the title or the stat is dropped. Pass `stat` as `{ value, label }` so the figure is a large tabular number with a short label. Keep the answer in the first 390×844 screen.
- `Disclosure`: native `<details>` / `<summary>` for methodology, caveats, provenance, archives, and secondary tables. Place it below the primary answer.
- `EvidenceTabs`: keyboard-accessible tabs for the same secondary material.
- `DataTable`: `initialRows` defaults to 25, with an accessible show-more control. Pass `initialRows={0}` to restore unbounded rendering. Text columns left-align; numeric columns right-align, inferred from the data when `num` / `numeric` is omitted. Headers follow the column. Below 640px, tables with more than three columns collapse to compact cards: rank + `primary` link and `metric` on the title line, remaining fields as a two-column label/value grid, `hideOnMobile` for low-value columns. `collapse="scroll"` opts out.

- `ChartFrame` + `DotPlot`: figure chrome and a canvas scatter with a text summary fallback.

`InteractiveDataTable` paginates at 25 rows by default. Pass `initialRows={0}` or an explicit `pageSize` to change that.

## Upgrade notes

Existing exports stay. New props have defaults. Sites on 0.3.x pick up tokens and table bounding when they import `craft.css` and use `DataTable`. Sites still on 0.2.x (including jaxonparrott.com at 0.2.0) also cross the 0.3.0 headless split: map `--craft-*` hooks from the site's own tokens, and keep type pairing, ground, surfaces, accents, and signature home visuals in the site stylesheet.

The design gate lives at `actions/design-gate`. Point it at preview URLs; it fails on overflow, sub-44px targets, crowded top nav, concatenated H1s, and unbounded DOM.
