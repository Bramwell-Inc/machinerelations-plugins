import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  DEFAULT_TASTE_MODEL,
  GATEWAY_CLAUDE_PROVIDERS,
  callTasteModel,
  runTaste,
  selectShots,
  shouldSkipSweep,
  thinkingForModel,
  toGatewayModel,
} from './taste.mjs';

test('taste defaults to claude-haiku-5-5 with thinking disabled and caps shots at 6', () => {
  assert.equal(DEFAULT_TASTE_MODEL, 'claude-haiku-5-5');
  assert.deepEqual(thinkingForModel('claude-haiku-5-5'), { thinking: { type: 'disabled' } });
  assert.deepEqual(thinkingForModel('claude-sonnet-5-5'), { thinking: { type: 'between_tools' } });
  assert.equal(toGatewayModel('claude-haiku-5-5'), 'anthropic/claude-haiku-5.5');
  const twelve = Array.from({ length: 12 }, (_, i) => `page-${String(i).padStart(2, '0')}--${i % 2 ? 'wide' : 'phone'}.png`);
  assert.equal(selectShots(twelve).length, 6);
  assert.equal(selectShots(twelve, 4).length, 4);
  assert.equal(selectShots(twelve, 99).length, 6);
});

test('taste skips content-only PRs (SWEEP <= 25) without calling any LLM', async () => {
  assert.match(shouldSkipSweep({ env: { PAGE_CHECK_SWEEP: '25' } }) || '', /SWEEP=25/);
  assert.equal(shouldSkipSweep({ env: { PAGE_CHECK_SWEEP: '150' } }), null);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'taste-skip-'));
  fs.mkdirSync(path.join(dir, 'shots'));
  fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify({ url: 'https://preview.example' }));
  fs.writeFileSync(path.join(dir, 'shots', 'home--phone.png'), Buffer.from('fake'));
  let called = 0;
  const res = await runTaste(dir, {
    env: { ANTHROPIC_API_KEY: 'k', PAGE_CHECK_SWEEP: '25' },
    fetchImpl: async () => { called += 1; throw new Error('must not call'); },
  });
  assert.equal(called, 0);
  assert.match(String(res.skipped), /SWEEP=25/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('taste uses direct Anthropic primary and fails over per-request to Vercel AI Gateway on HTTP 400/429/529/5xx', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, headers: init.headers, body: JSON.parse(init.body) });
    if (new URL(url).hostname === 'api.anthropic.com') {
      return new Response(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'usage limit reached' } }), { status: 400 });
    }
    return new Response(JSON.stringify({
      model: 'anthropic/claude-haiku-5.5',
      content: [{ type: 'text', text: 'Nothing to change.' }],
      provider_metadata: { gateway: { routing: { finalProvider: 'vertex' } } },
    }), { status: 200 });
  };
  const res = await callTasteModel({
    content: [{ type: 'text', text: 'review' }],
    directKey: 'direct-test',
    gatewayKey: 'gw-test',
    fetchImpl,
  });
  assert.equal(res.ok, true);
  assert.equal(res.route, 'vercel-ai-gateway');
  assert.equal(res.actual_upstream_provider, 'vertexAnthropic');
  assert.equal(res.text, 'Nothing to change.');
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://api.anthropic.com/v1/messages');
  assert.equal(calls[0].body.model, 'claude-haiku-5-5');
  assert.deepEqual(calls[0].body.thinking, { type: 'disabled' });
  assert.equal(calls[1].url, 'https://ai-gateway.vercel.sh/v1/messages');
  assert.equal(calls[1].body.model, 'anthropic/claude-haiku-5.5');
  assert.deepEqual(calls[1].body.providerOptions, { gateway: { only: GATEWAY_CLAUDE_PROVIDERS } });
});
