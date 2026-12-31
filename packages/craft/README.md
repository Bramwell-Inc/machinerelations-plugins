# @bramwell/craft (v0.3.1 — Headless)

Headless shared functional utilities for Bramwell and AuthorityTech properties.

`@bramwell/craft` provides **zero opinionated visual skinning**. Every property owns 100% of its palette, atmosphere, lighting, surfaces, typography, charts, tables, and interactive controls.

## What `@bramwell/craft` owns

- **Markdown directive parser (`@bramwell/craft/article`)**: `renderArticle`, `toPlainMarkdown`, `remarkCraftDirectives`, `rehypeCraft`, `slug`, and semantic structural wrappers (`Article`, `Figure`, `Callout`, `PullQuote`, `Stat`).
- **OG / share-card generator (`@bramwell/craft/cards`)**: Satori card primitives (`HeadlineCard`, `NumberCard`, `EntityCard`, `ScorecardCard`, `CARD`, `fit`). A card is 1200×630 under any satori: `Box` is `box-sizing: border-box` (satori sized boxes that way until 0.42 and sizes them content-box since), so a width or height you give a `Box` includes its padding and border. Pass `boxSizing: 'content-box'` in its `style` for the other model.
- **Headless data, scale & theme helpers (`@bramwell/craft/headless` & `@bramwell/craft/client`)**: `filterRows`, `sortRows`, `paginateRows`, `useTableState`, `useTheme`, `themeScript`, `applyTheme`, `fmt`, `niceTicks`, `niceLogTicks`, `logTransform`, `sparkPath`.
- **Structural-only CSS (`@bramwell/craft/base.css`)**: `.craft-sr` screen-reader utility, responsive table/heatmap horizontal overflow containment, and `prefers-reduced-motion` safety — zero hardcoded colors, zero hairlines, zero mono-uppercase kickers, and zero boxed theme toggles.
