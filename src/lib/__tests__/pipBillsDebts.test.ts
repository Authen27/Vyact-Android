// v10.143.0 (owner, 22 Nov 2026) — batches 2 and 3 of the fixes from the owner's Pip transcript:
//  · "a list of all my debts, and the EMI I pay" is every debt, written by the app (no model, names stay local);
//  · "I paid the Jio Fiber bill today, ensure no duplicate" is that scheduled bill, marked paid on a card, or said to
//    be recorded already; a follow-up ("the amount is in the schedule") continues it;
//  · "an overdraft with Bajaj, 9 lakhs used, 12450 interest on the 5th" is a line-of-credit debt with its next date;
//  · payRecurringNow records the due payment on the day it was paid (early included) under the occurrence's own id.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IntentResult } from '../askVyactIntents';
import type { Account, Debt, Profile, RecurringSchedule, Transaction } from '../../types';

vi.mock('../supabase', () => ({ isCloudEnabled: () => false, supabase: null }));
const { resolve, runAssistant, LlmBackend } = await import('../askVyactBackend');
const { buildSafeSummary } = await import('../aiSummary');
const { useStore } = await import('../../store');
const { LocalStorageAdapter } = await import('../dataAdapter');
type Ctx = import('../askVyactBackend').AssistantContext;
type ModelCall = import('../askVyactLlm').ModelCall;

const profile = { baseCurrency: 'INR', household: 'family', language: 'en' } as unknown as Profile;
const iso = (offset: number) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const debt = (p: Partial<Debt>): Debt => ({ id: p.name ?? 'd', type: 'personal_loan', name: 'd', principal: 0, currentBalance: 0, interestRate: 0,
  minimumPayment: 0, currency: 'INR', direction: 'owed_by_me', ...p } as Debt);
const jio = (p: Partial<RecurringSchedule> = {}): RecurringSchedule => ({
  id: 'jio', frequency: 'monthly', dayOfMonth: 28, startDate: '2026-01-28', nextDueDate: iso(3), autoConfirm: false, active: true,
  transactionTemplate: { type: 'expense', amount: 1179, currency: 'INR', description: 'Jio Fiber Hyd', category: 'utilities', accountId: 'bank' },
  ...p,
} as RecurringSchedule);

function ctxFor(over: Partial<Ctx> = {}): Ctx {
  const accounts = [{ id: 'bank', name: 'ICICI', kind: 'bank', currency: 'INR', openingBalance: 0 }] as unknown as Account[];
  const debts = over.debts ?? [];
  const summary = buildSafeSummary([], [], [], debts, [], profile, { INR: 1 }, accounts);
  return { summary, transactions: [], budgets: [], goals: [], debts, assets: [], accounts, recurring: [jio()], profile,
    rates: { INR: 1 }, baseCurrency: 'INR', ...over };
}
const ask = (id: string, entities: Record<string, unknown>): IntentResult =>
  ({ id: id as IntentResult['id'], bucket: id.split('.')[0] as IntentResult['bucket'], confidence: 0.9, entities: { text: '', ...entities } as IntentResult['entities'] });
function fakeModel(classified: Record<string, unknown>) {
  const calls = { phrase: 0 };
  const call: ModelCall = async ({ op }) => { if (op === 'classify') return JSON.stringify(classified); calls.phrase += 1; return 'You owe a total.'; };
  return { backend: new LlmBackend(call), calls };
}

const OWNER_DEBTS = [
  debt({ name: 'Home loan BoB', type: 'mortgage', currentBalance: 2889025, interestRate: 7.2, minimumPayment: 28375, dueDate: iso(10) }),
  debt({ name: 'Sapphiro', type: 'credit_card', currentBalance: 28288 }),
  debt({ name: 'gig payout — Manu', currentBalance: 7500 }),
  debt({ name: 'Priya', direction: 'owed_to_me', currentBalance: 1500 }),
];

describe('a list of debts is every debt (v10.143.0)', () => {
  it('PIP-LIST-001 · "list all my debts and the EMIs": every debt, largest first, with EMIs, written with no model', async () => {
    const { backend, calls } = fakeModel({ id: 'interpret.debts', entities: {}, confidence: 0.9 });
    const turn = await runAssistant('I was hoping to see a list of all my debts, and the EMI that I pay on a monthly basis.', ctxFor({ debts: OWNER_DEBTS }), backend, 0);
    expect(calls.phrase).toBe(0);
    const lines = turn.reply.split('\n');
    expect(lines[0]).toBe('Here are your 3 debts, largest first:');
    expect(lines[1]).toMatch(/^• Home loan BoB: ₹28,89,025 left at 7.2%, EMI ₹28,375, next on \d+ \w{3}$/);
    expect(lines[2]).toBe('• Sapphiro: ₹28,288 left');
    expect(lines[3]).toBe('• gig payout — Manu: ₹7,500 left');
    expect(turn.reply).toContain('Together: ₹29,24,813, with ₹28,375 a month in EMIs.');
    expect(turn.reply).toContain('Owed to you: Priya ₹1,500.');
    expect(turn.reply).not.toMatch(/avalanche|snowball/i);
    expect(turn.chips?.[0].label).toBe('Best way to pay them off');
  });

  it('PIP-LIST-002 · a payoff question still goes to the model; no debts means no list', async () => {
    const plan = fakeModel({ id: 'interpret.debts', entities: {}, confidence: 0.9 });
    await runAssistant('What is the best way to pay off my debts?', ctxFor({ debts: OWNER_DEBTS }), plan.backend, 0);
    expect(plan.calls.phrase).toBe(1);
    const none = fakeModel({ id: 'interpret.debts', entities: {}, confidence: 0.9 });
    const turn = await runAssistant('show all my debts', ctxFor(), none.backend, 0);
    expect(turn.reply).not.toMatch(/^Here are your/);
  });
});

describe('"I paid the bill" is that scheduled bill (v10.143.0)', () => {
  it('PIP-BILL-001 · the named bill, with its own amount, is offered as Mark paid; a different amount is a plain capture', () => {
    const r = resolve(ask('capture.expense', { text: 'I paid the jio fiber bill today already, capture this and ensure there is no duplicate.', merchant: 'jio fiber', category: 'utilities' }), ctxFor());
    expect(r.outcome).toBe('proposed');
    expect(r.action).toEqual({ kind: 'bill_paid', scheduleId: 'jio', name: 'Jio Fiber Hyd', amount: 1179, dueDate: iso(3) });
    const other = resolve(ask('capture.expense', { text: 'paid 999 for jio fiber router', amount: 999, category: 'utilities' }), ctxFor());
    expect(other.outcome).toBe('seeded');
  });

  it('PIP-BILL-002 · already recorded (by its schedule, or a matching entry in the last five days) is said, not offered again', () => {
    const viaSchedule = [{ id: 't1', type: 'expense', amount: 1179, date: iso(-2), recurringScheduleId: 'jio', description: 'Jio Fiber Hyd' }] as unknown as Transaction[];
    const r1 = resolve(ask('capture.expense', { text: 'I paid the jio fiber bill today' }), ctxFor({ transactions: viaSchedule }));
    expect(r1.outcome).toBe('needs_detail');
    expect(String(r1.vars.question)).toMatch(/^Jio Fiber Hyd is already recorded: ₹1,179 on \d+ \w{3}\. Nothing to add, so there's no duplicate\.$/);
    const lookalike = [{ id: 't2', type: 'expense', amount: 1179, date: iso(-1), description: 'Jio fiber' }] as unknown as Transaction[];
    expect(resolve(ask('capture.expense', { text: 'I paid the jio fiber bill' }), ctxFor({ transactions: lookalike })).outcome).toBe('needs_detail');
  });

  it('PIP-BILL-003 · a follow-up continues the earlier request; an unrelated new spend does not', () => {
    const follow = resolve(ask('capture.expense', { text: 'the amount is part of the scheduled transaction information', earlier: 'I paid the jio fiber bill today already' }), ctxFor());
    expect(follow.action).toMatchObject({ kind: 'bill_paid', scheduleId: 'jio' });
    const unrelated = resolve(ask('capture.expense', { text: 'spent 450 on lunch', amount: 450, category: 'food_dining', earlier: 'I paid the jio fiber bill today' }), ctxFor());
    expect(unrelated.outcome).toBe('seeded');
  });
});

describe('an overdraft is a line of credit (v10.143.0)', () => {
  it('PIP-LOC-001 · used amount, monthly interest and the next payment date from "on the 5th"', () => {
    const r = resolve(ask('capture.debt', {
      text: 'There is a debt with Bajaj finance. I have an overdraft loan in which I have utilized about 9 lakhs of the 25 lakhs limit. I pay about 12450 interest every month on the 5th.',
      amount: 900000, counterparty: 'Bajaj Finance', emi: 12450,
    }), ctxFor());
    expect(r.outcome).toBe('proposed');
    const a = r.action as Extract<NonNullable<typeof r.action>, { kind: 'debt' }>;
    expect([a.name, a.amount, a.emi, a.debtType]).toEqual(['Bajaj Finance overdraft', 900000, 12450, 'line_of_credit']);
    expect(a.nextDue).toMatch(/^\d{4}-\d{2}-05$/);
    // v10.150.1 (owner's Pip review): the rate is worked out from the interest paid: 12,450 × 12 ÷ 9,00,000 ≈ 16.6%.
    expect([a.rate, a.rateFromInterest]).toEqual([16.6, true]);
    expect(resolve(ask('capture.debt', { text: 'borrowed 2 lakh from dad', amount: 200000, counterparty: 'dad' }), ctxFor()).action)
      .toMatchObject({ debtType: 'family', name: 'Dad' });
  });
});

describe('payRecurringNow (v10.143.0)', () => {
  const g = globalThis as unknown as { localStorage?: unknown };
  class MemStorage { private m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, String(v)); } removeItem(k: string) { this.m.delete(k); } clear() { this.m.clear(); } get length() { return this.m.size; } key(i: number) { return [...this.m.keys()][i] ?? null; } }
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-22T06:00:00Z'));
    g.localStorage = new MemStorage();
    useStore.setState({ ...useStore.getInitialState(), adapter: new LocalStorageAdapter(), currentHouseholdId: crypto.randomUUID(),
      cloudEnabled: false, transactions: [], recurringSchedules: [],
      accounts: [{ id: 'bank', kind: 'bank', name: 'ICICI', currency: 'INR', openingBalance: 0 }] as never });
  });
  afterEach(() => { vi.useRealTimers(); delete g.localStorage; });

  it('PIP-BILL-004 · paid before it is due: recorded today under the occurrence\'s own id, and the schedule moves on once', async () => {
    const s = await useStore.getState().upsertRecurring(jio({ nextDueDate: '2026-11-28' }));
    const txn = await useStore.getState().payRecurringNow(s.id, '2026-11-28');
    expect(txn).toMatchObject({ amount: 1179, date: '2026-11-22', recurringScheduleId: s.id });
    const state = useStore.getState();
    expect(state.transactions.map(t => t.id)).toEqual([txn!.id]);
    expect(state.recurringSchedules[0].nextDueDate).toBe('2026-12-28');
    // The same card again: the occurrence has moved on, nothing is written twice.
    expect(await useStore.getState().payRecurringNow(s.id, '2026-11-28')).toBeNull();
    expect(useStore.getState().transactions).toHaveLength(1);
  });
});
