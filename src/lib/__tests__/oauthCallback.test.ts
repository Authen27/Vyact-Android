import { describe, it, expect } from 'vitest';
import { oauthCallbackAction, OAUTH_PENDING_MAX_MS } from '../oauthCallback';

const URL_WITH = (code: string) => `vyact://auth-callback?code=${code}`;
const NOW = 1_800_000_000_000;

describe('android OAuth callback guard', () => {
  it('exchanges a fresh code while a sign-in started here is pending', () => {
    expect(oauthCallbackAction(URL_WITH('new'), NOW - 20_000, 'old', NOW)).toEqual({ act: 'exchange', code: 'new' });
  });
  it('ignores a code it already tried, so an old callback cannot end a new sign-in', () => {
    expect(oauthCallbackAction(URL_WITH('old'), NOW - 5_000, 'old', NOW)).toEqual({ act: 'ignore', reason: 'already-used' });
  });
  it('ignores a callback when no sign-in is pending, or the pending one is stale', () => {
    expect(oauthCallbackAction(URL_WITH('x'), null, null, NOW)).toEqual({ act: 'ignore', reason: 'not-pending' });
    expect(oauthCallbackAction(URL_WITH('x'), NOW - OAUTH_PENDING_MAX_MS - 1, null, NOW)).toEqual({ act: 'ignore', reason: 'not-pending' });
  });
  it('ignores a callback with no code or a malformed link', () => {
    expect(oauthCallbackAction('vyact://auth-callback', NOW, null, NOW)).toEqual({ act: 'ignore', reason: 'no-code' });
    expect(oauthCallbackAction('not a url', NOW, null, NOW)).toEqual({ act: 'ignore', reason: 'no-code' });
  });
});
