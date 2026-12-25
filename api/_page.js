// Vyact — shared kit for the server-rendered Learn pages (/learn, /learn/topic/*,
// /learn/<slug>). v10.49.0; re-themed v10.50.0.
//
// Crawlers, social scrapers and AI tools don't run the SPA's JavaScript, so Learn is
// rendered here as plain HTML — but it wears the APP'S theme: the app's own stylesheet
// (published at the stable /site.css by scripts/prerender-landing.mjs), its fonts, and the
// landing page's header and footer (pages/LandingView.tsx), so /, /learn and the app read
// as one brand. Only a small Learn-specific block is inline, written against the app's
// tokens (triplets through hsl(), complete values through var() — CLAUDE.md's rule).
// Analytics load async and ONLY on vyact.app (#3/#4).
// Underscore file: Vercel does not expose it as an endpoint.

import { vyactMark } from './_mark.js';

export const BASE = 'https://vyact.app';
export const OG_IMAGE = `${BASE}/og-vyact.png`;
export { GA_ID } from './_consent.js';

export const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// Audit S4 — HTML-safe JSON for <script type="application/ld+json">: `</script>` inside a
// JSON string would otherwise close the tag. `<` as < keeps JSON.parse identical.
export const safeJsonLd = o => JSON.stringify(o).replace(/</g, '\\u003c');

// W0 (audit 2026-10-04, ADM-01) — a CMS value placed INSIDE an inline <script> needs the
// same guard: plain JSON.stringify left `</script>` intact, so a lesson slug or category
// containing it ended the page script and ran whatever followed on vyact.app.
export const safeJs = v => JSON.stringify(v).replace(/</g, '\\u003c').split(String.fromCharCode(0x2028)).join('\\u2028').split(String.fromCharCode(0x2029)).join('\\u2029');

/** W0 (FE-PUB-02) — only an absolute http(s) URL is ever put in an href or a citation.
 *  `esc()` made "javascript:…" HTML-safe but still clickable, and a malformed URL threw
 *  inside `new URL(…).hostname` and failed the whole page. */
export function httpUrl(u) {
  try {
    const url = new URL(String(u || ''));
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch { return null; }
}

/** "Net Worth" → "net-worth" (topic hub URLs). */
export const topicSlug = cat => String(cat || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * #20 — each lesson points at the part of the app that puts it into practice.
 * `next` is where sign-up lands the new user (SignUp honours ?next=).
 */
export const FEATURE_BY_CATEGORY = {
  Budgeting: { next: '/budgets', label: 'Set a monthly budget in Vyact' },
  Debt: { next: '/debts', label: 'Plan your debt payoff in Vyact' },
  Saving: { next: '/reports', label: 'See your savings rate in Vyact' },
  Investing: { next: '/networth', label: 'Track your investments in Vyact' },
  'Net Worth': { next: '/networth', label: 'See your net worth in Vyact' },
  Household: { next: '/households', label: 'Share money with your household in Vyact' },
  India: { next: '/dashboard', label: 'Track your household’s money with Vyact' },
  Mindset: { next: '/insights', label: 'Get your first money insights in Vyact' },
  'Using Vyact': { next: '/dashboard', label: 'Open Vyact' },
};
export const featureFor = cat => FEATURE_BY_CATEGORY[cat] || { next: '/dashboard', label: 'Start tracking with Vyact' };

/** Sign-up link carrying where the visitor came from (#19 `?ref=`) and where to land. */
export const signUpUrl = (ref, next) =>
  `/auth/sign-up?ref=${encodeURIComponent(ref)}${next ? `&next=${encodeURIComponent(next)}` : ''}`;

/** v10.57.0 (B20) — the guest demo (no account), opened on the screen a lesson is about. */
export const DEMO_ORIGIN = 'https://demo.vyact.app';
export const demoUrl = next => `${DEMO_ORIGIN}${next || '/dashboard'}`;

/** YouTube id from a watch / shorts / youtu.be URL, or null. */
export function youtubeId(url) {
  const m = /(?:youtube\.com\/(?:shorts\/|watch\?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/.exec(String(url || ''));
  return m ? m[1] : null;
}

/**
 * #3/#4 — GA only on the real site; since v10.125.0 (T4b, XC-PRV-03) only after the visitor allows it,
 * with the same banner and stored choice as the app. The script is api/_consent.js (one source for these
 * pages and index.html). `vyTrack(name, params)` sends nothing until analytics is on.
 */
import { analyticsSnippet } from './_consent.js';
export { analyticsSnippet };

// The visitor's saved app theme, applied before first paint (same key as the app; see
// scripts/landingHtml.mjs). Without one, the stylesheet's :root default (Nocturne) applies.
const THEME_BOOT = `<script>(function(){try{var t=localStorage.getItem('vt_theme')||localStorage.getItem('ff_theme');if(!t)return;t=t.replace(/"/g,'');var r=document.documentElement;if(t==='system'){var d=matchMedia('(prefers-color-scheme: dark)').matches;r.classList.toggle('dark',d);r.dataset.theme=d?'dark':'warm';}else{r.classList.toggle('dark',t==='dark');r.dataset.theme=t;}}catch(e){}})();</script>`;

// Dec 2026 (CAC tracking, v10.156.8) — the same first touch the app keeps (src/lib/analytics.ts rememberFirstTouch):
// the first utm tags or outside referrer this device arrived with, until sign-up. These pages are served by the
// server, so the app's own code doesn't run here; without this, an ad landing on /for/* or /learn lost its tags.
// Key and rules must match rememberFirstTouch: first touch wins, own-site referrers ignored, 80 characters each.
export const FIRST_TOUCH = `<script>(function(){try{var K='vy_first_touch';if(localStorage.getItem(K))return;var q=new URLSearchParams(location.search),t={},n=0;['utm_source','utm_medium','utm_campaign'].forEach(function(k){var v=q.get(k);if(v){t[k]=v.slice(0,80);n++;}});var h='';try{h=document.referrer?new URL(document.referrer).hostname:'';}catch(e){}var o=location.hostname,b=o.replace(/^www\\./,'');if(h&&h!==o&&h.slice(-(b.length+1))!=='.'+b&&h!==b){t.referrer=h.slice(0,80);n++;}if(n)localStorage.setItem(K,JSON.stringify(t));}catch(e){}})();</script>`;

const FONTS = 'https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&family=Inter:wght@400;500;600&family=Inter+Tight:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap';

// Learn-only styles. Everything else is the app's own classes from /site.css.
const CSS = `
body{margin:0;background:var(--canvas);color:hsl(var(--ink));font-family:Inter,system-ui,sans-serif;line-height:1.6;-webkit-text-size-adjust:100%}
.lx-body a{color:hsl(var(--coral))}
.lx-body h1{font-family:var(--ff-serif);font-weight:600;letter-spacing:.01em;font-size:clamp(2rem,4.2vw,3rem);line-height:1.1;margin:.6rem 0 .9rem;color:hsl(var(--ink))}
.lx-body h2{font-family:var(--ff-serif);font-weight:600;font-size:clamp(1.35rem,2.4vw,1.75rem);line-height:1.2;margin:2.6rem 0 1rem;color:hsl(var(--ink))}
.lx-body h2 a{color:inherit;text-decoration:none}
.kicker{font:500 .75rem/1.4 Inter,system-ui,sans-serif;color:hsl(var(--coral))}
.kicker a{color:inherit;text-decoration:none}
.lede{font-size:1.08rem;line-height:1.75;color:hsl(var(--ink-mid));max-width:46rem;margin:0 0 1.4rem}
.meta{color:hsl(var(--ink-dim));font-size:.85rem;margin:-.3rem 0 1.4rem}
.card{background:hsl(var(--bg3));border:1px solid hsl(var(--line));border-radius:18px;padding:28px 30px;max-width:46rem}
.card p,.card li{font-size:1.04rem;line-height:1.8;color:hsl(var(--ink-mid))}
.card p{margin:0 0 1rem}.card p:last-child{margin-bottom:0}.card strong{color:hsl(var(--ink))}
.card h2{margin:1.6rem 0 .6rem;font-size:1.25rem}
.tags{margin:1.2rem 0 0;display:flex;flex-wrap:wrap;gap:6px}
.tag{font:.75rem Inter,system-ui,sans-serif;color:hsl(var(--ink-dim));border:1px solid hsl(var(--line));border-radius:999px;padding:3px 10px}
.grid{display:grid;gap:12px;margin:0 0 8px}
@media(min-width:640px){.grid.two{grid-template-columns:1fr 1fr}}
@media(min-width:1024px){.grid.two{grid-template-columns:1fr 1fr 1fr}.grid.faq{grid-template-columns:1fr 1fr;align-items:start}}
.item{display:block;background:var(--canvas);box-shadow:var(--neu-sm);border:1px solid transparent;border-radius:12px;padding:16px 18px;text-decoration:none;transition:border-color .15s}
.lx-body .item{color:hsl(var(--ink))}
.item:hover{border-color:hsl(var(--coral))}.item .t{font-weight:600;font-size:.98rem;line-height:1.35}.item .d{color:hsl(var(--ink-mid));font-size:.88rem;line-height:1.55;margin-top:4px}
.pill{display:inline-block;margin:0 8px 10px 0;padding:7px 14px;border-radius:999px;background:hsl(var(--bg3));border:1px solid hsl(var(--line));text-decoration:none;font-weight:500;font-size:.9rem}
.lx-body .pill{color:hsl(var(--ink))}.pill:hover,.pill[aria-current]{border-color:hsl(var(--coral))}
.answer{margin:0 0 26px;padding:18px 22px;border-radius:16px;background:hsl(var(--bg3));border:1px solid hsl(var(--line));border-left:4px solid hsl(var(--coral));max-width:46rem}
.answer p{margin:.4rem 0 0;font-size:1.08rem;line-height:1.7;color:hsl(var(--ink))}
.try{margin:28px 0;padding:22px 24px;border-radius:18px;background:color-mix(in srgb,hsl(var(--coral)) 12%,transparent);border:1px solid color-mix(in srgb,hsl(var(--coral)) 35%,transparent);max-width:46rem}
.try p{margin:0 0 12px;color:hsl(var(--ink))}
.try p.demo{margin:14px 0 0;font-size:.9rem;color:hsl(var(--ink-mid))}.try p.demo a{color:hsl(var(--coral));font-weight:600}
.cta{display:inline-block;background:var(--accent);color:var(--accent-ink);text-decoration:none;font-weight:600;padding:12px 22px;border-radius:999px;box-shadow:var(--neu-sm)}
.lx-body .cta{color:var(--accent-ink)}.cta:hover{filter:brightness(1.05)}
.source{font-size:.85rem;color:hsl(var(--ink-dim));margin-top:14px}
.video{position:relative;display:block;max-width:300px;aspect-ratio:9/16;margin:0 0 20px;border-radius:18px;overflow:hidden;background:#000;border:1px solid hsl(var(--line))}
.video img{width:100%;height:100%;object-fit:cover;opacity:.85}
.video span{position:absolute;inset:auto 0 0 0;padding:14px;color:#fff;font-weight:600;background:linear-gradient(transparent,rgba(0,0,0,.75))}
.video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.lesson{display:grid;gap:28px}
@media(min-width:1024px){.lesson.has-video{grid-template-columns:minmax(0,1fr) 300px;align-items:start}.lesson.has-video .video{order:2;position:sticky;top:24px}}
.sticky{display:none}
@media(max-width:640px){.sticky{display:flex;position:fixed;left:12px;right:12px;bottom:12px;z-index:5;align-items:center;justify-content:space-between;gap:10px;background:var(--elevated);color:hsl(var(--ink));border:1px solid hsl(var(--line));border-radius:16px;padding:10px 12px 10px 16px;box-shadow:var(--neu);font-size:.9rem}
.sticky a{background:var(--accent);color:var(--accent-ink);text-decoration:none;font-weight:600;padding:9px 14px;border-radius:999px;white-space:nowrap}.lx-nav-secondary{display:none}.lx{padding-bottom:88px}}
`;

// v10.148.0 (owner, 10 Dec — layout audit items 1–5) — the landing page's header and footer (LandingView.tsx), with
// the same 1320px frame: the logo, nav and edges sit in the same place on /, Learn, /for, /about and /private. One CTA
// label ("Start free"), labels at 11px or more in sentence case, one tagline. publicPages tests keep the two in step.
const FRAME = 'max-w-[1320px] mx-auto px-4 lg:px-7';
const link = (href, text) => `<a href="${href}" class="hover:text-ink" style="color:inherit;text-decoration:none">${text}</a>`;
const header = ctaHref => `<header class="border-b border-line">
<div class="${FRAME} py-3.5 flex items-center justify-between">
<a href="${BASE}/" class="flex items-center gap-2" aria-label="Vyact home" style="text-decoration:none">${vyactMark(30)}<div><div class="display-italic text-title text-ink leading-none">Vyact</div><div class="text-caption font-medium text-coral">Family budget app</div></div></a>
<nav class="flex items-center gap-3 sm:gap-5" aria-label="Main"><a href="${BASE}/learn" class="text-body font-medium text-ink-mid hover:text-ink" style="text-decoration:none">Learn</a><a href="/auth/sign-in" class="lx-nav-secondary text-body font-medium text-ink-mid hover:text-ink" style="text-decoration:none">Sign in</a><a href="${esc(ctaHref)}" data-cta="nav" class="btn-primary px-5 py-2.5 text-body font-semibold rounded-full" style="text-decoration:none">Start free</a></nav>
</div>
</header>`;

const footer = `<footer class="border-t border-line">
<div class="${FRAME} py-8 flex flex-wrap justify-between gap-6">
<div><div class="flex items-center gap-2 mb-1.5">${vyactMark(22)}<div><div class="display-italic text-lead text-ink leading-none">Vyact</div><div class="text-caption font-medium text-coral">Family budget app</div></div></div>
<p class="text-small text-ink-dim">Run your home’s money together.</p>
<p class="text-meta text-ink-dim mt-2">Lessons are educational, not individual financial advice.</p></div>
<div class="text-right"><a href="${esc(signUpUrl('learn_footer', '/dashboard'))}" data-cta="footer" class="text-body font-medium text-coral hover:underline" style="text-decoration:none">Start free →</a>
<p class="text-small text-ink-dim mt-1">Budgets, bills, splits and net worth — shared with the people you share money with.</p>
<div class="flex flex-wrap gap-x-4 gap-y-2 justify-end mt-3 text-meta text-ink-dim">${[
  link(`${BASE}/`, 'Home'), link(`${BASE}/about`, 'About'), link(`${BASE}/learn`, 'Learn'), link(`${BASE}/for/couples`, 'For couples'),
  link(`${BASE}/for/families`, 'For families'), link(`${BASE}/for/splitwise-users`, 'From Splitwise'), link(`${BASE}/for/money-owed`, 'Money owed'),
  link(`${BASE}/private`, 'Private by design'), link('/privacy', 'Privacy'), link('/terms', 'Terms'), link('/cookies', 'Cookies'),
].join('')}</div></div>
</div>
</footer>`;

/**
 * One page. `sticky` is the slim mobile call to action (#19): { text, href, label }.
 * `script` runs after the body (event wiring).
 */
export function page({ title, description, canonical, jsonld, body, ogType = 'website', sticky, script = '', robots }) {
  const ld = (Array.isArray(jsonld) ? jsonld : [jsonld]).filter(o => o && Object.keys(o).length)
    .map(o => `<script type="application/ld+json">${safeJsonLd(o)}</script>`).join('\n');
  return `<!DOCTYPE html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
${THEME_BOOT}
${FIRST_TOUCH}
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${robots ? `<meta name="robots" content="${esc(robots)}">` : ''}
<link rel="canonical" href="${esc(canonical)}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg?v=2" type="image/svg+xml">
<link rel="icon" href="/favicon-96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<meta name="theme-color" content="#0F181B">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="Vyact">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${OG_IMAGE}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${OG_IMAGE}">
${ld}
${analyticsSnippet()}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style" href="${FONTS}" onload="this.onload=null;this.rel='stylesheet'"><noscript><link rel="stylesheet" href="${FONTS}"></noscript>
<link rel="stylesheet" href="/site.css">
<style>${CSS}</style></head>
<body>
<div class="min-h-[100dvh] lx">
${header(sticky ? sticky.href : signUpUrl('nav'))}
<div class="lx-body max-w-[1320px] mx-auto px-4 lg:px-7 pt-10 pb-16">
${body}
</div>
${footer}
</div>
${sticky ? `<div class="sticky" role="complementary"><span>${esc(sticky.text)}</span><a href="${esc(sticky.href)}" data-cta="sticky">${esc(sticky.label)}</a></div>` : ''}
<script>
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[data-cta]');if(a&&window.vyTrack)vyTrack(location.pathname.indexOf('/learn')===0?'learn_cta_click':'landing_cta_click',{placement:a.getAttribute('data-cta'),page:location.pathname});});
${script}
</script>
</body></html>`;
}
