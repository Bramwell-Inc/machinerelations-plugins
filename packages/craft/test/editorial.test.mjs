import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement as h } from 'react';
import { EditorialHero, Disclosure } from '../dist/article/index.js';
import { DataTable, boundRows } from '../dist/table/index.js';
import { ChartFrame } from '../dist/charts/index.js';
import { EvidenceTabs, DotPlot, InteractiveDataTable } from '../dist/client/index.js';

test('EditorialHero keeps a plain H1 and answer slots', () => {
  const html = renderToStaticMarkup(h(EditorialHero, {
    eyebrow: 'Index · 2 Jan 2027',
    title: 'Reddit leads the cited-source index',
    deck: 'Equal-engine rate across six engines. Methodology sits below the answer.',
    verdict: 'YouTube is second at 8.08%.',
    stat: { value: '8.68%', label: 'of answers cite reddit.com' },
    cta: h('a', { href: '/index' }, 'Open the index'),
  }));
  assert.match(html, /<header class="craft-hero">/);
  assert.match(html, /<h1>Reddit leads the cited-source index<\/h1>/);
  assert.match(html, /craft-hero__deck/);
  assert.match(html, /craft-hero__verdict">YouTube is second at 8\.08%\./);
  assert.match(html, /craft-hero__stat-value">8\.68%/);
  assert.match(html, /craft-hero__stat-label">of answers cite reddit\.com/);
  assert.match(html, /craft-hero__cta"><a href="\/index">Open the index<\/a>/);
  assert.doesNotMatch(html, /<h1>[^<]*<span/);
});

test('EditorialHero drops a verdict that restates the H1 or the stat', () => {
  const html = renderToStaticMarkup(h(EditorialHero, {
    title: 'Reddit leads the cited-source index',
    verdict: 'Reddit leads the cited-source index.',
    stat: '8.68%',
  }));
  assert.doesNotMatch(html, /craft-hero__verdict/);
  assert.match(html, /craft-hero__stat-value">8\.68%/);
});

test('Disclosure uses native details/summary and stays closed by default', () => {
  const html = renderToStaticMarkup(h(Disclosure, { summary: 'Methodology' }, h('p', null, 'Equal-engine rates.')));
  assert.match(html, /<details class="craft-disclosure"><summary>Methodology<\/summary>/);
  assert.match(html, /craft-disclosure__body"><p>Equal-engine rates\.<\/p>/);
  assert.doesNotMatch(html, / open/);
});

test('boundRows defaults to 25 and 0 means unbounded', () => {
  const rows = Array.from({ length: 40 }, (_, i) => i);
  assert.equal(boundRows(rows).visible.length, 25);
  assert.equal(boundRows(rows).rest.length, 15);
  assert.equal(boundRows(rows, 0).visible.length, 40);
  assert.equal(boundRows(rows, Infinity).rest.length, 0);
});

test('DataTable renders the first 25 rows and parks the rest in a template', () => {
  const rows = Array.from({ length: 40 }, (_, i) => ({ name: `Row ${i + 1}`, n: i + 1 }));
  const html = renderToStaticMarkup(h(DataTable, {
    columns: [{ key: 'name', header: 'Name' }, { key: 'n', header: 'N', num: true }],
    rows,
    caption: 'Forty rows',
  }));
  assert.match(html, /data-cols="2"/);
  assert.equal((html.match(/<tr/g) || []).length, 26); // header + 25 body rows; the rest stay out of the live table
  assert.match(html, /Show 15 more/);
  assert.match(html, /Row 1/);
  assert.match(html, /Row 25/);
  assert.doesNotMatch(html, /Row 26/);
});

test('DataTable initialRows=0 renders every row', () => {
  const rows = Array.from({ length: 30 }, (_, i) => ({ name: `R${i}`, n: i }));
  const html = renderToStaticMarkup(h(DataTable, {
    initialRows: 0,
    columns: [{ key: 'name', header: 'Name' }, { key: 'n', header: 'N', num: true }],
    rows,
  }));
  assert.doesNotMatch(html, /craft-show-more/);
  assert.equal((html.match(/<tr/g) || []).length, 31);
});

test('ChartFrame exposes a text summary beside the plot', () => {
  const html = renderToStaticMarkup(h(ChartFrame, { title: 'Mentions', summary: 'Stripe leads with 1,052 mentions.', note: 'One answer can name several brands.' }, h('div', null, 'plot')));
  assert.match(html, /<figure class="craft-chart-frame craft-chart">/);
  assert.match(html, /craft-sr">Stripe leads with 1,052 mentions\./);
  assert.match(html, /craft-chart-frame__plot"><div>plot<\/div>/);
});

test('EvidenceTabs SSR marks the first tab selected', () => {
  const html = renderToStaticMarkup(h(EvidenceTabs, {
    tabs: [
      { id: 'method', label: 'Methodology', content: 'How we counted.' },
      { id: 'caveat', label: 'Caveats', content: 'Sample limits.' },
    ],
  }));
  assert.match(html, /role="tablist"/);
  assert.match(html, /aria-selected="true"[^>]*>Methodology</);
  assert.match(html, /role="tabpanel"/);
  assert.match(html, /How we counted\./);
});

test('DotPlot SSR includes an accessible summary and canvas', () => {
  const html = renderToStaticMarkup(h(DotPlot, {
    title: 'Answer cloud',
    points: [{ x: 1, y: 2, label: 'Stripe' }, { x: 3, y: 4, label: 'Adyen' }],
  }));
  assert.match(html, /<canvas /);
  assert.match(html, /2 points: Stripe \(1, 2\); Adyen \(3, 4\)/);
  assert.match(html, /craft-dotplot-fallback/);
});

test('DataTable infers numeric alignment and marks primary, metric, and hideOnMobile', () => {
  const html = renderToStaticMarkup(h(DataTable, {
    ranked: true,
    columns: [
      { key: 'source', header: 'Source', primary: true },
      { key: 'rate', header: 'Rate', metric: true },
      { key: 'runs', header: 'Runs' },
      { key: 'confidence', header: 'Confidence', hideOnMobile: true },
    ],
    rows: [{ source: 'reddit.com', rate: '8.68%', runs: 3157, confidence: 'A' }],
    initialRows: 0,
  }));
  assert.match(html, /data-primary=""[^>]*>reddit\.com/);
  assert.match(html, /data-metric=""[^>]*>8\.68%/);
  assert.match(html, /data-align="right"[^>]*>8\.68%/);
  assert.match(html, /data-hide-mobile=""[^>]*>A/);
  assert.match(html, /<th[^>]*data-align="right"[^>]*>Rate<\/th>/);
});

test('InteractiveDataTable paginates at 25 rows by default', () => {
  const rows = Array.from({ length: 30 }, (_, i) => ({ name: `N${i}`, runs: i }));
  const html = renderToStaticMarkup(h(InteractiveDataTable, {
    searchable: false,
    columns: [{ key: 'name', header: 'Name' }, { key: 'runs', header: 'Runs', num: true }],
    rows,
  }));
  assert.match(html, /N0/);
  assert.match(html, /N24/);
  assert.doesNotMatch(html, />N25</);
  assert.match(html, /Page 1 of 2/);
  assert.match(html, /data-cols="2"/);
});
