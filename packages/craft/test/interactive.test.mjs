import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement as h } from 'react';
import { LineChart, Sparkline, niceLogTicks, logTransform, fmt } from '../dist/charts/index.js';
import { InteractiveLineChart, InteractiveDataTable, InteractiveHeatmap } from '../dist/client/index.js';

test('LineChart and Sparkline keep endpoint circles strictly inside SVG viewBox bounds', () => {
  const html = renderToStaticMarkup(
    h(LineChart, {
      series: [{ name: 'USD', values: [10, 40, 25], color: '#38bdf8' }],
      labels: ['Nov 23', 'Nov 30', 'Dec 6'],
      unit: '$',
      compact: true,
    }),
  );
  const vbMatch = html.match(/viewBox="(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)"/);
  assert.ok(vbMatch, 'expected viewBox');
  const [, vx, vy, vw, vh] = vbMatch.map(Number);
  const circleMatch = html.match(/<circle[^>]*cx="([\d.]+)"[^>]*cy="([\d.]+)"[^>]*r="([\d.]+)"/);
  assert.ok(circleMatch, 'expected endpoint circle');
  const [, cx, cy, r] = circleMatch.map(Number);
  assert.ok(cx + r <= vx + vw, `circle right ${cx + r} exceeds viewBox right ${vx + vw}`);
  assert.ok(cx - r >= vx, `circle left ${cx - r} precedes viewBox left ${vx}`);
  assert.ok(cy + r <= vy + vh, `circle bottom ${cy + r} exceeds viewBox bottom ${vy + vh}`);
  assert.ok(cy - r >= vy, `circle top ${cy - r} precedes viewBox top ${vy}`);

  const sparkHtml = renderToStaticMarkup(h(Sparkline, { values: [1, 4, 2], label: 'trend' }));
  const svb = sparkHtml.match(/viewBox="(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)"/).slice(1).map(Number);
  const sc = sparkHtml.match(/<circle[^>]*cx="([\d.]+)"[^>]*cy="([\d.]+)"[^>]*r="([\d.]+)"/).slice(1).map(Number);
  assert.ok(sc[0] + sc[2] <= svb[0] + svb[2], 'sparkline dot must not clip right edge');
});

test('log scale separates multi-order-of-magnitude values cleanly including zero', () => {
  assert.equal(logTransform(0), 0);
  assert.ok(logTransform(100) > logTransform(10));
  const ticks = niceLogTicks(560000);
  assert.equal(ticks[0], 0);
  assert.ok(ticks[ticks.length - 1] >= 560000);
  const html = renderToStaticMarkup(
    h(LineChart, {
      series: [
        { name: 'Cloudflare', values: [1000, 560000] },
        { name: 'Googlebot', values: [200, 4200] },
      ],
      labels: ['Dec 1', 'Dec 13'],
      scale: 'log',
      compact: true,
    }),
  );
  assert.match(html, /craft-line__path/);
});

test('InteractiveLineChart SSR renders accessible markup, scale switch, tabs, and non-SVG circular markers', () => {
  const html = renderToStaticMarkup(
    h(InteractiveLineChart, {
      title: 'Daily AI Crawler Traffic',
      labels: ['Dec 1', 'Dec 6', 'Dec 13'],
      allowScaleToggle: true,
      defaultScale: 'log',
      compact: true,
      series: [
        { name: 'Cloudflare', values: [10000, 560000, 167000], color: '#38bdf8' },
        { name: 'OAI-SearchBot', values: [500, 1200, 890], color: '#f59e0b' },
      ],
    }),
  );
  assert.match(html, /role="figure"/);
  assert.match(html, /craft-sr">/);
  assert.match(html, /aria-pressed="true"[^>]*data-scale="log"/);
  assert.match(html, /craft-iline__legend-btn/);
  assert.match(html, /craft-iline__marker/);
  // InteractiveLineChart renders HTML circular markers rather than stretched SVG circles
  assert.doesNotMatch(html, /<circle /);
});

test('InteractiveLineChart and InteractiveDataTable handle empty & single-point edge cases cleanly', () => {
  const emptyChart = renderToStaticMarkup(
    h(InteractiveLineChart, { labels: ['Dec 13'], series: [{ name: 'A', values: [null] }], allowScaleToggle: true }),
  );
  assert.match(emptyChart, /role="figure"/);

  const emptyTable = renderToStaticMarkup(
    h(InteractiveDataTable, {
      columns: [{ key: 'a', header: 'A', sortable: true }],
      rows: [],
      emptyMessage: 'Nothing found.',
    }),
  );
  assert.match(emptyTable, /Nothing found\./);
});

test('InteractiveDataTable SSR renders semantic table, search hook, facet pills, and aria-sort headers', () => {
  const html = renderToStaticMarkup(
    h(InteractiveDataTable, {
      ranked: true,
      searchable: true,
      searchPlaceholder: 'Search publications',
      defaultSort: { key: 'runs', dir: 'desc' },
      columns: [
        { key: 'name', header: 'Publication', sortable: true },
        { key: 'runs', header: 'Cited runs', num: true, sortable: true },
      ],
      facets: [
        {
          id: 'tier',
          label: 'Status',
          options: [{ value: 'ranked', label: 'Ranked' }],
          match: (r, v) => r.tier === v,
        },
      ],
      rows: [
        { name: 'Forbes', runs: 1381, tier: 'ranked' },
        { name: 'TechRadar', runs: 1276, tier: 'ranked' },
      ],
    }),
  );
  assert.match(html, /data-craft-search=""/);
  assert.match(html, /data-craft-table=""/);
  assert.match(html, /data-craft-state=""/);
  assert.match(html, /aria-sort="descending"/);
  assert.match(html, /craft-table__sort/);
  assert.match(html, /Forbes/);
  assert.match(html, /2 total/);
});

test('InteractiveHeatmap SSR renders button cells, accessible labels, and evidence inspector', () => {
  const html = renderToStaticMarkup(
    h(InteractiveHeatmap, {
      title: '6-engine consensus',
      columns: ['ChatGPT', 'Claude'],
      unit: '%',
      rows: [
        {
          label: 'HubSpot',
          href: '/brands/hubspot',
          values: [42.1, 38.5],
          details: [
            { summary: 'Named in 42.1% of CRM buyer prompts.', meta: '120 runs · Dec 2026' },
            { summary: 'Named in 38.5% of CRM buyer prompts.', meta: '110 runs · Dec 2026' },
          ],
        },
      ],
    }),
  );
  assert.match(html, /<button type="button" class="craft-heat__cell craft-iheat__cell"/);
  assert.match(html, /aria-label="HubSpot, ChatGPT: 42%/);
  assert.match(html, /craft-iheat__inspector/);
  assert.match(html, /Named in 42\.1% of CRM buyer prompts\./);
});

test('fmt formats negative currency with minus sign before the currency symbol', () => {
  assert.equal(fmt(-2100000000, { unit: '$', compact: true }), '-$2.1B');
  assert.equal(fmt(-514000000, { unit: '$', compact: true }), '-$514M');
  assert.equal(fmt(-50, { unit: '€' }), '-€50');
  assert.equal(fmt(-0, { unit: '$' }), '$0');
  assert.equal(fmt(2200000000, { unit: '$', compact: true }), '$2.2B');
});

test('InteractiveLineChart supports hideReadout, compactReadout=false, activeIndex crosshair, and null-gap area paths', () => {
  const exactHtml = renderToStaticMarkup(
    h(InteractiveLineChart, {
      title: 'Verified requests by crawler',
      labels: ['Dec 11', 'Dec 12', 'Dec 13'],
      compact: true,
      compactReadout: false,
      activeIndex: 1,
      series: [{ name: 'Googlebot', values: [11000, 13433, 12500] }],
    }),
  );
  assert.match(exactHtml, /13,433/, 'readout must display full number when compactReadout is false');
  assert.match(exactHtml, /craft-iline__crosshair/, 'controlled activeIndex renders crosshair');

  const hiddenReadoutHtml = renderToStaticMarkup(
    h(InteractiveLineChart, {
      title: 'Synced chart',
      labels: ['Dec 11', 'Dec 12', 'Dec 13'],
      hideReadout: true,
      activeIndex: 1,
      series: [{ name: 'A', values: [10, null, 30] }],
    }),
  );
  assert.doesNotMatch(hiddenReadoutHtml, /craft-iline__readout/);

  // Null-gap area path splits cleanly into two closed polygons instead of bridging the gap
  const gapHtml = renderToStaticMarkup(
    h(InteractiveLineChart, {
      labels: ['D1', 'D2', 'D3', 'D4', 'D5'],
      area: true,
      series: [{ name: 'S', values: [10, 20, null, 15, 25] }],
    }),
  );
  const areaMatch = gapHtml.match(/class="craft-line__area" d="([^"]+)"/);
  assert.ok(areaMatch, 'expected area path');
  assert.equal((areaMatch[1].match(/Z/g) || []).length, 2, 'each contiguous non-null segment closes separately');
});
