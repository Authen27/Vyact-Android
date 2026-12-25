// v10.153.0 (owner decisions 19 Dec 2026, persona reviews) — "Where the money went": one breakdown of a period that
// reconciles income to the change in cash, and the "Also moved" line under Transactions' "Out".
//
//   income − spending − loan principal − invested = change in cash
//
// Spending is the reportable expense rows (loan interest included). Loan principal and investments are money the
// household kept (they count as saved in the savings rate); transfers between the household's own accounts move
// cash around without changing the total, so they are shown but never subtracted.
import type { Account, ExchangeRates, Transaction } from '../types';
import { effectiveAmount, isLoanPrincipalRow, reportableTxns } from './calculations';
import { accountValueOf, debitAccountOf } from './accountBalance';

export interface MoneyFlow {
  income: number;
  /** All spending, loan interest included. */
  spending: number;
  /** The loan-interest part of spending. */
  interest: number;
  /** Loan principal paid (saved: it pays down what is owed). */
  principal: number;
  /** Money put into investments (saved). */
  invested: number;
  /** Transfers between the household's own accounts (move cash, change nothing in total). */
  transfers: number;
  /** v10.155.0 (F1) — the part of spending paid from a money-set-aside bank account (expenses only; transfers into or
   *  out of one stay neutral, D2). Inside `spending`, not on top of it. 0 when no accounts are passed. */
  fromSetAside: number;
  /** income − spending − principal − invested. */
  cashChange: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const isLoanInterest = (t: Transaction) => t.category === 'loan_emi' || !!t.emiSplit;

/** The breakdown for entries dated from…to (inclusive, YYYY-MM-DD). */
export function moneyFlow(transactions: Transaction[], from: string, to: string, baseCurrency: string, rates: ExchangeRates, accounts?: Account[]): MoneyFlow {
  // Archived set-aside accounts stay in the lookup: an expense from one is still money taken from set aside.
  const setAsideKeys = new Set<string>();
  for (const a of accounts ?? []) if (a.kind === 'bank' && a.setAside === true) { setAsideKeys.add(a.id); setAsideKeys.add(accountValueOf(a)); }
  const inRange = (t: Transaction) => t.date >= from && t.date <= to;
  let income = 0, fromSetAside = 0, spending = 0, interest = 0, principal = 0, invested = 0, transfers = 0;
  for (const t of reportableTxns(transactions)) {
    if (!inRange(t)) continue;
    const amt = effectiveAmount(t, baseCurrency, rates);
    if (t.type === 'income') income += amt;
    else if (t.type === 'expense') {
      spending += amt; if (isLoanInterest(t)) interest += amt;
      const src = debitAccountOf(t);
      if (src && setAsideKeys.has(src)) fromSetAside += amt;
    }
  }
  for (const t of transactions) {
    if (t.excluded || !inRange(t)) continue;
    const amt = effectiveAmount(t, baseCurrency, rates);
    if (isLoanPrincipalRow(t)) principal += amt;
    else if (t.type === 'investment') invested += amt;
    else if (t.type === 'transfer') transfers += amt;
  }
  return {
    income: round2(income), spending: round2(spending), interest: round2(interest), principal: round2(principal),
    invested: round2(invested), transfers: round2(transfers), fromSetAside: round2(fromSetAside),
    cashChange: round2(income - spending - principal - invested),
  };
}
