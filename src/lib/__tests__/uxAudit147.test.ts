// v10.147.0 (owner, 8 Dec 2026) — fixes from the UX audit (Downloads/vyact-ux-audit-2026-12-08.md):
//  A · ONE month projection (monthOutlook) for Dashboard, Budgets and Insights: a bill paid on the 1st counts once;
//  B · one label, definition and precision per metric (lib/glossary);
//  D · every missing field reported at once, each with its own message (txnFieldErrors);
//  F · periods and dates as people read them (periodLabel);
//  H · the demo household's ids are the same on every build.
import { describe, expect, it } from 'vitest';
import { monthOutlook } from '../budgetProgress';
import { METRIC, loanPaymentWord, pctWhole } from '../glossary';
import { txnFieldErrors } from '../txnBuild';
import { periodLabel } from '../format';
import { buildSeed } from '../seed';
import type { Debt, RecurringSchedule, Transaction } from '../../types';

const txn = (p: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(36).slice(2), type: 'expense', amount: 0, currency: 'USD', date: '2026-12-01',
  description: '', category: 'groceries', ...p,
} as Transaction);
const schedule = (p: Partial<RecurringSchedule> & { amount: number; category: string }): RecurringSchedule => ({
  id: `s-${p.category}`, frequency: 'monthly', dayOfMonth: Number((p.nextDueDate ?? '2027-01-01').slice(8)),
  startDate: '2026-01-01', nextDueDate: '2027-01-01', autoConfirm: true, active: true,
  transactionTemplate: { type: 'expense', amount: p.amount, currency: 'USD', category: p.category, description: p.category } as RecurringSchedule['transactionTemplate'],
  ...p,
} as RecurringSchedule);
const base = { baseCurrency: 'USD', rates: {} as Record<string, number> };

describe('UX audit fixes (v10.147.0)', () => {
  it('UX147-001 · a mortgage paid on the 1st is counted once: day 8 is on track, not "running hot"', () => {
    const transactions = [
      txn({ amount: 2340, category: 'rent_mortgage', description: 'Mortgage', date: '2026-12-01' }),
      txn({ amount: 214, category: 'groceries', date: '2026-12-05' }),
      txn({ amount: 75, category: 'education', date: '2026-12-06' }),
    ];
    const schedules = [schedule({ category: 'rent_mortgage', amount: 2340, nextDueDate: '2027-01-01' })];
    const o = monthOutlook({ ...base, transactions, schedules, limit: 4800, now: '2026-12-08' });
    expect(o.spent).toBe(2629);
    // v10.153.0: education is a fixed category too, so it is counted once with the mortgage.
    expect(o.billsPaid).toBe(2415);
    // Day-to-day spending: $214 over 8 days, projected for the 23 days left.
    expect(o.projected).toBeCloseTo(2629 + (214 / 8) * 23, 1);
    expect(o.verdict).toBe('under');
    // The old straight line said $10.2K (2629 / 8 × 31).
    expect(o.projected).toBeLessThan(4800);
  });

  it('UX147-002 · bills still due this month are added once; next month\'s are not', () => {
    const transactions = [txn({ amount: 100, category: 'groceries', date: '2026-12-02' })];
    const schedules = [
      schedule({ category: 'entertainment', amount: 18, nextDueDate: '2026-12-12' }),
      schedule({ category: 'rent_mortgage', amount: 2340, nextDueDate: '2027-01-01' }),
    ];
    const o = monthOutlook({ ...base, transactions, schedules, limit: 1000, now: '2026-12-08' });
    expect(o.billsDue).toBe(18);
    // v10.153.0: the household started recording on the 2nd, so 7 days of data on the 8th.
    expect(o.projected).toBeCloseTo(100 + 18 + (100 / 7) * 23, 1);
  });

  it('UX147-003 · a loan instalment still due adds its last recorded interest (budgets count the interest)', () => {
    const debt = { id: 'car', direction: 'owed_by_me', dueDate: '2026-12-15', minimumPayment: 485, currency: 'USD' } as Debt;
    const transactions = [
      txn({ amount: 52, category: 'loan_emi', linkedDebtId: 'car', date: '2026-11-15' }),
      txn({ amount: 40, category: 'groceries', date: '2026-12-03' }),
    ];
    const o = monthOutlook({ ...base, transactions, debts: [debt], limit: 2000, now: '2026-12-08' });
    expect(o.billsDue).toBe(52);
  });

  it('UX147-004 · the verdict: over when spending already passed the budget or the projection does; close within 10%', () => {
    // v10.153.0: a household recording since last month, so the rate is this month's (8 days).
    const history = txn({ amount: 1, date: '2026-11-01', category: 'other_expense' });
    const over = monthOutlook({ ...base, transactions: [history, txn({ amount: 900, date: '2026-12-04' })], limit: 1000, now: '2026-12-08' });
    expect(over.verdict).toBe('over');
    const close = monthOutlook({ ...base, transactions: [history, txn({ amount: 250, date: '2026-12-08' })], limit: 1000, now: '2026-12-08' });
    expect(close.projected).toBeCloseTo(968.75, 1);
    expect(close.verdict).toBe('close');
    // Spending already past the budget is "over" even with no rate yet.
    expect(monthOutlook({ ...base, transactions: [txn({ amount: 1200, date: '2026-12-04' })], limit: 1000, now: '2026-12-08' }).verdict).toBe('over');
    const none = monthOutlook({ ...base, transactions: [txn({ amount: 250 })], now: '2026-12-08' });
    expect(none.verdict).toBeNull();
  });

  it('UX147-005 · an entry matching an active schedule is a bill even without a link (rent typed by hand)', () => {
    const transactions = [txn({ amount: 1500, category: 'rent_mortgage', date: '2026-12-01' })];
    const schedules = [schedule({ category: 'rent_mortgage', amount: 1500, nextDueDate: '2027-01-01' })];
    const o = monthOutlook({ ...base, transactions, schedules, limit: 3000, now: '2026-12-04' });
    expect(o.billsPaid).toBe(1500);
    expect(o.projected).toBe(1500);
  });

  it('UX147-006 · one name and one precision per metric; "EMI" only for INR households', () => {
    expect(METRIC.savingsRate.label).toBe('Savings rate');
    expect(METRIC.cashAvailable.label).toBe('Cash available');
    expect(pctWhole(73.7)).toBe('74%');
    expect(pctWhole(null)).toBe('—');
    expect(loanPaymentWord('INR')).toBe('EMI');
    expect(loanPaymentWord('USD', true)).toBe('loan payments');
  });

  it('UX147-007 · every missing field is reported at once, each with its own message', () => {
    const form = { type: 'expense', amount: '', category: '', paymentMethod: '', paymentMethodTo: '', direction: 'added' } as unknown as Parameters<typeof txnFieldErrors>[0];
    const errs = txnFieldErrors(form);
    expect(errs.amount).toBe('Enter an amount above 0');
    expect(errs.category).toBe('Choose a category for this entry');
    expect(errs.account).toMatch(/^Choose the account/);
    const transfer = txnFieldErrors({ ...form, type: 'transfer', amount: '50', paymentMethod: 'a', paymentMethodTo: 'a' } as typeof form);
    expect(transfer).toEqual({ destination: 'Choose a different account from the one it left' });
  });

  it('UX147-008 · periods and dates read as words, never raw ISO', () => {
    expect(periodLabel('2026-12')).toMatch(/Dec.*2026/);
    expect(periodLabel('2026-12-08')).toBe('Dec 8, 2026');
    expect(periodLabel('2026-12-08', 'eu')).toBe('8 Dec 2026');
    expect(periodLabel('This month')).toBe('This month');
  });

  it('UX147-009 · the demo household has the same ids on every build', () => {
    const a = buildSeed(new Date(2026, 11, 8));
    const b = buildSeed(new Date(2026, 11, 8));
    expect(a.budgets.map(x => x.id)).toEqual(b.budgets.map(x => x.id));
    expect(a.transactions.map(x => x.id)).toEqual(b.transactions.map(x => x.id));
    expect(new Set(a.transactions.map(x => x.id)).size).toBe(a.transactions.length);
  });
});
