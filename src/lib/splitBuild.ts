// Vyact v10.141.0 — a split is built, checked and written in ONE place (owner, 21 Nov 2026).
//
// The Split form (components/splits/SplitFormModal) and Pip's split card (components/chat/SplitCaptureCard)
// both call `buildSplitTxn` and `commitSplit`, as the transaction form and Pip's capture card both call
// lib/txnBuild.ts. The rules are the form's: shares add up to the total; a cloud split is shared by email
// only, never with yourself (v10.59.0); a split you paid in full debits the whole bill (v10.134.0, Q6); an
// edit is a patch over the row it opened (W4c, D18). Confirming each new person stays with the caller: the
// form asks in a dialog, and Pip's card names every person and email before its Confirm.
import { parseAmount } from './amountInput';
import { editPatch } from './txnEdit';
import { participantEmailProblem, paidOnFor } from './splitParticipants';
import { shareIntentForTxn } from './sharedSplits';
import type { Transaction } from '../types';

export interface SplitPersonDraft {
  name: string;
  /** The share as typed. */
  share: string;
  isYou: boolean;
  email?: string;
  paid: boolean;
}

export interface SplitDraft {
  type: 'expense' | 'income';
  /** The TOTAL bill, as typed. */
  amount: string;
  currency: string;
  date: string;
  description: string;
  category: string;
  paymentMethod: string;
  participants: SplitPersonDraft[];
}

export interface SplitBuildContext {
  /** The split transaction being edited, or null for a new one. */
  initial: Transaction | null;
  /** Shared by email (cloud) or by name (this device only). */
  cloudActive: boolean;
  ownEmail: string | null;
  /** Emails already resolved to a Vyact name (cloud). */
  resolvedNames: Record<string, string>;
  /** The paying account is required for this type. */
  accountRequired: boolean;
  memberId: string;
  time: string;
  today: string;
  newId: () => string;
}

export type SplitBuild =
  | { ok: true; txn: Transaction; others: string[] }
  /** v10.148.0 (design audit H3) — the part of the form an error belongs to, shown under it. */
  | { ok: false; error: string; field?: 'category' | 'amount' | 'account' | 'people' | 'shares' };

/** An even split of `bill` across `n` people, as typed shares; the rounding remainder goes to the first. */
export function evenShares(bill: number, n: number): string[] {
  if (n < 1) return [];
  const base = Math.floor((bill / n) * 100) / 100;
  const shares = Array(n).fill(base);
  const remainder = Math.round((bill - base * n) * 100) / 100;
  shares[0] = Math.round((shares[0] + remainder) * 100) / 100;
  return shares.map(s => (bill > 0 ? s.toFixed(2) : ''));
}

/** Who a participant is. v10.148.0 (design audit M6): in the cloud, their email when given — an email is only
 *  needed to notify them — else their name; on this device, their name. */
export const splitPersonId = (p: SplitPersonDraft, cloudActive: boolean) =>
  (cloudActive ? ((p.email ?? '').trim() || p.name.trim()) : p.name.trim());

export function buildSplitTxn(draft: SplitDraft, ctx: SplitBuildContext): SplitBuild {
  const { initial, cloudActive } = ctx;
  const amount = parseAmount(draft.amount);
  if (isNaN(amount) || amount <= 0) return { ok: false, error: 'Enter the total, more than 0', field: 'amount' };
  if (!draft.category) return { ok: false, error: 'Choose a category', field: 'category' };
  if (ctx.accountRequired && !draft.paymentMethod) {
    return { ok: false, error: `Choose an account this was ${draft.type === 'income' ? 'paid into' : 'paid with'}`, field: 'account' };
  }
  const parts = draft.participants
    .map(p => ({ ...p, shareNum: parseAmount(p.share) }))
    .filter(p => (p.isYou || splitPersonId(p, cloudActive)) && !isNaN(p.shareNum) && p.shareNum >= 0);
  const you = parts.find(p => p.isYou);
  if (!you) return { ok: false, error: 'A split needs your share', field: 'shares' };
  if (parts.length < 2) return { ok: false, error: 'Add at least one other person', field: 'people' };
  if (parts.some(p => !p.isYou && !splitPersonId(p, cloudActive))) {
    return { ok: false, error: 'Give everyone a name', field: 'people' };
  }
  const sum = parts.reduce((s, p) => s + p.shareNum, 0);
  if (Math.abs(sum - amount) > 0.01) {
    return { ok: false, error: `Shares (${sum.toFixed(2)}) must add up to the total (${amount.toFixed(2)})`, field: 'shares' };
  }

  // v10.59.0 (owner, items 1–3) — shared by email only, never with yourself. v10.148.0 (M6): a person with no
  // email is on the split by name and is not notified.
  const others = cloudActive ? parts.filter(p => !p.isYou && (p.email ?? '').trim()).map(p => (p.email ?? '').trim().toLowerCase()) : [];
  for (let i = 0; i < others.length; i++) {
    const problem = participantEmailProblem(others[i], ctx.ownEmail, others.slice(0, i));
    if (problem) return { ok: false, error: `${others[i] || 'A participant'}: ${problem}`, field: 'people' };
  }

  const fullDebit = draft.type === 'expense' && (initial ? initial.split?.fullDebit === true : true);
  const split: Transaction['split'] = {
    isSplit: true,
    totalAmount: amount,
    yourShare: you.shareNum,
    paidBy: 'me',
    ...(fullDebit ? { fullDebit: true } : {}),
    participants: parts.map(p => {
      const email = (p.email ?? '').trim().toLowerCase();
      const displayName = p.isYou ? 'You'
        : (cloudActive ? (ctx.resolvedNames[email] || p.name.trim() || email) : p.name.trim());
      const before = initial?.split?.participants.find(x => (email && x.email === email) || x.name === displayName);
      const paidInto = fullDebit && !p.isYou && p.paid ? (before?.paidInto ?? draft.paymentMethod) : undefined;
      return {
        ...(paidInto ? { paidInto } : {}),
        name: displayName,
        isYou: p.isYou || undefined,
        share: p.shareNum,
        paid: Boolean(p.isYou || p.paid),
        // W4c (D18) — someone who had already paid keeps the day they paid; only a new payment is today.
        paidOn: p.isYou ? null : paidOnFor(initial?.split?.participants, { email, name: displayName }, Boolean(p.paid), ctx.today),
        email: (!p.isYou && email) ? email : undefined,
      };
    }),
  };

  // W4c (D18) — a patch over the opened row: its note, payment mode, schedule link and the
  // version the store sends as the edit's precondition are kept.
  const txn: Transaction = editPatch(initial, {
    id: initial?.id ?? ctx.newId(),
    type: draft.type,
    amount,
    currency: draft.currency,
    date: draft.date,
    time: initial?.time ?? ctx.time,
    description: draft.description.trim(),
    category: draft.category,
    memberId: initial?.memberId ?? ctx.memberId,
    paymentMethod: draft.paymentMethod || undefined,
    split,
  });
  return { ok: true, txn, others };
}

export interface SplitCommitDeps {
  editing: boolean;
  cloudActive: boolean;
  upsertTransaction: (t: Transaction) => Promise<unknown>;
  createSharedSplitForTxn: (input: NonNullable<ReturnType<typeof shareIntentForTxn>>) => Promise<unknown>;
  updateSharedSplitForTxn: (input: NonNullable<ReturnType<typeof shareIntentForTxn>>) => Promise<unknown>;
}

/**
 * Write the split, then queue its sharing behind it (F1c, v10.112.0: sent by sync, offline included).
 * Returns who will see it once this device is online, and a sharing problem the save itself survived.
 */
export async function commitSplit(txn: Transaction, deps: SplitCommitDeps): Promise<{ sharedOnceOnline: string[]; shareError?: string }> {
  await deps.upsertTransaction(txn);
  let sharedOnceOnline: string[] = [];
  if (!deps.cloudActive) return { sharedOnceOnline };
  const emailed = (txn.split?.participants ?? []).filter(p => !p.isYou && p.email);
  // T5b (v10.121.0) — the same step the Splits page queues, so a person ticked as paid here has
  // their cloud share settled too.
  const cloudInput = shareIntentForTxn(txn)!;
  try {
    if (deps.editing) await deps.updateSharedSplitForTxn(cloudInput);
    else if (emailed.length) await deps.createSharedSplitForTxn(cloudInput);
    if (emailed.length && typeof navigator !== 'undefined' && !navigator.onLine) {
      sharedOnceOnline = emailed.map(p => p.name || p.email!);
    }
  } catch (e) {
    return { sharedOnceOnline, shareError: (e as Error).message };
  }
  return { sharedOnceOnline };
}
