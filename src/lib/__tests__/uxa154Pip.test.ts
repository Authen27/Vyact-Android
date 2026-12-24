// v10.154.0 — Pip gets the sums right (persona reviews of v10.151.0; owner decisions 19 Dec 2026). Made-up households.
import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import type { Account, Budget, BudgetAllocation, Profile, Transaction } from '../../types';

vi.mock('../supabase', () => ({ isCloudEnabled: () => false, supabase: null }));
const { runAssistant, LlmBackend, entryParts, sentToFamily } = await import('../askVyactBackend');
const { buildSafeSummary } = await import('../aiSummary');
const { goalPlan, goalReply, futureValue } = await import('../pipGoal');
const { wantsDailyAllowance, dailyAllowanceReply } = await import('../pipDaily');
const { asksAboutNextMonth, nextMonthPosition, nextMonthReply } = await import('../pipNextMonth');
const { isMaterialChange } = await import('../materialChange');
const { assertNoUnbackedReassurance, OffScopeReplyError } = await import('../askVyactLlm');
type Ctx = import('../askVyactBackend').AssistantContext;
type ModelCall = import('../askVyactLlm').ModelCall;

const eur = (n: number) => `€${Math.round(n).toLocaleString('en-US')}`;
const profile = { baseCurrency: 'EUR', household: 'couple', language: 'en' } as unknown as Profile;
function ctxFor(over: Partial<Ctx> = {}): Ctx {
  const accounts = [{ id: 'joint', name: 'Joint', kind: 'bank', currency: 'EUR', openingBalance: 3850 }] as unknown as Account[];
  const transactions = over.transactions ?? [];
  const summary = buildSafeSummary(transactions, [], [], [], [], profile, { EUR: 1 }, accounts);
  return { summary, transactions, budgets: [], goals: [], debts: [], assets: [], accounts, recurring: [], profile,
    rates: { EUR: 1 }, baseCurrency: 'EUR', ...over };
}
function fakeModel(classified: Record<string, unknown>, phrase = 'A phrased answer.') {
  const calls = { phrase: 0 };
  const call: ModelCall = async ({ op }) => { if (op === 'classify') return JSON.stringify(classified); calls.phrase += 1; return phrase; };
  return { backend: new LlmBackend(call), calls };
}

describe('goal sums in code (UXA154-GOAL)', () => {
  it('UXA154-GOAL-001 · Emma & Daan: €500 a month is not on track for €750K in 14 years at 6%', () => {
    const plan = goalPlan({ target: 750_000, saved: 24_500, monthly: 500, months: 168 });
    expect(plan.projected).toBe(187_785);
    expect(plan.monthlyNeeded).toBe(2_643);
    expect(plan.onTrack).toBe(false);
    const reply = goalReply({ target: 750_000, saved: 24_500, monthly: 500, months: 168 }, plan, eur, 'by 45');
    expect(reply).toMatch(/^Not on track\. €500 a month, with €24,500 already saved, reaches about €187,785 by 45, assuming 6% a year\./);
    expect(reply).toContain('€750,000 needs about €2,643 a month.');
    expect(reply).not.toMatch(/you('|’)?re on track|no need to change/i);
  });
  it('UXA154-GOAL-002 · Ananya: money already saved counts, and the monthly amount needed is stated', () => {
    const plan = goalPlan({ target: 600_000, saved: 9_000, monthly: 3_000, months: 36 });
    expect(plan.monthlyNeeded).toBe(14_979);
    expect(plan.projected).toBe(Math.round(futureValue(9_000, 3_000, 36)));
    expect(plan.onTrack).toBe(false);
  });
  it('UXA154-GOAL-003 · through Pip: the goal is answered in code, with no phrasing call, and never "on track"', async () => {
    const { backend, calls } = fakeModel({ id: 'forecast.goal', entities: { amount: 750000, saved: 24500, monthly: 500, age: 31, targetAge: 45 }, confidence: 0.9 });
    const turn = await runAssistant('We want 750K invested by 45, we invest 500 a month. On track?', ctxFor(), backend, 0);
    expect(calls.phrase).toBe(0);
    expect(turn.reply).toMatch(/^Not on track\./);
    expect(turn.reply).toContain('assuming 6% a year');
  });
  it('UXA154-GOAL-004 · a model reply that reassures without a computed verdict is never shown', async () => {
    expect(() => assertNoUnbackedReassurance('You are on track to reach it. There is no need to change anything.', 'forecast.surplus')).toThrow(OffScopeReplyError);
    expect(() => assertNoUnbackedReassurance('This month is on track: spending heads for €3,000.', 'interpret.status')).not.toThrow();
    const { backend } = fakeModel({ id: 'forecast.surplus', entities: {}, confidence: 0.9 }, "You're on track, no need to change your plan.");
    const turn = await runAssistant('where should my spare money go?', ctxFor({ transactions: [
      { id: 'i', type: 'income', amount: 6500, currency: 'EUR', date: '2026-11-01', category: 'salary', description: '', toAccountId: 'joint' } as unknown as Transaction,
    ] }), backend, 0);
    expect(turn.reply).not.toMatch(/on track/i);
    expect(turn.unavailable).toBe('unbacked_claim');
  });
});

describe('per day, several entries, money home, next month, thresholds (UXA154-PIP)', () => {
  it('UXA154-PIP-001 · "per day for the rest of the month" is the Budgets figure, split by the categories named', () => {
    expect(wantsDailyAllowance('Rent is paid. How much can we spend per day on groceries and going out for the rest of the month?')).toBe(true);
    expect(wantsDailyAllowance('how much do I spend a day on coffee?')).toBe(false);
    const budgets = [{ id: 'b', limit: 3600, currency: 'EUR', scope: 'month', periodYear: 2026, periodMonth: 12, periodStart: '2026-12-01', periodEnd: '2026-12-31' }] as Budget[];
    const allocations = [
      { id: 'a1', budgetId: 'b', category: 'rent_mortgage', amount: 1650 }, { id: 'a2', budgetId: 'b', category: 'groceries', amount: 600 },
      { id: 'a3', budgetId: 'b', category: 'food_dining', amount: 300 },
    ] as BudgetAllocation[];
    const txns = [
      { id: 'r', type: 'expense', amount: 1650, currency: 'EUR', date: '2026-12-01', category: 'rent_mortgage', description: '' },
      { id: 'g', type: 'expense', amount: 184, currency: 'EUR', date: '2026-12-10', category: 'groceries', description: '' },
    ] as unknown as Transaction[];
    const reply = dailyAllowanceReply({ text: 'per day on groceries and going out', budgets, allocations, transactions: txns,
      baseCurrency: 'EUR', rates: {}, money: n => `€${n.toFixed(2)}`, now: '2026-12-16' });
    // Day-to-day budget 3,600 − 1,650 rent = 1,950; spent 184 → 1,766 left over 16 days.
    expect(reply).toMatch(/^You can spend up to €110\.38 a day for the rest of the month \(16 days, day-to-day budget left €1766\.00\)/);
    expect(reply).toContain('Groceries: about €26.00 a day');
    expect(reply).toContain('Food & Dining: about €18.75 a day');
  });
  it('UXA154-PIP-002 · several entries in one message become one card each', async () => {
    expect(entryParts('rent 12000 on the 1st, 8000 to mom from HDFC and SIP 3000')).toEqual(['rent 12000 on the 1st', '8000 to mom from HDFC', 'SIP 3000']);
    const { backend } = fakeModel({ id: 'capture.expense', entities: { amount: 12000, category: 'rent' }, confidence: 0.9 });
    const turn = await runAssistant('rent 12000, groceries 2500 and fuel 900', ctxFor(), backend, 0);
    expect(turn.seed?.amount).toBe(12000);
    expect(turn.extraSeeds?.map(s => s.amount)).toEqual([2500, 900]);
    expect(turn.reply).toMatch(/^I found 3 entries\./);
  });
  it('UXA154-PIP-003 · money sent to family is an expense in Gifts & Donations, never a transfer', async () => {
    expect(sentToFamily('sent 8000 to mom from HDFC on 2 Dec')).toBe(true);
    expect(sentToFamily('moved 500 from bank to cash')).toBe(false);
    const { backend } = fakeModel({ id: 'capture.transfer', entities: { amount: 8000, account: 'Joint' }, confidence: 0.9 });
    const turn = await runAssistant('sent 8000 to mom from Joint', ctxFor(), backend, 0);
    expect(turn.seed).toMatchObject({ type: 'expense', category: 'gifts_donations', amount: 8000, description: 'To mom' });
  });
  it('UXA154-PIP-004 · "next month" counts next month\'s expected income and bills, and says what it assumed', () => {
    expect(asksAboutNextMonth('can I afford a 12000 exam fee next month?')).toBe(true);
    const lastMonth = [{ id: 's', type: 'income', amount: 35000, currency: 'INR', date: '2026-11-01', category: 'salary', description: '' }] as unknown as Transaction[];
    const p = nextMonthPosition({ freeToday: 6000, transactions: lastMonth, schedules: [], debts: [], baseCurrency: 'INR', rates: {}, thisMonth: '2026-12' });
    expect(p).toMatchObject({ income: 35000, incomeBasis: 'last month', available: 41000 });
    const reply = nextMonthReply(12000, p, n => `₹${n.toLocaleString('en-IN')}`);
    expect(reply).toMatch(/^Yes, it looks affordable next month\./);
    expect(reply).toContain("income like last month's, ₹35,000");
  });
  it('UXA154-PIP-005 · a change is said only when it matters: 1% of income, about $20, 2+ months, never a fixed bill', () => {
    expect(isMaterialChange({ category: 'other_expense', delta: 3, monthlyIncome: 3000, baseCurrency: 'USD', priorMonthsWithCategory: 3 })).toBe(false);
    expect(isMaterialChange({ category: 'food_dining', delta: 120, monthlyIncome: 3000, baseCurrency: 'USD', priorMonthsWithCategory: 3 })).toBe(true);
    expect(isMaterialChange({ category: 'food_dining', delta: 120, monthlyIncome: 3000, baseCurrency: 'USD', priorMonthsWithCategory: 1 })).toBe(false);
    expect(isMaterialChange({ category: 'loan_emi', delta: 9000, monthlyIncome: 60000, baseCurrency: 'INR', priorMonthsWithCategory: 3 })).toBe(false);
    expect(isMaterialChange({ category: 'groceries', delta: 800, monthlyIncome: 35000, baseCurrency: 'INR', priorMonthsWithCategory: 3 })).toBe(false);
  });
});
