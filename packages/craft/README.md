# @bramwell/craft

The craft layer every Bramwell and AuthorityTech property shares. One stylesheet of semantic hooks, a Markdown-to-React article renderer with visual blocks, server-rendered chart primitives, a share-card kit for satori, and a motion layer that respects `prefers-reduced-motion`. No Next.js dependency: it runs in a server component, a Vite app and a build script alike.

Vendored like `@editorialkit/schema`: copy `bramwell-craft-<version>.tgz` into the site's `packages/` and point `package.json` at it.

```json
"@bramwell/craft": "file:packages/bramwell-craft-0.1.3.tgz"
```

## Adopt in three steps

1. **Map the hooks once.** Components read only `--craft-*` custom properties. Set them from the site's own tokens, in both schemes, next to where the site defines colour:

   ```css
   @import "@bramwell/craft/craft.css";
   :root { --craft-bg: hsl(var(--background)); --craft-fg: hsl(var(--foreground)); --craft-accent: hsl(var(--gold)); --craft-font-display: var(--font-lora); --craft-font-mono: var(--font-mono); }
   .dark { --craft-bg: hsl(var(--background)); /* the dark values */ }
   ```

   The hooks: `bg surface surface-2 fg fg-2 fg-3 line line-strong accent accent-ink pos neg warn font-display font-body font-mono radius`. Dark follows the system unless `html[data-theme]` or `html.dark/.light` pins it; `themeScript()` in `<head>` applies a stored choice before paint and `ThemeToggle` (from `@bramwell/craft/client`) changes it.

2. **Render Markdown with the renderer.**

   ```tsx
   import { Article, renderArticle } from "@bramwell/craft/article";
   export default async function Post({ markdown }) {
     return <Article>{await renderArticle(markdown, { components: { a: SmartLink } })}</Article>;
   }
   ```

   Every GFM table becomes a `DataTable` (sticky header, mono numerics, phone card collapse). A lone image with a title becomes a numbered `Figure`. Headings get ids.

3. **Serve the Markdown twin through `toPlainMarkdown(markdown)`** so the machine reads prose, not directive fences. Only the directive spans change; every other byte of the source is kept.

## The authoring contract

Articles stay Markdown. Five fenced directives add visual blocks; any other `:word` is left as text.

```markdown
:::callout{kind="insight" title="What this means"}
Citation share is a rate, not a count.
:::

:::pullquote{by="Jaxon Parrott" role="Founder"}
Be the source the machine quotes.
:::

:::figure{src="/images/engines.png" alt="Six engines' citation rates" wide}
Caption with *markdown*. Leave the body empty for no caption.
:::

:::chart{type="bars" unit="%" title="Cited sources, Dec 2026" ranked}
| Source | Rate |
| --- | --- |
| [reddit.com](/index/domains/reddit.com) | 6.20 |
| wikipedia.org | 4.10 |

Share of observed runs citing the domain.
:::

:::stat{value="57 of 688" label="funded AI startups cited by name" delta="+3"}

:::stats
| Value | Label | Delta |
| --- | --- | --- |
| 57 of 688 | cited by name | +3 |
| 6.20% | reddit.com on ChatGPT | |
:::
```

`callout` kinds: `note` (default) `insight` `method` `evidence` `result` `warning`. `chart` types: `bars` (default) `line` `heat` `spark`; the first table column is the label, the rest are numeric series, a link in the label column becomes the row's link, and paragraphs after the table (a blank line between) are the caption. Tables need their GFM header row, in `stats` too. `max`, `digits` and `unit` tune the scale. Use `wide` on a figure or chart to let it exceed the measure.

## Primitives, for pages that are not articles

```tsx
import { DataTable } from "@bramwell/craft/table";
import { BarChart, LineChart, Heatmap, Sparkline, Stat, StatRow } from "@bramwell/craft/charts";
import { Callout, PullQuote, Figure } from "@bramwell/craft/article";
```

Charts are HTML first: labels and values are real text (selectable, measured by the page check, readable without colour); SVG draws only lines. Each chart carries a screen-reader sentence.

## Share cards

```tsx
import { HeadlineCard, NumberCard, ChartCard, ScorecardCard, EntityCard, CARD } from "@bramwell/craft/cards";
new ImageResponse(<NumberCard brand={BRAND} value="6.20%" label="of ChatGPT answers cite reddit.com" />, { ...CARD, fonts });
```

`brand` names the site's light tokens and the three font families the caller loads into satori. The kit draws bars as boxes, never SVG text, so every template works in `next/og` and in a `satori` + `resvg` script.

## Page check

The reader-defect checks are unchanged. Two opt-ins exist for intentional composition: `data-layered` on an ancestor marks display type that deliberately overlaps (the overlap check skips it), and the known-interface tasks accept `data-craft-search`, `data-craft-table` and `data-craft-state` on any site's searchable table.

## Develop

```
npm install && npm test        # builds dist/ then runs node --test
npm run pack                   # writes ../../bramwell-craft-<version>.tgz
```

## Changes

### 0.2.0
- Fixed `LineChart` and `Sparkline` SVG `viewBox` padding so endpoint markers (`r="5"` / `r="1.6"`) never clip on the right, top, or bottom edges (e.g. `Dec 6` on Presspool, crawler charts on Paralax).
- Added `scale="log"` (`log10(v + 1)` with `niceLogTicks`) and per-series `color` overrides to `LineChart`.
- Shipped three progressive-enhancement client islands under `@bramwell/craft/client`: `InteractiveLineChart` (hover crosshair, auto-flipping tooltip with deltas, `Log / Linear` toggle, clickable series legend, optional metric tabs, crisp HTML circular markers), `InteractiveDataTable` (instant search, multi-facet pill filters, baseline-locked sortable headers with `aria-sort`, pagination, and `data-craft-*` page-check hooks), and `InteractiveHeatmap` (hover/focus/click inspection with evidence drawer).

### 0.1.3
- `ScorecardCard` lays its columns and bars out in fixed pixels like `ChartCard`: a Yoga flex item does not shrink by default, so a flex-grown column beside a wide label overflowed the card and its percentage fill ran to the edge. Both cards are now rendered through satori in the tests, and a full bar under the widest label must end inside the card.

### 0.1.2
- `BarChart` and `Heatmap` keep linked rows in the accessibility tree (only the drawn tracks, cells and column heads are hidden), so a link in a label is reachable by keyboard and screen reader. Unlinked charts keep the single spoken sentence.

### 0.1.1
Five findings from the first nine adopters, fixed at the source:
- `BarChart` fills are blocks (a span with a width but no block display rendered empty).
- The dark fallbacks sit in `@layer craft-tokens` and the system-dark guard uses `:where()`, so a site's own `:root` mapping, including `light-dark()` tokens, always wins.
- Collapsed phone tables wrap their `data-label` headers and let cells shrink, so a long header no longer widens the page.
- `Heatmap` scrolls inside its box on a narrow viewport.
- `ChartCard` lays its columns out in fixed pixels, so a full-width bar cannot shrink its label under Satori.
