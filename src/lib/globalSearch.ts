// v10.148.0 (owner, 10 Dec: "search across multiple tabs instead of shortcuts to specific tabs") — the one search
// behind the search box. It looks through the household's own things on every tab — entries, bills, budgets,
// accounts, loans, assets — plus Help and Settings, and returns them grouped by the tab they live on, each group with
// its total so a result list can say "Entries · 12" and offer "See all". Pages are not listed here: the palette shows
// a page only when the query names it (so every page stays reachable), never as the default list.
//
// Pure: data in, groups out. Every word of the query must match (so "sam groceries" finds Sam's grocery entries).
import type { Account, Asset, Budget, BudgetAllocation, Debt, Member, RecurringSchedule, Transaction } from '../types';
import { getCat } from '../constants';
import { compareTxnRecency } from './format';
import { budgetTitle } from './budgetForm';
import { searchHelpTopics } from './helpContent';

export type SearchGroupKey = 'entries' | 'bills' | 'budgets' | 'accounts' | 'loans' | 'assets' | 'help' | 'settings';

/** The tab each group lives on, as the result list names it. */
export const GROUP_LABEL: Record<SearchGroupKey, string> = {
  entries: 'Entries', bills: 'Bills', budgets: 'Budgets', accounts: 'Accounts', loans: 'Loans', assets: 'Assets',
  help: 'Help', settings: 'Settings',
};

export interface SearchHit {
  key: string;
  label: string;
  sub?: string;
  /** A signed amount to show at the right ("−$214", "+$4,800"); the palette formats it. */
  amount?: number;
  sign?: '+' | '−' | '';
  /** A date the palette formats in the household's own format (an entry's date, a bill's next date). */
  date?: string;
  datePrefix?: string;
  /** Where the result opens. An entry opens its own editor instead (`txn`). */
  to?: string;
  txn?: Transaction;
}

export interface SearchGroup {
  key: SearchGroupKey;
  label: string;
  /** Every match in this group, before the cap — "Entries · 12". */
  total: number;
  hits: SearchHit[];
  /** Where "See all" goes when there are more than shown, and the tab it lands on ("See all 12 in Transactions"). */
  seeAll?: string;
  tab?: string;
}

export interface SearchData {
  transactions: readonly Transaction[];
  recurringSchedules: readonly RecurringSchedule[];
  budgets: readonly Budget[];
  budgetAllocations: readonly BudgetAllocation[];
  accounts: readonly Account[];
  debts: readonly Debt[];
  assets: readonly Asset[];
  members: readonly Member[];
}

const KIND_LABEL: Record<Account['kind'], string> = {
  cash: 'Cash', bank: 'Bank account', credit_card: 'Credit card', investment: 'Investment account', loan: 'Loan account',
};

/** Settings rows people search for, with the section they live in. */
const SETTINGS: { label: string; words: string; to: string }[] = [
  { label: 'Display name', words: 'name profile', to: '/settings#settings-profile' },
  { label: 'Date format', words: 'date format day month', to: '/settings#settings-profile' },
  { label: 'Appearance', words: 'theme dark light appearance', to: '/settings#settings-preferences' },
  { label: 'Notifications', words: 'notifications alerts reminders quiet hours push', to: '/settings#notifications' },
  { label: 'Language & currency', words: 'language currency number system', to: '/settings#settings-preferences' },
  { label: 'Debt preferences', words: 'debt loan payoff strategy avalanche snowball extra payment', to: '/settings#settings-preferences' },
  { label: 'Backup & export', words: 'backup export csv json download', to: '/settings#settings-data-security' },
  { label: 'Password', words: 'password sign in security', to: '/settings#settings-data-security' },
  { label: 'Delete · reset', words: 'delete reset erase account household', to: '/settings#settings-danger-zone' },
];

/** All words of the query appear in the text (case-insensitive). */
function matcher(query: string): ((...parts: (string | undefined | null)[]) => boolean) | null {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length || query.trim().length < 2) return null;
  return (...parts) => {
    const hay = parts.filter(Boolean).join(' ').toLowerCase();
    return terms.every(t => hay.includes(t));
  };
}

/** A number in the query ("214", "4,800") also matches an amount. */
function amountMatch(query: string, amount: number | undefined): boolean {
  const digits = query.replace(/[^\d.]/g, '');
  return digits.length >= 2 && amount != null && String(Math.round(amount * 100) / 100).includes(digits);
}

/** The tab "See all" opens, by group. */
const TAB: Partial<Record<SearchGroupKey, string>> = { entries: 'Transactions', bills: 'Bills', budgets: 'Budgets', accounts: 'Accounts', loans: 'Loans', assets: 'Net worth', help: 'Help' };

const group = (key: SearchGroupKey, all: SearchHit[], limit: number, seeAll?: string): SearchGroup =>
  ({ key, label: GROUP_LABEL[key], total: all.length, hits: all.slice(0, limit), seeAll: all.length > limit ? seeAll : undefined, tab: TAB[key] });

/** Search every tab. Groups come back in a fixed order, empty ones left out. */
export function searchAll(data: SearchData, query: string, limit = 4): SearchGroup[] {
  const m = matcher(query);
  if (!m) return [];
  const q = query.trim();
  const memberName = new Map(data.members.map(x => [x.id, x.name]));
  const accountName = new Map(data.accounts.map(a => [a.id, a.name]));
  const out: SearchGroup[] = [];

  // Entries — description, note, category, type, who added it, the account, or the amount. A match in the entry's
  // own words (name, category, note) ranks above one that comes only from its account or person, so "car" lists
  // the car loan before everything paid with a Sapphire Card.
  const cat = (t: Transaction) => (t.category ? getCat(t.category).label : '');
  const own = (t: Transaction) => m(t.description, t.note, cat(t), t.type) || amountMatch(q, t.amount);
  const entries = [...data.transactions]
    .filter(t => own(t) || m(t.description, t.note, cat(t), t.type,
      t.memberId ? memberName.get(t.memberId) : '', t.accountId ? accountName.get(t.accountId) : ''))
    .sort((a, b) => Number(own(b)) - Number(own(a)) || compareTxnRecency(a, b))
    .map<SearchHit>(t => ({
      key: `txn-${t.id}`, label: t.description || (t.category ? getCat(t.category).label : t.type),
      sub: t.category ? getCat(t.category).label : t.type, amount: t.amount, txn: t, date: t.date,
      sign: t.type === 'income' ? '+' : t.type === 'expense' ? '−' : '',
    }));
  out.push(group('entries', entries, limit + 1, `/transactions?q=${encodeURIComponent(q)}`));

  // Bills — active schedules.
  const bills = data.recurringSchedules
    .filter(s => s.active && (m(s.transactionTemplate.description, s.transactionTemplate.category ? getCat(s.transactionTemplate.category).label : '', 'bill recurring schedule')
      || amountMatch(q, s.transactionTemplate.amount)))
    .map<SearchHit>(s => ({
      key: `bill-${s.id}`, label: s.transactionTemplate.description || 'Schedule', date: s.nextDueDate, datePrefix: 'Next',
      amount: s.transactionTemplate.amount ?? undefined, sign: s.transactionTemplate.type === 'income' ? '+' : '−', to: '/recurring',
    }));
  out.push(group('bills', bills, limit, '/recurring'));

  // Budgets — each budget line (category) of each budget.
  const budgetById = new Map(data.budgets.map(b => [b.id, b]));
  const budgetLines = data.budgetAllocations
    .filter(a => budgetById.has(a.budgetId))
    .filter(a => m(getCat(a.category).label, 'budget', budgetTitle(budgetById.get(a.budgetId)!)) || amountMatch(q, a.amount))
    .map<SearchHit>(a => ({
      key: `budget-${a.id}`, label: `${getCat(a.category).label} budget`, sub: budgetTitle(budgetById.get(a.budgetId)!),
      amount: a.amount, sign: '', to: `/budgets?budgetId=${a.budgetId}`,
    }));
  out.push(group('budgets', budgetLines, limit, '/budgets'));

  // Accounts — open ones; a result shows that account's entries.
  const accounts = data.accounts
    .filter(a => !a.isArchived && m(a.name, KIND_LABEL[a.kind], 'account'))
    .map<SearchHit>(a => ({ key: `acct-${a.id}`, label: a.name, sub: KIND_LABEL[a.kind], to: `/transactions?accountId=${a.id}` }));
  out.push(group('accounts', accounts, limit, '/accounts'));

  // Loans — still owed, either way.
  const loans = data.debts
    .filter(d => !d.paidOffAt && m(d.name, d.lender, d.counterpartyName, d.type, 'loan debt'))
    .map<SearchHit>(d => ({
      key: `loan-${d.id}`, label: d.name, sub: d.direction === 'owed_to_me' ? `Owed to you${d.counterpartyName ? ` · ${d.counterpartyName}` : ''}` : (d.lender || 'Loan'),
      amount: d.currentBalance, sign: '', to: '/debts',
    }));
  out.push(group('loans', loans, limit, '/debts'));

  // Assets.
  const assets = data.assets
    .filter(a => m(a.name, a.type, a.note, 'asset'))
    .map<SearchHit>(a => ({ key: `asset-${a.id}`, label: a.name, sub: a.type, amount: a.value, sign: '', to: '/net-worth' }));
  out.push(group('assets', assets, limit, '/net-worth'));

  // Help — the same search the Help page runs.
  const help = searchHelpTopics(q).map<SearchHit>(h => ({ key: `help-${h.id}`, label: h.question, sub: h.group, to: `/help?q=${encodeURIComponent(q)}` }));
  out.push(group('help', help, 3, `/help?q=${encodeURIComponent(q)}`));

  // Settings rows.
  const settings = SETTINGS.filter(s => m(s.label, s.words)).map<SearchHit>(s => ({ key: `set-${s.label}`, label: s.label, sub: 'Settings', to: s.to }));
  out.push(group('settings', settings, 3));

  return out.filter(g => g.total > 0);
}
