import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

test('sends the OIDC token and bypass only to the preview host, and refreshes nothing early', async () => {
  let calls = 0;
  const srv = http.createServer((req, res) => {
    calls += 1;
    assert.match(req.url, /audience=https%3A%2F%2Fgithub.com%2FAuthorityTech/);
    assert.equal(req.headers.authorization, 'Bearer req-token');
    res.end(JSON.stringify({ value: 'oidc-jwt' }));
  });
  await new Promise((ok) => srv.listen(0, ok));
  process.env.ACTIONS_ID_TOKEN_REQUEST_URL = `http://127.0.0.1:${srv.address().port}/token?api-version=2.0`;
  process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN = 'req-token';
  process.env.GITHUB_REPOSITORY_OWNER = 'AuthorityTech';
  const { previewAccess } = await import(`./access.mjs?${Date.now()}`);
  const a = previewAccess({ previewUrl: 'https://site-git-x-team.vercel.app', bypass: 'b' });
  assert.deepEqual(await a.forUrl('https://site-git-x-team.vercel.app/blog/x'), { 'x-vercel-protection-bypass': 'b', 'x-vercel-set-bypass-cookie': 'true', 'x-vercel-trusted-oidc-idp-token': 'oidc-jwt' });
  assert.deepEqual(await a.forUrl('https://fonts.googleapis.com/css'), {});
  assert.deepEqual(await a.forUrl('https://authoritytech.io/'), {});
  assert.deepEqual(await a.forUrl('not a url'), {});
  await a.forUrl('https://site-git-x-team.vercel.app/');
  assert.equal(calls, 1);
  // Contexts that load production get no route at all.
  let routed = 0; const ctx = { route: async () => { routed += 1; } };
  await a.attach(ctx, 'https://authoritytech.io');
  await a.attach(ctx, 'https://site-git-x-team.vercel.app');
  assert.equal(routed, 1);
  srv.close();
});

test('a preview request is fetched without following redirects, so a hand-off never carries the headers', async () => {
  delete process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
  delete process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  const { previewAccess } = await import(`./access.mjs?bare-${Date.now()}`);
  const a = previewAccess({ previewUrl: 'https://site-git-x-team.vercel.app', bypass: 'b' });
  let handler; await a.attach({ route: async (glob, h) => { handler = h; } }, 'https://site-git-x-team.vercel.app');
  const calls = [];
  const offHost = { status: () => 302, headers: () => ({ location: 'https://gemini.google.com/gem/1' }) };
  const route = (url) => ({
    request: () => ({ url: () => url, headers: () => ({ accept: '*/*' }) }),
    continue: async (o) => { calls.push(['continue', url, o]); },
    fetch: async (o) => { calls.push(['fetch', url, o]); return offHost; },
    fulfill: async (o) => { calls.push(['fulfill', url, o]); },
  });
  await handler(route('https://site-git-x-team.vercel.app/ask/gemini'));
  await handler(route('https://gemini.google.com/gem/1'));
  assert.deepEqual(calls, [
    ['fetch', 'https://site-git-x-team.vercel.app/ask/gemini', { headers: { accept: '*/*', 'x-vercel-protection-bypass': 'b', 'x-vercel-set-bypass-cookie': 'true' }, maxRedirects: 0, timeout: 0 }],
    ['fulfill', 'https://site-git-x-team.vercel.app/ask/gemini', { response: offHost }],
    ['continue', 'https://gemini.google.com/gem/1', undefined],
  ]);
});

test('same-origin redirects keep preview access headers, while cross-origin or scheme-downgrade redirects still stop', async () => {
  delete process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
  delete process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  const { previewAccess } = await import(`./access.mjs?same-origin-${Date.now()}`);
  const a = previewAccess({ previewUrl: 'https://site-git-x-team.vercel.app', bypass: 'b' });
  let handler; await a.attach({ route: async (glob, h) => { handler = h; } }, 'https://site-git-x-team.vercel.app');

  const disposed = [];
  const res308 = { status: () => 308, headers: () => ({ location: '/about/' }), dispose: async () => { disposed.push('308'); } };
  const res200 = { status: () => 200, headers: () => ({ 'content-type': 'text/html' }), dispose: async () => { disposed.push('200'); } };
  const calls = [];
  let step = 0;
  await handler({
    request: () => ({ url: () => 'https://site-git-x-team.vercel.app/about', method: () => 'GET', headers: () => ({ accept: 'text/html' }) }),
    fetch: async (o) => { calls.push(['fetch', o]); step += 1; return step === 1 ? res308 : res200; },
    fulfill: async (o) => { calls.push(['fulfill', o]); },
    abort: async () => { calls.push(['abort']); },
  });
  assert.deepEqual(disposed, ['308']);
  assert.deepEqual(calls, [
    ['fetch', { headers: { accept: 'text/html', 'x-vercel-protection-bypass': 'b', 'x-vercel-set-bypass-cookie': 'true' }, maxRedirects: 0, timeout: 0 }],
    ['fetch', { url: 'https://site-git-x-team.vercel.app/about/', headers: { accept: 'text/html', 'x-vercel-protection-bypass': 'b', 'x-vercel-set-bypass-cookie': 'true' }, maxRedirects: 0, timeout: 0 }],
    ['fulfill', { response: res200 }],
  ]);

  // Same-origin hop followed by cross-origin hand-off stops at the cross-origin 302.
  const hop1 = { status: () => 308, headers: () => ({ location: '/go/' }), dispose: async () => {} };
  const hop2 = { status: () => 302, headers: () => ({ location: 'https://vercel.com/sso-api?x=1' }), dispose: async () => {} };
  const calls2 = [];
  let step2 = 0;
  await handler({
    request: () => ({ url: () => 'https://site-git-x-team.vercel.app/go', method: () => 'GET', headers: () => ({}) }),
    fetch: async (o) => { calls2.push(['fetch', o.url || 'initial']); step2 += 1; return step2 === 1 ? hop1 : hop2; },
    fulfill: async (o) => { calls2.push(['fulfill', o.response]); },
  });
  assert.deepEqual(calls2, [
    ['fetch', 'initial'],
    ['fetch', 'https://site-git-x-team.vercel.app/go/'],
    ['fulfill', hop2],
  ]);

  // Protocol downgrade on same host is never followed with headers.
  const downgrade = { status: () => 301, headers: () => ({ location: 'http://site-git-x-team.vercel.app/about/' }) };
  const calls3 = [];
  await handler({
    request: () => ({ url: () => 'https://site-git-x-team.vercel.app/about', method: () => 'GET', headers: () => ({}) }),
    fetch: async () => { calls3.push('fetch'); return downgrade; },
    fulfill: async (o) => { calls3.push(['fulfill', o.response]); },
  });
  assert.deepEqual(calls3, ['fetch', ['fulfill', downgrade]]);
});

test('a render whose context closed mid-request does not end the check', async () => {
  delete process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
  delete process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  const { previewAccess } = await import(`./access.mjs?closed-${Date.now()}`);
  const a = previewAccess({ previewUrl: 'https://site-git-x-team.vercel.app', bypass: 'b' });
  let handler; await a.attach({ route: async (glob, h) => { handler = h; } }, 'https://site-git-x-team.vercel.app');
  // What Playwright answers once the context has closed under a request it was still fetching.
  const disposed = async () => { throw new Error('Fetch response has been disposed'); };
  const route = (url, fetch = async () => 'fetched') => ({
    request: () => ({ url: () => url, headers: () => ({}) }),
    fetch, fulfill: disposed, abort: disposed, continue: disposed,
  });
  await handler(route('https://site-git-x-team.vercel.app/_vercel/insights/view'));
  await handler(route('https://site-git-x-team.vercel.app/_next/data.json', async () => { throw new Error('Request context disposed'); }));
  await handler(route('https://fonts.googleapis.com/css'));
});
