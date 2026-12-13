import test from 'node:test';
import assert from 'node:assert/strict';
import { HeadlineCard, NumberCard, ChartCard, ScorecardCard, EntityCard, fit, CARD } from '../dist/cards/index.js';
import { themeScript } from '../dist/index.js';
import satori from 'satori';
import { readFileSync } from 'node:fs';

const brand = { name: 'Machine Relations', domain: 'machinerelations.ai', bg: '#0a0a0b', fg: '#ededf0', muted: '#a8aab6', accent: '#7eacb5', line: '#2a2a30', display: 'Lora', body: 'DM Sans', mono: 'IBM Plex Mono' };

/** satori calls function components itself; do the same so the tree is plain boxes. */
function resolve(node) {
  if (!node || typeof node !== 'object') return node;
  if (typeof node.type === 'function') return resolve(node.type(node.props));
  const kids = node.props?.children;
  const children = Array.isArray(kids) ? kids.flat().map(resolve) : resolve(kids);
  return { ...node, props: { ...node.props, children } };
}
function walk(node, visit) {
  if (!node || typeof node !== 'object') return;
  visit(node);
  const kids = node.props?.children;
  for (const k of Array.isArray(kids) ? kids.flat() : [kids]) walk(k, visit);
}

test('every card is a 1200x630 tree of flex boxes satori can lay out', () => {
  const cards = [
    HeadlineCard({ brand, kicker: 'Research', title: 'Which sources AI answer engines cite when buyers ask', dek: 'A long dek'.repeat(4), meta: 'Dec 2026' }),
    NumberCard({ brand, value: '6.20%', label: 'of ChatGPT answers cite reddit.com', context: 'Release 2026-12' }),
    ChartCard({ brand, title: 'Top cited sources', bars: [{ label: 'reddit.com', value: 6.2, display: '6.20%', hl: true }, { label: 'wikipedia.org', value: 4.1, display: '4.10%' }] }),
    ScorecardCard({ brand, subject: 'example.com', score: '72', scoreLabel: 'AI visibility score', rows: [{ label: 'Citations', value: 80 }, { label: 'Entity', value: 50, display: '50/100' }] }),
    EntityCard({ brand, name: 'Curium', descriptor: 'Seed, $9M', facts: [{ k: 'Round', v: '$9M' }, { k: 'Stage', v: 'Seed' }] }),
  ];
  for (const card of cards.map(resolve)) {
    assert.equal(card.type, 'div');
    assert.equal(card.props.style.width, CARD.width);
    assert.equal(card.props.style.height, CARD.height);
    walk(card, (n) => {
      if (n.type === 'div' && Array.isArray(n.props.children) && n.props.children.filter((c) => c != null && c !== false).length > 1) {
        assert.equal(n.props.style?.display, 'flex', 'multi-child boxes must be flex');
      }
    });
  }
});

test('fit shortens on a word boundary', () => {
  assert.equal(fit('short', 10), 'short');
  assert.equal(fit('a very long title that keeps going on and on', 20), 'a very long title…');
});

test('the theme script applies a stored choice before paint and leaves the system default alone', () => {
  const run = (stored, mode) => {
    const h = { attrs: {}, cls: new Set(), style: {}, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; }, classList: { add: (c) => h.cls.add(c), remove: (...c) => c.forEach((x) => h.cls.delete(x)) } };
    const localStorage = { getItem: () => stored };
    Function('document', 'localStorage', themeScript({ mode }))({ documentElement: h }, localStorage);
    return h;
  };
  assert.equal(run('dark', 'attribute').attrs['data-theme'], 'dark');
  assert.equal(run(null, 'attribute').attrs['data-theme'], undefined);
  assert.equal(run('junk', 'attribute').style.colorScheme, 'light dark');
  assert.deepEqual([...run('light', 'class').cls], ['light']);
  assert.throws(() => themeScript({ storageKey: "x');alert(1);('" }), /storageKey/);
});

test('ChartCard keeps fixed pixel columns so a full bar cannot shrink its label (a_0720)', () => {
  const card = resolve(ChartCard({ brand, kicker: 'K', title: 'T', bars: [{ label: 'Exa', value: 500, display: '$500M' }, { label: 'B', value: 10, display: '$10M' }] }));
  const flat = []; (function walk(n) { if (!n || typeof n !== 'object') return; flat.push(n); const c = n.props?.children; (Array.isArray(c) ? c : [c]).forEach(walk); })(card);
  const labels = flat.filter((n) => n.props?.style?.width === 300);
  assert.equal(labels.length, 2);
  for (const l of labels) assert.equal(l.props.style.flexShrink, 0);
  const tracks = flat.filter((n) => n.props?.style?.height === 18 && typeof n.props?.style?.width === 'number' && n.props.style.width > 300);
  assert.ok(tracks.length >= 2);
  const fills = flat.filter((n) => n.props?.style?.height === 18 && typeof n.props?.style?.width === 'number' && n.props.style.width <= 1200 - 128 - 300 - 120 - 40 && n.props?.style?.backgroundColor === brand.accent);
  assert.equal(fills.length, 2);
  assert.equal(fills[0].props.style.width, 612);
});

// satori prints each box's layout on its element; the bars are the accent-filled boxes with a bar's height.
const bars = (svg, fill) => [...svg.matchAll(/<(?:rect|path) x="([\d.]+)" y="[\d.]+" width="([\d.]+)" height="(1[08])" fill="([^"]+)"/g)]
  .filter((m) => m[4] === fill).map((m) => ({ x: +m[1], width: +m[2] }));
test('a full bar under the widest label stays inside the card when satori lays it out (a_0720)', async () => {
  const fonts = [{ name: 'Face', data: readFileSync(new URL('./fixtures/dm-sans-400.ttf', import.meta.url)), weight: 400, style: 'normal' }]; // DM Sans, OFL 1.1
  const face = { ...brand, display: 'Face', body: 'Face', mono: 'Face' };
  const label = 'W'.repeat(40); // fit() cuts it to the template's limit; W is the widest glyph
  const render = (card) => satori(card, { width: CARD.width, height: CARD.height, fonts });
  const chart = await render(ChartCard({ brand: face, kicker: 'K', title: 'T', bars: [{ label, value: 1, display: '100.00%' }, { label: 'b', value: 0.5, display: '50.00%' }] }));
  const score = await render(ScorecardCard({ brand: face, subject: 'example.com', score: '100', scoreLabel: 'L', rows: [{ label, value: 100, display: '100/100' }, { label: 'Half', value: 1, max: 2 }] }));
  for (const [svg, track] of [[chart, 612], [score, 539]]) {
    const fills = bars(svg, face.accent);
    assert.deepEqual(fills.map((f) => f.width), [track, Math.round(track / 2)]);
    for (const f of fills) assert.ok(f.x + f.width <= CARD.width - CARD.pad, `${f.x}+${f.width} runs past the card's padding`);
  }
});
