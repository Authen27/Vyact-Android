// v10.145.0 (owner, 23 Nov 2026) — fixes from Pip's first live eval (Downloads/pip-eval-results-2026-11-23.md):
//  · Hinglish and shorthand: "is mahine", "pichle mahine", "kal", "yday"; category words "restaurants", "bahar khana",
//    "utilities", "kirana";
//  · a lookup with no category entity uses the category its words name; the entry list does the same;
//  · a debt or stated balance is the person's own figure: a lakh read ten times too big is recovered, an invented
//    amount is dropped;
//  · a forecast always says what it rests on (and that history is short, when it is); "say it more simply" is at
//    most three sentences.
import 'fake-indexeddb/auto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { IntentResult } from '../askVyactIntents';

vi.mock('../supabase', () => ({ isCloudEnabled: () => false, supabase: null }));
const { resolve, runAssistant, LlmBackend } = await import('../askVyactBackend');
const { normaliseTimeWords, resolvePeriod, parseDateEntity, matchCategory } = await import('../askVyactParser');
const { entryListReply } = await import('../pipEntry');
const { contextFor } = await import('../pipEval/households');
type ModelCall = import('../askVyactLlm').ModelCall;

const ask = (id: string, entities: Record<string, unknown>): IntentResult =>
  ({ id: id as IntentResult['id'], bucket: id.split('.')[0] as IntentResult['bucket'], confidence: 0.9, entities: { text: '', ...entities } as IntentResult['entities'] });
function model(classified: Record<string, unknown>, phrase: string) {
  const call: ModelCall = async ({ op }) => (op === 'classify' ? JSON.stringify(classified) : phrase);
  return new LlmBackend(call);
}

describe('Pip eval fixes (v10.145.0)', () => {
  beforeAll(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-23T06:30:00Z')); });
  afterAll(() => { vi.useRealTimers(); });

  it('PIP-FIX-001 · Hinglish and shorthand time words', () => {
    const now = new Date(2026, 10, 23, 12);
    expect(normaliseTimeWords('is mahine')).toBe('this month');
    expect(normaliseTimeWords('Iss mahine ka')).toBe('this month');
    expect(normaliseTimeWords('pichle mahine')).toBe('last month');
    expect(normaliseTimeWords('is hafte')).toBe('this week');
    expect(resolvePeriod('is mahine', now)?.monthKey).toBe('2026-11');
    expect(resolvePeriod('pichle mahine', now)?.monthKey).toBe('2026-10');
    expect(parseDateEntity('yday', now)).toBe('2026-11-22');
    expect(parseDateEntity('kal', now)).toBe('2026-11-22');
    expect(parseDateEntity('aaj', now)).toBe('2026-11-23');
    expect(normaliseTimeWords('August')).toBe('August');
  });

  it('PIP-FIX-002 · "is mahine kitna kharcha hua?" is answered for this month, not "can\'t do that period"', () => {
    const r = resolve(ask('interpret.lookup', { text: 'is mahine kitna kharcha hua?', period: 'is mahine' }), contextFor('F'));
    expect(r.outcome).toBe('period_total');
    expect(r.facts?.period).toBe('this month');
    const d = resolve(ask('interpret.diagnostic', { text: 'pichle mahine kharcha zyada kyun tha?', period: 'pichle mahine' }), contextFor('F'));
    expect(d.outcome).not.toBe('needs_period');
  });

  it('PIP-FIX-003 · category words: plurals, Hinglish, and the category name itself', () => {
    expect(matchCategory('what have we spent at restaurants')).toBe('food_dining');
    expect(matchCategory('bahar khana pe kitna gaya')).toBe('food_dining');
    expect(matchCategory('utilities entries with dates')).toBe('utilities');
    expect(matchCategory('kirana ka saman')).toBe('groceries');
    expect(matchCategory('movies this month')).toBe('entertainment');
  });

  it('PIP-FIX-004 · a lookup with no category entity uses the one its words name; the entry list too', () => {
    const ctx = contextFor('F');
    const r = resolve(ask('interpret.lookup', { text: 'dining spend this month?', period: 'this month' }), ctx);
    expect(r.outcome).not.toBe('period_total');
    expect(String(r.vars.category ?? r.facts?.category ?? '')).toMatch(/Food|dining/i);
    const list = entryListReply({ text: 'utilities entries with dates' } as IntentResult['entities'], ctx, 'utilities entries with dates');
    expect(list).toMatch(/^Here are your \d+ Utilities entries in the last 60 days, newest first:/);
    // An income word ("paid") is never taken as the category of a lookup.
    const rent = resolve(ask('interpret.lookup', { text: 'how much got paid this month' }), ctx);
    expect(rent.outcome).toBe('period_total');
  });

  it('PIP-FIX-005 · a lakh read ten times too big is the person\'s own figure; an invented amount is dropped', () => {
    const ctx = contextFor('F');
    const od = resolve(ask('capture.debt', {
      text: 'I have an overdraft with Bajaj finance, used about 9 lakhs of the 25 lakhs limit, I pay 12450 interest on the 5th',
      amount: 9_000_000, counterparty: 'Bajaj Finance', emi: 12_450, direction: 'owed_by_me',
    }), ctx);
    expect(od.action).toMatchObject({ kind: 'debt', amount: 900_000 });
    const invented = resolve(ask('capture.debt', { text: 'I owe Ravi some money', amount: 5000, counterparty: 'Ravi' }), ctx);
    expect(invented.outcome).toBe('missing_amount');
    const balance = resolve(ask('act.reconcile', { text: 'I have 26 rupees cash', amount: 260, account: 'Cash' }), ctx);
    expect(balance.action).toMatchObject({ kind: 'reconcile', stated: 26 });
    const madeUp = resolve(ask('act.reconcile', { text: 'update my cash balance', amount: 4000, account: 'Cash' }), ctx);
    expect(madeUp.outcome).toBe('missing_amount');
  });

  it('PIP-FIX-006 · a forecast says what it rests on: short history for a new user, assumptions otherwise', async () => {
    const bare = 'Yes, a phone of that price fits.';
    const thin = await runAssistant('Can I afford a 20k phone?', contextFor('N'),
      model({ id: 'forecast.affordability', confidence: 0.9, entities: { amount: 20000, target: 'phone' } }, bare), 0);
    expect(thin.reply).toBe(`${bare} There's less than a month of history yet, so treat this as a rough guide.`);
    const full = await runAssistant('Can I afford a 60k bike?', contextFor('F'),
      model({ id: 'forecast.affordability', confidence: 0.9, entities: { amount: 60000, target: 'bike' } }, bare), 0);
    expect(full.reply).toMatch(/^Yes, a phone of that price fits\. This is based on \d+ completed months? with spending.*, and assumes your spending stays near your usual ₹[\d,]+ a month\.$/);
    const said = 'Based on your last 6 months, it fits.';
    const kept = await runAssistant('Can I afford a 60k bike?', contextFor('F'),
      model({ id: 'forecast.affordability', confidence: 0.9, entities: { amount: 60000, target: 'bike' } }, said), 0);
    expect(kept.reply).toBe(said);
  });

  it('PIP-FIX-007 · "that was confusing, rephrase" is at most three sentences', async () => {
    const long = 'One. Two. Three. Four. Five.';
    const turn = await runAssistant('Your statements were confusing. It is best that you rephrase.', contextFor('F'),
      model({ id: 'interpret.diagnostic', confidence: 0.9, entities: {} }, long), 0, undefined, [],
      [{ question: 'Why is spending up this month?', reply: 'Spending is up because of travel.' }]);
    expect(turn.reply).toBe('One. Two. Three.');
  });
});
