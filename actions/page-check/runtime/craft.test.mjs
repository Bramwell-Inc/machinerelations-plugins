import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { editorialPaths, exercise, observePaint, taskPaths, taskFor, SEARCHABLE_TABLE } from './craft.mjs';

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch {}

const site = 'https://authoritytech.io';
const manifest = urls => '<!-- editorial-witness v1\n' + JSON.stringify(urls.map(url => ({ url, mode: 'new' }))) + '\n-->';
test('guarded publication routes are exact, scoped, deduplicated and independent of the six filename guesses', () => {
  const edits = Array.from({ length: 12 }, (_, i) => '/curated/page-' + i);
  const body = manifest([...edits.map(path => site + path), site + edits[0] + '/', 'https://other.com/blog/x',
    site + '/api/internal', site + '/blog/x?q=y', site + '/blog/../x', site + '//other.com', site + '/blog/%2e%2e']);
  assert.deepEqual(editorialPaths(body, site), edits);
  assert.deepEqual(editorialPaths('<!-- editorial-witness v1\ninvalid\n-->', site), []);
  assert.deepEqual(editorialPaths(manifest(Array(101).fill(site + '/blog/a')), site), []);
  assert.deepEqual(editorialPaths(body, ''), []);
});
test('only exercise explicitly known reader actions', () => {
  assert.equal(taskFor('other.example', '/index'), undefined);
  assert.deepEqual(taskPaths('machinerelations.ai', new Map([['/', ['/index','/tools']]])), ['/index']);
  assert.ok(taskFor('christianlehman.com', '/blog/example'));
});
test('a successful render cannot mask a broken interaction or overflow after use', async () => {
  const page = { setDefaultTimeout() {}, waitForTimeout() {}, evaluate: () => 122 };
  const result = { defects: [] };
  await exercise(page, ['ranking', () => {}], result);
  assert.equal(result.task.passed, false);
  await exercise(page, ['ranking', () => { throw Error('stale'); }], result);
  assert.deepEqual(result.defects.map(d => d.kind), ['after-overflow', 'interaction']);
});
test('layout shifts use the worst session window and exclude recent input', () => {
  const callbacks = {};
  const window = {};
  class Observer {
    static supportedEntryTypes = ['layout-shift', 'event', 'largest-contentful-paint'];
    constructor(fn) { this.fn = fn; }
    observe({ type }) { callbacks[type] = entries => this.fn({ getEntries: () => entries }); }
  }
  Function('window', 'PerformanceObserver', '(' + observePaint.toString() + ')()')(window, Observer);
  callbacks['layout-shift']([{ startTime: 10, value: .02 }, { startTime: 110, value: .05 },
    { startTime: 300, value: 1, hadRecentInput: true }, { startTime: 1300, value: .06 }]);
  callbacks.event([{ duration: 900 }, { duration: 56, interactionId: 2 }]);
  assert.deepEqual(window.__pageCheckLab, { lcpMs: null, cls: .07, eventMs: 56 });
});
test('the index lookup speaks the searchable-table contract and still understands the older class names', () => {
  const source = taskFor('machinerelations.ai', '/index')[1].toString();
  for (const selector of Object.values(SEARCHABLE_TABLE)) assert.ok(source.includes(selector), selector);
  for (const legacy of ['.mri-live-table', '.mri-controls-search', '.mri-table-state']) assert.ok(source.includes(legacy), legacy);
});

// A live searchable table in both dialects: the craft marks alone, and the older mri-* class names alone.
const searchable = (wrapper, state, search) => `<section ${wrapper}><p ${state}>688 domains</p><input ${search} type="search">
<table><tbody><tr><td><a href="/index/domains/reddit.com">reddit.com</a></td></tr><tr><td><a href="/index/domains/wikipedia.org">wikipedia.org</a></td></tr></tbody></table></section>
<script>const input = document.querySelector('input'); input.addEventListener('input', () => { let n = 0;
  for (const row of document.querySelectorAll('tbody tr')) { const hit = row.textContent.includes(input.value); row.hidden = !hit; n += hit; }
  document.querySelector('p').textContent = n + ' matching domains'; });</script>`;
test('the index lookup reads its links through a data-craft-table wrapper and through the older mri markup', { skip: chromium ? false : 'playwright is not installed in this runtime' }, async () => {
  const browser = await chromium.launch();
  try {
    for (const html of [searchable('data-craft-table', 'data-craft-state', 'data-craft-search'), searchable('class="mri-live-table"', 'class="mri-table-state"', 'class="mri-controls-search"')]) {
      const page = await browser.newPage();
      await page.setContent(html);
      const result = { defects: [] };
      await exercise(page, taskFor('machinerelations.ai', '/index'), result);
      assert.deepEqual(result, { defects: [], task: { name: 'source lookup', passed: true } });
      await page.close();
    }
  } finally { await browser.close(); }
});
