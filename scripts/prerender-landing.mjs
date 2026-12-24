// Vyact — build step: pre-render the landing page and publish the site stylesheet (v10.50.0).
//
// Runs after `vite build` as npm's "postbuild" (NOT chained onto "build": Playwright runs
// `npm run build -- --mode test`, and npm appends those args to the LAST command in a chain):
//   1. SSR-builds src/prerender/landing.tsx (a tiny, store-free entry) and renders it.
//   2. Writes dist/landing.html — the built app shell with the landing page's own SEO head
//      and the pre-rendered markup. middleware.js serves it at "/", so a crawler or a first
//      visit gets the full page as HTML; the app script then takes over as usual.
//   3. Copies the hashed app stylesheet to dist/site.css, a stable URL the server-rendered
//      Learn pages (api/_page.js) link, so /learn wears exactly the app's theme.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { landingHtml, builtCssHref } from './landingHtml.mjs';
import { isCloudBuild } from './cloudMode.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const out = path.join(root, 'node_modules', '.vyact-prerender');
const mode = process.env.VITE_BUILD_MODE || 'production';

await build({
  configFile: false,
  root,
  mode,
  logLevel: 'warn',
  plugins: [react()],
  build: {
    ssr: 'src/prerender/landing.tsx',
    outDir: out,
    emptyOutDir: true,
    rollupOptions: { output: { format: 'es', entryFileNames: 'landing.mjs' } },
  },
});

const { renderLanding, copy } = await import(pathToFileURL(path.join(out, 'landing.mjs')).href);
const env = loadEnv(mode, root, 'VITE_');
// W7b (FE-PUB-10): the runtime's own rule, not "the env file has a URL" (previews and the demo are local-only).
const cloudMode = isCloudBuild({ mode, env, processEnv: process.env });

const indexHtml = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
fs.writeFileSync(path.join(dist, 'landing.html'), landingHtml(indexHtml, renderLanding(cloudMode, 'a'), copy, 'a'));
// v10.152.0 — the landing A/B test's variant B (middleware.js picks which one a visitor gets).
fs.writeFileSync(path.join(dist, 'landing-b.html'), landingHtml(indexHtml, renderLanding(cloudMode, 'b'), copy, 'b'));
fs.copyFileSync(path.join(dist, builtCssHref(indexHtml)), path.join(dist, 'site.css'));

// SEO (Dec 2026): /privacy, /terms and /cookies are app routes, so crawlers got the home page's title and
// description for each. Each now gets a copy of the app shell with its own title, description and canonical;
// middleware.js serves it for that path. The app inside is the same shell.
export const LEGAL_PAGES = {
  privacy: ['Privacy Policy – Vyact family budget app', "Vyact's privacy policy: what data the family budget app collects, how it is used and the choices you have."],
  terms: ['Terms of Service – Vyact family budget app', "Vyact's terms of service: the rules for using the family budget app."],
  cookies: ['Cookie Policy – Vyact family budget app', "Vyact's cookie policy: which cookies the family budget app uses and how to change your choice."],
};
export function legalHtml(html, slug, [title, description]) {
  const attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${attr(title)}</title>\n    <link rel="canonical" href="https://vyact.app/${slug}" />`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${attr(description)}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${attr(title)}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${attr(description)}$2`)
    .replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${attr(title)}$2`)
    .replace(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${attr(description)}$2`);
}
for (const [slug, head] of Object.entries(LEGAL_PAGES)) {
  fs.writeFileSync(path.join(dist, `legal-${slug}.html`), legalHtml(indexHtml, slug, head));
}
console.log(`prerender: dist/landing.html + landing-b.html (${cloudMode ? 'cloud' : 'local-only'} CTAs) + dist/site.css + legal pages`);
