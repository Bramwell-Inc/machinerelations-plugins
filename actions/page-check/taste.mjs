#!/usr/bin/env node
// Taste notes: Claude looks at up to 4-6 screenshots against the site's own design intent. Never blocks.
// Direct Anthropic primary (ANTHROPIC_API_KEY) with instant per-request Vercel AI Gateway failover
// (AI_GATEWAY_API_KEY, only: ['anthropic', 'claudeaws', 'vertexAnthropic']). Skips content-only SWEEP<=25 PRs.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const DEFAULT_TASTE_MODEL = 'claude-haiku-5-5';
export const DEFAULT_MAX_SHOTS = 6;
export const CONTENT_ONLY_SWEEP_THRESHOLD = 25;
export const GATEWAY_CLAUDE_PROVIDERS = ['anthropic', 'claudeaws', 'vertexAnthropic'];
const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
const GATEWAY_URL = 'https://ai-gateway.vercel.sh/v1/messages';
const REQUEST_TIMEOUT_MS = 45_000;

export function toGatewayModel(model) {
  const raw = String(model || DEFAULT_TASTE_MODEL).trim();
  if (raw.includes('/')) return raw;
  return `anthropic/${raw.replace(/^(claude-(?:haiku|sonnet|opus|fable)-)(\d+)-(\d+)(.*)$/, '$1$2.$3$4')}`;
}

export function thinkingForModel(model) {
  const m = String(model || '').replace(/^anthropic\//, '');
  if (/^claude-sonnet-5[.-]5/.test(m)) return { thinking: { type: 'between_tools' } };
  if (/^claude-(?:haiku|opus)-5[.-]5/.test(m)) return { thinking: { type: 'disabled' } };
  return {};
}

export function shouldSkipSweep({ env = process.env, report = {} } = {}) {
  const sweepVal = env.PAGE_CHECK_SWEEP ?? report.sweep;
  const sweep = sweepVal != null && String(sweepVal).trim() !== '' ? Number(sweepVal) : NaN;
  if (Number.isFinite(sweep) && sweep <= CONTENT_ONLY_SWEEP_THRESHOLD) {
    return `content-only PR (SWEEP=${sweep} <= ${CONTENT_ONLY_SWEEP_THRESHOLD})`;
  }
  return null;
}

/**
 * Pick at most maxShots (default 6, bounded 1..6) balanced across phone & wide pairs so
 * vision token cost stays tightly capped while still covering top page types.
 */
export function selectShots(files, maxShots = DEFAULT_MAX_SHOTS) {
  const limit = Math.max(1, Math.min(6, Number(maxShots) || DEFAULT_MAX_SHOTS));
  const eligible = [...files].filter((f) => /--(phone|wide)\.(png|jpe?g|webp)$/i.test(f)).sort();
  if (eligible.length <= limit) return eligible;
  const byType = new Map();
  for (const f of eligible) {
    const key = f.replace(/--(phone|wide)\.(png|jpe?g|webp)$/i, '');
    if (!byType.has(key)) byType.set(key, []);
    byType.get(key).push(f);
  }
  const picked = [];
  for (const pair of byType.values()) {
    for (const f of pair) {
      if (picked.length < limit) picked.push(f);
    }
    if (picked.length >= limit) break;
  }
  return picked;
}

/**
 * Downscale/compress a PNG screenshot to JPEG when system tools (ImageMagick/ffmpeg/sips) are
 * available; falls back cleanly to original bytes when unavailable.
 */
export function encodeShot(shotPath) {
  const ext = path.extname(shotPath).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') {
    return { media_type: 'image/jpeg', data: fs.readFileSync(shotPath).toString('base64') };
  }
  if (ext === '.webp') {
    return { media_type: 'image/webp', data: fs.readFileSync(shotPath).toString('base64') };
  }
  const orig = fs.readFileSync(shotPath);
  const tmpJpg = `${shotPath}.taste.jpg`;
  try {
    for (const [cmd, args] of [
      ['magick', [shotPath, '-strip', '-resize', '1024x1024>', '-quality', '72', tmpJpg]],
      ['convert', [shotPath, '-strip', '-resize', '1024x1024>', '-quality', '72', tmpJpg]],
      ['ffmpeg', ['-y', '-loglevel', 'error', '-i', shotPath, '-vf', "scale='min(1024,iw)':-2", '-q:v', '6', tmpJpg]],
      ['sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '70', '-Z', '1024', shotPath, '--out', tmpJpg]],
    ]) {
      try {
        execFileSync(cmd, args, { stdio: 'ignore', timeout: 8_000 });
        if (fs.existsSync(tmpJpg)) {
          const compressed = fs.readFileSync(tmpJpg);
          if (compressed.length > 0 && compressed.length < orig.length) {
            return { media_type: 'image/jpeg', data: compressed.toString('base64') };
          }
        }
      } catch {
        // tool not present on runner; try next
      }
    }
  } finally {
    try { fs.rmSync(tmpJpg, { force: true }); } catch { /* ignore */ }
  }
  return { media_type: 'image/png', data: orig.toString('base64') };
}

export async function callTasteModel({
  content,
  model = process.env.TASTE_MODEL || DEFAULT_TASTE_MODEL,
  directKey = process.env.ANTHROPIC_API_KEY?.trim() || '',
  gatewayKey = process.env.AI_GATEWAY_API_KEY?.trim() || '',
  fetchImpl = fetch,
  timeoutMs = REQUEST_TIMEOUT_MS,
} = {}) {
  const thinking = thinkingForModel(model);
  const errors = [];

  if (directKey) {
    try {
      const r = await fetchImpl(ANTHROPIC_URL, {
        method: 'POST',
        headers: { 'x-api-key': directKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model, max_tokens: 800, ...thinking, messages: [{ role: 'user', content }] }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (r.ok) {
        const json = await r.json();
        const text = json?.content?.map((c) => c.text || '').join('').trim() || '';
        return { ok: true, route: 'direct', actual_upstream_provider: 'anthropic', actual_model: json?.model || model, text };
      }
      errors.push(`direct HTTP ${r.status}`);
    } catch (err) {
      errors.push(`direct ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (gatewayKey) {
    const gwModel = toGatewayModel(model);
    try {
      const r = await fetchImpl(GATEWAY_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${gatewayKey}`, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({
          model: gwModel,
          max_tokens: 800,
          ...thinking,
          messages: [{ role: 'user', content }],
          providerOptions: { gateway: { only: GATEWAY_CLAUDE_PROVIDERS } },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (r.ok) {
        const json = await r.json();
        const text = json?.content?.map((c) => c.text || '').join('').trim() || '';
        const rawProv = String(json?.provider_metadata?.gateway?.routing?.finalProvider || json?.provider_metadata?.gateway?.routing?.resolvedProvider || '').trim();
        const actualProvider = rawProv.toLowerCase() === 'vertex' ? 'vertexAnthropic' : (rawProv || 'gateway');
        return { ok: true, route: 'vercel-ai-gateway', actual_upstream_provider: actualProvider, actual_model: json?.model || gwModel, text };
      }
      errors.push(`gateway HTTP ${r.status}`);
    } catch (err) {
      errors.push(`gateway ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return { ok: false, error: errors.join('; ') || 'no API key configured' };
}

export async function runTaste(outDir = process.argv[2] || 'page-check-report', { env = process.env, fetchImpl = fetch } = {}) {
  const directKey = env.ANTHROPIC_API_KEY?.trim() || '';
  const gatewayKey = env.AI_GATEWAY_API_KEY?.trim() || '';
  if (!directKey && !gatewayKey) {
    console.log('taste: no ANTHROPIC_API_KEY or AI_GATEWAY_API_KEY, skipping taste notes');
    return { skipped: 'no_key' };
  }
  const report = JSON.parse(fs.readFileSync(path.join(outDir, 'report.json'), 'utf8'));
  const skipReason = shouldSkipSweep({ env, report });
  if (skipReason) {
    console.log(`taste: skipping (${skipReason})`);
    return { skipped: skipReason };
  }
  const shotsDir = path.join(outDir, 'shots');
  const shots = fs.existsSync(shotsDir)
    ? selectShots(fs.readdirSync(shotsDir), Number(env.TASTE_MAX_SHOTS || DEFAULT_MAX_SHOTS))
    : [];
  if (!shots.length) {
    console.log('taste: no screenshots found, skipping taste notes');
    return { skipped: 'no_shots' };
  }
  const layer = env.DESIGN_LAYER || '';
  const content = [
    { type: 'text', text: `You are reviewing a pull request preview of ${report.url} before it merges. ${layer ? `The site's own design intent:\n${layer}\n\n` : ''}Each image is one page type at phone (390) or wide (1440). Judge the whole as a stranger would: does each page show in one second what matters and what to do; hierarchy, proportion, rhythm, alignment, spacing, and anything that looks broken, cramped, empty or unfinished. Measurable defects (overflow, overlap, tiny text) are already checked; do not repeat them. Give at most five notes, most important first, each one line naming the page and the fix. If nothing is worth changing, say "Nothing to change." Plain words, no preamble.` },
  ];
  for (const f of shots) {
    content.push({ type: 'text', text: f.replace(/\.(png|jpe?g|webp)$/i, '') });
    const img = encodeShot(path.join(shotsDir, f));
    content.push({ type: 'image', source: { type: 'base64', media_type: img.media_type, data: img.data } });
  }
  const res = await callTasteModel({
    content,
    model: env.TASTE_MODEL || DEFAULT_TASTE_MODEL,
    directKey,
    gatewayKey,
    fetchImpl,
  });
  if (!res.ok) {
    console.log(`taste: model unavailable (${res.error}); no taste notes this run`);
    return res;
  }
  if (res.text) {
    fs.appendFileSync(path.join(outDir, 'summary.md'), `\n<details open><summary>Taste notes (never blocking)</summary>\n\n${res.text}\n\n</details>\n`);
  }
  console.log(res.text);
  return res;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await runTaste();
}
