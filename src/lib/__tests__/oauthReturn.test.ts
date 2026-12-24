import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { readOAuthReturn, GOOGLE_SIGN_IN_FAILED } from '../oauthReturn';

const CB = 'vyact://auth-callback';
const src = (p: string) => readFileSync(resolve(__dirname, '../..', p), 'utf8');

describe('Google sign-in return (Android, fork)', () => {
  it('SSO-001 takes the code from a successful return', () => {
    expect(readOAuthReturn(`${CB}?code=abc-123`)).toEqual({ kind: 'code', code: 'abc-123' });
    expect(readOAuthReturn(`${CB}?state=x&code=abc-123#`)).toEqual({ kind: 'code', code: 'abc-123' });
  });

  it('SSO-002 a closed consent page is a choice, not a failure', () => {
    expect(readOAuthReturn(`${CB}?error=access_denied&error_description=The+user+denied`)).toEqual({ kind: 'cancelled' });
    expect(readOAuthReturn(`${CB}#error=access_denied`)).toEqual({ kind: 'cancelled' });
  });

  it('SSO-003 every other return is a failure the person hears about', () => {
    expect(readOAuthReturn(`${CB}?error=server_error&error_code=unexpected_failure`)).toEqual({ kind: 'failed', reason: 'unexpected_failure' });
    expect(readOAuthReturn(`${CB}?error=access_denied&error_code=otp_expired`)).toEqual({ kind: 'failed', reason: 'otp_expired' });
    expect(readOAuthReturn(CB)).toEqual({ kind: 'failed', reason: 'no_code' });
  });

  it('SSO-004 the web and the app say the same thing, and the app reads the returned error (it is not thrown)', () => {
    expect(src('components/auth/GoogleButton.tsx')).toContain(GOOGLE_SIGN_IN_FAILED);
    const native = src('lib/native.ts');
    expect(native).toContain('const { error } = await supabase.auth.exchangeCodeForSession(');
    expect(native).toContain('GOOGLE_SIGN_IN_FAILED');
  });

  it('SSO-005 the Google ID-token button stays web-only; the app opens Google in its own browser and comes back', () => {
    expect(src('components/auth/GoogleButton.tsx')).toMatch(/shouldUseGoogleIdToken\(\{[^}]*native: isNativeApp\(\)/);
    const auth = src('lib/auth.ts');
    expect(auth).toContain('redirectTo: native ? OAUTH_CALLBACK_URL');
    expect(auth).toContain('skipBrowserRedirect: native');
  });
});
