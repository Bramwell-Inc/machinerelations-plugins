import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { checkLinks, reader, onSite } from './links.mjs';
import fs from 'node:fs';

const root = 'https://preview.example.test';
const page = (...hrefs) => [{ html: hrefs.map((h) => `<a href="${h}">x</a>`).join('') }];
// The deployment: `/ask/*` 302s to another site, `/old` 308s to `/new`, `/gone` is 404, `/busy` 429, `/dead` drops the connection.
const site = {
  '/ask/gemini/from/a': [302, 'https://gemini.example.com/gem/1'],
  '/old': [308, '/new'], '/new': [200], '/to-gone': [302, '/gone'], '/gone': [404], '/busy': [429], '/ok': [200], '/loop': [302, '/loop'],
};
// One fetch with redirect: 'manual'. The other site cannot be read at all, as Node cannot read Gemini (UND_ERR_HEADERS_OVERFLOW).
function request(url) {
  const u = new URL(url);
  if (u.origin !== root || u.pathname === '/dead') return Promise.reject(new TypeError('fetch failed'));
  const [status, location] = site[u.pathname] || [404];
  return Promise.resolve(new Response(null, { status, headers: location ? { location } : {} }));
}
const get = reader(async () => ({}), 'page-check-test', request);
const broken = async (...hrefs) => (await checkLinks(root, page(...hrefs), { get })).defects.map((d) => d.where).sort();

test('a hand-off to another site is not our broken link, even when that site cannot be read', async () => {
  assert.deepEqual(await broken('/ask/gemini/from/a'), []);
});

test('our own failures still block: a 404, a redirect to a 404, a dropped connection, a redirect loop', async () => {
  assert.deepEqual(await broken('/ok', '/old', '/busy', '/gone', '/to-gone', '/dead', '/loop'), ['/dead', '/gone', '/loop', '/to-gone']);
});

test('access headers reach the deployment only, never a site it hands off to', async (t) => {
  const ours = []; const theirs = [];
  const other = http.createServer((req, res) => { theirs.push(req.headers); res.end('gem'); });
  await new Promise((ok) => other.listen(0, '127.0.0.1', ok));
  const gem = `http://localhost:${other.address().port}/gem`;
  const preview = http.createServer((req, res) => {
    ours.push(req.headers);
    if (req.url === '/ask') res.writeHead(302, { location: gem });
    else if (req.url === '/old') res.writeHead(308, { location: '/new' });
    res.end('ok');
  });
  await new Promise((ok) => preview.listen(0, '127.0.0.1', ok));
  t.after(() => { for (const s of [preview, other]) { s.closeAllConnections(); s.close(); } });
  const at = `http://127.0.0.1:${preview.address().port}`;
  const read = reader(async (url) => (new URL(url).origin === at ? { 'x-vercel-trusted-oidc-idp-token': 'oidc-jwt' } : {}), 'page-check-test');
  const handoff = await read(`${at}/ask`);
  const moved = await read(`${at}/old`);
  assert.deepEqual(theirs.map((h) => h['x-vercel-trusted-oidc-idp-token']), [undefined]);
  assert.deepEqual(ours.map((h) => h['x-vercel-trusted-oidc-idp-token']), ['oidc-jwt', 'oidc-jwt', 'oidc-jwt']);
  assert.deepEqual([handoff.status, handoff.url, moved.url], [200, gem, `${at}/new`]);
});

// Site Integrity 46198374517: a release check reads the staged deployment against the previous one, so neither is the
// production domain. A new page's og:image (https://machinerelations.ai/og/research/<slug>.png) was read from production,
// where the release it gates had not landed, and answered 404. The sitemap's own host is the site's too.
test('an og:image on the host the sitemap names is read on the deployment under check', () => {
  const staged = 'https://mr-staged.vercel.app';
  const own = ['mr-staged.vercel.app', 'mr-base.vercel.app', 'machinerelations.ai'];
  assert.equal(onSite('https://machinerelations.ai/og/research/new.png', staged, own), `${staged}/og/research/new.png`);
  assert.equal(onSite('https://www.machinerelations.ai/og/a.png?v=1', staged, own), `${staged}/og/a.png?v=1`);
  assert.equal(onSite('https://mr-base.vercel.app/og/a.png', staged, own), `${staged}/og/a.png`);
  assert.equal(onSite('https://cdn.example.com/og/a.png', staged, own), 'https://cdn.example.com/og/a.png');
  assert.equal(onSite('/og/a.png', staged, own), `${staged}/og/a.png`);
});

test('the checker counts the sitemap hosts as its own when it reads og:image', () => {
  const checker = fs.readFileSync(new URL('./page-check.mjs', import.meta.url), 'utf8');
  assert.match(checker, /SITE_HOSTS\.add\(new URL\(l\)\.host\)/);
  assert.match(checker, /onSite\(ogUrl[^)]*\), root, ownHosts\(root\)\)/);
});

test('reuse direct same-deployment successes only; a failure, redirect or other deployment gets a fresh read', async () => {
  const calls = [];
  const swept = new Map([
    ['/ok', { status: 200, url: root + '/ok' }],
    ['/gone', { status: 200, url: 'https://other.example.test/gone' }],
    ['/old', { status: 200, url: root + '/new' }],
    ['/dead', { status: 0, url: root + '/dead' }],
  ]);
  const result = await checkLinks(root, page('/ok', '/ok', '/gone', '/old', '/dead', '/logo.svg', '/_next/style'), {
    swept, get(url) { calls.push(url); return get(url); },
  });
  assert.equal(result.checked, 4);
  assert.equal(result.reused, 1);
  assert.deepEqual(calls.sort(), ['/dead', '/gone', '/old'].map(p => root + p));
  assert.deepEqual(result.defects.map(d => d.where).sort(), ['/dead', '/gone']);
});

test('report only eligible links within the cap, not every discovered href', async () => {
  const paths = Array.from({ length: 160 }, (_, i) => `/article-${i}`);
  const swept = new Map(paths.map(p => [p, { status: 200, url: root + p }]));
  const result = await checkLinks(root, page(...paths), { swept, get: () => assert.fail('duplicate GET') });
  assert.deepEqual(result, { defects: [], checked: 150, reused: 150 });
});
