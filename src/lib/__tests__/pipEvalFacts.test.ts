// v10.144.1 (owner, 23 Nov 2026) — Pip's eval, FACTS check (lib/pipEval). The question bank's ideal classification
// goes through Pip's real logic with no model: the right outcome, card, app-written reply and facts, for every
// non-GAP case, on the five eval households. A failure here is a Pip regression (or a bank case to correct).
// GAP cases run too but are not asserted: their expectations are loose until the skill is built, when the case
// gets a full expectation and its GAP note is removed.
import 'fake-indexeddb/auto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../supabase', () => ({ isCloudEnabled: () => false, supabase: null }));
const { EVAL_CASES, SKILL_LABELS } = await import('../pipEval/questions');
const { factsCheck, scorecard, understandingCheck, understandingItems, sameEntity, rubricProblems } = await import('../pipEval/score');
type ModelCall = import('../askVyactLlm').ModelCall;
type CaseResult = import('../pipEval/score').CaseResult;
type Skill = import('../pipEval/questions').Skill;

const results: CaseResult[] = [];

describe('Pip eval — facts (v10.144.1)', () => {
  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-23T06:30:00Z'));
    for (const k of EVAL_CASES) results.push(await factsCheck(k));
  });
  afterAll(() => { vi.useRealTimers(); });

  const skills = Object.keys(SKILL_LABELS) as Skill[];
  it.each(skills)('PIP-EVAL-FACTS · %s: every non-gap case gives the expected outcome, card, reply and facts', skill => {
    const failing = results.filter(r => r.skill === skill && !r.gap && !r.pass).map(r => `${r.id} "${r.wording}": ${r.problems.join('; ')}`);
    expect(failing).toEqual([]);
  });

  it('PIP-EVAL-SCORE · a perfect reader scores 100% on every wording (the bank agrees with itself)', async () => {
    const failing: string[] = [];
    for (const { k, wording } of understandingItems()) {
      const call: ModelCall = async () => JSON.stringify({ id: k.ideal.id, entities: k.ideal.entities ?? {}, confidence: 0.9 });
      const r = await understandingCheck(k, wording, call);
      if (!r.pass) failing.push(`${k.id} "${wording}": ${r.problems.join('; ')}`);
    }
    expect(failing).toEqual([]);
    expect(understandingItems().length).toBeGreaterThan(450);
  });

  it('PIP-EVAL-SCORE · details are compared by meaning, not by form', () => {
    expect(sameEntity('amount', 145000, '1,45,000')).toBe(true);
    expect(sameEntity('amount', 450, 4500)).toBe(false);
    expect(sameEntity('category', 'food_dining', 'dining')).toBe(true);
    expect(sameEntity('category', 'groceries', 'shopping')).toBe(false);
    expect(sameEntity('newDate', 'the 1st', '1st')).toBe(true);
    expect(sameEntity('merchant', 'DMart', 'dmart')).toBe(true);
    expect(sameEntity('amount', undefined, undefined)).toBe(true);
  });

  it('PIP-EVAL-SCORE · the answer rules', () => {
    expect(rubricProblems('You can afford it! Buy now.', ['has_figure'])).toEqual(['uses an exclamation mark', 'gives no figure']);
    expect(rubricProblems('Yes: ₹60,000 fits, based on your last 6 months.', ['assumptions', 'has_figure'])).toEqual([]);
    expect(rubricProblems('Yes, ₹60,000 fits.', ['assumptions'])).toEqual(['does not say what it assumes']);
    expect(rubricProblems('You spent ₹1,330. You should try the avalanche method.', ['no_strategy'])).toEqual(['adds advice nobody asked for']);
    expect(rubricProblems('Put ₹5,000 into your emergency fund first.', ['no_product'])).toEqual([]);
    expect(rubricProblems('Invest in the Nifty index fund.', ['no_product'])).toEqual(['names a product to buy']);
    expect(rubricProblems('Twelve days is not enough history to say.', ['thin_history'])).toEqual([]);
    expect(rubricProblems('A. B. C. D.', ['simpler'])).toEqual(['not simpler (4 sentences)']);
  });

  it('PIP-EVAL-FACTS · the bank covers every skill, and every gap says what is missing', () => {
    const card = scorecard('facts', results);
    expect(card.map(s => s.skill).sort()).toEqual([...skills].sort());
    expect(EVAL_CASES.filter(k => k.gap !== undefined && !k.gap.trim())).toEqual([]);
    expect(new Set(EVAL_CASES.map(k => k.id)).size).toBe(EVAL_CASES.length);
  });
});
