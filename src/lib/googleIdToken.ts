// Vyact v10.155.1 — Google sign-in with Google Identity Services (GIS) ID tokens.
//
// The redirect flow (signInWithOAuth) sends people to Google from the Supabase project URL, so
// Google's account picker says "to continue to dmxqkvploojokffuhxnz.supabase.co". Here the token is
// requested by vyact.app itself (Google's button, popup / FedCM) and handed to Supabase with
// signInWithIdToken: the picker names vyact.app. Same Google identity, same Supabase user.
//
// Nonce: Google gets the SHA-256 hex of a random value; Supabase gets the raw value and checks
// that its hash is the nonce inside the token (replay protection).
//
// The redirect button stays for everything else: the Android app, a local-only build, no client
// id, the kill switch (FEATURES.googleIdToken / VITE_GOOGLE_ID_TOKEN=0), the script not loading
// within 5 seconds, or a token Supabase refuses.

import { FEATURES } from '../config/features';

export const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
export const GOOGLE_CLIENT_ID: string = (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim();

export interface GisCredentialResponse { credential: string }
export interface GoogleAccountsId {
  initialize(config: {
    client_id: string; nonce: string; callback: (r: GisCredentialResponse) => void;
    use_fedcm_for_prompt?: boolean; ux_mode?: 'popup' | 'redirect'; context?: string;
  }): void;
  renderButton(parent: HTMLElement, options: Record<string, string | number>): void;
}

/** The kill switch: the feature flag, and VITE_GOOGLE_ID_TOKEN=0 at build time. */
export function idTokenSwitchOn(env: string | undefined = import.meta.env.VITE_GOOGLE_ID_TOKEN): boolean {
  return FEATURES.googleIdToken.enabled && env !== '0';
}

export function shouldUseGoogleIdToken(o: { cloud: boolean; enabled: boolean; clientId: string | undefined; native: boolean }): boolean {
  return o.cloud && o.enabled && !!o.clientId && !o.native;
}

/** Google's button can't be disabled, so sign-up keeps the redirect button until the Terms box is ticked. */
export function googleButtonMode(o: { gisReady: boolean; failed: boolean; requireAgreement: boolean; agreed: boolean }): 'gis' | 'redirect' {
  if (!o.gisReady || o.failed) return 'redirect';
  if (o.requireAgreement && !o.agreed) return 'redirect';
  return 'gis';
}

const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return hex(new Uint8Array(digest));
}

export async function makeNonce(): Promise<{ raw: string; hashed: string }> {
  const raw = hex(crypto.getRandomValues(new Uint8Array(32)));
  return { raw, hashed: await sha256Hex(raw) };
}

type GoogleWindow = Window & { google?: { accounts?: { id?: GoogleAccountsId } } };
let loading: Promise<GoogleAccountsId> | null = null;

/** Loads Google's script once. Rejects after `timeoutMs`; a later call tries again. */
export function loadGis(opts: { timeoutMs?: number; win?: Window; doc?: Document } = {}): Promise<GoogleAccountsId> {
  const win = (opts.win ?? window) as GoogleWindow;
  const doc = opts.doc ?? document;
  const ready = () => win.google?.accounts?.id;
  const now = ready();
  if (now) return Promise.resolve(now);
  if (loading && !opts.win) return loading;
  const p = new Promise<GoogleAccountsId>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Google sign-in script timed out')), opts.timeoutMs ?? 5000);
    const done = () => {
      const id = ready();
      clearTimeout(timer);
      if (id) resolve(id); else reject(new Error('Google sign-in script loaded without google.accounts.id'));
    };
    const fail = () => { clearTimeout(timer); reject(new Error('Google sign-in script failed to load')); };
    let script = doc.querySelector<HTMLScriptElement>(`script[src="${GIS_SCRIPT_SRC}"]`);
    if (!script) {
      script = doc.createElement('script');
      script.src = GIS_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      doc.head.appendChild(script);
    }
    script.addEventListener?.('load', done);
    script.addEventListener?.('error', fail);
  });
  if (!opts.win) {
    loading = p;
    p.catch(() => { loading = null; });   // fault-ok: the caller handles the rejection; this only allows a retry
  }
  return p;
}

interface IdTokenAuth {
  signInWithIdToken(c: { provider: 'google'; token: string; nonce: string }): Promise<{ error: unknown }>;
}

/** prepare (consent flag, `next`) → signInWithIdToken with the RAW nonce → complete (same landing as /auth/verified). */
export async function completeGoogleCredential(o: {
  credential: string; rawNonce: string; auth: IdTokenAuth; prepare: () => void; complete: () => void;
}): Promise<void> {
  o.prepare();
  const { error } = await o.auth.signInWithIdToken({ provider: 'google', token: o.credential, nonce: o.rawNonce });
  if (error) throw error;
  o.complete();
}
