// ANDROID (fork-only, 24 Dec 2026) — what the in-app browser brought back from Google sign-in.
//
// Supabase returns to vyact://auth-callback with ?code=… on success, or ?error=… (in the query, the fragment, or
// both). Closing Google's consent page is a choice, not a failure, so it stays quiet; anything else is said out loud.

/** The same words the web button uses (components/auth/GoogleButton.tsx). */
export const GOOGLE_SIGN_IN_FAILED = 'Google sign-in didn’t finish. Please try the button again.';

export type OAuthReturn =
  | { kind: 'code'; code: string }
  | { kind: 'cancelled' }
  | { kind: 'failed'; reason: string };

export function readOAuthReturn(url: string): OAuthReturn {
  const [beforeHash, hash = ''] = url.split('#', 2);
  const query = new URLSearchParams(beforeHash.split('?').slice(1).join('?'));
  const fragment = new URLSearchParams(hash);
  const get = (k: string) => query.get(k) ?? fragment.get(k);
  const code = get('code');
  if (code) return { kind: 'code', code };
  const error = get('error');
  if (error === 'access_denied' && !/expired|invalid/i.test(get('error_code') ?? '')) return { kind: 'cancelled' };
  return { kind: 'failed', reason: get('error_code') ?? error ?? 'no_code' };
}
