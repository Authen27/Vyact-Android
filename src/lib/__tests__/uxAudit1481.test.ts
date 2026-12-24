// v10.148.1 — Batch 1 of the 10 Dec plan: the reel arrow, the notification rules (critique step 1) and the
// onboarding invite step.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFS, budgetLineKind, budgetThresholdNotifs, needsYou, notifTime } from '../notifications';
import type { Budget, BudgetAllocation, Transaction } from '../../types';

const src = (p: string) => readFileSync(resolve(__dirname, '..', '..', p), 'utf8');

const NOW = '2026-10-15';
const ctx = { householdId: 'h', baseCurrency: 'USD', rates: { USD: 1 } };
const OCT = { id: 'b1', name: 'October', scope: 'month', periodYear: 2026, periodMonth: 10,
  periodStart: '2026-10-01', periodEnd: '2026-10-31', currency: 'USD', limit: 0 } as unknown as Budget;
const alloc = (category: string, amount: number) => ({ id: `a-${category}`, budgetId: 'b1', category, amount }) as BudgetAllocation;
let n = 0;
const txn = (category: string, amount: number, p: Partial<Transaction> = {}): Transaction => ({
  id: `t${++n}`, type: 'expense', amount, currency: 'USD', date: '2026-10-01', description: '', category, ...p,
} as Transaction);

describe('Notifications · a budget card says what the line means', () => {
  const line = { category: 'rent', start: '2026-10-01', end: '2026-10-31', limit: 1500 };

  it('UXA1481-NT-001 · budgetLineKind tells over, paid in full, used up and nearing apart', () => {
    expect(budgetLineKind({ ...line, spent: 1600 }, [])).toBe('over');
    expect(budgetLineKind({ ...line, spent: 1500 }, [txn('rent', 1500, { recurringScheduleId: 's1' })])).toBe('paid_in_full');
    expect(budgetLineKind({ ...line, spent: 1500 }, [txn('rent', 1000, { recurringScheduleId: 's1' }), txn('rent', 500)])).toBe('used_up');
    expect(budgetLineKind({ ...line, spent: 1300 }, [])).toBe('nearing');
    // Half a percent either side of the limit is "exactly used" (rounding, FX cents).
    expect(budgetLineKind({ ...line, spent: 1505 }, [txn('rent', 1505, { recurringScheduleId: 's1' })])).toBe('paid_in_full');
  });

  it('UXA1481-NT-002 · a fixed bill paid in full is done: not "Needs you", not red, no buttons', () => {
    const [card] = budgetThresholdNotifs([OCT], [alloc('rent', 1500)], [txn('rent', 1500, { recurringScheduleId: 's1' })],
      DEFAULT_PREFS, [], ctx, NOW);
    expect(card.title).toMatch(/paid for October$/);
    expect(card.body).toMatch(/nothing left to do/);
    expect(card.priority).toBe('P2');
    expect(card.tint).toBe('var(--good)');
    expect(card.actions).toBeUndefined();
    expect(needsYou(card)).toBe(false);
  });

  it('UXA1481-NT-003 · only an overspend needs the person; nearing or using up is a heads-up', () => {
    const cards = budgetThresholdNotifs([OCT], [alloc('groceries', 500), alloc('dining', 200), alloc('fuel', 100)],
      [txn('groceries', 600), txn('dining', 170), txn('fuel', 100)], DEFAULT_PREFS, [], ctx, NOW);
    const over = cards.find(c => /over the October budget/.test(c.title))!;
    const nearing = cards.find(c => /at 85% of the October budget/.test(c.title))!;
    const usedUp = cards.find(c => /used up for October/.test(c.title))!;
    expect(needsYou(over)).toBe(true);
    expect(over.tint).toBe('var(--crit)');
    for (const c of [nearing, usedUp]) {
      expect(needsYou(c)).toBe(false);
      expect(c.tint).toBe('var(--warn)');
    }
  });

  it('UXA1481-NT-004 · every card says when it arrived, in a few characters', () => {
    const now = new Date(2026, 9, 15, 12, 0);
    const at = (d: number, h: number, m = 0) => new Date(2026, 9, d, h, m).toISOString();
    expect(notifTime(at(15, 12), now)).toBe('now');
    expect(notifTime(at(15, 11, 48), now)).toBe('12m');
    expect(notifTime(at(15, 9), now)).toBe('3h');
    expect(notifTime(at(14, 22), now)).toBe('Yesterday');
    expect(notifTime(at(12, 9), now)).toBe('Mon');
    expect(notifTime(at(5, 9), now)).toBe('5 Oct');
    expect(notifTime(new Date(2025, 11, 5).toISOString(), now)).toBe('5 Dec 2025');
    expect(src('components/layout/NotificationSheet.tsx')).toMatch(/<time dateTime=\{n\.createdAt\} data-testid="notif-time"/);
  });

  it('UXA1481-NT-005 · on phones the notification sheet rises from the bottom like every other sheet', () => {
    expect(src('components/layout/NotificationSheet.tsx')).toMatch(/ariaLabel="Notifications"\s+bottomOnPhone/);
    const sheet = src('components/ui/PullDownSheet.tsx');
    expect(sheet).toMatch(/variants=\{bottom \? sheetUp : sheetDown\}/);
    expect(sheet).toMatch(/max-width: 639px/);
  });
});

describe('Insights reel · the hint points the way to swipe', () => {
  it('UXA1481-RL-001 · the "Swipe up" arrow points up and reads in sentence case', () => {
    const reel = src('components/insights/ForYouReel.tsx');
    expect(reel).toMatch(/<ChevronUp size=\{20\} aria-hidden data-testid="reel-swipe-hint-arrow" \/>/);
    expect(reel).not.toMatch(/ChevronUp[^>]*rotate-180/);
    expect(reel).not.toMatch(/uppercase">Swipe up/);
  });
});

describe('Onboarding · the household invite step', () => {
  it('UXA1481-OB-001 · a household setup in cloud mode offers Invite, which lands on the invite form', () => {
    const ob = src('pages/Onboarding.tsx');
    expect(ob).toMatch(/segment === 'household' && isCloudEnabled\(\) && \(/);
    expect(ob).toMatch(/Who shares this money with you\?/);
    expect(ob).toMatch(/if \(next === 'invite'\) \{ navigate\('\/households\?invite=1'/);
    // The first spend stays the primary action.
    expect(ob).toMatch(/<Button onClick=\{\(\) => complete\('log'\)\} disabled=\{submitting\} full>/);
  });
});
