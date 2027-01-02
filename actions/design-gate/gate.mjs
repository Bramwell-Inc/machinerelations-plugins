#!/usr/bin/env node
/**
 * Editorial design gate. Any site repo can run this against preview URLs.
 *
 *   node actions/design-gate/gate.mjs --url https://preview.example --routes /,/index
 *   node actions/design-gate/gate.mjs --config design-gate.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { measurePage } from './measure.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  if (i >= 0 && process.argv[i + 1]) return process.argv[i + 1];
  return fallback;
}

function loadConfig() {
  const configPath = arg('--config', process.env.DESIGN_GATE_CONFIG || '');
  const file = configPath && fs.existsSync(configPath) ? JSON.parse(fs.readFileSync(configPath, 'utf8')) : {};
  const url = arg('--url', process.env.DESIGN_GATE_URL || file.url || '');
  const routesRaw = arg('--routes', process.env.DESIGN_GATE_ROUTES || '');
  const routes = routesRaw
    ? routesRaw.split(',').map((r) => r.trim()).filter(Boolean)
    : (file.routes || ['/']);
  return {
    url: url.replace(/\/$/, ''),
    routes: routes.map((r) => (typeof r === 'string' ? { path: r } : r)),
    articleMax: Number(file.articleMax ?? 1200),
    indexMax: Number(file.indexMax ?? 2000),
    touchMin: Number(file.touchMin ?? 44),
    navMax: Number(file.navMax ?? 7),
    out: arg('--out', file.out || 'design-gate-report'),
  };
}

function kindOf(route) {
  if (route.kind) return route.kind;
  if (route.maxNodes) return 'custom';
  const p = route.path || '/';
  if (/\/(index|best|ai-startup-funding|data)\b/.test(p) || route.index) return 'index';
  return 'article';
}

function maxNodes(route, cfg) {
  if (route.maxNodes != null) return Number(route.maxNodes);
  return kindOf(route) === 'index' ? cfg.indexMax : cfg.articleMax;
}

async function loadPlaywright() {
  const require = createRequire(path.join(here, 'runtime', 'package.json'));
  try {
    return require('playwright');
  } catch {
    return import('playwright');
  }
}

function summaryMarkdown(results, failed) {
  const lines = [
    '## Design gate',
    '',
    failed ? `**Failed** — ${failed} check${failed === 1 ? '' : 's'} did not pass.` : '**Passed** — every measured route met the editorial gate.',
    '',
    '| Route | Viewport | Overflow px | DOM nodes | Small targets | Nav links | H1 concat | Result |',
    '| --- | --- | ---: | ---: | ---: | ---: | --- | --- |',
  ];
  for (const r of results) {
    lines.push(`| ${r.path} | ${r.viewport} | ${r.overflow} | ${r.nodes} | ${r.smallTargets} | ${r.navLinks} | ${r.h1Concat ? 'yes' : 'no'} | ${r.ok ? 'pass' : 'fail'} |`);
  }
  lines.push('');
  for (const r of results) {
    if (r.ok) continue;
    lines.push(`### ${r.path} @ ${r.viewport}`);
    for (const f of r.failures) lines.push(`- ${f}`);
    if (r.targetSamples?.length) {
      lines.push('- Small targets (first 8):');
      for (const t of r.targetSamples.slice(0, 8)) lines.push(`  - \`${t.tag}\` ${t.w}×${t.h} ${t.text || ''}`.trimEnd());
    }
    lines.push('');
  }
  return lines.join('\n');
}

async function run() {
  const cfg = loadConfig();
  if (!cfg.url) {
    console.error('design-gate: pass --url or DESIGN_GATE_URL');
    process.exit(2);
  }
  const { chromium } = await loadPlaywright();
  const chrome = process.env.CHROMIUM_PATH || process.env.CHROME_BIN || '';
  const browser = await chromium.launch({
    headless: true,
    executablePath: chrome && fs.existsSync(chrome) ? chrome : undefined,
  });
  const results = [];
  try {
    for (const route of cfg.routes) {
      const href = route.path.startsWith('http') ? route.path : `${cfg.url}${route.path.startsWith('/') ? route.path : `/${route.path}`}`;
      for (const viewport of [
        { name: '390x844', width: 390, height: 844 },
        { name: '1440x900', width: 1440, height: 900 },
      ]) {
        const page = await browser.newPage({ viewport });
        const failures = [];
        let measured = { overflow: 0, nodes: 0, targets: [], h1s: [], navLinks: 0 };
        try {
          await page.goto(href, { waitUntil: 'networkidle', timeout: 45000 });
          measured = await page.evaluate(measurePage);
        } catch (err) {
          failures.push(`navigation failed: ${err instanceof Error ? err.message : String(err)}`);
        }
        if (viewport.width === 390) {
          if (measured.overflow > 0) failures.push(`horizontal overflow ${measured.overflow}px (limit 0)`);
          if (measured.targets.length) failures.push(`${measured.targets.length} interactive targets under ${cfg.touchMin}px`);
          const cap = maxNodes(route, cfg);
          if (measured.nodes > cap) failures.push(`DOM ${measured.nodes} nodes exceeds ${cap} for ${kindOf(route)} route`);
        }
        if (viewport.width === 1440 && measured.navLinks > cfg.navMax) {
          failures.push(`${measured.navLinks} visible top-nav links (limit ${cfg.navMax})`);
        }
        const concat = (measured.h1s || []).filter((h) => h.concat);
        if (concat.length) failures.push(`H1 concatenates child elements without whitespace: ${concat.map((h) => h.text).join(' | ')}`);
        results.push({
          path: route.path,
          viewport: viewport.name,
          overflow: measured.overflow,
          nodes: measured.nodes,
          smallTargets: measured.targets.length,
          navLinks: measured.navLinks,
          h1Concat: concat.length > 0,
          targetSamples: measured.targets,
          failures,
          ok: failures.length === 0,
        });
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }

  fs.mkdirSync(cfg.out, { recursive: true });
  const failed = results.filter((r) => !r.ok).length;
  const report = { failed, results };
  fs.writeFileSync(path.join(cfg.out, 'report.json'), JSON.stringify(report, null, 2));
  const md = summaryMarkdown(results, failed);
  fs.writeFileSync(path.join(cfg.out, 'summary.md'), md);
  const summaryFile = process.env.GITHUB_STEP_SUMMARY;
  if (summaryFile) fs.appendFileSync(summaryFile, md + '\n');
  console.log(md);
  process.exit(failed ? 1 : 0);
}

run().catch((err) => {
  console.error(err);
  process.exit(2);
});
