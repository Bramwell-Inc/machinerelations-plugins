// How the page check gets past Vercel preview protection with no stored secret. It lives with the CI action,
// outside the plugin package, so the skill an agent installs never handles a credential.
// In GitHub Actions it presents the run's own short-lived OIDC token, which each Vercel project accepts
// once GitHub Actions of its org is a Trusted Source for previews. An automation bypass secret, a cookie or a
// share link also work, from the environment. Headers go only to the preview's own host, never to third parties.
const { ACTIONS_ID_TOKEN_REQUEST_URL: REQ_URL, ACTIONS_ID_TOKEN_REQUEST_TOKEN: REQ_TOKEN, GITHUB_REPOSITORY_OWNER: OWNER } = process.env;
const REDIRECT = new Set([301, 302, 303, 307, 308]);
let cached = { token: '', at: 0 };

async function oidc() {
  if (!REQ_URL || !REQ_TOKEN || !OWNER) return '';
  if (cached.token && Date.now() - cached.at < 4 * 60 * 1000) return cached.token;
  const r = await fetch(`${REQ_URL}&audience=${encodeURIComponent(`https://github.com/${OWNER}`)}`, { headers: { authorization: `Bearer ${REQ_TOKEN}` } });
  if (!r.ok) throw new Error(`GitHub OIDC token request answered ${r.status}`);
  const { value } = await r.json();
  cached = { token: value, at: Date.now() };
  return value;
}

export function previewAccess({ previewUrl, bypass = '', cookie = '' }) {
  const { host, origin } = new URL(previewUrl);
  const fixed = {};
  if (bypass) Object.assign(fixed, { 'x-vercel-protection-bypass': bypass, 'x-vercel-set-bypass-cookie': 'true' });
  if (cookie) fixed.cookie = cookie;
  const forUrl = async (url) => {
    let h; try { h = new URL(url).host; } catch { return {}; }
    if (h !== host) return {};
    const token = await oidc();
    return token ? { ...fixed, 'x-vercel-trusted-oidc-idp-token': token } : { ...fixed };
  };
  // Playwright: add the headers to preview requests only. Routing turns off the browser cache, so only
  // contexts that load the preview and have something to send get it; production renders stay untouched.
  // continue() would carry the headers across redirects to another site; fulfilling a 3xx instead lets Chromium
  // follow it without re-entering ctx.route, which drops the headers on same-origin redirects too (such as
  // trailingSlash: true 308s). Follow same-origin redirects here with maxRedirects: 0 and hand any cross-origin
  // redirect back to the browser without preview headers.
  const sends = () => !!(REQ_URL || fixed['x-vercel-protection-bypass'] || fixed.cookie);
  const attach = async (ctx, root) => {
    if (!sends() || new URL(root).host !== host) return;
    // A render's context closes once it is measured, with any beacon or prefetch still in flight: that route has no page
    // left to answer, and a handler that rejected would end the whole check unjudged.
    await ctx.route('**/*', async (route) => {
      const req = route.request();
      let at = req.url();
      const firstExtra = await forUrl(at);
      if (!Object.keys(firstExtra).length) return route.continue().catch(() => {});
      let baseHeaders = req.headers();
      let method = req.method?.();
      let response = null;
      for (let hop = 0; hop < 10; hop += 1) {
        const extra = hop === 0 ? firstExtra : await forUrl(at);
        const opts = { headers: { ...baseHeaders, ...extra }, maxRedirects: 0, timeout: 0 };
        if (hop > 0) opts.url = at;
        if (method && method !== req.method?.()) opts.method = method;
        response = await route.fetch(opts).catch(() => null);
        if (!response) break;
        const status = response.status?.();
        const hdrs = response.headers?.() || {};
        const location = REDIRECT.has(status) ? (hdrs.location || hdrs.Location || '') : '';
        if (!location) break;
        let next = '';
        try { next = new URL(location, at).href; } catch { break; }
        if (new URL(next).origin !== origin) break;
        if (status === 303 || ((status === 301 || status === 302) && method === 'POST')) {
          method = 'GET';
          baseHeaders = Object.fromEntries(Object.entries(baseHeaders).filter(([k]) => !/^(content-type|content-length)$/i.test(k)));
        }
        await response.dispose?.().catch(() => {});
        at = next;
      }
      return (response ? route.fulfill({ response }) : route.abort()).catch(() => {});
    });
  };
  return { forUrl, attach, setCookie: (c) => { fixed.cookie = c; } };
}

// What page-check.mjs loads with --access: the run's identity plus any bypass, cookie or share link from the environment.
export default async function access({ previewUrl }) {
  const env = process.env;
  const a = previewAccess({ previewUrl, bypass: env.VERCEL_AUTOMATION_BYPASS_SECRET || '', cookie: env.PAGE_CHECK_COOKIE || '' });
  // A Vercel share link trades for a session cookie once; every later request carries it.
  if (env.PAGE_CHECK_SHARE) {
    const r = await fetch(`${previewUrl}/?_vercel_share=${env.PAGE_CHECK_SHARE}`, { redirect: 'manual' });
    const jar = (r.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).join('; ');
    if (jar) a.setCookie(jar); else console.error(`page-check: share link answered ${r.status} with no cookie`);
  }
  return a;
}
