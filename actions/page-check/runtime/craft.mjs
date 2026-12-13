// The guarded publisher already emits one machine-readable witness per PR.
// Its body is untrusted. It can only select local HTML routes, never a host,
// a query string, executable behavior, or a file in the checkout.
export function editorialPaths(body, origin) {
  if (!origin || typeof body !== "string") return [];
  const block = body.match(/<!-- editorial-witness v1\r?\n([^\r\n]+)\r?\n-->/);
  if (!block) return [];
  try {
    const pages = JSON.parse(block[1]);
    if (!Array.isArray(pages) || pages.length > 100) return [];
    const paths = new Set();
    for (const entry of pages) {
      if (typeof entry?.url !== 'string') continue;
      const prefix = new URL(origin).origin;
      if (!entry.url.startsWith(prefix + '/')) continue;
      const route = entry.url.slice(prefix.length).replace(/\/$/, '');
      if (/^\/(?:blog|brands|curated|industries|results|research|glossary)\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/i.test(route)) paths.add(route);
    }
    return [...paths];
  } catch { return []; }
}

// Install before navigation. Read before artificial scrolling and separately
// after a task. A short lab visit cannot supply a field INP percentile.
export function observePaint() {
  let start = 0, last = 0, score = 0;
  const lab = window.__pageCheckLab = { lcpMs: null, cls: null, eventMs: null };
  const observe = (type, consume) => {
    if (!PerformanceObserver.supportedEntryTypes.includes(type)) return;
    new PerformanceObserver(list => list.getEntries().forEach(consume))
      .observe({ type, buffered: true, ...(type === 'event' ? { durationThreshold: 16 } : {}) });
  };
  observe('largest-contentful-paint', e => { lab.lcpMs = Math.round(e.startTime); });
  if (PerformanceObserver.supportedEntryTypes.includes('layout-shift')) lab.cls = 0;
  observe('layout-shift', e => {
    if (e.hadRecentInput) return;
    if (!score || e.startTime - last >= 1000 || e.startTime - start >= 5000) {
      score = 0; start = e.startTime;
    }
    last = e.startTime;
    score += e.value;
    lab.cls = Math.max(lab.cls, score);
  });
  observe('event', e => { if (e.interactionId) lab.eventMs = Math.max(lab.eventMs || 0, e.duration); });
}

// Only exercise known read-only interfaces. No arbitrary buttons or form submits.
export const SEARCHABLE_TABLE = { table: '[data-craft-table]', search: '[data-craft-search]', state: '[data-craft-state]' };
const tasks = {
  'authoritytech.io/tools/publication-compare': ['publication comparison', async page => {
    const preset = page.locator('button[data-comparison-preset]').first();
    const slugs = (await preset.getAttribute('data-comparison-preset')).split(',');
    await preset.click();
    await page.waitForFunction(expected => {
      const rows = [...document.querySelectorAll('[data-comparison-results][aria-busy="false"] [data-comparison-profile]')];
      return expected.length > 1 && rows.length === expected.length &&
        expected.every(slug => rows.some(row => row.dataset.comparisonProfile === slug && row.offsetWidth));
    }, slugs);
  }],
  'machinerelations.ai/index': ['source lookup', async page => {
    // The searchable-table contract: data-craft-table on the table, data-craft-search on its input and
    // data-craft-state on the live count. The older mri-* class names still answer until the site drops them.
    // :is() scopes both wrappers: a bare comma would make the wrapper itself an alternative, and a page that
    // carries data-craft-table would match it first with no href (Brain a_0728).
    const table = ':is([data-craft-table], .mri-live-table)';
    const href = await page.locator(`${table} a[href^="/index/domains/"]`).first().getAttribute('href');
    const search = page.locator('[data-craft-search], .mri-controls-search').first();
    await search.fill(decodeURIComponent(href.split('/').at(-1)));
    await page.waitForFunction(([expected, table]) => {
      const links = [...document.querySelectorAll(`${table} tbody a`)];
      const state = document.querySelector('[data-craft-state], .mri-table-state')?.innerText || '';
      return links.some(link => link.getAttribute('href') === expected && link.offsetWidth) && /\b(matching|match|result|row|domain)/i.test(state) && /\d/.test(state);
    }, [href, table]);
  }],
  'paralabs.ai/': ['category ranking', async page => {
    const choice = page.locator('#edition-category');
    const slug = await choice.selectOption({ index: 1 });
    await page.waitForFunction(value => document.querySelector('.edition-link')?.getAttribute('href') === '/best/' + value, slug[0]);
  }],
  'paralax.ai/sensor': ['daily chart', async page => {
    const range = page.locator('.series input[type=range]').first();
    const before = await page.locator('[data-chart-readout]').first().innerText();
    await range.press(await range.inputValue() === '0' ? 'End' : 'Home');
    await page.waitForFunction(text => {
      const current = document.querySelector('[data-chart-readout]')?.innerText;
      return current && current !== text;
    }, before);
  }],
  'presspool.ai/ai-startup-funding': ['funding filter', async page => {
    const ledger = page.locator('.ledger').first();
    const input = ledger.locator('input[type=search]');
    await input.fill('no-match-page-check-8371');
    await ledger.getByText('No matches', { exact: true }).waitFor();
    await ledger.getByRole('button', { name: 'Clear' }).click();
    await ledger.locator('tbody tr:visible').first().waitFor();
  }],
};
const reader = ['machine view', async page => {
  const button = page.locator('button.jp-view-switch,button.cl-view-switch').first();
  await button.scrollIntoViewIfNeeded();
  const position = await page.evaluate(() => scrollY);
  await button.click();
  await page.waitForFunction(() => {
    const text = document.querySelector('dialog[open] pre')?.innerText.trim();
    return text && !/^(Loading |No machine view|Machine view failed)/.test(text);
  });
  await page.keyboard.press('Escape');
  await page.locator('dialog[open]').waitFor({ state: 'hidden' });
  await page.waitForFunction(y => Math.abs(scrollY - y) < 4, position);
}];

export function taskFor(host, route) {
  if (['jaxonparrott.com', 'christianlehman.com'].includes(host) && /^\/(blog|brief|answers)\/[^/]+$/.test(route)) return reader;
  return tasks[host + route];
}

export function taskPaths(host, groups) {
  const available = new Set([...groups.values()].flat());
  return Object.keys(tasks).filter(key => key.startsWith(host + '/')).map(key => key.slice(host.length)).filter(p => available.has(p));
}

export async function exercise(page, task, result) {
  const [name, run] = task;
  page.setDefaultTimeout(5000);
  result.task = { name, passed: false };
  try {
    await run(page);
    await page.waitForTimeout(200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (overflow > 1) {
      result.defects.push({ kind: 'after-overflow', detail: `${name} expands the page by ${overflow}px` });
    } else result.task.passed = true;
  } catch {
    result.defects.push({ kind: 'interaction', detail: `${name} did not produce the expected result` });
  }
}
