// v10.148.0 — deleting an entry, in ONE place: the transaction form's Delete and a row's swipe-left (motion spec
// E) ask the same question, naming the entry and where it comes off, and write the same way.
// Also the "just saved" register the list reads to wash a new row in (motion spec E).
import { useStore } from '../store';
import { getCat } from '../constants';
import { fmt } from './format';
import { txnAccountLabel } from './accounts';
import { confirmSheet } from './confirmSheet';
import { deleteTransactionRequest } from './confirmCopy';
import { isSplitRow } from './txnEdit';
import type { Transaction } from '../types';

/** True when a row can be deleted from the list (a swipe): not a split (its shares are shared with others) and not
 *  a loan payment (the loan's ledger moves with it). Those open their editor instead. */
export function swipeDeletable(t: Transaction): boolean {
  return !isSplitRow(t) && !t.emiSplit && !t.linkedDebtId && !t.debtId && !t.recurringScheduleId;
}

/** Ask, then delete. Resolves true when the entry was deleted. */
export async function confirmAndDeleteTxn(t: Transaction): Promise<boolean> {
  const st = useStore.getState();
  const category = t.category && t.type !== 'transfer' && t.type !== 'investment' ? getCat(t.category).label : null;
  const where = [category, txnAccountLabel(t, st.accounts, st.assets, st.debts)].filter(Boolean).join(' and ');
  const ok = await confirmSheet(deleteTransactionRequest({
    name: t.description?.trim() ?? '', amount: fmt(Math.abs(t.amount), t.currency), where,
  }));
  if (!ok) return false;
  try {
    await st.removeTransaction(t.id);
    st.toast('Transaction deleted', 'info');
    return true;
  } catch (e) {
    st.toast(`Delete failed: ${(e as Error).message}`, 'error');
    return false;
  }
}

const justSaved = new Map<string, number>();
/** The form and Pip's card call this on save, so the list washes the new row in for 1.2 s. */
export function markJustSaved(id: string): void { justSaved.set(id, Date.now()); }
/** True for a row saved in the last three seconds. */
export function wasJustSaved(id: string): boolean {
  const at = justSaved.get(id);
  if (at == null) return false;
  if (Date.now() - at > 3000) { justSaved.delete(id); return false; }
  return true;
}
