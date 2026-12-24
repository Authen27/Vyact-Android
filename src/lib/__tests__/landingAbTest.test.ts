// v10.152.0 — the landing A/B test (owner, 12 Dec 2026): today's page (A) against "No more 'where did all the money
// go?'" (B), split at the edge by GrowthBook. These pin the split's safety rules and both pages' content.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import * as mw from '../../../middleware.js';
import LandingView from '../../pages/LandingView';
import { VARIANT_B } from '../../content/landingCopy';
import * as copy from '../../content/landingCopy';
import { landingHtml } from '../../../scripts/landingHtml.mjs';

const root = resolve(__dirname, '..', '..', '..');
const read = (p: string) => readFileSync(resolve(root, p), 'utf8').replace(/\r\n/g, '\n');

/** The experiment as GrowthBook would serve it: feature landing-thesis, 50/50 on `id`, values a / b. */
const PAYLOAD = {
  features: {
    'landing-thesis': {
      defaultValue: 'a',
      rules: [{ key: 'landing-thesis', variations: ['a', 'b'], weights: [0.5, 0.5], coverage: 1, hashAttribute: 'id', seed: 'landing-thesis', hashVersion: 2 }],
    },
  },
};
const req = (ua: string, cookie = '') => new Request('https://vyact.app/', { headers: { 'user-agent': ua, cookie } });
const BROWSER = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';

describe('the split (middleware.js)', () => {
  it('UXA152-AB-001 · the same id always gets the same page; 10,000 ids split close to 50/50', async () => {
    const one = await mw.assignLandingVariant({ aid: 'visitor-42', payload: PAYLOAD });
    for (let i = 0; i < 5; i++) expect(await mw.assignLandingVariant({ aid: 'visitor-42', payload: PAYLOAD })).toEqual(one);
    expect(one.exposure).toMatch(/^landing-thesis:[01]$/);
    let b = 0;
    for (let i = 0; i < 10_000; i++) if ((await mw.assignLandingVariant({ aid: `id-${i}-${i * 7919}`, payload: PAYLOAD })).variant === 'b') b++;
    expect(b / 10_000).toBeGreaterThan(0.47);
    expect(b / 10_000).toBeLessThan(0.53);
  });
  it('UXA152-AB-002 · crawlers get A with no cookie; ?lv= forces a page; no client key means A for everyone (ships dark)', async () => {
    const url = new URL('https://vyact.app/');
    expect(await mw.landingFor(req('Googlebot/2.1'), url, {}, { payload: PAYLOAD })).toEqual({ file: 'landing.html', cookies: [] });
    expect(await mw.landingFor(req('Mozilla/5.0 Chrome-Lighthouse'), url, {}, { payload: PAYLOAD })).toEqual({ file: 'landing.html', cookies: [] });
    expect((await mw.landingFor(req(BROWSER), new URL('https://vyact.app/?lv=b'), {})).file).toBe('landing-b.html');
    expect((await mw.landingFor(req('Googlebot'), new URL('https://vyact.app/?lv=b'), {})).file).toBe('landing-b.html');
    expect(await mw.landingFor(req(BROWSER), url, {})).toEqual({ file: 'landing.html', cookies: [] });
  });
  it('UXA152-AB-003 · a new visitor gets a random HttpOnly id, the page cookie and the exposure; a returning one keeps their id', async () => {
    const url = new URL('https://vyact.app/');
    const first = await mw.landingFor(req(BROWSER), url, {}, { payload: PAYLOAD });
    expect(first.cookies.find((c: string) => c.startsWith('vy_aid='))).toMatch(/HttpOnly/);
    expect(first.cookies.some((c: string) => c.startsWith('vy_exp=landing-thesis%3A'))).toBe(true);
    const back = await mw.landingFor(req(BROWSER, 'vy_aid=returning-1'), url, {}, { payload: PAYLOAD });
    expect(back.cookies.some((c: string) => c.startsWith('vy_aid='))).toBe(false);
    const again = await mw.landingFor(req(BROWSER, 'vy_aid=returning-1'), url, {}, { payload: PAYLOAD });
    expect(again.file).toBe(back.file);
  });
  it('UXA152-AB-004 · GrowthBook unreachable is A, quickly', async () => {
    const started = Date.now();
    const r = await mw.assignLandingVariant({ aid: 'x', clientKey: 'sdk-unreachable', timeoutMs: 50 });
    expect(r.variant).toBe('a');
    expect(Date.now() - started).toBeLessThan(3000);
  });
});

describe('the two pages', () => {
  const render = (variant: 'a' | 'b') => renderToString(createElement(MemoryRouter, { initialEntries: ['/'] },
    createElement(LandingView, { cloudMode: true, signedIn: false, variant })));
  it('UXA152-AB-005 · A is today\'s page; B leads with the new thesis, the loop, the three jobs and the demo as an equal button', () => {
    const a = render('a'); const b = render('b');
    expect(a).toContain('data-variant="a"');
    expect(a).toContain('Run your home’s money together.');
    expect(b).toContain('data-variant="b"');
    expect(b).toContain('No more “where did all the money go?”');
    expect(b).toContain('data-testid="landing-loop"');
    expect(b).toContain('data-testid="landing-jobs"');
    expect(b).toContain('data-testid="landing-ask-pip"');
    expect(b).toContain(VARIANT_B.hero.demo);
    expect(b).toContain('ref=landing_hero_b');
  });
  it('UXA152-AB-006 · B never mentions WhatsApp or "Vyact Finance", says the bank-message reader is on Android, and frames its figures as an example', () => {
    const b = render('b');
    expect(b).not.toMatch(/whatsapp/i);
    expect(b).not.toMatch(/vyact finance/i);
    expect(JSON.stringify(VARIANT_B)).not.toMatch(/whatsapp|upi/i);
    expect(VARIANT_B.jobs[0].body).toMatch(/^On Android/);
    expect(b).toContain(VARIANT_B.loop.caption);
    expect(b).toContain(VARIANT_B.askPip.caption);
  });
  it('UXA1521-AB-008 · while the Android app is in internal testing, B says the bank-text reader is coming soon and leads with what works today', () => {
    const b = render('b');
    expect(VARIANT_B.hero.lede).toMatch(/^Vyact reminds the whole home/);
    expect(VARIANT_B.hero.lede).toMatch(/Soon on Android/);
    expect(VARIANT_B.jobs[0]).toMatchObject({ tag: 'Coming soon on Android' });
    expect(b).toContain('Coming soon on Android');
    expect(b).toContain('data-testid="landing-job-tag"');
  });
  it('UXA152-AB-007 · each pre-rendered page tells the app which it is; the boot script sends the exposure and the variant with clicks', () => {
    // A built index.html in miniature: everything landingHtml() replaces, so the test never skips.
    const index = ['<!doctype html><html><head><title>x</title>',
      '<meta name="description" content="x" />', '<meta property="og:title" content="x" />', '<meta property="og:description" content="x" />',
      '<meta name="twitter:title" content="x" />', '<meta name="twitter:description" content="x" />',
      '<script type="application/ld+json">{}</script>', '<link rel="stylesheet" href="/assets/i.css">',
      '<script type="module" crossorigin src="/assets/index-x.js"></script></head><body><div id="root"></div></body></html>'].join('\n');
    const html: string = landingHtml(index, '<div data-variant="b"></div>', copy, 'b');
    expect(() => landingHtml(index, '', copy, 'c')).toThrow(/unknown variant/);
    expect(html).toContain('window.__vyLV="b"');
    expect(html).toContain("experiment_viewed");
    expect(html).toContain("variant:window.__vyLV||'a'");
    expect(read('scripts/prerender-landing.mjs')).toContain("'landing-b.html'");
    expect(read('vercel.json')).toContain('/(landing.html|landing-b.html|site.css)');
  });
});
