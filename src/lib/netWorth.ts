// Vyact — THE canonical net-worth projection (audit F3).
//
// BEFORE THIS MODULE there were three answers to "what am I worth":
//   • NetWorth.tsx — live account balances (correct, but only its own page),
//   • Dashboard selectors — the static `assets`/`debts` arrays (a new bank
//     account never moved the dashboard's net worth),
//   • Ask Vyact's SafeSummary — the static `assets` array again.
// A newly created account moved one surface and not the others; a standalone
// credit-card or loan ACCOUNT (which the account editor permits) contributed
// to NO liability figure anywhere.
//
// THE RULE (one source of truth)
//   ASSET side  — every cash/bank/investment ACCOUNT at its
//                 computed ledger balance, PLUS legacy assets no account
//                 represents (de-duped by assetId — liveAssetRows' rule).
//   LIABILITY side — every credit_card/loan ACCOUNT at its
//                 computed ledger balance (this is what makes a standalone
//                 card/loan account count), PLUS debts no account represents
//                 (de-duped by debtId), MINUS receivables the v10.17 rule
//                 excludes ('owed_to_me' never counts).
//
//   Every figure passes through the SAME currency conversion (format.convert
//   → dinero, USD-based rate table). Nothing here does ad-hoc FX.
//
// NetWorth.tsx, the Dashboard selectors and Ask Vyact's summary all read this
// projection. If you change what net worth IS, you change it here, once.

import type { Account, Asset, Debt, Transaction, ExchangeRates, Liquidity } from '../types';
import { computeAccountBalance, liveAssetRows, liveTotalAssets } from './accountBalance';
import { convert } from './format';
import { owedToYou } from './splitMoney';

export interface LiabilityRow {
  id: string;
  name: string;
  /** Owed amount as a POSITIVE number, in base currency. */
  value: number;
  currency: string;
  source: 'account' | 'debt';
  account?: Account;
  debt?: Debt;
}

export interface NetWorthProjection {
  baseCurrency: string;
  assetRows: ReturnType<typeof liveAssetRows>;
  liabilityRows: LiabilityRow[];
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  /** Liquid assets (cash/bank accounts + liquid legacy assets). */
  liquidAssets: number;
  /**
   * v10.155.0 (F1, D1/D8) — the part of `liquidAssets` that is money set aside: bank accounts and liquid manual
   * assets marked `setAside === true`, archived accounts included exactly as `liquidAssets` includes them, through
   * the same conversion. Counted in net worth and months covered; never in what is free to spend (`freeToSpend`).
   */
  setAsideHeld: number;
}

const LIABILITY_KINDS: ReadonlySet<Account['kind']> = new Set(['credit_card', 'loan']);

/** Liability-side rows: liability accounts at their live balances, plus any
 *  owed-by-me debt no account represents. */
export function liveLiabilityRows(
  debts: Debt[],
  accounts: Account[],
  txns: Transaction[],
  baseCurrency: string,
  rates: ExchangeRates,
): LiabilityRow[] {
    const liveAccounts = accounts.filter(a => LIABILITY_KINDS.has(a.kind));
  const linkedDebtIds = new Set(
    liveAccounts.map(a => a.debtId).filter((id): id is string => !!id),
  );
  const accountRows: LiabilityRow[] = liveAccounts
    .filter(a => LIABILITY_KINDS.has(a.kind))
    .map(a => ({
      id: a.id,
      name: a.name,
        value: Math.max(0, -convert(computeAccountBalance(a, txns, a.currency, rates), a.currency, baseCurrency, rates)),
      currency: baseCurrency,
      source: 'account',
      account: a,
    }));
  const debtRows: LiabilityRow[] = debts
    .filter(d => d.direction !== 'owed_to_me')        // v10.17 — receivables excluded
    .filter(d => !linkedDebtIds.has(d.id))
    .map(d => ({
      id: d.id,
      name: d.name,
      value: convert(d.currentBalance, d.currency, baseCurrency, rates),
      currency: d.currency,
      source: 'debt',
      debt: d,
    }));
  return [...accountRows, ...debtRows];
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

/**
 * v10.39.1 (P19) — what the household's credit cards currently OWE, in base currency.
 *
 * Read from the projection's own liability rows, so it can never disagree with the
 * debt total those rows sum to. "Money you can reach" is not money you are free to
 * spend while a card bill is waiting to be paid from it: the owner asked how much was
 * free to spend and got the gross figure, with ₹24,000 of card dues still to come out
 * of it. Loans are excluded on purpose — they are repaid by instalment, not from
 * today's cash in one go.
 */
export function cardDues(projection: Pick<NetWorthProjection, 'liabilityRows'>): number {
  return round2(projection.liabilityRows
    .filter(r => r.source === 'account' && r.account?.kind === 'credit_card')
    .reduce((s, r) => s + r.value, 0));
}

/**
 * v10.155.0 (F1) — THE free-to-spend rule: liquid money, less the money set aside, less what the cards owe.
 * Accounts' Spendable now, Net Worth and Pip all read it, so the three cannot disagree (Q5-005, Q5-005-SA).
 */
export function freeToSpend(projection: Pick<NetWorthProjection, 'liquidAssets' | 'setAsideHeld'>, dues: number): number {
  return round2(projection.liquidAssets - projection.setAsideHeld - dues);
}

/**
 * v10.155.0 (F1) — what the Cash available tile (Net Worth) shows. The VALUE is the everyday figure (money set aside
 * left out), while the cushion TONE keeps reading the total including set-aside money (`toneBase`): the 6-month cushion
 * is the household's whole liquid money, the same figure Months covered uses (builder's call in the spec).
 */
export function cashAvailableView(
  projection: Pick<NetWorthProjection, 'liquidAssets' | 'setAsideHeld'>, dues: number,
): { everyday: number; setAside: number; free: number; toneBase: number } {
  return {
    everyday: round2(projection.liquidAssets - projection.setAsideHeld),
    setAside: projection.setAsideHeld,
    free: freeToSpend(projection, dues),
    toneBase: projection.liquidAssets,
  };
}

/** A liquid asset row that is money set aside (F1): a set-aside bank account, or a set-aside liquid manual asset. */
function isSetAsideRow(r: NetWorthProjection['assetRows'][number]): boolean {
  if (r.liquidity !== 'liquid') return false;
  if (r.source === 'account') return r.account?.kind === 'bank' && r.account.setAside === true;
  if (r.source === 'asset') return r.asset?.setAside === true;
  return false;
}

/**
 * v10.153.0 (owner decision 19 Dec 2026) — debt-to-assets as BORROWING: loans and other debts, not this month's card
 * bills, which most households pay in full (Ananya saw half her assets "borrowed" from one card bill). Card bills are
 * still subtracted in net worth and shown on their own as "Card bills due". 0 with no assets.
 */
export function borrowingToAssetsPct(totalAssets: number, totalLiabilities: number, dues: number): number {
  if (!(totalAssets > 0)) return 0;
  return round2(Math.max(0, totalLiabilities - dues) / totalAssets * 100);
}

/**
 * The ONE net-worth projection. Reads only store state; writes nothing.
 * Pure — parity-portable to the server unchanged.
 */
export function computeNetWorth(
  state: {
    assets: Asset[];
    accounts: Account[];
    debts: Debt[];
    transactions: Transaction[];
  },
  baseCurrency: string,
  rates: ExchangeRates,
): NetWorthProjection {
  const { assets, accounts, debts, transactions } = state;
    const valuationAccounts = accounts.map(account => ({ ...account, isArchived: false }));
    const assetRows = liveAssetRows(assets, valuationAccounts, transactions, baseCurrency, rates)
      .map(row => row.account ? { ...row,
        account: accounts.find(account => account.id === row.id),
        value: convert(computeAccountBalance(row.account, transactions, row.account.currency, rates), row.account.currency, baseCurrency, rates),
      } : row);
    // v10.38.1 — a liability account is NEVER liquid.
    //
    // 🔴 This loop used to push any credit-card or loan account with a POSITIVE
    // balance into the asset side as `liquidity: 'liquid'`. On a real household it
    // counted ₹23,990 of card OUTSTANDING as spendable savings, while
    // `liveLiabilityRows` — which reads outstanding as max(0, −balance) — reported
    // that same card's debt as ZERO. One error, counted twice: net worth overstated
    // by the amount owed plus the amount invented, and every months-of-cover and
    // affordability answer inflated with it.
    //
    // A positive balance on a liability account means one of two things: the sign is
    // wrong (the case above — see reconcileAccount's card handling), or the card is
    // genuinely overpaid. Overpayment IS real money, so the row stays on the asset
    // side and net worth is unchanged; but it is a refund owed by an issuer, not a
    // cushion you can spend down, so it is 'short' and never counts toward
    // `liquidAssets`. Asserted by moneyModel.invariants.
    for (const account of accounts.filter(account => LIABILITY_KINDS.has(account.kind))) {
      const value = convert(computeAccountBalance(account, transactions, account.currency, rates), account.currency, baseCurrency, rates);
      if (value > 0) {
        assetRows.push({ id: account.id, name: account.name, value,
          currency: baseCurrency, liquidity: 'short', source: 'account', account });
      }
    }
    // v10.134.0 (Track Q6; FE-MNY-08): the others' unpaid shares of full-debit splits left the paying account and are
    // owed back. They are the household's (net worth), but never liquid and never free to spend.
    const owed = owedToYou(transactions);
    if (owed > 0) {
      assetRows.push({ id: 'owed-to-you', name: 'Owed to you', value: owed, currency: baseCurrency, liquidity: 'short', source: 'split' });
    }
  const liabilityRows = liveLiabilityRows(debts, accounts, transactions, baseCurrency, rates);
  const totalAssets = liveTotalAssets(assetRows);
  const totalLiabilities = round2(liabilityRows.reduce((s, r) => s + r.value, 0));
  const liquidAssets = round2(
    assetRows.filter(r => r.liquidity === ('liquid' as Liquidity)).reduce((s, r) => s + r.value, 0),
  );
  const setAsideHeld = round2(assetRows.filter(isSetAsideRow).reduce((s, r) => s + r.value, 0));
  return {
    baseCurrency,
    assetRows,
    liabilityRows,
    totalAssets,
    totalLiabilities,
    netWorth: round2(totalAssets - totalLiabilities),
    liquidAssets,
    setAsideHeld,
  };
}
