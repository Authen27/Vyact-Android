// v10.155.1 — Google sign-in on vyact.app with Google Identity Services ID tokens.
// Google's account picker names vyact.app (not the Supabase project URL) because the token is
// requested from this page and handed to Supabase with signInWithIdToken. Everything that is not
// the plain web app with cloud on (Android app, kill switch, no client id, local-only build, the
// script not loading, a failed token) keeps the old redirect button.
import { describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  sha256Hex, makeNonce, shouldUseGoogleIdToken, googleButtonMode, idTokenSwitchOn,
  completeGoogleCredential, loadGis, GIS_SCRIPT_SRC,
} from '../googleIdToken';

const src = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(resolve(src, p), 'utf8').replace(/\r\n/g, '\n');
const on = { cloud: true, enabled: true, clientId: 'abc.apps.googleusercontent.com', native: false };

describe('GIS-01 · nonce', () => {
  it('GIS-01-001 · sha256Hex is the hex SHA-256 of the input', async () => {
    expect(await sha256Hex('hello')).toBe(createHash('sha256').update('hello').digest('hex'));
  });
  it('GIS-01-002 · the raw nonce is random and Google gets its hash, never the raw value', async () => {
    const a = await makeNonce();
    const b = await makeNonce();
    expect(a.raw).toMatch(/^[0-9a-f]{64}$/);
    expect(a.raw).not.toBe(b.raw);
    expect(a.hashed).not.toBe(a.raw);
    expect(a.hashed).toBe(createHash('sha256').update(a.raw).digest('hex'));
  });
});

describe('GIS-02 · when Google’s own button is used', () => {
  it('GIS-02-001 · web + cloud + switch on + client id → yes', () => {
    expect(shouldUseGoogleIdToken(on)).toBe(true);
  });
  it('GIS-02-002 · the Android app, the kill switch, no client id and a local-only build → no', () => {
    expect(shouldUseGoogleIdToken({ ...on, native: true })).toBe(false);
    expect(shouldUseGoogleIdToken({ ...on, enabled: false })).toBe(false);
    expect(shouldUseGoogleIdToken({ ...on, clientId: '' })).toBe(false);
    expect(shouldUseGoogleIdToken({ ...on, clientId: undefined })).toBe(false);
    expect(shouldUseGoogleIdToken({ ...on, cloud: false })).toBe(false);
  });
  it('GIS-02-003 · VITE_GOOGLE_ID_TOKEN=0 turns it off without a code change', () => {
    expect(idTokenSwitchOn(undefined)).toBe(true);
    expect(idTokenSwitchOn('1')).toBe(true);
    expect(idTokenSwitchOn('0')).toBe(false);
  });
});

describe('GIS-03 · the agreement gate and the fallback', () => {
  const ready = { gisReady: true, failed: false, requireAgreement: false, agreed: true };
  it('GIS-03-001 · sign-up shows no Google button until the Terms box is ticked', () => {
    expect(googleButtonMode({ ...ready, requireAgreement: true, agreed: false })).toBe('redirect');
    expect(googleButtonMode({ ...ready, requireAgreement: true, agreed: true })).toBe('gis');
  });
  it('GIS-03-002 · not loaded yet, or failed (script or token) → the old redirect button', () => {
    expect(googleButtonMode(ready)).toBe('gis');
    expect(googleButtonMode({ ...ready, gisReady: false })).toBe('redirect');
    expect(googleButtonMode({ ...ready, failed: true })).toBe('redirect');
  });
});

describe('GIS-04 · finishing sign-in with the credential', () => {
  it('GIS-04-001 · prepares, signs in with the RAW nonce, then takes the normal post-sign-in path', async () => {
    const calls: string[] = [];
    const signInWithIdToken = vi.fn(async () => { calls.push('signIn'); return { data: {}, error: null }; });
    await completeGoogleCredential({
      credential: 'jwt', rawNonce: 'raw-nonce', auth: { signInWithIdToken },
      prepare: () => calls.push('prepare'), complete: () => calls.push('complete'),
    });
    expect(signInWithIdToken).toHaveBeenCalledWith({ provider: 'google', token: 'jwt', nonce: 'raw-nonce' });
    expect(calls).toEqual(['prepare', 'signIn', 'complete']);
  });
  it('GIS-04-002 · a refused token throws and never completes (the button falls back to redirect)', async () => {
    const complete = vi.fn();
    const signInWithIdToken = vi.fn(async () => ({ data: {}, error: new Error('Nonces mismatch') }));
    await expect(completeGoogleCredential({
      credential: 'jwt', rawNonce: 'n', auth: { signInWithIdToken }, prepare: () => undefined, complete,
    })).rejects.toThrow('Nonces mismatch');
    expect(complete).not.toHaveBeenCalled();
  });
  it('GIS-04-003 · the button falls back on a failed token and completes like VerifiedAuth', () => {
    const s = read('components/auth/GoogleButton.tsx');
    expect(s).toMatch(/catch \([^)]*\) \{[^}]*setGisFailed\(true\)/);
    expect(s).toMatch(/complete: \(\) => navigate\(postAuthPath\(\)/);
    expect(s).toMatch(/rememberNext\(next\)/);
    expect(s).toMatch(/sessionStorage\.setItem\('pending_policy_accept', '1'\)/);
  });
});

describe('GIS-05 · loading the script', () => {
  it('GIS-05-001 · resolves at once when Google’s library is already on the page', async () => {
    const id = { initialize: vi.fn(), renderButton: vi.fn() };
    const win = { google: { accounts: { id } } } as unknown as Window;
    await expect(loadGis({ win, doc: {} as Document, timeoutMs: 50 })).resolves.toBe(id);
  });
  it('GIS-05-002 · gives up after the timeout so the redirect button stays', async () => {
    const appended: HTMLScriptElement[] = [];
    const doc = {
      querySelector: () => null,
      createElement: () => ({} as HTMLScriptElement),
      head: { appendChild: (el: HTMLScriptElement) => { appended.push(el); return el; } },
    } as unknown as Document;
    await expect(loadGis({ win: {} as Window, doc, timeoutMs: 20 })).rejects.toThrow(/timed out/);
    expect(appended[0]?.src).toBe(GIS_SCRIPT_SRC);
  });
});

describe('GIS-06 · config and CSP', () => {
  it('GIS-06-001 · the public client id is in the production env and documented', () => {
    expect(read('../.env.production')).toMatch(/^VITE_GOOGLE_CLIENT_ID=892705948456-grpb4t1mul88tsib69b8nggfu68k2qip\.apps\.googleusercontent\.com$/m);
    expect(read('../.env.example')).toMatch(/^VITE_GOOGLE_CLIENT_ID=$/m);
    expect(read('../.env.example')).toMatch(/VITE_GOOGLE_ID_TOKEN/);
  });
  it('GIS-06-002 · the report-only CSP allows Google’s sign-in script, frame, calls and style', () => {
    const csp = read('../vercel.json').match(/"Content-Security-Policy-Report-Only",\s*"value": "([^"]+)"/)?.[1] ?? '';
    const dir = (name: string) => csp.split(';').map(d => d.trim()).find(d => d.startsWith(`${name} `)) ?? '';
    expect(dir('script-src')).toContain('https://accounts.google.com');
    expect(dir('frame-src')).toContain('https://accounts.google.com');
    expect(dir('frame-src')).toContain('https://www.youtube-nocookie.com');
    expect(dir('connect-src')).toContain('https://accounts.google.com');
    expect(dir('style-src')).toContain('https://accounts.google.com/gsi/style');
  });
});
