// Vyact analytics — typed wrapper over the gtag.js snippet in index.html.
//
// Usage:
//   import { track } from './analytics';
//   track('txn_saved', { track: 'expense', currency: 'USD', amount_bucket: '10-100' });
//
// Rules:
// - NEVER pass PII (no descriptions, names, emails, raw amounts).
// - Numeric amounts are bucketed via `bucketAmount()` before send.
// - Event names use snake_case and live in `EventName` below — adding a name
//   without updating docs/MEASUREMENT_PLAN.md is a review-block.

import { sha256Hex } from './hash';
import { forwardEvent } from './experiments'; // ANDROID-OVERLAY — Firebase A/B Testing goals (Android app only)

type GtagFn = (
  command: 'event' | 'config' | 'set',
  target: string | Record<string, unknown>,
  params?: Record<string, unknown>,
) => void;

declare global {
  interface Window {
    gtag?: GtagFn;
    dataLayer?: unknown[];
    __vt_store?: unknown;
  }
}

export type EventName =
  // Transaction track-picker (Item #1 / Item #9)
  | 'txn_modal_opened'
  | 'txn_track_chosen'
  | 'txn_saved'
  | 'txn_abandoned'
  | 'txn_edited'
  | 'txn_deleted'
  // Calculator (Item #6)
  | 'calc_expression_used'
  // Filters (Item #4)
  | 'filter_applied'
  | 'saved_view_created'
  // Reports / insights (Item #8)
  | 'report_period_changed'
  | 'report_drilldown_clicked'
  | 'insight_dismissed'
  | 'insight_actioned'
  // Onboarding & education (Item #7)
  | 'onboarding_started'
  | 'onboarding_step_completed'
  | 'onboarding_skipped'
  | 'onboarding_completed'
  | 'onboarding_nudge_shown'
  | 'onboarding_nudge_dismissed'
  | 'estimate_confirmed'
  | 'confirmed_pct_milestone'
  | 'bank_connect_offered'
  | 'help_tooltip_opened'
  // Cross-cutting
  | 'feature_flag_exposure'
  | 'app_error_boundary'
  // v10.49.0 (marketing #5) — the funnel from visit to active household. GA4 marks
  // sign_up, first_transaction_logged and member_invited as key events (#6).
  | 'sign_up'
  | 'household_created'
  | 'first_transaction_logged'
  | 'member_invited'
  | 'budget_created'
  | 'learn_card_view'
  | 'learn_cta_click'
  | 'landing_cta_click'
  // v10.152.0 — landing A/B test exposure (GrowthBook reads it from GA4 via BigQuery). Sent by landing.html's boot script.
  | 'experiment_viewed'
  // v10.108.0 — the landing promo video was started (tapped poster; before the app is up, landing.html sends it).
  | 'landing_video_play'
  | 'pwa_install'
  | 'whatsapp_linked'
  // v10.54.0 — Pip: answer feedback, copy, new chat, and the WhatsApp entry point.
  | 'ask_feedback'
  | 'ask_copy'
  | 'ask_new_chat'
  | 'whatsapp_connect_opened'
  | 'whatsapp_chat_opened';

export type AmountBucket = '0-10' | '10-100' | '100-1k' | '1k-10k' | '10k+';
export type TxnTrack = 'expense' | 'income' | 'transfer' | 'investment';

export interface EventParams {
  track?: TxnTrack;
  amount_bucket?: AmountBucket;
  currency?: string;
  category_id?: string;
  category_kind?: 'expense' | 'income' | 'investment' | 'transfer';
  account_type?: 'checking' | 'savings' | 'credit_card' | 'cash' | 'investment' | 'other';
  duration_ms?: number;
  surface?: string;
  mode?: 'add' | 'edit';
  via?: 'click' | 'keyboard';
  reason?: string;
  page?: string;
  facets?: number;
  had_query?: boolean;
  has_member?: boolean;
  has_payment_method?: boolean;
  fields_changed?: number;
  operators?: number;
  period?: 'day' | 'week' | 'month' | 'quarter' | 'year';
  chart?: string;
  insight_kind?: string;
  action?: string;
  step?: string;
  step_index?: number;
  topic?: string;
  flag?: string;
  /** Feature flags (on/off/control), and since v10.152.0 the landing A/B page (a/b). */
  variant?: 'on' | 'off' | 'control' | 'a' | 'b';
  route?: string;
  count?: number;
  // Onboarding (spec §7)
  segment?: 'individual' | 'household' | 'smb' | 'none';
  flag_enabled?: boolean;
  total_ms?: number;
  baseline_count?: number;
  confirmed_pct?: number;
  nudge_kind?: 'check_in' | 'confirm_estimate' | 'bank_connect';
  days_since?: number;
  log_count?: number;
  via_nudge?: boolean;
  record_type?: string;
  milestone?: number;
  // Funnel (v10.49.0)
  method?: string;          // sign_up: 'email' | 'google'
  ref?: string;             // where a sign-up came from (?ref= on landing / Learn links)
  placement?: string;       // which call to action
  slug?: string;            // a PUBLIC Learn lesson's slug, never user data
  learn_category?: string;  // a public Learn topic
  // Pip (v10.54.0) — never the question or the answer; only these labels.
  rating?: 'up' | 'down' | 'none';   // ask_feedback: the rating now on the answer
  intent?: string;                   // the classified intent of the question answered
  invite_role?: 'admin' | 'member' | 'viewer';
  platform?: 'android-app' | 'pwa' | 'web';
}

/** Where the person is using Vyact from; sent with every event (#5). */
export function platform(): 'android-app' | 'pwa' | 'web' {
  if (typeof window === 'undefined') return 'web';
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap?.isNativePlatform?.()) return 'android-app';
  try {
    if (window.matchMedia?.('(display-mode: standalone)').matches) return 'pwa';
    if ((window.navigator as Navigator & { standalone?: boolean }).standalone) return 'pwa';
  } catch { /* fault-ok: a display mode that cannot be read counts as the web */ }
  return 'web';
}

const isEnabled = (): boolean => {
  if (typeof window === 'undefined') return false;
  // Disable for Playwright runs (the e2e oracle is mounted) and Vitest.
  if (window.__vt_store !== undefined) return false;
  if (import.meta.env.MODE === 'test') return false;
  // T4b (v10.125.0, XC-PRV-03) — only once analytics is on: allowed on the web, or the Android app. The
  // consent script (api/_consent.js) sets it; before, every event went to the queue whatever the visitor chose.
  return typeof window.gtag === 'function' && (window as { __vyGaOn?: boolean }).__vyGaOn === true;
};

export function track(name: EventName, params: EventParams = {}): void {
  if (!isEnabled()) return;
  try {
    window.gtag?.('event', name, { ...params, platform: params.platform ?? platform() } as Record<string, unknown>);
  } catch {
    // fault-ok: analytics must never break the app
  }
  forwardEvent(name, params as Record<string, unknown>); // ANDROID-OVERLAY — no-op without the Firebase Analytics plugin
}

/** Identify the active session without leaking household id. */
export function setUserProperties(props: {
  household_size?: number;
  base_currency?: string;
  cloud_enabled?: boolean;
  theme?: 'warm' | 'dark' | 'system';
  app_version?: string;
}): void {
  if (!isEnabled()) return;
  try {
    window.gtag?.('set', 'user_properties', props);
  } catch { /* fault-ok: analytics must never break the app */ }
}

/** Bucket a money amount before sending — never send raw values. */
export function bucketAmount(amount: number): AmountBucket {
  const a = Math.abs(amount);
  if (a < 10) return '0-10';
  if (a < 100) return '10-100';
  if (a < 1000) return '100-1k';
  if (a < 10000) return '1k-10k';
  return '10k+';
}

/** Fire a feature_flag_exposure once per session per flag. */
const exposed = new Set<string>();
export function trackFlagExposure(flag: string, variant: 'on' | 'off' | 'control'): void {
  const key = `${flag}:${variant}`;
  if (exposed.has(key)) return;
  exposed.add(key);
  track('feature_flag_exposure', { flag, variant });
}

const REF_KEY = 'vy_signup_ref';

/** Keep the landing / Learn `?ref=` through the auth flow, so sign_up can say where it came from. */
export function rememberSignupRef(ref: string | null): void {
  if (!ref) return;
  try { localStorage.setItem(REF_KEY, ref.slice(0, 80)); } catch { /* fault-ok: device storage is optional (private mode, quota) */ }
}

const TOUCH_KEY = 'vy_first_touch';
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign'] as const;

/** Where a new account came from, saved on the account itself (Dec 2026, CAC tracking): the `?ref=` of the
 *  sign-up link, the first utm tags seen on this device, and the referring site's host. No cookie, no id. */
export interface SignupSource { ref?: string; utm_source?: string; utm_medium?: string; utm_campaign?: string; referrer?: string }

/** First touch: keep the first utm tags (or outside referrer) this device arrived with, until sign-up. */
export function rememberFirstTouch(search: string, referrer: string, ownHost: string): void {
  try {
    if (localStorage.getItem(TOUCH_KEY)) return;
    const q = new URLSearchParams(search);
    const touch: SignupSource = {};
    for (const k of UTM_KEYS) { const v = q.get(k); if (v) touch[k] = v.slice(0, 80); }
    let host = '';
    try { host = referrer ? new URL(referrer).hostname : ''; } catch { host = ''; }
    if (host && host !== ownHost && !host.endsWith('.' + ownHost.replace(/^www\./, ''))) touch.referrer = host.slice(0, 80);
    if (Object.keys(touch).length) localStorage.setItem(TOUCH_KEY, JSON.stringify(touch));
  } catch { /* fault-ok: device storage is optional (private mode, quota) */ }
}

/** The source to save on a new account: the sign-up link's ref plus the first touch. Empty when unknown. */
export function readSignupSource(): SignupSource {
  const out: SignupSource = {};
  try {
    const ref = localStorage.getItem(REF_KEY);
    if (ref) out.ref = ref;
    const raw = localStorage.getItem(TOUCH_KEY);
    if (raw) {
      const t = JSON.parse(raw) as SignupSource;
      for (const k of [...UTM_KEYS, 'referrer'] as const) if (typeof t[k] === 'string' && t[k]) out[k] = String(t[k]).slice(0, 80);
    }
  } catch { /* fault-ok: unreadable storage means an unknown source */ }
  return out;
}

/** After the source is saved on the account, the device copy is no longer needed. */
export function clearFirstTouch(): void {
  try { localStorage.removeItem(TOUCH_KEY); } catch { /* fault-ok: device storage is optional (private mode, quota) */ }
}

/** How old an account can be and still count as "new" on its first session (v10.53.0). */
export const NEW_ACCOUNT_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * sign_up fires once, on the first signed-in session of a new account (email after
 * verifying, or Google), and returns true when it did.
 *
 * v10.53.0 — two fixes (master to-do #46):
 * - "New" now means the account was created less than 24 h ago. It used to require
 *   last_sign_in_at within 60 s of created_at, so an email user who verified later was
 *   never counted.
 * - household_created fires here too. A new account's first household is created by the
 *   database trigger (handle_new_user), not by the client's createHousehold, so the funnel's
 *   household step never arrived for anyone.
 *
 * Dedupe: a per-device flag stops a reload counting twice. The account-wide flag
 * `user_metadata.vy_signup_tracked` is set by the caller (AuthGate) after a true return,
 * so the same person on a second phone isn't counted again.
 */
export function trackSignUpOnce(
  user: { id: string; created_at?: string; app_metadata?: { provider?: string }; user_metadata?: { vy_signup_tracked?: boolean } },
  now: number = Date.now(),
): boolean {
  try {
    if (!user.created_at || user.user_metadata?.vy_signup_tracked) return false;
    const age = now - Date.parse(user.created_at);
    if (!(age >= 0 && age <= NEW_ACCOUNT_WINDOW_MS)) return false;
    const flag = `vy_signup_tracked_${user.id}`;
    if (localStorage.getItem(flag)) return false;
    localStorage.setItem(flag, '1');
    const ref = localStorage.getItem(REF_KEY) ?? undefined;
    localStorage.removeItem(REF_KEY);
    track('sign_up', { method: user.app_metadata?.provider ?? 'email', ref });
    track('household_created', { segment: 'individual' });
    return true;
  } catch { return false; /* never block sign-in */ }
}

/**
 * v10.53.0 (#55) — GA4 user_id: a SHA-256 of the internal user id, never an email, so a
 * couple on two phones counts as two people and one person on two devices as one.
 * Pass null on sign-out to stop attributing later hits.
 */
export async function setAnalyticsUser(userId: string | null): Promise<void> {
  if (!isEnabled()) return;
  try {
    const user_id = userId ? await sha256Hex(`vyact:${userId}`) : null;
    window.gtag?.('set', { user_id });
  } catch { /* fault-ok: analytics must never break the app */ }
}
