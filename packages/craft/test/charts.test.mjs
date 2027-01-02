import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement as h } from 'react';
import { BarChart, LineChart, Heatmap, Sparkline, sparkPath, niceTicks, fmt } from '../dist/charts/index.js';
import { DataTable } from '../dist/table/index.js';

test('bars scale to the ceiling and keep real text', () => {
  const html = renderToStaticMarkup(h(BarChart, { title: 'Rates', unit: '%', items: [{ label: 'a', value: 50, hl: true }, { label: 'b', value: 25 }, { label: 'c', value: null }] }));
  assert.match(html, /role="figure" aria-label="Rates"/);
  assert.match(html, /craft-sr">a 50%; b 25%; c —</);
  assert.match(html, /data-hl=""[^>]*aria-hidden="true"><span class="craft-bars__label">a<\/span><span class="craft-bars__track" aria-hidden="true"><span class="craft-bars__fill" style="--w:100%"/);
  assert.match(html, /--w:50%/);
  assert.match(html, /--w:0%/);
});

test('ticks are round numbers that cover the data', () => {
  assert.deepEqual(niceTicks(0, 6.2), [0, 2, 4, 6, 8]);
  assert.deepEqual(niceTicks(0, 100), [0, 20, 40, 60, 80, 100]);
  assert.deepEqual(niceTicks(0, 0.37, 4), [0, 0.1, 0.2, 0.3, 0.4]);
  assert.equal(fmt(1204), '1,204');
  assert.equal(fmt(6.2, { unit: '%' }), '6.2%');
  assert.equal(fmt(9_000_000, { unit: '$', compact: true }), '$9M');
  assert.equal(fmt(null), '—');
});

test('line chart draws one path per series and labels ends', () => {
  const html = renderToStaticMarkup(h(LineChart, { series: [{ name: 'ChatGPT', values: [1, 2, null, 4] }, { name: 'Claude', values: [2, 2, 3, 3] }], labels: ['Sep', 'Oct', 'Nov', 'Dec'], unit: '%' }));
  assert.equal((html.match(/class="craft-line__path"/g) || []).length, 2);
  assert.match(html, /craft-line__x"><span>Sep<\/span><span>Oct<\/span><span>Nov<\/span><span>Dec<\/span>/);
  assert.match(html, /craft-line__legend/);
  assert.match(html, /M0\.0,/);
});

test('heatmap cells carry a normalised value and their number', () => {
  const html = renderToStaticMarkup(h(Heatmap, { columns: ['A', 'B'], rows: [{ label: 'r', values: [10, null] }], max: 20, unit: '%' }));
  assert.match(html, /--craft-heat-cols:2/);
  assert.match(html, /craft-heat__cell" style="--v:0\.500">10%</);
  assert.match(html, /data-empty="">—</);
});

test('sparkline path spans the box', () => {
  const { line, end } = sparkPath([1, 3, 2]);
  assert.match(line, /^M0\.00,/);
  assert.ok(end && Math.abs(end.x - 100) < 1e-6);
  assert.match(renderToStaticMarkup(h(Sparkline, { values: [1, 2], label: 'up' })), /role="img" aria-label="up"/);
});

test('data table marks numerics, leads and highlights', () => {
  const html = renderToStaticMarkup(h(DataTable, {
    kicker: 'Release 2026-12', caption: 'Cited domains', ranked: true, sticky: true, max: 10,
    columns: [{ key: 'domain', header: 'Domain' }, { key: 'rate', header: 'Rate', num: true, bar: true }],
    rows: [{ domain: 'reddit.com', rate: 6.2 }, { domain: 'x.com', rate: 1 }], highlight: (r) => r.domain === 'x.com',
  }));
  assert.match(html, /data-collapse="cards" data-sticky="" data-cols="3"/);
  assert.match(html, /<caption><span class="craft-kicker">Release 2026-12<\/span>Cited domains<\/caption>/);
  assert.match(html, /<td class="craft-table__rank" data-label="Rank" data-rank="">1<\/td><td data-label="Domain" data-align="left" data-lead="" data-primary="">reddit\.com<\/td><td data-label="Rate" data-num="" data-align="right" data-metric=""><span class="craft-bar" style="--w:62%" aria-hidden="true"><\/span>6\.2<\/td>/);
  assert.match(html, /<tr data-hl=""><td class="craft-table__rank"/);
});

test('linked rows stay reachable by assistive tech (website PR 1782 page-check blocker)', async () => {
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { createElement: h } = await import('react');
  const { BarChart, Heatmap } = await import('../dist/charts/index.js');
  const plain = renderToStaticMarkup(h(BarChart, { items: [{ label: 'a', value: 1 }] }));
  assert.match(plain, /craft-bars__row"[^>]*aria-hidden="true"/);
  assert.match(plain, /craft-sr/);
  const linked = renderToStaticMarkup(h(BarChart, { items: [{ label: 'a', value: 1, href: '/a' }, { label: 'b', value: 2 }] }));
  assert.doesNotMatch(linked, /craft-bars__row"[^>]*aria-hidden/);
  assert.match(linked, /craft-bars__track" aria-hidden="true"/);
  assert.doesNotMatch(linked, /craft-sr/);
  const heat = renderToStaticMarkup(h(Heatmap, { columns: ['x'], rows: [{ label: 'r', values: [1], href: '/r' }] }));
  assert.doesNotMatch(heat, /class="craft-heat" [^>]*aria-hidden/);
  assert.match(heat, /craft-heat__cell"[^>]*aria-hidden="true"/);
  assert.match(heat, /<a href="\/r">r<\/a>/);
});
