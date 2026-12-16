// Firebase A/B Testing in the Android app (owner decision, 16 Dec 2026). Android-only (fork file): on the web and in
// builds without Firebase's config every experiment is its default and nothing is sent.
//
//   • Remote Config holds the values an experiment changes. Firebase A/B Testing (console) splits people between
//     variants and measures them on Firebase Analytics events.
//   • Analytics gets the app's own usage events: lib/analytics.ts track() forwards each one here (ANDROID-OVERLAY),
//     so experiment goals (an entry saved, a budget made, Pip asked) need no new instrumentation. The same privacy
//     rules apply: track() params are already bucketed, never amounts, names or notes; ads are off in the manifest
//     (scripts/setup-firebase-ab.mjs).
//   • Reading a value: experimentValue('key') here, or window.__vyExperiment('key', fallback) from shared web code
//     that cannot import this file. The first read of each experiment per session logs `experiment_viewed`
//     (the event name the web's landing test uses), with the variant.
//   • The tester build (VITE_AB_QA=1, App Distribution only) fetches with no cache, tags its users build_variant=qa
//     (filter them out of results), lets a tester force any variant, and shows a log: Settings > About > Experiments.

type Source = 'default' | 'remote' | 'static' | 'override';

export interface ExperimentDef {
  /** What everyone gets outside the experiment, and when Firebase cannot be reached. */
  default: string;
  values: readonly string[];
  /** The hypothesis, for the tester panel. */
  what: string;
}

/**
 * Every experiment the app reads. Add one here, read it with experimentValue(), create the Remote Config parameter
 * and the experiment in the Firebase console (A/B Testing > Remote Config), with its goal event.
 */
export const EXPERIMENTS: Record<string, ExperimentDef> = {
  ab_pipeline_check: {
    default: 'control',
    values: ['control', 'variant'],
    what: 'Pipeline check: proves a console experiment reaches this phone. Shown only in this panel.',
  },
};

interface RemoteConfigPlugin {
  setSettings?: (o: { fetchTimeoutInSeconds?: number; minimumFetchIntervalInSeconds?: number }) => Promise<void>;
  fetchAndActivate: () => Promise<unknown>;
  getString: (o: { key: string }) => Promise<{ value?: string; source?: number | string }>;
}
interface AnalyticsPlugin {
  logEvent: (o: { name: string; params?: Record<string, string | number | boolean> }) => Promise<void>;
  setUserProperty: (o: { key: string; value: string | null }) => Promise<void>;
  getAppInstanceId?: () => Promise<{ appInstanceId?: string }>;
}
type Plugins = { FirebaseRemoteConfig?: RemoteConfigPlugin; FirebaseAnalytics?: AnalyticsPlugin };

function plugins(): Plugins {
  if (typeof window === 'undefined') return {};
  return (window as unknown as { Capacitor?: { Plugins?: Plugins } }).Capacitor?.Plugins ?? {};
}

export const QA_BUILD = import.meta.env.VITE_AB_QA === '1';
const OVERRIDES_KEY = 'vyact_ab_overrides';

export interface LogEntry { at: number; kind: 'event' | 'exposure' | 'fetch'; name: string; detail: string }
const LOG_MAX = 40;
const log: LogEntry[] = [];
const values: Record<string, { value: string; source: Source }> = {};
const exposed = new Set<string>();
let lastFetch: { at: number; ok: boolean; error?: string } | null = null;
const listeners = new Set<() => void>();

function note(kind: LogEntry['kind'], name: string, detail: string): void {
  log.unshift({ at: Date.now(), kind, name, detail });
  if (log.length > LOG_MAX) log.length = LOG_MAX;
  for (const fn of listeners) fn();
}

/** Android's Remote Config value source: 0 static (no value anywhere), 1 default, 2 remote. */
export function sourceOf(s: number | string | undefined): Source {
  if (s === 2 || s === 'remote' || s === 'REMOTE') return 'remote';
  if (s === 1 || s === 'default' || s === 'DEFAULT') return 'default';
  return 'static';
}

/** A Remote Config answer for one experiment: an allowed remote value, else the experiment's default. */
export function resolveValue(def: ExperimentDef, raw: string | undefined, source: Source): { value: string; source: Source } {
  if (source === 'remote' && raw !== undefined && def.values.includes(raw)) return { value: raw, source };
  return { value: def.default, source: 'default' };
}

function overrides(): Record<string, string> {
  if (!QA_BUILD) return {};
  try { return JSON.parse(localStorage.getItem(OVERRIDES_KEY) ?? '{}') as Record<string, string>; }
  catch { return {}; /* fault-ok: a broken override list means no overrides */ }
}

/** Tester build only: force a variant on this phone (undefined = follow Firebase). */
export function setOverride(key: string, value: string | undefined): void {
  if (!QA_BUILD || !EXPERIMENTS[key]) return;
  const o = overrides();
  if (value === undefined) delete o[key]; else if (EXPERIMENTS[key].values.includes(value)) o[key] = value;
  try { localStorage.setItem(OVERRIDES_KEY, JSON.stringify(o)); } catch { /* fault-ok: storage unavailable; the override lasts this session only */ }
  exposed.delete(key);
  for (const fn of listeners) fn();
}

/** The variant this phone is in. The first read per session logs experiment_viewed. */
export function experimentValue(key: string, fallback?: string): string {
  const def = EXPERIMENTS[key];
  if (!def) return fallback ?? '';
  const forced = overrides()[key];
  const value = forced ?? values[key]?.value ?? def.default;
  if (!exposed.has(key)) {
    exposed.add(key);
    const source: Source = forced ? 'override' : values[key]?.source ?? 'default';
    note('exposure', key, `${value} (${source})`);
    if (source === 'remote' || source === 'override') forwardEvent('experiment_viewed', { experiment_key: key, variant: value, source });
  }
  return value;
}

/** Firebase Analytics names: letters, digits and _ only, 40 characters; string values up to 100. */
export function cleanEvent(name: string, params: Record<string, unknown> = {}): { name: string; params: Record<string, string | number | boolean> } {
  const n = (s: string) => s.replace(/[^A-Za-z0-9_]/g, '_').replace(/^[^A-Za-z]+/, '').slice(0, 40);
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(params)) {
    const key = n(k);
    if (!key || v === undefined || v === null) continue;
    if (typeof v === 'number') { if (Number.isFinite(v)) out[key] = v; }
    else if (typeof v === 'boolean') out[key] = v;
    else if (typeof v === 'string') out[key] = v.slice(0, 100);
  }
  return { name: n(name) || 'unnamed_event', params: out };
}

/** An app usage event, to Firebase Analytics (A/B Testing goals). Called by lib/analytics.ts track(). */
export function forwardEvent(name: string, params: Record<string, unknown> = {}): void {
  const a = plugins().FirebaseAnalytics;
  if (!a) return;
  const e = cleanEvent(name, params);
  if (QA_BUILD) note('event', e.name, Object.entries(e.params).map(([k, v]) => `${k}=${v}`).join(' '));
  void a.logEvent(e).catch(() => { /* fault-ok: analytics must never break the app */ });
}

/** Fetch and activate the experiment values (once at start; again from the tester panel). */
export async function refreshExperiments(): Promise<void> {
  const rc = plugins().FirebaseRemoteConfig;
  if (!rc) return;
  try {
    await rc.setSettings?.({ minimumFetchIntervalInSeconds: QA_BUILD ? 0 : 3600, fetchTimeoutInSeconds: 10 });
    await rc.fetchAndActivate();
    lastFetch = { at: Date.now(), ok: true };
  } catch (e) {
    lastFetch = { at: Date.now(), ok: false, error: (e as Error)?.message ?? 'fetch failed' };
  }
  for (const [key, def] of Object.entries(EXPERIMENTS)) {
    try {
      const r = await rc.getString({ key });
      values[key] = resolveValue(def, r.value, sourceOf(r.source));
    } catch {
      /* fault-ok: an unreadable value falls back to the experiment's default */
      values[key] = { value: def.default, source: 'default' };
    }
  }
  note('fetch', lastFetch?.ok ? 'fetched' : 'fetch failed', lastFetch?.error ?? `${Object.values(values).filter((v) => v.source === 'remote').length} from Firebase`);
}

let started = false;
/** Called once by initNativeShell(). Safe everywhere: without the plugins it only exposes the defaults. */
export async function initExperiments(): Promise<void> {
  if (started) return;
  started = true;
  if (typeof window !== 'undefined') {
    (window as unknown as { __vyExperiment?: typeof experimentValue }).__vyExperiment = experimentValue;
  }
  const a = plugins().FirebaseAnalytics;
  if (a) void a.setUserProperty({ key: 'build_variant', value: QA_BUILD ? 'qa' : 'release' }).catch(() => { /* fault-ok: a missing user property only widens the results */ });
  await refreshExperiments();
}

/** For the tester panel. */
export function experimentsSnapshot() {
  return {
    available: Boolean(plugins().FirebaseRemoteConfig),
    analytics: Boolean(plugins().FirebaseAnalytics),
    lastFetch,
    values: Object.fromEntries(Object.keys(EXPERIMENTS).map((k) => [k, values[k] ?? { value: EXPERIMENTS[k].default, source: 'default' as Source }])),
    overrides: overrides(),
    log: [...log],
  };
}

export function subscribeExperiments(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

export async function analyticsInstanceId(): Promise<string | null> {
  try { return (await plugins().FirebaseAnalytics?.getAppInstanceId?.())?.appInstanceId ?? null; }
  catch { return null; /* fault-ok: the ID is a convenience for finding this phone in Analytics */ }
}
