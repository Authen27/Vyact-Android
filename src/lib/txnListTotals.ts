// W7a (audit FE-UIC-17) — the Transactions page's own totals (filtered net, month-group nets, the
// heat calendar's per-day sums) follow the same rules as every other total: reportable rows only
// (no transfer legs, no balance adjustments, nothing marked "not in totals") at the effective amount
// (your share of a split bill). They used to sum raw amounts, so a split dinner counted in full and a
// paired transfer or a reconciliation correction moved the month's net.
import type { Transaction } from '../types';
import { effectiveAmount, isLoanPrincipalRow, reportableTxns, totalBalance } from './calculations';

/**
 * The list's type filter. v10.153.0 (owner decision 19 Dec 2026): a loan payment's principal is saved, not spent, so
 * "Expense" no longer lists the principal row (Track E did); it is a transfer and "Transfer" lists it.
 */
export function matchesType(t: Transaction, type: string): boolean {
  return t.type === type;
}

/** The list's category filter: "Loan payment" lists each payment in full, its principal rows as well (they are part of
 *  the payment, though since v10.153.0 only the interest counts as spending). */
export function matchesCategory(t: Transaction, category: string): boolean {
  return t.category === category || (category === 'loan_emi' && isLoanPrincipalRow(t));
}

/** Income − expense over the given rows, counted like the dashboard. */
export function listNet(txns: Transaction[], baseCurrency: string): number {
  return totalBalance(txns, baseCurrency, {});
}

/**
 * v10.148.0 (list option B) — money in and money out over the given rows, counted exactly like `listNet` (so
 * in − out equals the net): reportable rows only, at the effective amount (your share of a split).
 */
export function listInOut(txns: Transaction[], baseCurrency: string): { inflow: number; outflow: number } {
  const inflow = totalBalance(txns.filter(t => t.type === 'income'), baseCurrency, {});
  const outflow = -totalBalance(txns.filter(t => t.type === 'expense'), baseCurrency, {});
  return { inflow, outflow };
}

/**
 * v10.148.0 (list option B) — what a day spent, and over how many spends. The list shows a day's figure only when
 * there are two or more, so it never repeats the single row under it, and never a net (a payday "net" hid the
 * mortgage paid the same day).
 */
export function daySpend(txns: Transaction[], baseCurrency: string): { spent: number; count: number } {
  const spends = reportableTxns(txns).filter(t => t.type === 'expense');
  return { spent: -totalBalance(spends, baseCurrency, {}), count: spends.length };
}

/** Per-day income and expense for one month (YYYY-MM), counted like the dashboard. */
export function dayTotalsForMonth(txns: Transaction[], monthKey: string, baseCurrency: string): Map<string, { income: number; expense: number }> {
  const map = new Map<string, { income: number; expense: number }>();
  for (const t of reportableTxns(txns)) {
    if (!t.date.startsWith(monthKey + '-')) continue;
    const cur = map.get(t.date) ?? { income: 0, expense: 0 };
    cur[t.type as 'income' | 'expense'] += Math.abs(effectiveAmount(t, baseCurrency, {}));
    map.set(t.date, cur);
  }
  return map;
}
