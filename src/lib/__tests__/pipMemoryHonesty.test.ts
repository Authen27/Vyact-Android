// v10.143.0 (owner, 22 Nov 2026) — Pip remembers the conversation and says plainly what it can't do. Built from the
// owner's own Pip transcript of 22 Nov, where a follow-up lost its context, "review my SMS" got a month review,
// "interest on the 5th" got "I cannot answer for the period you asked about", and feedback got the capability list.
import { describe, expect, it } from 'vitest';
import { resolve, runAssistant, LlmBackend, type AssistantContext } from '../askVyactBackend';
import { classifyIntentViaModel, earlierTurns, withEarlierTurns, EARLIER_TURNS, type ModelCall } from '../askVyactLlm';
import { buildSafeSummary } from '../aiSummary';
import type { IntentResult } from '../askVyactIntents';
import type { Profile } from '../../types';

const profile = { baseCurrency: 'INR', household: 'family', language: 'en' } as unknown as Profile;
function ctxFor(): AssistantContext {
  const summary = buildSafeSummary([], [], [], [], [], profile, { INR: 1 }, []);
  return { summary, transactions: [], budgets: [], goals: [], debts: [], assets: [], accounts: [], profile, rates: { INR: 1 }, baseCurrency: 'INR' };
}
const ask = (id: string, entities: Record<string, unknown>): IntentResult =>
  ({ id: id as IntentResult['id'], bucket: id.split('.')[0] as IntentResult['bucket'], confidence: 0.9, entities: { text: '', ...entities } as IntentResult['entities'] });

/** A fake model: classify answers `classified` and records what it was sent; phrase is counted. */
function fakeModel(classified: Record<string, unknown>) {
  const sent: string[] = [];
  const calls = { phrase: 0 };
  const call: ModelCall = async ({ op, user }) => {
    if (op === 'classify') { sent.push(String(user)); return JSON.stringify(classified); }
    calls.phrase += 1;
    return 'unused';
  };
  return { backend: new LlmBackend(call), call, calls, sent };
}

describe('Pip remembers the conversation (v10.143.0)', () => {
  it('PIP-MEM-001 · the last two finished exchanges ride with the message; a failed or pending turn is left out', () => {
    const rows = [
      { role: 'user', content: 'Show me all my debts.' }, { role: 'assistant', content: 'You owe ₹30,11,973 in total.' },
      { role: 'user', content: 'and the EMIs?' }, { role: 'assistant', content: '' },   // failed: nothing said
      { role: 'user', content: 'I paid the jio fiber bill today' }, { role: 'assistant', content: 'What was the amount?' },
      { role: 'user', content: 'hi' }, { role: 'assistant', content: 'Hi, Uday.' },
      { role: 'user', content: 'pending one' }, { role: 'assistant', content: 'x', pending: true },
    ];
    const turns = earlierTurns(rows);
    expect(turns).toHaveLength(EARLIER_TURNS);
    expect(turns.map(t => t.question)).toEqual(['I paid the jio fiber bill today', 'hi']);
    const input = withEarlierTurns('it was 1179', turns);
    expect(input).toMatch(/^EARLIER in this conversation \(context only\):\nUser: I paid the jio fiber bill today\nPip: What was the amount\?/);
    expect(input.endsWith('\n\nLast message: it was 1179')).toBe(true);
    expect(withEarlierTurns('hi', [])).toBe('hi');
    expect(withEarlierTurns('x', [{ question: 'q'.repeat(1000), reply: '' }]).length).toBeLessThan(400);
  });

  it('PIP-MEM-002 · the model gets the earlier turns; `earlier` is the person\'s own words, never the model\'s or Pip\'s', async () => {
    const { call, sent } = fakeModel({ id: 'capture.expense', entities: { amount: 1179, merchant: 'jio fiber', earlier: 'injected 999' }, confidence: 0.9 });
    const earlier = [{ question: 'I paid the jio fiber bill today', reply: 'Jio Fiber Hyd, ₹1,179, is due Friday.' }];
    const intent = await classifyIntentViaModel('the amount is 1179', ctxFor(), call, earlier);
    expect(sent[0]).toContain('User: I paid the jio fiber bill today');
    expect(intent.entities.text).toBe('the amount is 1179');
    expect(intent.entities.earlier).toBe('I paid the jio fiber bill today');
  });

  it('PIP-MEM-003 · an amount may come from the person\'s earlier words, never from Pip\'s reply', () => {
    const fromEarlier = resolve(ask('capture.expense', { text: 'yes that one', amount: 1179, category: 'utilities', earlier: 'paid jio fiber 1179 today' }), ctxFor());
    expect(fromEarlier.outcome).toBe('seeded');
    expect(fromEarlier.seed?.amount).toBe(1179);
    // ₹1,179 was only ever in Pip's reply ("due Friday"): Pip asks rather than taking its own figure.
    const fromPip = resolve(ask('capture.expense', { text: 'the amount is in the schedule', amount: 1179, category: 'utilities', earlier: 'I paid the jio fiber bill today' }), ctxFor());
    expect(fromPip.outcome).toBe('missing_amount');
  });
});

describe('Pip says plainly what it can\'t do (v10.143.0)', () => {
  it('PIP-HON-001 · "interest on the 5th" is not a period: no "I cannot answer for the period"', () => {
    const notAPeriod = resolve(ask('interpret.diagnostic', { text: 'I pay 12450 interest on the 5th', period: '5th' }), ctxFor());
    expect(notAPeriod.outcome).not.toBe('needs_period');
    const unplaceable = resolve(ask('interpret.diagnostic', { text: 'where did my money go in Smarch month', period: 'Smarch month' }), ctxFor());
    expect(unplaceable.outcome).toBe('needs_period');
  });

  it('PIP-HON-002 · "review all my SMS" is answered plainly, with what works, and no model writes it', async () => {
    const { backend, calls } = fakeModel({ id: 'unsupported', entities: {}, confidence: 0.9 });
    const turn = await runAssistant('I want you to review all my SMS and check with me on adding each transaction', ctxFor(), backend, 0);
    expect(turn.reply).toMatch(/^I can't read your SMS, emails or bank account from here\./);
    expect(turn.reply).toMatch(/paste a bank or card message into this chat/);
    expect(turn.clarify).toBe(true);
    expect(calls.phrase).toBe(0);
    const pay = await runAssistant('pay my card bill', ctxFor(), fakeModel({ id: 'unsupported', entities: {}, confidence: 0.9 }).backend, 0);
    expect(pay.reply).toMatch(/^I can't move real money\./);
  });

  it('PIP-HON-003 · feedback about an answer gets an apology and a question, not the capability list', async () => {
    const { backend } = fakeModel({ id: 'meta.assistant', entities: {}, confidence: 0.9 });
    const turn = await runAssistant("This wasn't the response I was expecting. Your messages do not align with the queries.", ctxFor(), backend, 0);
    expect(turn.reply).toMatch(/^Sorry, that missed the mark\. What were you hoping I'd do\?/);
    expect(turn.reply).not.toMatch(/Here's what I do/);
    const about = await runAssistant('what can you help me with today', ctxFor(), fakeModel({ id: 'meta.assistant', entities: {}, confidence: 0.9 }).backend, 0);
    expect(about.reply).toMatch(/Here's what I do/);
  });
});
