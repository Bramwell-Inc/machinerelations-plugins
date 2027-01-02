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
  { key: 'source', header: 'Source', render: (r) => h('a', { href: `#${r.source}` }, r.source) },
  { key: 'type', header: 'Source type' },
  { key: 'rate', header: 'Equal-engine rate', num: true },
  { key: 'runs', header: 'Cited runs', num: true },
  { key: 'engines', header: 'Engines' },
  { key: 'confidence', header: 'Confidence' },
];

function shell({ title, body, cssText, kind }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <style>
    :root { color-scheme: light; }
    html, body { margin: 0; }
    body { font: 16px/1.5 Georgia, "Times New Roman", serif; color: CanvasText; background: Canvas; }
    .demo-nav { display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; padding: 0.75rem 1rem; }
    .demo-nav a { color: inherit; }
    main { padding: 0 1rem 3rem; }
    ${cssText}
    ${kind === 'before' ? `
      h1 span { display: inline; }
      .tiny a, .tiny button { font-size: 12px; line-height: 16px; padding: 0; min-height: 0; min-width: 0; }
      .wide { min-width: 720px; }
      .intro { max-width: 90ch; }
    ` : `
      .demo-nav a, .demo-nav button { min-height: 44px; min-width: 44px; display: inline-flex; align-items: center; justify-content: center; }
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
      title: 'Reddit is cited in 8.68% of answers',
      deck: 'Equal-engine rate across six engines. The ranking is the answer; method sits below.',
      verdict: 'Reddit leads the cited-source index.',
      stat: '8.68%',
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
        summary: 'Reddit 8.68 percent; the next source is lower. Full ranking is in the table.',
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
