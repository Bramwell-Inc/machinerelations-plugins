# @bramwell/craft (v0.3.0 — Headless)

Headless shared functional utilities for Bramwell and AuthorityTech properties.

`@bramwell/craft` provides **zero opinionated visual skinning**. Every property owns 100% of its palette, atmosphere, lighting, surfaces, typography, charts, tables, and interactive controls.

## What `@bramwell/craft` owns

- **Markdown directive parser (`@bramwell/craft/article`)**: `renderArticle`, `toPlainMarkdown`, `remarkCraftDirectives`, `rehypeCraft`, `slug`, and semantic structural wrappers (`Article`, `Figure`, `Callout`, `PullQuote`, `Stat`).
- **OG / share-card generator (`@bramwell/craft/cards`)**: Satori card primitives (`HeadlineCard`, `NumberCard`, `EntityCard`, `ScorecardCard`, `CARD`, `fit`).
- **Headless data, scale & theme helpers (`@bramwell/craft/headless` & `@bramwell/craft/client`)**: `filterRows`, `sortRows`, `paginateRows`, `useTableState`, `useTheme`, `themeScript`, `applyTheme`, `fmt`, `niceTicks`, `niceLogTicks`, `logTransform`, `sparkPath`.
- **Structural-only CSS (`@bramwell/craft/base.css`)**: `.craft-sr` screen-reader utility, responsive table/heatmap horizontal overflow containment, and `prefers-reduced-motion` safety — zero hardcoded colors, zero hairlines, zero mono-uppercase kickers, and zero boxed theme toggles.
