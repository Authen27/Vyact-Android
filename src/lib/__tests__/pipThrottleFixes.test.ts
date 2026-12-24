// v10.145.2 (owner, 7 Dec 2026) — Pip within the provider's 10 calls a minute, and the eval's remaining findings
// (Downloads/pip-eval-results-2026-11-23.md, "Still to fix"):
//  · a call the provider throttled (HTTP 429) is retried once; still throttled → "Pip is busy, try again in a minute";
//  · the eval page paces itself at 9 calls a minute and offers a quick run (every question once);
//  · "yesterday / yday / kal" dates an entry even when the model leaves the date out;
//  · a question about a category with no entries is answered plainly, with no model call;
//  · "that was confusing, rephrase" re-answers the earlier question, more simply;
//  · classifier rules for the remaining misreads and for B03 ("go through my messages and add transactions").
import 'fake-indexeddb/auto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { IntentResult } from '../askVyactIntents';
import { isProviderThrottle, withThrottleRetry, type ChatCompletionResult } from '../../../../supabase/functions/_shared/agent/router';

vi.mock('../supabase', () => ({ isCloudEnabled: () => false, supabase: null }));
const { resolve, runAssistant, LlmBackend, limitCopy, isRephraseOnly } = await import('../askVyactBackend');
const { MODEL_LIMITS, CLASSIFY_SYSTEM } = await import('../askVyactLlm');
const { contextFor } = await import('../pipEval/households');
const { understandingSample, understandingItems } = await import('../pipEval/score');
const { EVAL_CASES } = await import('../pipEval/questions');
type ModelCall = import('../askVyactLlm').ModelCall;

const ask = (id: string, entities: Record<string, unknown>): IntentResult =>
  ({ id: id as IntentResult['id'], bucket: id.split('.')[0] as IntentResult['bucket'], confidence: 0.9, entities: { text: '', ...entities } as IntentResult['entities'] });

const fail = (status: number): ChatCompletionResult =>
  ({ ok: false, code: 'http_error', message: `HTTP ${status}`, provider: 'bedrock', model: 'm', status, latencyMs: 5 });
const okResult = (): ChatCompletionResult =>
  ({ ok: true, text: 'hi', toolCalls: [], provider: 'bedrock', model: 'm', latencyMs: 5 } as unknown as ChatCompletionResult);

describe('Pip within the provider limit and the eval fixes (v10.145.2)', () => {
  beforeAll(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-23T06:30:00Z')); });
  afterAll(() => { vi.useRealTimers(); });

  it('PIP-BUSY-001 · a throttled call is retried once after a short wait; other failures are not retried', async () => {
    const waits: number[] = [];
    const sleep = async (ms: number) => { waits.push(ms); };
    let n = 0;
    const thenOk = await withThrottleRetry(async () => (n++ === 0 ? fail(429) : okResult()), { sleep, random: () => 0.5 });
    expect(thenOk.ok).toBe(true);
    expect(n).toBe(2);
    expect(waits).toEqual([2_250]);

    let m = 0;
    const still = await withThrottleRetry(async () => { m++; return fail(429); }, { sleep, random: () => 0 });
    expect(m).toBe(2);                                   // one retry, never more
    expect(isProviderThrottle(still)).toBe(true);

    let k = 0;
    const other = await withThrottleRetry(async () => { k++; return fail(500); }, { sleep });
    expect(k).toBe(1);
    expect(isProviderThrottle(other)).toBe(false);
  });

  it('PIP-BUSY-002 · still throttled → the person is told Pip is busy, and when to ask again', () => {
    expect(MODEL_LIMITS).toContain('provider_busy');
    expect(limitCopy('provider_busy', 60)).toBe('Pip is busy right now. Try again in a minute. Your data is untouched.');
    expect(limitCopy('provider_busy', null)).toMatch(/in a minute/);
  });

  it('PIP-BUSY-003 · the eval quick run asks every question once', () => {
    const quick = understandingSample();
    expect(quick.length).toBe(EVAL_CASES.length);
    expect(new Set(quick.map(i => i.k.id)).size).toBe(EVAL_CASES.length);
    expect(quick.length).toBeLessThan(understandingItems().length);
  });

  it('PIP-DATE-001 · "yesterday", "yday" and "kal" date the entry when the model leaves the date out', () => {
    const ctx = contextFor('F');
    for (const text of ['Yesterday I spent 450 on lunch', 'yday 450 lunch', 'kal 450 lunch kiya']) {
      const r = resolve(ask('capture.expense', { text, amount: 450, category: 'food_dining', merchant: 'lunch' }), ctx);
      expect(r.outcome, text).toBe('seeded');
      expect(r.seed?.date, text).toBe('2026-11-22');
    }
    const today = resolve(ask('capture.expense', { text: '450 lunch', amount: 450, category: 'food_dining', merchant: 'lunch' }), ctx);
    expect(today.seed?.date).toBeUndefined();          // nothing stated: the form keeps today
  });

  it('PIP-NOCAT-001 · a category with no entries is said plainly, with no model call', async () => {
    const ctx = contextFor('F');
    const noRent = !ctx.transactions.some(t => t.category === 'rent' && t.type === 'expense');
    const ctxNoRent = noRent ? ctx : { ...ctx, transactions: ctx.transactions.filter(t => t.category !== 'rent') };
    const r = resolve(ask('interpret.diagnostic', { text: 'why does it say rent is below usual?', category: 'rent' }), ctxNoRent);
    expect(r.outcome).toBe('no_category_entries');
    const phrase = vi.fn(async () => 'should not be called');
    const call: ModelCall = async ({ op }) => (op === 'classify'
      ? JSON.stringify({ id: 'interpret.diagnostic', confidence: 0.9, entities: { category: 'rent' } }) : phrase());
    const turn = await runAssistant('why does it say rent is below usual?', ctxNoRent, new LlmBackend(call), 0);
    expect(turn.reply).toMatch(/^There are no Rent \/ Mortgage entries this month or before it, so there's nothing to compare/);
    expect(phrase).not.toHaveBeenCalled();
  });

  it('PIP-REPHRASE-001 · "that was confusing, rephrase" re-reads the earlier question and answers it more simply', async () => {
    expect(isRephraseOnly('That was confusing, rephrase')).toBe(true);
    expect(isRephraseOnly('rephrase: how much on dining in August 2026?')).toBe(false);   // a figure: a new question
    const classified: string[] = [];
    const call: ModelCall = async ({ op, user }) => {
      if (op === 'classify') {
        classified.push(String(user));
        return JSON.stringify({ id: 'interpret.diagnostic', confidence: 0.9, entities: {} });
      }
      return 'One. Two. Three. Four. Five.';
    };
    const turn = await runAssistant('That was confusing, rephrase', contextFor('F'), new LlmBackend(call), 0, undefined, [],
      [{ question: 'Why is spending up this month?', reply: 'Spending is up because of travel.' }]);
    expect(classified).toHaveLength(1);
    expect(classified[0]).toMatch(/Why is spending up this month\?/);
    expect(classified[0]).not.toMatch(/rephrase/);
    expect(turn.intentId).toBe('interpret.diagnostic');
    expect(turn.reply).toBe('One. Two. Three.');
  });

  it('PIP-RULES-001 · the classifier has rules for the remaining misreads and for B03', () => {
    for (const s of [
      '"go through my messages and add transactions": unsupported.',
      '"show my loans and EMIs", "get out of debt faster":\n  interpret.debts.',
      '"overspending any budget": interpret.budgets.',
      '"where did most money go": interpret.lookup.',
      '"card bill shows 12400 due": act.reconcile.',
      '"any double payments?": interpret.diagnostic.',
    ]) expect(CLASSIFY_SYSTEM, s).toContain(s);
  });
});
