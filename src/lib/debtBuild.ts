// Vyact v10.141.0 — a debt is built and checked in ONE place (owner, 21 Nov 2026).
//
// The loan form (components/debts/DebtFormModal) and Pip's confirm card (components/chat/ActionCard) both
// call `buildDebt`, as the transaction form and Pip's capture card both call lib/txnBuild.ts. The rules are
// the form's (W4f, v10.75.0; owner decisions D19, D17, D30): a loan is its TERMS, its outstanding is the
// loan account's ledger once one exists, and money someone owes the household is just who and how much.
import { today } from './format';
import { nextInstalmentDate } from './loanSchedule';
import { parseAmount, parseRate } from './amountInput';
import type { Debt } from '../types';

export interface DebtFormInput {
  direction: 'owed_by_me' | 'owed_to_me';
  counterpartyName: string;
  type: string;
  name: string;
  lender: string;
  account: string;
  principal: string;
  outstanding: string;
  interestRate: string;
  rateFrom: string;
  emi: string;
  tenureMonths: string;
  firstEmiDate: string;
  nextEmiDate: string;
  /** W4g — the server records each EMI on its date, from this account. */
  autoRecord: boolean;
  fundingAccountId: string;
}

export interface DebtBuildContext {
  /** The debt being edited, or null for a new one. */
  initial: Debt | null;
  /** True once the loan has its account: the outstanding is the ledger's, never typed over. */
  ledgerOwned: boolean;
  /** The household's one currency (W3b). */
  currency: string;
  newId: () => string;
}

/** v10.148.0 (design audit H3) — the field an error belongs to, so the form shows it under that field. */
export type DebtField = 'name' | 'outstanding' | 'interestRate' | 'emi' | 'fundingAccountId' | 'nextEmiDate';
export type DebtBuild = { ok: true; debt: Partial<Debt> } | { ok: false; error: string; field?: DebtField };

export const blankDebtInput = (): DebtFormInput => ({
  direction: 'owed_by_me', counterpartyName: '', type: 'personal_loan', name: '', lender: '', account: '',
  principal: '', outstanding: '', interestRate: '', rateFrom: '', emi: '', tenureMonths: '', firstEmiDate: '', nextEmiDate: '',
  autoRecord: false, fundingAccountId: '',
});

/** Instalments between the first EMI and the next one (the next is unpaid). */
export function instalmentsBetween(first: string, next: string): number {
  if (!first || !next || next <= first) return 0;
  const anchor = Number(first.slice(8, 10));
  let date = first;
  let n = 0;
  while (date < next && n < 600) { date = nextInstalmentDate(date, anchor); n++; }
  return n;
}

export function buildDebt(form: DebtFormInput, ctx: DebtBuildContext): DebtBuild {
  const { initial, ledgerOwned, currency } = ctx;
  // v10.148.0 (design audit H4) — "EMI" for an INR household, "monthly payment" elsewhere.
  const pay = (currency ?? '').toUpperCase() === 'INR' ? 'EMI' : 'monthly payment';
  if (!form.name.trim()) return { ok: false, error: form.direction === 'owed_to_me' ? 'Say what it was for' : 'Give the loan a name', field: 'name' };
  if (form.direction === 'owed_to_me') {
    const owed = parseAmount(form.outstanding);
    if (!(owed >= 0)) return { ok: false, error: 'Enter how much is owed', field: 'outstanding' };
    return { ok: true, debt: {
      ...(initial ?? {}), id: initial?.id ?? ctx.newId(), direction: 'owed_to_me', type: initial?.type ?? 'family',
      name: form.name.trim(), counterpartyName: form.counterpartyName.trim() || undefined,
      principal: initial?.principal ?? owed, currentBalance: owed, interestRate: 0, minimumPayment: 0, currency,
    } };
  }
  const rate = parseRate(form.interestRate);
  const emi = parseAmount(form.emi);
  const tenure = parseInt(form.tenureMonths, 10);
  const principal = parseAmount(form.principal);
  const outstanding = ledgerOwned && initial ? initial.currentBalance : parseAmount(form.outstanding || form.principal);
  if (!(outstanding >= 0)) return { ok: false, error: 'Enter the loan amount, or what is still owed', field: 'outstanding' };
  if (!(rate >= 0 && rate < 100)) return { ok: false, error: 'Enter the interest rate (% a year)', field: 'interestRate' };
  if (!(emi > 0)) return { ok: false, error: `Enter the ${pay} (the calculated one, or your loan letter's)`, field: 'emi' };
  if (form.autoRecord && !form.fundingAccountId) return { ok: false, error: `Choose the account the ${pay} is paid from`, field: 'fundingAccountId' };
  if (form.autoRecord && !(form.nextEmiDate || form.firstEmiDate)) return { ok: false, error: `Add the next ${pay} date so Vyact knows when to record it`, field: 'nextEmiDate' };
  const next = form.nextEmiDate || form.firstEmiDate || undefined;
  const first = form.firstEmiDate || next;

  // A rate change applies from a date: the history keeps every instalment's own rate.
  const rateChanged = !!initial && rate !== initial.interestRate && form.interestRate !== '';
  let rateHistory = initial?.rateHistory ?? [];
  if (rateChanged) {
    const from = form.rateFrom || next || today();
    const base = rateHistory.length ? rateHistory : [{ from: initial!.firstEmiDate ?? '1900-01-01', rate: initial!.interestRate }];
    rateHistory = [...base.filter(c => c.from < from), { from, rate }];
  }

  return { ok: true, debt: {
    // A patch over the loan as it was opened: what the server keeps (instalments paid, paid off)
    // rides through, and the version guards against a payment made meanwhile.
    ...(initial ?? {}),
    id: initial?.id ?? ctx.newId(),
    direction: 'owed_by_me',
    counterpartyName: undefined,
    type: form.type,
    name: form.name.trim(),
    lender: form.lender.trim() || undefined,
    account: form.account.trim() || undefined,
    principal: principal > 0 ? principal : outstanding,
    currentBalance: outstanding,
    interestRate: rate,
    rateHistory,
    minimumPayment: emi,
    tenureMonths: tenure > 0 ? tenure : undefined,
    firstEmiDate: first,
    dueDate: next,
    instalmentsPaid: initial ? initial.instalmentsPaid : instalmentsBetween(first ?? '', next ?? ''),
    termsConfirmed: true,
    autoRecord: form.autoRecord,
    fundingAccountId: form.fundingAccountId || undefined,
    currency,   // W3b: one currency per household
  } };
}
