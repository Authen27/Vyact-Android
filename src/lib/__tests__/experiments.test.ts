// Firebase A/B Testing in the Android app (lib/experiments.ts, 16 Dec 2026).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

async function load(plugins?: Record<string, unknown>) {
  vi.resetModules();
  vi.stubGlobal('window', plugins ? { Capacitor: { Plugins: plugins } } : {});
  return import('../experiments');
}

beforeEach(() => vi.unstubAllGlobals());
afterEach(() => vi.unstubAllGlobals());

describe('experiment values', () => {
  it('AB-001 · Remote Config sources read as remote / default / static', async () => {
    const { sourceOf } = await load();
    expect(sourceOf(2)).toBe('remote');
    expect(sourceOf(1)).toBe('default');
    expect(sourceOf(0)).toBe('static');
    expect(sourceOf(undefined)).toBe('static');
  });

  it('AB-002 · only an allowed remote value counts; anything else is the default', async () => {
    const { resolveValue } = await load();
    const def = { default: 'control', values: ['control', 'variant'], what: '' };
    expect(resolveValue(def, 'variant', 'remote')).toEqual({ value: 'variant', source: 'remote' });
    expect(resolveValue(def, 'surprise', 'remote')).toEqual({ value: 'control', source: 'default' });
    expect(resolveValue(def, '', 'static')).toEqual({ value: 'control', source: 'default' });
  });

  it('AB-003 · without the plugins (web, or a build without Firebase) every experiment is its default', async () => {
    const m = await load();
    await m.initExperiments();
    expect(m.experimentValue('ab_pipeline_check')).toBe('control');
    expect(m.experimentsSnapshot().available).toBe(false);
  });

  it('AB-004 · a running experiment reaches the app, and its first read logs experiment_viewed once', async () => {
    const logEvent = vi.fn().mockResolvedValue(undefined);
    const m = await load({
      FirebaseRemoteConfig: {
        setSettings: vi.fn().mockResolvedValue(undefined),
        fetchAndActivate: vi.fn().mockResolvedValue(true),
        getString: vi.fn().mockResolvedValue({ value: 'variant', source: 2 }),
      },
      FirebaseAnalytics: { logEvent, setUserProperty: vi.fn().mockResolvedValue(undefined) },
    });
    await m.initExperiments();
    expect(m.experimentValue('ab_pipeline_check')).toBe('variant');
    expect(m.experimentValue('ab_pipeline_check')).toBe('variant');
    const viewed = logEvent.mock.calls.filter(([e]) => e.name === 'experiment_viewed');
    expect(viewed).toHaveLength(1);
    expect(viewed[0][0].params).toEqual({ experiment_key: 'ab_pipeline_check', variant: 'variant', source: 'remote' });
  });

  it('AB-005 · a failed fetch keeps the defaults and never throws', async () => {
    const m = await load({
      FirebaseRemoteConfig: {
        fetchAndActivate: vi.fn().mockRejectedValue(new Error('offline')),
        getString: vi.fn().mockRejectedValue(new Error('offline')),
      },
    });
    await expect(m.initExperiments()).resolves.toBeUndefined();
    expect(m.experimentValue('ab_pipeline_check')).toBe('control');
    expect(m.experimentsSnapshot().lastFetch).toMatchObject({ ok: false, error: 'offline' });
  });

  it('AB-006 · shared web code can read a value without importing this file', async () => {
    const m = await load();
    await m.initExperiments();
    const read = (window as unknown as { __vyExperiment?: (k: string, f?: string) => string }).__vyExperiment;
    expect(read?.('ab_pipeline_check')).toBe('control');
    expect(read?.('no_such_experiment', 'fallback')).toBe('fallback');
  });

  it('AB-007 · outside the tester build a variant cannot be forced', async () => {
    const m = await load();
    m.setOverride('ab_pipeline_check', 'variant');
    expect(m.experimentValue('ab_pipeline_check')).toBe('control');
    expect(m.QA_BUILD).toBe(false);
  });
});

describe('events to Firebase Analytics', () => {
  it('AB-010 · names and params fit Firebase limits; only strings, numbers and booleans go', async () => {
    const { cleanEvent } = await load();
    const e = cleanEvent('txn-saved', { track: 'expense', 'amount bucket': '10-100', n: 3, ok: true, obj: { a: 1 }, nil: null, big: 'x'.repeat(150) });
    expect(e.name).toBe('txn_saved');
    expect(e.params).toEqual({ track: 'expense', amount_bucket: '10-100', n: 3, ok: true, big: 'x'.repeat(100) });
    expect(cleanEvent('a'.repeat(60)).name).toHaveLength(40);
  });

  it('AB-011 · events are forwarded only when the Analytics plugin is in the build', async () => {
    const none = await load();
    expect(() => none.forwardEvent('txn_saved', { track: 'expense' })).not.toThrow();
    const logEvent = vi.fn().mockResolvedValue(undefined);
    const withIt = await load({ FirebaseAnalytics: { logEvent, setUserProperty: vi.fn() } });
    withIt.forwardEvent('txn_saved', { track: 'expense' });
    expect(logEvent).toHaveBeenCalledWith({ name: 'txn_saved', params: { track: 'expense' } });
  });
});
