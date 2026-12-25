// Vyact v10.24.0 (Accounts R2) — pure derivations for the Accounts screen.
//
// NOTHING HERE IS STORED. Balances come from the ledger (computeAccountBalance);
// everything a card shows — what is owed, what is still free, how much of the
// limit is used, which statement a spend falls in, when payment is due — is
// derived from the card's credit limit and that balance. So no figure on the
// screen can drift away from the transactions underneath it, and there is no
// second number to keep in sync.
//
// The one place a customer TYPES an "available limit" is when a card is first
// added: it seeds the opening balance (openingBalanceForCard). After that the
// available limit is derived, and a statement that disagrees is a reconcile —
// never an overwrite.
import type {
  Account, AccountDependencies, Debt, PaymentMode, RecurringSchedule, Transaction,
} from '../types';
import { fmt, fmtNet, localDayUTC } from './format';
import { parseAmount } from './amountInput';

/** A balance not checked against a statement for longer than this says so. */
export const STALE_AFTER_DAYS = 30;

const DAY_MS = 86_400_000;
const round2 = (n: number) => Math.round(n * 100) / 100;

// ── grouping ─────────────────────────────────────────────────────────────────

export type AccountGroup = 'bank' | 'credit_card';

/**
 * Compatibility group for aggregate totals and account-history moves, or null
 * for loans (Debts) and investments (Net Worth). Cash is bank-compatible here;
 * the Accounts page presents Cash in Hand separately from the Bank group.
 */
export function accountGroup(a: Pick<Account, 'kind'>): AccountGroup | null {
  if (a.kind === 'bank' || a.kind === 'cash') return 'bank';
  if (a.kind === 'credit_card') return 'credit_card';
  return null;
}

// ── payment modes ────────────────────────────────────────────────────────────

/** The modes offered per account type, in display order. */
export const PAYMENT_MODES_BY_KIND: Record<'bank' | 'credit_card' | 'cash', readonly PaymentMode[]> = {
  bank: ['upi', 'debit_card', 'net_banking', 'cheque', 'auto_debit'],
  credit_card: ['swipe', 'upi_on_card', 'online', 'standing_instruction'],
  cash: ['cash'],
};

export const PAYMENT_MODE_LABEL: Record<PaymentMode, string> = {
  upi: 'UPI',
  debit_card: 'Debit card',
  net_banking: 'Net banking',
  cheque: 'Cheque',
  auto_debit: 'Auto-debit',
  swipe: 'Swipe / tap',
  upi_on_card: 'UPI on card',
  online: 'Online',
  standing_instruction: 'Standing instruction',
  cash: 'Cash',
};

// ── regional wording (v10.148.0, design audit H4) ────────────────────────────
// The STORED modes stay the ten above (the database checks them). What a household sees follows its currency,
// so a US or UK household is never offered UPI or "Net banking": the app is for households anywhere
// (owner positioning rule), not India only.

export type PaymentRegion = 'IN' | 'US' | 'GB' | 'EU' | 'OTHER';

const EURO = new Set(['EUR']);
export function paymentRegion(currency: string | null | undefined): PaymentRegion {
  if (currency === 'INR') return 'IN';
  if (currency === 'USD') return 'US';
  if (currency === 'GBP') return 'GB';
  if (currency && EURO.has(currency)) return 'EU';
  return 'OTHER';
}

const MODES_BY_REGION: Record<PaymentRegion, Record<'bank' | 'credit_card' | 'cash', readonly PaymentMode[]>> = {
  IN:    { bank: PAYMENT_MODES_BY_KIND.bank, credit_card: PAYMENT_MODES_BY_KIND.credit_card, cash: ['cash'] },
  US:    { bank: ['debit_card', 'net_banking', 'auto_debit', 'cheque'], credit_card: ['swipe', 'online', 'standing_instruction'], cash: ['cash'] },
  GB:    { bank: ['debit_card', 'net_banking', 'auto_debit', 'cheque'], credit_card: ['swipe', 'online', 'standing_instruction'], cash: ['cash'] },
  EU:    { bank: ['debit_card', 'net_banking', 'auto_debit'], credit_card: ['swipe', 'online', 'standing_instruction'], cash: ['cash'] },
  OTHER: { bank: ['debit_card', 'net_banking', 'auto_debit', 'cheque'], credit_card: ['swipe', 'online', 'standing_instruction'], cash: ['cash'] },
};

// F1 (v10.155.0) — money set aside is not paid from with a card. These are the stored modes that mean a card
// (the generic debit and credit card modes), plus the legacy card-brand keys. Kept local (not read from
// ../constants) so the entry chunk does not pull that module in; a unit test pins the brands to PAYMENT_METHODS.
export const CARD_BRAND_KEYS = ['visa', 'mastercard', 'amex', 'discover', 'rupay'] as const;
const CARD_MODES: ReadonlySet<string> = new Set([
  'debit_card', 'swipe', 'upi_on_card', 'online', 'standing_instruction', ...CARD_BRAND_KEYS,
]);
export const isCardMode = (mode: string): boolean => CARD_MODES.has(mode);

/**
 * The modes offered for an account type in this household's region, in display order. With `setAside: true`
 * (a bank account that is money set aside) every card mode is left out.
 */
export function paymentModesFor(
  kind: 'bank' | 'credit_card' | 'cash', currency: string | null | undefined, opts?: { setAside?: boolean },
): readonly PaymentMode[] {
  const modes = MODES_BY_REGION[paymentRegion(currency)][kind];
  return opts?.setAside && kind === 'bank' ? modes.filter(m => !isCardMode(m)) : modes;
}

/**
 * What the account form saves for the purpose choice. `setAside` is true/false for a bank account and null for
 * every other kind (the database refuses true there), and money set aside drops any saved card modes.
 */
export function accountPurposeFields(
  kind: Account['kind'], setAside: boolean | null, modes: PaymentMode[], currency: string | null | undefined,
): { setAside: boolean | null; paymentModes: PaymentMode[] } {
  if (kind !== 'bank') return { setAside: null, paymentModes: modes };
  if (setAside !== true) return { setAside, paymentModes: modes };
  const kept = modes.filter(m => !isCardMode(m));
  return { setAside: true, paymentModes: kept.length ? kept : [paymentModesFor('bank', currency, { setAside: true })[0]] };
}

/** An asset's setAside: written only for a liquid asset (the database refuses true on any other liquidity). */
export function assetSetAsideFor(liquidity: string, setAside: boolean | null): boolean | null {
  return liquidity === 'liquid' ? setAside : null;
}

const REGIONAL_LABEL: Partial<Record<PaymentMode, Partial<Record<PaymentRegion, string>>>> = {
  net_banking:          { US: 'Bank transfer (ACH, Zelle)', GB: 'Bank transfer (Faster Payments)', EU: 'Bank transfer (SEPA)', OTHER: 'Bank transfer' },
  cheque:               { US: 'Check' },
  auto_debit:           { US: 'Autopay', GB: 'Direct Debit', EU: 'SEPA direct debit', OTHER: 'Direct debit' },
  standing_instruction: { US: 'Card autopay', GB: 'Recurring card payment', EU: 'Recurring card payment', OTHER: 'Recurring card payment' },
  swipe:                { US: 'Card (swipe / tap)', GB: 'Card (tap / chip)', EU: 'Card (tap / chip)', OTHER: 'Card (tap / swipe)' },
};

/** A mode's name in this household's words ("Check" and "Autopay" in the US, "Direct Debit" in the UK). */
export function paymentModeLabel(mode: PaymentMode, currency: string | null | undefined): string {
  return REGIONAL_LABEL[mode]?.[paymentRegion(currency)] ?? PAYMENT_MODE_LABEL[mode];
}

/** Example account names for the name field's placeholder, by region. */
export function accountNameExample(kind: 'bank' | 'credit_card', currency: string | null | undefined): string {
  const r = paymentRegion(currency);
  if (kind === 'credit_card') {
    return r === 'IN' ? 'e.g. HDFC Regalia ··42' : r === 'US' ? 'e.g. Chase Sapphire ··42'
      : r === 'GB' ? 'e.g. Barclaycard ··42' : 'e.g. Visa ··42';
  }
  return r === 'IN' ? 'e.g. HDFC savings' : r === 'US' ? 'e.g. Chase checking'
    : r === 'GB' ? 'e.g. Monzo current account' : r === 'EU' ? 'e.g. N26 current account' : 'e.g. Everyday account';
}

// ── credit cards ─────────────────────────────────────────────────────────────

export interface CardFigures {
  limit: number;
  /** What is owed now — never negative. */
  outstanding: number;
  /** What is still free. An overpaid card has more than its limit free. */
  available: number;
  /** outstanding / limit, 0…1+ (can exceed 1 when over the limit). */
  utilisation: number;
}

/**
 * A card's figures from its limit and its LEDGER balance (negative = owed).
 * Null when the card has no limit recorded — there is nothing honest to show.
 */
export function cardFigures(creditLimit: number | null | undefined, balance: number): CardFigures | null {
  if (!creditLimit || creditLimit <= 0) return null;
  const outstanding = round2(Math.max(0, -balance));
  return {
    limit: creditLimit,
    outstanding,
    available: round2(creditLimit + balance),
    utilisation: outstanding / creditLimit,
  };
}

/**
 * The opening balance a NEW card starts from, given the two limits typed into
 * the form: outstanding = limit − available, and a card's balance is what it
 * owes, negated. The inverse of cardFigures' `available`.
 */
export function openingBalanceForCard(creditLimit: number, availableLimit: number): number {
  return round2(availableLimit - creditLimit);
}

// ── cycle dates ──────────────────────────────────────────────────────────────

const lastDayOf = (y: number, m0: number) => new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();
const isoDate = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * The statement window containing `now`: from the billing-cycle day to the day
 * before the next one. A cycle day past the end of a short month clamps to that
 * month's last day, as issuers do.
 */
export function statementWindow(cycleDay: number, nowInstant: Date): { start: string; end: string } {
  const now = localDayUTC(nowInstant);   // W3a: the local day, read with UTC getters
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  let sy = y;
  let sm = m;
  if (now.getUTCDate() < Math.min(cycleDay, lastDayOf(y, m))) {
    sm = m - 1;
    if (sm < 0) { sm = 11; sy = y - 1; }
  }
  const start = Date.UTC(sy, sm, Math.min(cycleDay, lastDayOf(sy, sm)));
  const ny = sm === 11 ? sy + 1 : sy;
  const nm = (sm + 1) % 12;
  const nextStart = Date.UTC(ny, nm, Math.min(cycleDay, lastDayOf(ny, nm)));
  return { start: isoDate(start), end: isoDate(nextStart - DAY_MS) };
}

/** The next payment due date on or after today, clamped to short months. */
export function nextDueDate(dueDay: number, nowInstant: Date): string {
  const now = localDayUTC(nowInstant);   // W3a: the local day, read with UTC getters
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const thisMonth = Math.min(dueDay, lastDayOf(y, m));
  if (now.getUTCDate() <= thisMonth) return isoDate(Date.UTC(y, m, thisMonth));
  const ny = m === 11 ? y + 1 : y;
  const nm = (m + 1) % 12;
  return isoDate(Date.UTC(ny, nm, Math.min(dueDay, lastDayOf(ny, nm))));
}

// ── reconciliation freshness ─────────────────────────────────────────────────

/** When the account was last checked against a statement, or null if never. */
export function lastReconciledAt(
  a: Pick<Account, 'lastReconciledAt' | 'reconciliationLog'>,
): string | null {
  if (a.lastReconciledAt) return a.lastReconciledAt;
  const log = a.reconciliationLog ?? [];
  if (!log.length) return null;
  return log.reduce((latest, e) => (e.at > latest ? e.at : latest), log[0].at);
}

/**
 * Days since the balance was checked, when that is longer than
 * STALE_AFTER_DAYS; null when it is fresh. A never-reconciled account counts
 * from its creation, so a card added yesterday is not called stale.
 */
export function staleDays(
  a: Pick<Account, 'lastReconciledAt' | 'reconciliationLog' | 'createdAt'>,
  now: Date,
): number | null {
  const since = lastReconciledAt(a) ?? a.createdAt ?? null;
  if (!since) return null;
  const days = Math.floor((now.getTime() - new Date(since).getTime()) / DAY_MS);
  return days > STALE_AFTER_DAYS ? days : null;
}

/** The account kinds whose balance a person checks against a statement (the Accounts screen's list). */
export const STALE_CHECK_KINDS: readonly Account['kind'][] = ['bank', 'credit_card', 'cash'];

/**
 * W8a (audit INT-PAR-05) — THE stale-balance rule, for every surface: the bell / push notification,
 * WhatsApp "Reply UPDATE" and the Accounts screen. Bank, card and cash accounts, not archived, whose
 * last check (last reconcile, else the last log entry, else creation) is older than STALE_AFTER_DAYS.
 * The push rule used to count investment accounts, skip cards, ignore `lastReconciledAt` and treat a
 * never-stamped account as checked in 1970 — so a household was told "2 balances may be out of date"
 * on the day it added them.
 */
export function staleAccounts<A extends Pick<Account, 'kind' | 'isArchived' | 'lastReconciledAt' | 'reconciliationLog' | 'createdAt'>>(
  accounts: readonly A[], now: Date,
): A[] {
  return accounts.filter(a => !a.isArchived && STALE_CHECK_KINDS.includes(a.kind) && staleDays(a, now) !== null);
}

// ── summary ──────────────────────────────────────────────────────────────────

export interface AccountsSummary {
  /** Everything the Bank group holds (Cash in Hand included), except money set aside. */
  cashAvailable: number;
  /** v10.155.0 (F1) — what set-aside bank accounts hold, archived ones included; kept out of spendableNow. */
  setAside: number;
  /** Everything the cards owe. */
  cardOutstanding: number;
  /** cashAvailable − cardOutstanding. */
  spendableNow: number;
  /** The part of the two figures above that archived accounts hold (cash) or owe (cards); usually 0. */
  archivedHeld: number;
  archivedOwed: number;
}

/**
 * Spendable now = what the Bank group holds minus what the cards owe. Accounts that live in other modules (loans,
 * investments) are left out. An overpaid card owes nothing; its credit is not counted as cash.
 *
 * v10.133.0 (Track Q5; audit FE-UIC-12, FE-MNY-12; owner 20 Oct 2026) — ONE "free to spend". Archived accounts count
 * here as they do in Net Worth and in Pip (liquidAssets − cardDues): money in an archived account is still the
 * household's, and an archived card still owes. They used to be left out of this figure only, so the three disagreed.
 * Since this release an account that holds money or owes cannot be archived (accounts_guard_lifecycle,
 * `account_has_balance`), so archivedHeld / archivedOwed are 0 except for accounts archived before it; the page says
 * so when they are not. Q5-005 holds Accounts = Net Worth = Pip on one household.
 *
 * v10.155.0 (F1, D1) — a bank account marked as money set aside goes to `setAside`, archived or not, never to
 * cashAvailable, so Spendable now leaves it out exactly as `freeToSpend` does (Q5-005-SA).
 */
export function accountsSummary(accounts: Account[], balanceOf: (a: Account) => number): AccountsSummary {
  let cash = 0;
  let setAside = 0;
  let owed = 0;
  let archivedHeld = 0;
  let archivedOwed = 0;
  for (const a of accounts) {
    const group = accountGroup(a);
    if (a.kind === 'bank' && a.setAside === true) {
      setAside += balanceOf(a);
    } else if (group === 'bank') {
      cash += balanceOf(a);
      if (a.isArchived) archivedHeld += balanceOf(a);
    } else if (group === 'credit_card') {
      owed += Math.max(0, -balanceOf(a));
      if (a.isArchived) archivedOwed += Math.max(0, -balanceOf(a));
    }
  }
  cash = round2(cash);
  owed = round2(owed);
  return { cashAvailable: cash, setAside: round2(setAside), cardOutstanding: owed, spendableNow: round2(cash - owed),
    archivedHeld: round2(archivedHeld), archivedOwed: round2(archivedOwed) };
}

/**
 * v10.133.0 (Track Q5; audit FE-MNY-12, owner 20 Oct 2026) — why this account cannot be archived yet, or null. An
 * archived account left "Spendable now" while Net Worth and Pip still counted its money, so archiving needs a zero
 * balance: the money is moved out first (a transfer, or Move, then delete) or the balance is reconciled to zero. The
 * database refuses it too (accounts_guard_lifecycle, `account_has_balance`); this says why before anything is written.
 */
export function archiveBlockedByBalance(account: Pick<Account, 'name' | 'kind'>, balance: number, currency: string): string | null {
  // The kinds "Spendable now" reads; a loan's account is archived by the loan functions, Cash in Hand never.
  if (account.kind !== 'bank' && account.kind !== 'credit_card') return null;
  if (Math.abs(balance) < 0.005) return null;
  const what = account.kind === 'credit_card' && balance < 0
    ? `still owes ${fmt(-balance, currency)}`
    : `still holds ${fmtNet(balance, currency)}`;
  return `${account.name} ${what}. An account is archived at zero: move the money out with a transfer, or reconcile it to zero, first.`;
}

// ── delete guard ─────────────────────────────────────────────────────────────

/**
 * True when anything refers to the account — a transaction, a schedule, an
 * unsettled split or loan history. Permanent delete is offered only when this
 * is false; otherwise the choice is archive (recommended) or move-then-delete.
 */
export function hasDependencies(d: AccountDependencies): boolean {
  return d.transactions.count > 0 || d.recurring.length > 0
    || d.openSplits.length > 0 || d.loanEvents > 0 || (d.loans?.length ?? 0) > 0;
}

/**
 * v10.119.0 (owner, 19 Oct 2026) — the live loans that record their EMIs automatically from this account,
 * the set the database's `account_dependencies` lists as `loans`. While there are any, the account can't be
 * deleted or archived (a payment from it would be refused, and the EMI would silently go unrecorded); a
 * move carries them to the destination.
 */
export function loansRecordingFrom(accountId: string, debts: readonly Debt[]): Debt[] {
  return debts.filter(d => d.fundingAccountId === accountId && !!d.autoRecord && !d.paidOffAt
    && (d.direction ?? 'owed_by_me') === 'owed_by_me');
}

/**
 * Local-only mode's equivalent of the `account_dependencies` RPC, built from
 * the store — same shape and the same grouping rule, so the delete guard reads
 * identically offline. Shared splits and loan payment events are cloud-only.
 */
export function localAccountDependencies(
  accountId: string,
  transactions: Transaction[],
  schedules: RecurringSchedule[],
  debts: readonly Debt[] = [],
): AccountDependencies {
  // v10.134.0 (Q6): a split's repayment into the account (participants' paidInto) is in use too, as on the server.
  const txns = transactions.filter(t => t.accountId === accountId || t.toAccountId === accountId
    || (t.split?.participants ?? []).some(p => p.paidInto === accountId));
  const groups = new Map<string, { label: string; count: number; total: number }>();
  for (const t of txns) {
    const label = (t.description ?? '').trim() || t.category || t.type;
    const g = groups.get(label) ?? { label, count: 0, total: 0 };
    g.count += 1;
    g.total = round2(g.total + t.amount);
    groups.set(label, g);
  }
  const dates = txns.map(t => t.date).sort();
  return {
    accountId,
    transactions: {
      count: txns.length,
      total: round2(txns.reduce((sum, t) => sum + t.amount, 0)),
      firstDate: dates[0] ?? null,
      lastDate: dates[dates.length - 1] ?? null,
      groups: [...groups.values()].sort((a, b) => b.count - a.count || b.total - a.total).slice(0, 3),
    },
    recurring: schedules
      .filter(s => s.transactionTemplate.accountId === accountId || s.transactionTemplate.toAccountId === accountId)
      .map(s => ({ id: s.id, label: s.transactionTemplate.description || s.transactionTemplate.category || 'Recurring' })),
    openSplits: [],
    loanEvents: 0,
    loans: loansRecordingFrom(accountId, debts).map(d => ({ id: d.id, name: d.name })).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/**
 * Where an account's history may be moved: a live, unarchived account in the
 * SAME group. Bank and Cash in Hand can take each other's history; a card only
 * another card's. Crossing groups would move value between the asset and
 * liability sides of net worth.
 */
export function moveDestinations(source: Account, accounts: Account[]): Account[] {
  const group = accountGroup(source);
  if (!group) return [];
  return accounts.filter(a => a.id !== source.id && !a.isArchived && accountGroup(a) === group);
}

// ── input ────────────────────────────────────────────────────────────────────

/**
 * A money amount typed into a form, or null when the field is empty or not a
 * number. Grouping commas are allowed (Indian "1,50,000" as well as "150,000");
 * W8a (FE-UIC-10): a decimal comma ("12,50") is read as one — see lib/amountInput.ts.
 */
export function parseAmountInput(raw: string): number | null {
  const n = parseAmount(raw);
  return Number.isFinite(n) ? n : null;
}

/**
 * W7a (audit FE-UIC-14) — the figure the Reconcile sheet compares, in the statement's own terms. A card
 * is stated as what it owes, so "-23,990" means 23,990 owed (the reconcile engine already reads it as
 * |stated|; the sheet showed a drift of twice that and posted a different one). Cash on hand cannot be
 * negative, so a negative count is not a figure (null — nothing to confirm). A bank keeps its sign: an
 * overdraft is a real negative balance.
 */
export function statedForReconcile(value: number | null, kind: Account['kind'] | undefined): number | null {
  if (value === null) return null;
  if (kind === 'credit_card') return Math.abs(value);
  if (kind === 'cash' && value < 0) return null;
  return value;
}
