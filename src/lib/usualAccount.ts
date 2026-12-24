// v10.149.0 (interaction audit #11) — don't start from zero: a new entry offers the account this household
// usually uses for it.
//
// The rule, in order: the account of the most recent entry of the same type and category; failing that, of the
// most recent entry of the same type. Only plain entries count (not splits, loan payments or a bill's own
// entries), only accounts still open, and only accounts the form can offer. Nothing is chosen when nothing
// matches: the field stays "Choose account", as before.
// F1 (v10.155.0, D7): this is an automatic pick, so an account marked money set aside is never offered; an entry
// paid from one is passed over like an account the form cannot offer.
import type { Account, Transaction } from '../types';
import { editSeedAccount, isAutoPickable } from './accounts';
import { accountValueOf } from './accountBalance';

type Txn = Pick<Transaction, 'type' | 'category' | 'date' | 'accountId' | 'toAccountId' | 'paymentMethod' | 'split'
  | 'emiSplit' | 'linkedDebtId' | 'debtId' | 'recurringScheduleId'>;

const plain = (t: Txn) => !t.split?.isSplit && !t.emiSplit && !t.linkedDebtId && !t.debtId && !t.recurringScheduleId;

export function usualAccount(
  txns: readonly Txn[], type: 'expense' | 'income', category: string, accounts: Account[], offered: readonly string[],
): string {
  const usable = (t: Txn) => {
    const value = editSeedAccount(t, accounts);
    if (!value || !offered.includes(value)) return '';
    const acc = accounts.find(a => a.id === value || accountValueOf(a) === value);
    return acc && !isAutoPickable(acc) ? '' : value;
  };
  const recent = [...txns].filter(t => t.type === type && plain(t)).sort((a, b) => b.date.localeCompare(a.date));
  for (const t of recent) if (t.category === category) { const v = usable(t); if (v) return v; }
  for (const t of recent) { const v = usable(t); if (v) return v; }
  return '';
}
