// v10.153.0 — "numbers you can trust" (persona reviews of v10.151.0; owner decisions 19 Dec 2026). Made-up households.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Account, RecurringSchedule, Transaction } from '../../types';
import { monthlyData } from '../calculations';
import { savingsRatePct, SAVINGS_RATE_BASIS } from '../ratios';
import { monthOutlook, dayToDayBudgetOf, dayToDayLeftOf, budgetBarTone, BUDGET_BAR_COLOR } from '../budgetProgress';
import { outlookSentence, outlookBasisLabel } from '../outlookCopy';
import { moneyFlow } from '../cashFlow';
import { spendBaseline } from '../spendBaseline';
import { computeAccountBalance } from '../accountBalance';
import { guessCurrency } from '../localeCurrency';
import { fmt, fmtShort, setNumberSystem } from '../format';
import { titleFor } from '../pageTitle';
import { getInsights } from '../calculations';
import { borrowingToAssetsPct } from '../netWorth';
import { suggestBudget, suggestSetAside } from '../budgetIntel';

let n = 0;
const txn = (p: Partial<Transaction>): Transaction => ({
  id: `t${++n}`, type: 'expense', amount: 0, currency: 'EUR', date: '2026-12-01', description: '', category: 'groceries', accountId: 'bank', ...p,
} as Transaction);
const base = { baseCurrency: 'EUR', rates: {} as Record<string, number> };

describe('one savings rule (UXA153-SAVE)', () => {
  it('UXA153-SAVE-001 · investments and loan principal count as saved; loan interest is spending', () => {
    const split = { interest: 200, principal: 800, debt_id: 'd1', kind: 'emi', operation_id: 'op' };
    const ledger = [
      txn({ type: 'income', category: 'salary', amount: 6_500, toAccountId: 'bank', accountId: undefined }),
      txn({ amount: 2_000, category: 'rent_mortgage' }),
      txn({ amount: 200, category: 'loan_emi', emiSplit: split, debtId: 'd1' } as Partial<Transaction>),
      txn({ id: 'p', type: 'transfer', amount: 800, category: '', toAccountId: 'loan', emiSplit: split, debtId: 'd1' } as Partial<Transaction>),
      txn({ type: 'investment', amount: 500, category: '', assetId: 'etf' } as Partial<Transaction>),
    ];
    const m = monthlyData(ledger, '2026-12', 'EUR', {});
    expect(m.expense).toBe(2_200);                                   // rent + interest; no principal, no investment
    expect(savingsRatePct(m.income, m.expense)).toBe(66);           // (6,500 − 2,200) ÷ 6,500
    expect(SAVINGS_RATE_BASIS).toBe('So far this month · investments count as saved');
    const flow = moneyFlow(ledger, '2026-12-01', '2026-12-31', 'EUR', {});
    expect(flow).toMatchObject({ income: 6_500, spending: 2_200, interest: 200, principal: 800, invested: 500 });
    expect(flow.cashChange).toBe(6_500 - 2_200 - 800 - 500);
  });
});

describe('the cleaned projection (UXA153-PROJ)', () => {
  const history = txn({ date: '2026-11-03', amount: 20 });
  it('UXA153-PROJ-001 · Emma & Daan: rent, insurance and energy paid early are counted once — the month lands under budget', () => {
    const ledger = [history,
      txn({ date: '2026-12-01', amount: 1_650, category: 'rent_mortgage' }),
      txn({ date: '2026-12-01', amount: 280, category: 'insurance' }),
      txn({ date: '2026-12-02', amount: 185, category: 'utilities' }),
      txn({ date: '2026-12-05', amount: 96, category: 'groceries' }),
      txn({ date: '2026-12-10', amount: 88, category: 'groceries' }),
    ];
    const o = monthOutlook({ ...base, transactions: ledger, limit: 3_600, now: '2026-12-16' });
    expect(o.billsPaid).toBe(2_115);
    expect(o.dailyEveryday).toBeCloseTo(184 / 16, 2);
    expect(o.projected).toBeCloseTo(2_299 + (184 / 16) * 15, 1);
    expect(o.verdict).toBe('under');
    expect(outlookSentence(o, 'EUR')).toBe('Bills paid €2,115. Day-to-day about €12 a day. On this pace you finish about €1,129 under budget.');
  });

  it('UXA153-PROJ-002 · a one-off lump (>3× the usual entry and ≥5% of income) is spent but never multiplied', () => {
    const ledger = [history,
      txn({ type: 'income', category: 'salary', amount: 3_000, toAccountId: 'bank', accountId: undefined }),
      ...[2, 3, 4, 5, 6, 7, 8].map(d => txn({ date: `2026-12-0${d}`, amount: 20 })),
      txn({ date: '2026-12-08', amount: 900, category: 'electronics_decor' }),
    ];
    const o = monthOutlook({ ...base, transactions: ledger, now: '2026-12-08' });
    expect(o.lumps).toBe(900);
    expect(o.dayToDaySpent).toBe(140);
    expect(o.dailyEveryday).toBeCloseTo(140 / 8, 2);
  });

  it('UXA153-PROJ-003 · fewer than 7 days of data: last month\'s pace, else the budget\'s, else no projection', () => {
    const lastMonth = [txn({ date: '2026-11-01', amount: 300 }), txn({ date: '2026-11-20', amount: 300 })];
    const early = monthOutlook({ ...base, transactions: [...lastMonth, txn({ date: '2026-12-02', amount: 50 })], limit: 2_000, now: '2026-12-03' });
    expect(early.basis).toBe('last-month');
    expect(early.dailyEveryday).toBeCloseTo(600 / 30, 2);
    expect(outlookBasisLabel(early)).toBe('Early estimate · based on last month');
    const brandNew = [txn({ date: '2026-12-14', amount: 40 })];
    const byBudget = monthOutlook({ ...base, transactions: brandNew, limit: 2_000, dayToDayBudget: 620, now: '2026-12-16' });
    expect(byBudget.basis).toBe('budget');
    expect(byBudget.dailyEveryday).toBeCloseTo(20, 2);
    const nothing = monthOutlook({ ...base, transactions: brandNew, limit: 2_000, now: '2026-12-16' });
    expect(nothing.basis).toBe('none');
    expect(nothing.verdict).toBeNull();
    expect(outlookSentence(nothing, 'EUR')).toBeNull();
  });

  it('UXA153-PROJ-004 · the daily allowance is the day-to-day budget left ÷ days left (fixed lines out)', () => {
    const p = { limit: 3_600, lines: [
      { category: 'rent_mortgage', limit: 1_650, spent: 1_650, planned: true, pct: 100, left: 0 },
      { category: 'insurance', limit: 280, spent: 280, planned: true, pct: 100, left: 0 },
      { category: 'groceries', limit: 1_000, spent: 184, planned: true, pct: 18.4, left: 816 },
      { category: 'food_dining', limit: 670, spent: 96, planned: true, pct: 14.3, left: 574 },
    ] };
    expect(dayToDayBudgetOf(p)).toBe(1_670);
    expect(dayToDayLeftOf(p)).toBe(1_390);
  });
});

describe('budget bars, card dues, suggestions (UXA153-BUD)', () => {
  it('UXA153-BUD-001 · green ≤70%, amber up to just under 100%, blue at 100% ±1%, red above 101%', () => {
    expect([0, 70, 71, 98.9, 99, 100, 101, 101.5].map(budgetBarTone)).toEqual(['good', 'good', 'near', 'near', 'met', 'met', 'met', 'over']);
    expect(BUDGET_BAR_COLOR.met).toBe('var(--info)');
  });
  it('UXA153-BUD-002 · debt-to-assets counts borrowing, not this month\'s card bill', () => {
    expect(borrowingToAssetsPct(10_000, 4_500, 4_500)).toBe(0);
    expect(borrowingToAssetsPct(10_000, 7_000, 2_000)).toBe(50);
    expect(borrowingToAssetsPct(0, 100, 0)).toBe(0);
  });
  it('UXA153-BUD-003 · Suggest: this month\'s fixed bills at the amount paid; Set aside from investing', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 16, 12), toFake: ['Date'] });
    try {
      const ledger = [txn({ date: '2026-12-01', amount: 1_650, category: 'rent_mortgage' }), txn({ date: '2026-12-01', amount: 280, category: 'insurance' }),
        txn({ type: 'investment', date: '2026-12-03', amount: 500, category: '', assetId: 'etf' } as Partial<Transaction>)];
      const s = suggestBudget({ transactions: ledger, debts: [], recurring: [], ...base });
      expect(s).toEqual(expect.arrayContaining([expect.objectContaining({ category: 'rent_mortgage', limit: 1_650, basis: 'month' })]));
      expect(suggestSetAside({ transactions: ledger, recurring: [] as RecurringSchedule[], ...base })).toBe(500);
    } finally { vi.useRealTimers(); }
  });
});

describe('runway and the opening balance (UXA153-RUN)', () => {
  it('UXA153-RUN-001 · a first month: runway uses the projection + loan payments, and says how many days it rests on', () => {
    const ledger = [txn({ date: '2026-12-01', amount: 1_650, category: 'rent_mortgage' }), ...[2, 4, 6, 8, 10, 12, 14, 16].map(d =>
      txn({ date: `2026-12-${String(d).padStart(2, '0')}`, amount: 30 }))];
    const b = spendBaseline(ledger, { baseCurrency: 'EUR', rates: {}, now: '2026-12-16' });
    expect(b.partialMonthOnly).toBe(true);
    expect(b.dataDays).toBe(16);
    expect(b.averageCommitted).toBeCloseTo(1_890 + (240 / 16) * 15, 1);   // rent once + day-to-day to month-end
  });
  it('UXA153-RUN-002 · an opening balance "as of" a day keeps the typed balance after back-dated entries', () => {
    const acct = { id: 'bank', kind: 'bank', name: 'Joint', currency: 'EUR', openingBalance: 3_850, openingAsOf: '2026-12-16' } as Account;
    const ledger = [
      txn({ type: 'income', category: 'salary', amount: 3_400, date: '2026-12-01', toAccountId: 'bank', accountId: undefined }),
      txn({ amount: 1_650, category: 'rent_mortgage', date: '2026-12-01' }),
      txn({ amount: 40, date: '2026-12-17' }),
    ];
    expect(computeAccountBalance(acct, ledger, 'EUR', {})).toBe(3_810);
    // An account made before v10.153.0 (no as-of day) still counts every entry.
    expect(computeAccountBalance({ ...acct, openingAsOf: undefined }, ledger, 'EUR', {})).toBe(3_850 + 3_400 - 1_650 - 40);
  });
});

describe('made for the person in front of it (UXA153-FIT)', () => {
  beforeEach(() => setNumberSystem('western'));
  afterEach(() => setNumberSystem('western'));
  it('UXA153-FIT-001 · currency guessed from the device: region first, then time zone; USD otherwise', () => {
    expect(guessCurrency(['nl-NL'], 'Europe/Amsterdam')).toBe('EUR');
    expect(guessCurrency(['en-US'], 'Europe/Amsterdam')).toBe('EUR');
    expect(guessCurrency(['en-IN'], undefined)).toBe('INR');
    expect(guessCurrency(['en-US'], 'Asia/Kolkata')).toBe('INR');
    expect(guessCurrency(['en-US'], 'America/New_York')).toBe('USD');
  });
  it('UXA153-FIT-002 · one euro format, the app language\'s; rupees keep lakh/crore when chosen', () => {
    expect(fmt(2_262.2, 'EUR')).toBe('€2,262.20');
    expect(fmtShort(2_262.2, 'EUR')).toBe('€2.3K');
    setNumberSystem('indian');
    expect(fmt(314_000, 'INR')).toBe('₹3,14,000');
    expect(fmtShort(314_000, 'INR')).toBe('₹3.1L');
  });
  it('UXA153-FIT-003 · signed-in tab titles say "{Page} · Vyact"; public pages keep the brand line', () => {
    expect(titleFor('/budgets')).toBe('Budgets · Vyact');
    expect(titleFor('/terms')).toBe('Terms of Service · Vyact — Family budget app');
  });
  it('UXA153-FIT-004 · nothing recorded is "No accounts yet", never "debts outweigh assets"', () => {
    const chips = getInsights([], [], [], [], [], 'EUR', {}, { allocations: [], netWorth: 0 });
    const nw = chips.find(c => /account|Net worth/i.test(c.text))!;
    expect(nw.text).toBe('No accounts yet');
    expect(JSON.stringify(chips)).not.toMatch(/outweigh/);
  });
});
