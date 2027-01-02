#!/usr/bin/env node
/** Builds static before/after demo pages for the editorial primitives. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { EditorialHero, Disclosure, Article } from '../dist/article/index.js';
import { DataTable } from '../dist/table/index.js';
import { ChartFrame } from '../dist/charts/index.js';
import { EvidenceTabs } from '../dist/client/index.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const css = fs.readFileSync(path.join(root, '..', 'dist', 'craft.css'), 'utf8');
const oldCss = `/* 0.3.1 structural base, reconstructed for the before page */
.craft-table-wrap{max-width:100%;overflow-x:auto}
.craft-table{width:100%;border-collapse:collapse}
`;

const brand = `
  :root {
    --demo-ground: #f4efe6;
    --demo-ink: #1c1915;
    --demo-muted: #5e574c;
    --demo-accent: #9a3412;
    --demo-surface: #fffdf8;
    --demo-rule: #e0d5c4;
    --craft-font-display: "Palatino Linotype", Palatino, "Iowan Old Style", Georgia, serif;
    --craft-font-body: "Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif;
  }
  html, body { margin: 0; background: var(--demo-ground); color: var(--demo-ink); }
  body { font: 16px/1.5 var(--craft-font-body); }
  .demo-nav { display: flex; flex-wrap: wrap; gap: 0.25rem 0.5rem; padding: 0.75rem 1.25rem; border-bottom: 1px solid var(--demo-rule); background: var(--demo-surface); }
  .demo-nav a { color: var(--demo-ink); text-decoration: none; }
  main { padding: 0 1.25rem 3.5rem; max-width: 72rem; }
  .craft-hero h1, .craft-hero__stat-value { font-family: var(--craft-font-display); }
  .craft-hero__eyebrow, .craft-hero__stat-label, .craft-table caption { color: var(--demo-muted); }
  .craft-hero a, .craft-table a, .demo-nav a:hover { color: var(--demo-accent); }
  .craft-table { background: var(--demo-surface); }
  .craft-show-more { color: var(--demo-accent); }
`;

const rows = Array.from({ length: 80 }, (_, i) => ({
  rank: i + 1,
  source: `source-${String(i + 1).padStart(2, '0')}.example`,
  type: i % 2 ? 'Editorial publication' : 'Community platform',
  rate: `${(8.68 - i * 0.08).toFixed(2)}%`,
  runs: 3200 - i * 27,
  engines: '6 of 6',
  confidence: i < 20 ? 'A' : 'B',
}));

const columns = [
  { key: 'source', header: 'Source', primary: true, render: (r) => h('a', { href: `#${r.source}` }, r.source) },
  { key: 'rate', header: 'Rate', num: true, metric: true },
  { key: 'type', header: 'Type' },
  { key: 'runs', header: 'Runs', num: true },
  { key: 'engines', header: 'Engines' },
  { key: 'confidence', header: 'Conf.', hideOnMobile: true },
];

function shell({ title, body, cssText, kind }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <style>
    ${brand}
    ${cssText}
    ${kind === 'before' ? `
      h1 span { display: inline; }
      .tiny a, .tiny button { font-size: 12px; line-height: 16px; padding: 0; min-height: 0; min-width: 0; }
      .wide { min-width: 720px; }
      .intro { max-width: 90ch; color: var(--demo-muted); }
      .craft-table th { text-align: center; }
    ` : `
      .demo-nav a, .demo-nav button { min-height: 44px; min-width: 44px; display: inline-flex; align-items: center; justify-content: center; padding-inline: 0.5rem; }
    `}
  </style>
</head>
<body>
  <header>
    <nav class="demo-nav" data-top-nav aria-label="Primary">
      <a href="#answer">Index</a>
      <a href="#table">Sources</a>
      <a href="#evidence">Evidence</a>
      <a href="#chart">Chart</a>
    </nav>
  </header>
  <main>
    ${body}
  </main>
</body>
</html>
`;
}

const beforeBody = `
  <p class="intro">The Machine Relations Index is the neutral public benchmark that measures which sources AI answer engines cite. A domain's citation rate is the share of observed answers that cite it at least once. The Index reports rates by category and question type when the sample is large enough. Methodology, caveats, provenance links and the archive sit above the ranking, so a reader on a phone meets the apparatus before the answer.</p>
  <p class="intro">Reproduce both rates. Compare both dates with the same formula. Dataset identity, DOI, Hugging Face and Wikidata identifiers follow. Filters, source-type notes and engine coverage notes follow those.</p>
  <h1><span>Machine</span><span>Relations</span><span>Index</span></h1>
  <p class="tiny"><a href="#table">Jump to ranking</a> · <button type="button">Filters</button></p>
  <div class="craft-table-wrap">
    <table class="craft-table wide">
      <thead><tr><th>Source</th><th>Type</th><th>Rate</th><th>Runs</th><th>Engines</th><th>Confidence</th></tr></thead>
      <tbody>
        ${rows.map((r) => `<tr><td><a href="#${r.source}">${r.source}</a></td><td>${r.type}</td><td>${r.rate}</td><td>${r.runs}</td><td>${r.engines}</td><td>${r.confidence}</td></tr>`).join('')}
      </tbody>
    </table>
  </div>
`;

const afterMarkup = renderToStaticMarkup(
  h('div', { id: 'answer' },
    h(EditorialHero, {
      eyebrow: 'Machine Relations Index · 2 Jan 2027',
      title: 'Reddit leads the cited-source index',
      deck: 'Equal-engine rate across six engines. The ranking is the record; method sits below.',
      verdict: 'YouTube is second at 8.08%.',
      stat: { value: '8.68%', label: 'of answers cite reddit.com' },
      cta: h('a', { href: '#table' }, 'See the ranking'),
    }),
    h('div', { id: 'table' },
      h(DataTable, {
        caption: 'Top cited sources',
        ranked: true,
        columns,
        rows,
      }),
    ),
    h('div', { id: 'chart' },
      h(ChartFrame, {
        title: 'Citation rate, top sources',
        summary: 'Reddit 8.68 percent; YouTube is second. Full ranking is in the table.',
        note: 'Each dot is one source. The table is the accessible record.',
      }, h('p', null, 'Dot plot renders on the client; this frame carries the text summary.')),
    ),
    h(Article, null,
      h('p', null, 'Rates give each engine equal weight. Counts show answers citing each source. Inline links such as ', h('a', { href: '#evidence' }, 'the method note'), ' stay in the prose measure.'),
    ),
    h('div', { id: 'evidence' },
      h(Disclosure, { summary: 'Methodology, caveats, provenance' },
        h('p', null, 'Equal-engine rates. Pooling answers is a different figure. Dataset DOI 10.5281/zenodo.23652423.'),
      ),
      h(EvidenceTabs, {
        tabs: [
          { id: 'method', label: 'Methodology', content: 'Six engines, equal weight, published when the sample is large enough.' },
          { id: 'caveat', label: 'Caveats', content: 'A citation is not a recommendation. Missing coverage is unavailable, never zero.' },
          { id: 'archive', label: 'Archive', content: 'Prior releases stay addressable by date.' },
        ],
      }),
    ),
  ),
);

fs.writeFileSync(path.join(root, 'before.html'), shell({
  title: 'Before · unbounded data template',
  body: beforeBody,
  cssText: oldCss,
  kind: 'before',
}));
fs.writeFileSync(path.join(root, 'after.html'), shell({
  title: 'After · editorial primitives',
  body: afterMarkup,
  cssText: css,
  kind: 'after',
}));
fs.writeFileSync(path.join(root, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Craft editorial demo</title>
<p><a href="./before.html">Before</a> · <a href="./after.html">After</a></p>`);
console.log('wrote demo/before.html and demo/after.html');
