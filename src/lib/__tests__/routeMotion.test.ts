// v10.154.3 (Android re-audit, 16 Dec 2026) — page transitions: sub-tabs slide by their order, sections fade through,
// and the transition sits inside the route Suspense boundary so a page's first visit never flashes the skeleton.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { transitionKind, FADE_THROUGH } from '../../components/layout/RouteTransition';

const src = (p: string) => readFileSync(resolve(__dirname, '../..', p), 'utf8');
const at = (path: string, idx: number) => ({ path, idx });

describe('Route motion (v10.154.3)', () => {
  it('RM-001 · sub-tabs slide by their order, whatever history says', () => {
    // Tapping a sub-tab always pushes history (a higher idx), so history alone slid every one in from the right.
    expect(transitionKind(at('/budgets', 4), '/accounts', 5)).toBe('push');
    expect(transitionKind(at('/accounts', 5), '/recurring', 6)).toBe('pop');
    expect(transitionKind(at('/insights', 2), '/networth', 3)).toBe('pop');
    expect(transitionKind(at('/dashboard', 0), '/splits', 1)).toBe('push');
  });

  it('RM-002 · another section fades through; other pages follow history; nothing on the first page', () => {
    expect(transitionKind(at('/budgets', 1), '/reports', 2)).toBe('tab');
    expect(transitionKind(at('/settings', 3), '/households', 4)).toBe('push');
    expect(transitionKind(at('/settings', 3), '/households', 2)).toBe('pop');
    expect(transitionKind(null, '/dashboard', 0)).toBe('first');
    expect(transitionKind(at('/dashboard', 0), '/dashboard', 0)).toBe('first');
    expect(FADE_THROUGH.duration).toBeLessThanOrEqual(0.25);
    expect(FADE_THROUGH.ease).not.toBe('linear');
  });

  it('RM-003 · the transition is inside the route Suspense, not around it', () => {
    const app = src('App.tsx');
    const suspense = app.indexOf('<Suspense fallback={<PageSkeleton');
    const wrapper = app.indexOf('<RouteTransition>');
    expect(suspense).toBeGreaterThan(-1);
    expect(wrapper).toBeGreaterThan(suspense);
    expect(app.indexOf('</RouteTransition>')).toBeLessThan(app.indexOf('</Suspense>', wrapper));
    expect(src('components/layout/Layout.tsx')).not.toContain('<RouteTransition>');
  });
});
