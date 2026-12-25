// v10.144.0 (owner, 23 Nov 2026) — learnings from the owner's own Pip conversation of 23 Nov, after v10.143.0:
//  · "Paid my jio fiber bill on Saturday - 21st Nov" was offered as paid TODAY: the stated day is the day it's recorded;
//  · "The payment was done on 21st Nov, not today" asked for the amount: it corrects the entry just recorded;
//  · "Show the most recent transaction", "Current month transaction", "where did I spend on utilities and when?",
//    "where is the Jio bill recorded?" got totals (and an invented date): they get the entries, written by the app;
//  · "Your statements were confusing. Rephrase." re-answered with MORE figures: it is marked simpler;
//  · "Can I upload my bank statement?" got the SMS answer: it gets its own.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IntentResult } from '../askVyactIntents';
import type { Account, Profile, RecurringSchedule, Transaction } from '../../types';

vi.mock('../supabase', () => ({ isCloudEnabled: () => false, supabase: null }));
const { resolve, runAssistant, LlmBackend } = await import('../askVyactBackend');
const { entryDay, wantsEntryList } = await import('../pipEntry');
const { buildSafeSummary } = await import('../aiSummary');
const { useStore } = await import('../../store');
const { LocalStorageAdapter } = await import('../dataAdapter');
type Ctx = import('../askVyactBackend').AssistantContext;
type ModelCall = import('../askVyactLlm').ModelCall;

const profile = { baseCurrency: 'INR', household: 'family', language: 'en' } as unknown as Profile;
const iso = (offset: number) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// The weekday of a day, so the wording stays true on any date the suite runs (v10.145.1: it said Saturday always).
const wd = (isoDay: string) => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(`${isoDay}T12:00:00`).getDay()];
const dm = (isoDay: string) => `${Number(isoDay.slice(8))} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(isoDay.slice(5, 7)) - 1]}`;
let seq = 0;
const txn = (p: Partial<Transaction>): Transaction => ({
  id: `t${++seq}`, type: 'expense', amount: 100, currency: 'INR', date: iso(0), description: 'x', category: 'shopping',
  accountId: 'card', created_at: new Date(Date.now() - 86_400_000 * 30).toISOString(), ...p,
} as Transaction);
const accounts = [
  { id: 'bank', name: 'ICICI', kind: 'bank', currency: 'INR', openingBalance: 0 },
  { id: 'card', name: 'ICICI Sapphiro', kind: 'credit_card', currency: 'INR', openingBalance: 0 },
] as unknown as Account[];
const jio = (p: Partial<RecurringSchedule> = {}): RecurringSchedule => ({
  id: 'jio', frequency: 'monthly', dayOfMonth: 27, startDate: '2026-01-27', nextDueDate: iso(4), autoConfirm: false, active: true,
  transactionTemplate: { type: 'expense', amount: 1179, currency: 'INR', description: 'Jio Fiber Hyd', category: 'utilities', accountId: 'card' },
  ...p,
} as RecurringSchedule);
function ctxFor(transactions: Transaction[], over: Partial<Ctx> = {}): Ctx {
  const summary = buildSafeSummary(transactions, [], [], [], [], profile, { INR: 1 }, accounts);
  return { summary, transactions, budgets: [], goals: [], debts: [], assets: [], accounts, recurring: [jio()], profile,
    rates: { INR: 1 }, baseCurrency: 'INR', ...over };
}
const ask = (id: string, entities: Record<string, unknown>): IntentResult =>
  ({ id: id as IntentResult['id'], bucket: id.split('.')[0] as IntentResult['bucket'], confidence: 0.9, entities: { text: '', ...entities } as IntentResult['entities'] });
function model(classified: Record<string, unknown>) {
  const seen: { phrase: number; payload?: Record<string, unknown> } = { phrase: 0 };
  const call: ModelCall = async ({ op, user }) => {
    if (op === 'classify') return JSON.stringify(classified);
    seen.phrase += 1;
    seen.payload = JSON.parse(String(user));
    return 'Rent was ₹17,000 this month.';
  };
  return { backend: new LlmBackend(call), seen };
}

describe('the day a bill was paid (v10.144.0)', () => {
  it('PIP-LRN-001 · "on Saturday - 21st Nov": the card carries that day, and says so', async () => {
    const paidOn = iso(-2);
    const r = resolve(ask('capture.expense', { text: `paid my jio fiber bill on ${wd(paidOn).toLowerCase()} - ${dm(paidOn)}`, merchant: 'jio fiber', date: `${wd(paidOn)} - ${dm(paidOn)}` }), ctxFor([]));
    expect(r.action).toEqual({ kind: 'bill_paid', scheduleId: 'jio', name: 'Jio Fiber Hyd', amount: 1179, dueDate: iso(4), paidOn });
    // With no date entity, the day is read from the words.
    const fromText = resolve(ask('capture.expense', { text: `paid my jio fiber bill on ${dm(paidOn).toLowerCase()}` }), ctxFor([]));
    expect(fromText.action).toMatchObject({ kind: 'bill_paid', paidOn });
    const { backend } = model({ id: 'capture.expense', confidence: 0.9, entities: { merchant: 'jio fiber', date: dm(paidOn) } });
    const turn = await runAssistant(`Paid my jio fiber bill on ${dm(paidOn)}`, ctxFor([]), backend, 0);
    expect(turn.reply).toBe(`Got it: Jio Fiber Hyd, ₹1,179, paid on ${dm(paidOn)} (it was due ${dm(iso(4))}). Check it below and tap Confirm. Nothing is recorded until you do.`);
  });

  it('PIP-LRN-002 · already recorded on another day: that entry, with its date changed (a month-old one is left alone)', () => {
    const recorded = txn({ description: 'Jio Fiber Hyd', amount: 1179, category: 'utilities', date: iso(0), recurringScheduleId: 'jio' });
    const r = resolve(ask('capture.expense', { text: 'paid the jio fiber bill on the 21st', merchant: 'jio fiber', date: dm(iso(-2)) }), ctxFor([recorded]));
    expect(r.action).toEqual({ kind: 'entry', mode: 'edit', candidates: [recorded.id], changes: { date: iso(-2) } });
    const sameDay = resolve(ask('capture.expense', { text: 'paid the jio fiber bill today', merchant: 'jio fiber' }), ctxFor([recorded]));
    expect(sameDay.outcome).toBe('needs_detail');
  });

  it('PIP-LRN-003 · "The payment was done on 21st Nov, not today": the entry just recorded, to that day', () => {
    const justNow = txn({ description: 'Jio Fiber Hyd', amount: 1179, category: 'utilities', recurringScheduleId: 'jio', created_at: new Date().toISOString() });
    const older = txn({ description: 'Milk', amount: 60, date: iso(-1) });
    const r = resolve(ask('act.entry', { text: `the payment was done on ${dm(iso(-2))}, not today`, entryAction: 'edit', newDate: dm(iso(-2)),
      earlier: 'Paid my jio fiber bill on Saturday' }), ctxFor([older, justNow]));
    expect(r.action).toEqual({ kind: 'entry', mode: 'edit', candidates: [justNow.id], changes: { date: iso(-2) } });
    // Nothing recorded in the last day and nothing named: Pip asks which, never guesses an old entry.
    const stale = resolve(ask('act.entry', { text: 'it was on the 3rd', newDate: 'the 3rd' }), ctxFor([older]));
    expect(stale.outcome).toBe('needs_detail');
  });

  it('PIP-LRN-004 · entryDay reads a day named twice', () => {
    const now = new Date(2026, 10, 23, 9);
    expect(entryDay('Saturday - 21st Nov', now)).toBe('2026-11-21');
    expect(entryDay('21st Nov, Saturday', now)).toBe('2026-11-21');
  });
});

describe('the entries themselves (v10.144.0)', () => {
  it('PIP-LRN-005 · which questions want entries, not a total', () => {
    for (const q of ['Show the most recent transaction that you recorded', 'Current month transaction.', 'where did I spend on utilities and when?',
      'What about the Jio bill I paid recently, where is that recorded?', 'What was the rent paid and which account?']) {
      expect(wantsEntryList(q), q).toBe(true);
    }
    for (const q of ['how much did I spend on dining this month?', 'why is spending up?', 'show my spending breakdown by category', 'which budgets are at risk?']) {
      expect(wantsEntryList(q), q).toBe(false);
    }
  });

  it('PIP-LRN-006 · "where did I spend on utilities and when?": each entry with its day and account, and the total; no model', async () => {
    const rows = [
      txn({ description: 'Jio Fiber Hyd', amount: 1179, category: 'utilities', date: iso(0) }),
      txn({ description: 'Water', amount: 143, category: 'utilities', date: iso(-9), accountId: 'bank' }),
      txn({ description: 'Rent', amount: 17000, category: 'rent', date: iso(-3), accountId: 'bank' }),
    ];
    const { backend, seen } = model({ id: 'interpret.lookup', confidence: 0.9, entities: { category: 'utilities' } });
    const turn = await runAssistant('where did I spend on utilities and when?', ctxFor(rows), backend, 0);
    expect(seen.phrase).toBe(0);
    expect(turn.reply).toBe([
      'Here are your 2 Utilities entries in the last 60 days, newest first:',
      `• ${dm(iso(0))} · Jio Fiber Hyd · ₹1,179 · ICICI Sapphiro`,
      `• ${dm(iso(-9))} · Water · ₹143 · ICICI`,
      'Together: ₹1,322.',
    ].join('\n'));
  });

  it('PIP-LRN-007 · "show the most recent transaction you recorded": by when it was added; "current month": this month\'s', async () => {
    const added = txn({ description: 'Jio Fiber Hyd', amount: 1179, date: iso(-2), created_at: new Date().toISOString() });
    const old = txn({ description: 'Groceries', amount: 900, date: iso(0) });
    const recent = await runAssistant('Show the most recent transaction that you recorded', ctxFor([old, added]),
      model({ id: 'interpret.lookup', confidence: 0.9, entities: {} }).backend, 0);
    expect(recent.reply.split('\n').slice(0, 2)).toEqual(['Here are the 2 entries recorded most recently, newest first:', `• ${dm(iso(-2))} · Jio Fiber Hyd · ₹1,179 · ICICI Sapphiro`]);
    const none = await runAssistant('Show my transactions from yesterday', ctxFor([old]),
      model({ id: 'interpret.lookup', confidence: 0.9, entities: { period: 'yesterday' } }).backend, 0);
    expect(none.reply).toBe(`There are no entries on ${dm(iso(-1))}.`);
    const month = await runAssistant('Current month transaction.', ctxFor([old, added, txn({ description: 'Old', date: iso(-70) })]),
      model({ id: 'interpret.lookup', confidence: 0.9, entities: {} }).backend, 0);
    expect(month.reply).not.toMatch(/Old/);
    expect(month.reply).toMatch(/entries this month, newest first:|entry this month:/);
  });
});

describe('saying it again, and the statement (v10.144.0)', () => {
  it('PIP-LRN-008 · "your statements were confusing, rephrase" is answered simpler; a fresh question is not', async () => {
    const rows = [txn({ description: 'Rent', amount: 17000, category: 'rent', date: iso(-3) })];
    const earlier = [{ question: 'why does it say 5709 below usual 17000?', reply: 'Rent was ₹5,709 below your usual at ₹17,000.' }];
    const again = model({ id: 'interpret.diagnostic', confidence: 0.9, entities: {} });
    await runAssistant('Your statements were confusing. It is best that you rephrase.', ctxFor(rows), again.backend, 0, undefined, [], earlier);
    expect(again.seen.payload?.answer_style).toBe('simpler');
    const fresh = model({ id: 'interpret.diagnostic', confidence: 0.9, entities: {} });
    await runAssistant('why is spending up?', ctxFor(rows), fresh.backend, 0, undefined, [], earlier);
    expect(fresh.seen.payload?.answer_style).toBeUndefined();
  });

  it('PIP-LRN-009 · "Can I upload my bank statement?" says what a statement can and cannot do today', async () => {
    const { backend } = model({ id: 'unsupported', confidence: 0.9, entities: {} });
    const turn = await runAssistant('Can I upload my bank statement for you to record all transactions?', ctxFor([]), backend, 0);
    expect(turn.reply).toMatch(/^I can't read a bank statement file yet, so uploading one won't record anything\./);
  });
});

describe('payRecurringNow on a stated day (v10.144.0)', () => {
  const g = globalThis as unknown as { localStorage?: unknown };
  class MemStorage { private m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, String(v)); } removeItem(k: string) { this.m.delete(k); } clear() { this.m.clear(); } get length() { return this.m.size; } key(i: number) { return [...this.m.keys()][i] ?? null; } }
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-23T06:00:00Z'));
    g.localStorage = new MemStorage();
    useStore.setState({ ...useStore.getInitialState(), adapter: new LocalStorageAdapter(), currentHouseholdId: crypto.randomUUID(),
      cloudEnabled: false, transactions: [], recurringSchedules: [],
      accounts: [{ id: 'card', kind: 'credit_card', name: 'ICICI Sapphiro', currency: 'INR', openingBalance: 0 }] as never });
  });
  afterEach(() => { vi.useRealTimers(); delete g.localStorage; });

  it('PIP-LRN-010 · recorded on the day they paid; a future day falls back to today', async () => {
    const s = await useStore.getState().upsertRecurring(jio({ nextDueDate: '2026-11-27' }));
    expect(await useStore.getState().payRecurringNow(s.id, '2026-11-27', '2026-11-21')).toMatchObject({ date: '2026-11-21' });
    const t = await useStore.getState().upsertRecurring(jio({ id: 'other', nextDueDate: '2026-11-27' }));
    expect(await useStore.getState().payRecurringNow(t.id, '2026-11-27', '2026-11-30')).toMatchObject({ date: '2026-11-23' });
  });
});
