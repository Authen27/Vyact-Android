// v10.141.0 (owner, 21 Nov 2026) — Pip proposes, the person approves. Pip can now propose an account's real
// balance (reconcile), a rename / default / archive / restore of an account, and a new debt; splits and transfers
// are confirmed in the chat too. These cover:
//  · the words reach the right intent, and a question about a balance stays a question;
//  · resolve() proposes, never writes: an account must be named (or be the only one), a rename needs its new name;
//  · the proposal is stated with no phrase call, and WhatsApp points to the app instead of offering it;
//  · the debt and split builders the forms and Pip's cards share keep the forms' rules.
import { describe, expect, it } from 'vitest';
import { resolve, runAssistant, LlmBackend, type AssistantContext } from '../askVyactBackend';
import { classifyIntent, type IntentResult } from '../askVyactIntents';
import { parse } from '../askVyactParser';
import { INTENT_IDS, type ModelCall } from '../askVyactLlm';
import { renderForWhatsApp } from '../serverEngine';
import { buildDebt, blankDebtInput } from '../debtBuild';
import { buildSplitTxn, evenShares, type SplitBuildContext, type SplitDraft } from '../splitBuild';
import { buildSafeSummary } from '../aiSummary';
import type { Account, Profile } from '../../types';

const profile = { baseCurrency: 'INR', household: 'family', language: 'en' } as unknown as Profile;
const rates = { INR: 1 };
const accounts = [
  { id: 'hdfc', name: 'HDFC Salary', kind: 'bank', isDefault: true },
  { id: 'icici', name: 'ICICI Card', kind: 'credit_card' },
  { id: 'cash', name: 'Cash in Hand', kind: 'cash' },
  { id: 'sbi', name: 'SBI Old', kind: 'bank', isArchived: true },
];

function ctxFor(over: Partial<AssistantContext> = {}): AssistantContext {
  const summary = buildSafeSummary([], [], [], [], [], profile, rates, accounts as unknown as Account[]);
  return { summary, transactions: [], budgets: [], goals: [], debts: [], assets: [], accounts, profile, rates,
    baseCurrency: 'INR', ...over };
}
const ask = (id: string, text: string, entities: Record<string, unknown> = {}): IntentResult =>
  ({ id: id as IntentResult['id'], bucket: 'capture', confidence: 0.9, entities: { text, ...entities } });

function fakeModel(classified: Record<string, unknown>) {
  const calls = { phrase: 0 };
  const call: ModelCall = async ({ op }) => {
    if (op === 'classify') return JSON.stringify(classified);
    calls.phrase += 1;
    return 'unused';
  };
  return { backend: new LlmBackend(call), calls };
}

describe('Pip proposes a change (v10.141.0)', () => {
  it('PIP-ACT-001 · the words reach the right intent; asking about a balance stays a question', () => {
    const id = (text: string) => classifyIntent(parse(text)).id;
    expect(id('my hdfc balance is 45000')).toBe('act.reconcile');
    expect(id('card outstanding is 12400')).toBe('act.reconcile');
    expect(id('what is my balance')).not.toBe('act.reconcile');
    expect(id('rename my hdfc account to salary')).toBe('act.account');
    expect(id('make icici card my default')).toBe('act.account');
    expect(id('i owe ravi 5000')).toBe('capture.debt');
    expect(id('priya owes me 1500')).toBe('capture.debt');
    expect(id('tell me about my debts')).toBe('interpret.debts');
    for (const intent of ['act.reconcile', 'act.account', 'capture.debt']) expect(INTENT_IDS).toContain(intent);
  });

  it('PIP-ACT-002 · a stated balance becomes a reconcile proposal for the named account; none is written', () => {
    const r = resolve(ask('act.reconcile', 'my hdfc balance is 45000', { amount: 45000, account: 'HDFC' }), ctxFor());
    expect(r.outcome).toBe('proposed');
    expect(r.action).toEqual({ kind: 'reconcile', accountId: 'hdfc', accountName: 'HDFC Salary', stated: 45000 });
    // An archived account is never reconciled; an account that cannot be told apart asks which, with chips.
    const unclear = resolve(ask('act.reconcile', 'the balance is 2000', { amount: 2000 }), ctxFor());
    expect(unclear.outcome).toBe('needs_detail');
    expect(unclear.chips?.map(c => c.label)).toEqual(['HDFC Salary', 'ICICI Card', 'Cash in Hand']);
    expect(resolve(ask('act.reconcile', 'my hdfc balance', { account: 'HDFC' }), ctxFor()).outcome).toBe('missing_amount');
  });

  it('PIP-ACT-003 · account changes: rename needs its new name, default skips the current one, restore looks at archived', () => {
    const rename = resolve(ask('act.account', 'rename HDFC Salary to Household spending', { accountAction: 'rename', account: 'HDFC' }), ctxFor());
    expect(rename.action).toEqual({ kind: 'account', change: 'rename', accountId: 'hdfc', accountName: 'HDFC Salary', newName: 'Household spending' });
    expect(resolve(ask('act.account', 'rename my hdfc account', { accountAction: 'rename', account: 'HDFC' }), ctxFor()).outcome).toBe('needs_detail');
    const already = resolve(ask('act.account', 'make hdfc my default', { account: 'HDFC' }), ctxFor());
    expect(already.outcome).toBe('needs_detail');
    expect(String(already.vars.question)).toMatch(/already your default/);
    expect(resolve(ask('act.account', 'make icici card my default', { account: 'ICICI Card' }), ctxFor()).action)
      .toEqual({ kind: 'account', change: 'default', accountId: 'icici', accountName: 'ICICI Card' });
    expect(resolve(ask('act.account', 'restore sbi', { account: 'SBI' }), ctxFor()).action)
      .toEqual({ kind: 'account', change: 'restore', accountId: 'sbi', accountName: 'SBI Old' });
    expect(resolve(ask('act.account', 'archive sbi', { account: 'SBI' }), ctxFor()).outcome).toBe('needs_detail');
  });

  it('PIP-ACT-004 · a debt: who, how much, and which way; a stated rate is read, an EMI only for a debt you owe', () => {
    expect(resolve(ask('capture.debt', 'borrowed 200000 from dad at 8%', { amount: 200000, counterparty: 'dad' }), ctxFor()).action)
      .toEqual({ kind: 'debt', direction: 'owed_by_me', name: 'Dad', amount: 200000, rate: 8, debtType: 'family' });   // v10.143.0: the type
    expect(resolve(ask('capture.debt', 'priya owes me 1500', { amount: 1500, counterparty: 'priya', emi: 500 }), ctxFor()).action)
      .toEqual({ kind: 'debt', direction: 'owed_to_me', name: 'Priya', amount: 1500 });
    expect(resolve(ask('capture.debt', 'i owe ravi', { counterparty: 'ravi' }), ctxFor()).outcome).toBe('missing_amount');
  });

  it('PIP-ACT-005 · the proposal is stated with no phrase call; WhatsApp points to the app instead', async () => {
    const { backend, calls } = fakeModel({ id: 'act.reconcile', entities: { amount: 45000, account: 'HDFC' }, confidence: 0.95 });
    const turn = await runAssistant('my hdfc balance is 45000', ctxFor(), backend, 0);
    expect(turn.action).toEqual({ kind: 'reconcile', accountId: 'hdfc', accountName: 'HDFC Salary', stated: 45000 });
    expect(turn.reply).toMatch(/Nothing changes until you do\.$/);
    expect(calls.phrase).toBe(0);
    const wa = renderForWhatsApp(turn, 'https://vyact.app');
    expect(wa.text).toMatch(/in the app/);
    expect(wa.text).toContain('https://vyact.app/chat');
  });
});

describe('the builders the forms and Pip share (v10.141.0)', () => {
  const ids = (() => { let i = 0; return () => `id${++i}`; })();

  it('PIP-ACT-006 · buildDebt: money owed to you is who and how much; a loan needs its EMI and a valid rate', () => {
    const owed = buildDebt({ ...blankDebtInput(), direction: 'owed_to_me', name: 'Priya', counterpartyName: 'Priya', outstanding: '1500' },
      { initial: null, ledgerOwned: false, currency: 'INR', newId: ids });
    expect(owed).toMatchObject({ ok: true, debt: { direction: 'owed_to_me', name: 'Priya', currentBalance: 1500, interestRate: 0, minimumPayment: 0 } });
    const noEmi = buildDebt({ ...blankDebtInput(), name: 'Dad', principal: '200000', outstanding: '200000', interestRate: '0' },
      { initial: null, ledgerOwned: false, currency: 'INR', newId: ids });
    expect(noEmi).toEqual({ ok: false, error: "Enter the EMI (the calculated one, or your loan letter's)", field: 'emi' });
    const loan = buildDebt({ ...blankDebtInput(), name: 'Dad', principal: '200000', outstanding: '200000', interestRate: '8', emi: '5000' },
      { initial: null, ledgerOwned: false, currency: 'INR', newId: ids });
    expect(loan).toMatchObject({ ok: true, debt: { direction: 'owed_by_me', currentBalance: 200000, interestRate: 8, minimumPayment: 5000, termsConfirmed: true } });
    expect(buildDebt({ ...blankDebtInput(), name: ' ' }, { initial: null, ledgerOwned: false, currency: 'INR', newId: ids }))
      .toEqual({ ok: false, error: 'Give the loan a name', field: 'name' });
  });

  it('PIP-ACT-007 · buildSplitTxn: even shares add up, a split you paid debits it all, and never shares with yourself', () => {
    expect(evenShares(1000, 3)).toEqual(['333.34', '333.33', '333.33']);
    const draft: SplitDraft = {
      type: 'expense', amount: '1200', currency: 'INR', date: '2026-11-21', description: 'Dinner', category: 'food_dining',
      paymentMethod: 'hdfc', participants: [
        { name: 'You', share: '600.00', isYou: true, paid: true },
        { name: '', email: 'priya@example.com', share: '600.00', isYou: false, paid: false },
      ],
    };
    const ctx: SplitBuildContext = { initial: null, cloudActive: true, ownEmail: 'me@example.com', resolvedNames: {},
      accountRequired: true, memberId: 'm1', time: '20:00', today: '2026-11-21', newId: ids };
    const built = buildSplitTxn(draft, ctx);
    expect(built.ok).toBe(true);
    if (built.ok) {
      expect(built.others).toEqual(['priya@example.com']);
      expect(built.txn.split).toMatchObject({ isSplit: true, totalAmount: 1200, yourShare: 600, paidBy: 'me', fullDebit: true });
    }
    const self = buildSplitTxn({ ...draft, participants: [draft.participants[0], { ...draft.participants[1], email: 'ME@example.com' }] }, ctx);
    expect(self.ok).toBe(false);
    expect(buildSplitTxn({ ...draft, participants: [draft.participants[0], { ...draft.participants[1], share: '500' }] }, ctx))
      .toEqual({ ok: false, error: 'Shares (1100.00) must add up to the total (1200.00)', field: 'shares' });
    expect(buildSplitTxn({ ...draft, paymentMethod: '' }, ctx)).toEqual({ ok: false, error: 'Choose an account this was paid with', field: 'account' });
  });
});
