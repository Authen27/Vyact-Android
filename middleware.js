// Vyact — Vercel Routing Middleware (v10.49.0; v10.50.0 serves the restored landing; v10.56.0 404s).
//
// "/" is served from dist/landing.html: the app's own landing page (the Aurora brand page),
// pre-rendered at build time by scripts/prerender-landing.mjs, so crawlers, social scrapers
// and AI tools get the full page as HTML and visitors see it before the app script loads.
// A vercel.json rewrite cannot do this: "/" already matches the static index.html, and
// static files win over rewrites. Middleware runs before the filesystem.
//
// v10.56.0 (master to-do B3) — unknown paths get a real 404. Before, any made-up URL ("/about",
// a typo, an old link) answered 200 with the app shell and the generic title, so search engines and
// AI tools could index a thin duplicate "Vyact" page per URL. Now only the app's own routes reach
// the app shell; every other path (outside the public pages vercel.json serves) is a noindex 404.
// APP_SEGMENTS must list every top-level route the app has — publicPages.test.ts (PUB-020) checks
// it against App.tsx and lib/formRoutes.ts so a new route can't be 404'd by accident.
//
// The installed app is unaffected: its service worker answers navigations from the app shell.

/** First path segments the single-page app serves (App.tsx routes, form routes, auth, legal). */
export const APP_SEGMENTS = new Set([
  'dashboard', 'transactions', 'budgets', 'recurring', 'debts', 'accounts', 'networth', 'reports',
  'insights', 'splits', 'households', 'settings', 'help', 'chat', 'planner', 'onboarding',
  'auth', 'invite', 'privacy', 'terms', 'cookies',
  // v10.144.1 — the staff-only Pip eval page (/staff/pip-eval; the page itself checks admin_roles).
  'staff',
]);
// W6 (audit FE-UIS-12): `/__e2e_error` (a page that always throws, for Lane A's 'test'-mode build)
// is not routed in production, so it is a real 404 here.

/** Public pages served by vercel.json rewrites (api/*) — let them through. */
export const PUBLIC_PATHS = new Set(['/about', '/private', '/sitemap.xml', '/robots.txt', '/llms.txt', '/llms-full.txt']);

// Skip api, assets, icons, .well-known, the REAL Learn and /for routes (one segment each, as vercel.json
// rewrites them) and real static files. W8d (audit FE-PUB-06): it used to skip every learn/ and for/ path
// and anything with a dot, so "/learn/a/b", "/for/x/y" or "/wp-login.php" fell through to the app shell
// and answered 200 — a soft 404 a crawler could index. Those now reach routeFor and get the 404 page.
export const config = {
  matcher: ['/((?!api/|assets/|icons/|\\.well-known/|learn/?$|learn/topic/[^/]+$|learn/[^/]+$|for/[^/]+$|.*\\.(?:js|mjs|css|html|png|jpe?g|webp|gif|svg|ico|txt|xml|json|webmanifest|woff2?|ttf|map|pdf|mp4|webm)$).*)'],
};

/** What the middleware decides for a path: 'landing' | 'next' | 'not-found'. */
export function routeFor(pathname) {
  if (pathname === '/' || pathname === '') return 'landing';
  if (PUBLIC_PATHS.has(pathname)) return 'next';
  const seg = pathname.split('/')[1] || '';
  if (seg === 'v') return 'next';   // v10.57.0 — video short links (/v/<n>, api/v.js)
  return APP_SEGMENTS.has(seg) ? 'next' : 'not-found';
}

const NOT_FOUND = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page not found · Vyact</title><meta name="robots" content="noindex"><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>body{margin:0;font-family:Inter,system-ui,sans-serif;background:#0F181B;color:#E6EFEC;display:grid;place-items:center;min-height:100vh;text-align:center;padding:24px}a{color:#E26D5C}</style></head>
<body><main><h1 style="font-weight:600">Page not found</h1><p>Vyact is the family budget app for couples and households.</p>
<p><a href="/">Go to the home page</a> · <a href="/learn">Free money lessons</a> · <a href="/auth/sign-in">Sign in</a></p></main></body></html>`;

/** v10.57.0 (B20) — the guest demo. Its "/" opens the demo household, not the landing page.
 *  v10.57.1 — any host of the demo project (VYACT_DEMO=1, e.g. vyact-demo.vercel.app), not only
 *  demo.vyact.app, so no address of the demo serves a second copy of the landing page. */
export function isDemoHost(hostname, env = typeof process !== 'undefined' ? process.env : {}) {
  return hostname === 'demo.vyact.app' || env.VYACT_DEMO === '1';
}

// ── v10.152.0 — the landing A/B test (owner, 12 Dec 2026) ─────────────────────────────────────────────────────────────
// "/" is landing.html (A, today's page) or landing-b.html (B, "No more 'where did all the money go?'"), picked HERE, at
// the edge, so nothing flickers and no script is added. GrowthBook decides: feature `landing-thesis`, an experiment
// rule 50/50 on a random first-party id (vy_aid). Its exposure goes to GA4 as `experiment_viewed` from the page's boot
// script (vy_exp cookie), and GrowthBook reads GA4 through BigQuery.
//   · no GROWTHBOOK_CLIENT_KEY (or the experiment not running) → everyone gets A and no cookie is set: it ships dark;
//   · crawlers, previews and audit tools always get A (one canonical page for search), with no cookie;
//   · ?lv=a / ?lv=b forces a page, for review (a session cookie, never counted in the experiment);
//   · GrowthBook slow or down → A after 300 ms. The page never waits on it.
import { GrowthBook } from '@growthbook/growthbook';

export const LANDING_FEATURE = 'landing-thesis';
export const LANDING_FILES = { a: 'landing.html', b: 'landing-b.html' };
const BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|preview|whatsapp|telegram|discord|lighthouse|headless|pagespeed|gtmetrix|curl|wget|python-requests|httpclient/i;

/** A crawler, link previewer or audit tool (or no user agent at all). */
export function isBot(ua) { return !ua || BOT.test(ua); }

/** ?lv=a / ?lv=b, else null. */
export function forcedVariant(search) {
  const v = new URLSearchParams(search).get('lv');
  return v === 'a' || v === 'b' ? v : null;
}

export function readCookie(header, name) {
  const m = new RegExp(`(?:^|;\\s*)${name}=([^;]+)`).exec(header || '');
  return m ? decodeURIComponent(m[1]) : null;
}

/**
 * Which page GrowthBook gives this id: { variant, exposure } where exposure is "<experiment>:<variation>" when the
 * visitor is IN the running experiment (null otherwise). `payload` (tests) defines the features locally instead of
 * fetching them; `timeoutMs` bounds the fetch. Any failure is A.
 * @param {{ aid: string, clientKey?: string, payload?: Record<string, unknown>, timeoutMs?: number }} args
 * @returns {Promise<{ variant: 'a' | 'b', exposure: string | null }>}
 */
export async function assignLandingVariant({ aid, clientKey, payload, timeoutMs = 300 }) {
  if (!clientKey && !payload) return { variant: 'a', exposure: null };
  let exposure = null;
  try {
    const gb = new GrowthBook({
      apiHost: 'https://cdn.growthbook.io', clientKey: clientKey || 'local', attributes: { id: aid },
      trackingCallback: (experiment, result) => { exposure = `${experiment.key}:${result.key}`; },
    });
    await gb.init(payload ? { payload } : { timeout: timeoutMs });
    const value = gb.getFeatureValue(LANDING_FEATURE, 'a');
    gb.destroy();
    return { variant: value === 'b' ? 'b' : 'a', exposure };
  } catch {
    /* fault-ok: an experiment is never worth a broken home page; GrowthBook unreachable means today's page (A) */
    return { variant: 'a', exposure: null };
  }
}

const cookie = (name, value, maxAge, httpOnly = false) =>
  `${name}=${encodeURIComponent(value)}; Path=/; SameSite=Lax; Secure${maxAge ? `; Max-Age=${maxAge}` : ''}${httpOnly ? '; HttpOnly' : ''}`;
const YEAR = 365 * 24 * 3600;
const NINETY_DAYS = 90 * 24 * 3600;

/**
 * The landing file for this request, and the cookies to set.
 * @param {Request} request
 * @param {URL} url
 * @param {Record<string, string | undefined>} [env]
 * @param {{ payload?: Record<string, unknown> }} [options]
 * @returns {Promise<{ file: string, cookies: string[] }>}
 */
export async function landingFor(request, url, env = typeof process !== 'undefined' ? process.env : {}, options = {}) {
  const forced = forcedVariant(url.search);
  if (forced) return { file: LANDING_FILES[forced], cookies: [cookie('vy_lv', forced)] };
  if (isBot(request.headers.get('user-agent'))) return { file: LANDING_FILES.a, cookies: [] };
  const clientKey = env.GROWTHBOOK_CLIENT_KEY;
  if (!clientKey && !options.payload) return { file: LANDING_FILES.a, cookies: [] };
  const header = request.headers.get('cookie');
  const known = readCookie(header, 'vy_aid');
  const aid = known || crypto.randomUUID();
  const { variant, exposure } = await assignLandingVariant({ aid, clientKey, payload: options.payload });
  const cookies = [cookie('vy_lv', variant, NINETY_DAYS)];
  if (!known) cookies.push(cookie('vy_aid', aid, YEAR, true));
  if (exposure) cookies.push(cookie('vy_exp', exposure, NINETY_DAYS));
  return { file: LANDING_FILES[variant], cookies };
}

/** SEO (Dec 2026): the legal pages are served from copies of the app shell with their own title and description
 *  (scripts/prerender-landing.mjs writes dist/legal-<page>.html). */
export const LEGAL_FILES = { '/privacy': 'legal-privacy.html', '/terms': 'legal-terms.html', '/cookies': 'legal-cookies.html' };

export default async function middleware(request) {
  const url = new URL(request.url);
  if (LEGAL_FILES[url.pathname] && !isDemoHost(url.hostname)) {
    const target = new URL(`/${LEGAL_FILES[url.pathname]}${url.search}`, url.origin);
    return new Response(null, { headers: { 'x-middleware-rewrite': target.toString() } });
  }
  if (isDemoHost(url.hostname) && (url.pathname === '/' || url.pathname === '')) {
    return Response.redirect(new URL(`/dashboard${url.search}`, url.origin).toString(), 302);
  }
  const route = routeFor(url.pathname);
  if (route === 'landing') {
    // Keep ?ref= and other query parameters: the page's script reads them like any app route.
    const { file, cookies } = await landingFor(request, url);
    const target = new URL(`/${file}${url.search}`, url.origin);
    const headers = new Headers({ 'x-middleware-rewrite': target.toString() });
    for (const c of cookies) headers.append('set-cookie', c);
    return new Response(null, { headers });
  }
  if (route === 'next') return new Response(null, { headers: { 'x-middleware-next': '1' } });
  return new Response(NOT_FOUND, {
    status: 404,
    headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex', 'cache-control': 'public, max-age=300' },
  });
}
