// v10.144.0 (owner, 23 Nov 2026) — Pip corrects or deletes an entry already recorded (lib/pipEntry):
//  · the entry is found in the app from the person's words (name, amount, day, category, account), never by the model;
//  · each change is checked (a new amount must be in their words); a wrong detail in how they described it is loosened;
//  · "the duplicate" offers the later of two lookalikes; several fits are offered to choose from; "the last entry" works;
//  · a split, a loan payment or a transfer is shown, but changed in its own form;
//  · the reply above the card is written here, with no model call.
import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import type { IntentResult } from '../askVyactIntents';
import type { Account, Profile, Transaction } from '../../types';

vi.mock('../supabase', () => ({ isCloudEnabled: () => false, supabase: null }));
const { resolve, runAssistant, LlmBackend } = await import('../askVyactBackend');
const { entryDay, entryAcknowledgement } = await import('../pipEntry');
const { buildSafeSummary } = await import('../aiSummary');
type Ctx = import('../askVyactBackend').AssistantContext;
type ModelCall = import('../askVyactLlm').ModelCall;

const profile = { baseCurrency: 'INR', household: 'family', language: 'en' } as unknown as Profile;
const iso = (offset: number) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
let seq = 0;
const txn = (p: Partial<Transaction>): Transaction => ({
  id: `t${++seq}`, type: 'expense', amount: 100, currency: 'INR', date: iso(0), description: 'x', category: 'shopping',
  accountId: 'bank', created_at: `2026-11-01T00:00:${String(seq).padStart(2, '0')}Z`, ...p,
} as Transaction);
const accounts = [
  { id: 'bank', name: 'ICICI', kind: 'bank', currency: 'INR', openingBalance: 0 },
  { id: 'hdfc', name: 'HDFC card', kind: 'credit_card', currency: 'INR', openingBalance: 0 },
] as unknown as Account[];
function ctxFor(transactions: Transaction[]): Ctx {
  const summary = buildSafeSummary(transactions, [], [], [], [], profile, { INR: 1 }, accounts);
  return { summary, transactions, budgets: [], goals: [], debts: [], assets: [], accounts, recurring: [], profile, rates: { INR: 1 }, baseCurrency: 'INR' };
}
const ask = (entities: Record<string, unknown>): IntentResult =>
  ({ id: 'act.entry', bucket: 'capture', confidence: 0.9, entities: { text: '', ...entities } as IntentResult['entities'] });
type Entry = { kind: 'entry'; mode: string; candidates: string[]; changes?: Record<string, unknown>; duplicate?: boolean; more?: number };

describe('finding the entry and the change (v10.144.0)', () => {
  it('PIP-ENT-001 · "that 4500 at DMart yesterday was groceries, not shopping": that entry, with the category change', () => {
    const dmart = txn({ description: 'DMart', amount: 4500, date: iso(-1), category: 'shopping' });
    const ctx = ctxFor([txn({ description: 'DMart', amount: 820, date: iso(-6) }), dmart, txn({ description: 'Amazon', amount: 4500, date: iso(-1) })]);
    const r = resolve(ask({ text: 'that 4500 at dmart yesterday was groceries, not shopping', entryAction: 'edit',
      merchant: 'DMart', amount: 4500, date: 'yesterday', category: 'shopping', newCategory: 'groceries' }), ctx);
    expect(r.outcome).toBe('proposed');
    expect(r.action).toEqual({ kind: 'entry', mode: 'edit', candidates: [dmart.id], changes: { category: 'groceries' } });
    expect(entryAcknowledgement(r.action as never, ctx)).toBe(
      `Here's DMart (₹4,500, ${Number(iso(-1).slice(8))} ${new Date(iso(-1)).toLocaleString('en', { month: 'short' })}) with your change. Check it below and tap Save. Nothing changes until you do.`);
  });

  it('PIP-ENT-002 · "I typed 1200 for chai, it was 120": the 1,200 entry, to 120; an amount not in their words is dropped', () => {
    const chai = txn({ description: 'Chai', amount: 1200, date: iso(-2), category: 'food_dining' });
    const ctx = ctxFor([chai, txn({ description: 'Chai', amount: 30, date: iso(-3) })]);
    const r = resolve(ask({ text: 'i typed 1200 for chai, it was 120', merchant: 'chai', amount: 1200, newAmount: 120 }), ctx);
    expect(r.action).toEqual({ kind: 'entry', mode: 'edit', candidates: [chai.id], changes: { amount: 120 } });
    const invented = resolve(ask({ text: 'fix the chai entry', merchant: 'chai', newAmount: '1,500' }), ctx);
    expect((invented.action as Entry).changes).toBeUndefined();
    expect((invented.action as Entry).candidates).toEqual([chai.id, expect.any(String)]);
  });

  it('PIP-ENT-003 · "delete the duplicate Swiggy order": the later of two lookalikes, said as such', () => {
    const first = txn({ description: 'Swiggy', amount: 450, date: iso(-4), created_at: '2026-11-18T10:00:00Z' });
    const again = txn({ description: 'Swiggy', amount: 450, date: iso(-4), created_at: '2026-11-18T10:05:00Z' });
    const ctx = ctxFor([first, txn({ description: 'Swiggy', amount: 610, date: iso(-9) }), again]);
    const r = resolve(ask({ text: 'delete the duplicate swiggy order', entryAction: 'delete', merchant: 'Swiggy' }), ctx);
    expect(r.action).toEqual({ kind: 'entry', mode: 'delete', candidates: [again.id, first.id], duplicate: true });
    expect(entryAcknowledgement(r.action as never, ctx)).toMatch(/^These two look like the same entry: Swiggy \(₹450, .+\)\. I've picked the one added later to delete\. Check it below\. Nothing is deleted until you confirm\.$/);
  });

  it('PIP-ENT-004 · several fits: the latest four to choose from, newest first, with how many more', () => {
    const uber = Array.from({ length: 6 }, (_, i) => txn({ description: `Uber ride ${i}`, amount: 200 + i, date: iso(-i - 1) }));
    const ctx = ctxFor(uber);
    const r = resolve(ask({ text: 'remove the uber entry', merchant: 'uber' }), ctx);
    const a = r.action as Entry;
    expect([a.mode, a.candidates, a.more]).toEqual(['delete', uber.slice(0, 4).map(t => t.id), 2]);
    expect(entryAcknowledgement(r.action as never, ctx)).toMatch(/^I found 6 entries that could be it\. Pick the right one below\. The latest 4 are below/);
  });

  it('PIP-ENT-005 · "delete the last entry" is the one added last; nothing to go on asks; nothing found says so', () => {
    const older = txn({ description: 'Rent', amount: 20000, date: iso(-1), created_at: '2026-11-20T09:00:00Z' });
    const newest = txn({ description: 'Milk', amount: 60, date: iso(-3), created_at: '2026-11-22T21:00:00Z' });
    const ctx = ctxFor([older, newest]);
    expect(resolve(ask({ text: 'delete the last entry I added' }), ctx).action).toMatchObject({ mode: 'delete', candidates: [newest.id] });
    const vague = resolve(ask({ text: 'change an entry' }), ctx);
    expect([vague.outcome, vague.vars.question]).toEqual(['needs_detail', 'Which entry should I change? Tell me the shop or the amount, like "the 450 Swiggy order on Friday".']);
    const missing = resolve(ask({ text: 'delete the zomato order', merchant: 'zomato' }), ctx);
    expect(missing.vars.question).toBe("I couldn't find a zomato entry in the last 90 days. Tell me the shop, the amount or the day it was recorded.");
  });

  it('PIP-ENT-006 · a detail they described wrongly is loosened; the name and the day never are', () => {
    const bb = txn({ description: 'BigBasket', amount: 2300, date: iso(-2), category: 'groceries' });
    const ctx = ctxFor([bb]);
    // The model put the NEW category in `category`: the entry is still found.
    expect(resolve(ask({ text: 'bigbasket should be groceries', merchant: 'bigbasket', category: 'household', newCategory: 'groceries' }), ctx).action)
      .toMatchObject({ candidates: [bb.id] });
    // A different day is a different entry.
    expect(resolve(ask({ text: 'the bigbasket order on the 1st', merchant: 'bigbasket', date: '20 jan' }), ctx).outcome).toBe('needs_detail');
  });

  it('PIP-ENT-007 · a move to another account and a new date, read from the words', () => {
    const amazon = txn({ description: 'Amazon order', amount: 1299, date: iso(-5) });
    const ctx = ctxFor([amazon]);
    const r = resolve(ask({ text: 'move the amazon order to my hdfc card, it was yesterday', merchant: 'amazon', newAccount: 'HDFC card', newDate: 'yesterday' }), ctx);
    expect((r.action as Entry).changes).toEqual({ accountId: 'hdfc', date: iso(-1) });
  });

  it('PIP-ENT-008 · a split, a loan payment or a transfer is offered to open in its own form', () => {
    const split = txn({ description: 'Goa villa', amount: 8000, split: { participants: [] } as never });
    const ctx = ctxFor([split]);
    const r = resolve(ask({ text: 'delete the goa villa entry', merchant: 'goa villa' }), ctx);
    expect(entryAcknowledgement(r.action as never, ctx)).toMatch(/^Goa villa \(₹8,000, .+\) is a split, so it's changed in its own form\. Open it below\.$/);
  });
});

describe('the day an entry was recorded (v10.144.0)', () => {
  const now = new Date(2026, 10, 23, 10); // Mon 23 Nov 2026
  it('PIP-ENT-009 · "the 3rd", "20 Nov", "Nov 30", "Friday", "last friday", "yesterday"; never ahead', () => {
    expect(entryDay('the 3rd', now)).toBe('2026-11-03');
    expect(entryDay('28th', now)).toBe('2026-10-28');   // still ahead this month: last month's
    expect(entryDay('20 Nov', now)).toBe('2026-11-20');
    expect(entryDay('nov 30', now)).toBe('2025-11-30');
    expect(entryDay('Friday', now)).toBe('2026-11-20');
    expect(entryDay('last friday', now)).toBe('2026-11-20');
    expect(entryDay('monday', now)).toBe('2026-11-23');
    expect(entryDay('yesterday', now)).toBe('2026-11-22');
    expect(entryDay('31st', now)).toBe('2026-10-31');
    expect(entryDay('someday', now)).toBeNull();
  });
});

describe('through the assistant (v10.144.0)', () => {
  it('PIP-ENT-010 · act.entry comes back as a card, written with no model call', async () => {
    const dmart = txn({ description: 'DMart', amount: 4500, date: iso(-1) });
    let phrase = 0;
    const call: ModelCall = async ({ op }) => {
      if (op === 'classify') return JSON.stringify({ id: 'act.entry', confidence: 0.9,
        entities: { entryAction: 'edit', merchant: 'DMart', amount: 4500, newCategory: 'groceries' } });
      phrase += 1;
      return 'Sure.';
    };
    const turn = await runAssistant('That 4500 at DMart was groceries, not shopping', ctxFor([dmart]), new LlmBackend(call), 0);
    expect(phrase).toBe(0);
    expect(turn.action).toEqual({ kind: 'entry', mode: 'edit', candidates: [dmart.id], changes: { category: 'groceries' } });
    expect(turn.reply).toMatch(/^Here's DMart \(₹4,500, .+\) with your change\./);
  });
});
