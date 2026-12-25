// v10.152.0 — Pip learning P1: what each turn records (codes only) and how the staff page totals them.
import { describe, expect, it } from 'vitest';
import type { AssistantTurn } from '../askVyactBackend';
import { cardEdits, FRICTION, PIP_SIGNALS, SIGNAL_LABELS, summariseFriction, turnSignals, type FrictionRow } from '../pipSignals';

const turn = (t: Partial<AssistantTurn>): AssistantTurn => ({ reply: 'ok', bucket: 'interpret', intentId: 'interpret.spend_total', clarify: false, ...t } as AssistantTurn);
const earlier = [{ question: 'how much did we spend on food last month', reply: 'You spent $412 on groceries.' }];

describe('turnSignals: what went wrong in one turn (v10.152.0)', () => {
  it('UXA152-SIG-101 · "that doesn\'t match" counts only as a follow-up', () => {
    expect(turnSignals("that doesn't match my bank", turn({}), earlier)).toContain('mismatch');
    expect(turnSignals("that doesn't match my bank", turn({}), [])).not.toContain('mismatch');
  });

  it('UXA152-SIG-102 · asking for simpler words is a rephrase', () => {
    expect(turnSignals('say it simpler please', turn({}), earlier)).toContain('rephrase');
  });

  it('UXA152-SIG-103 · the same kind of answer asked for again is a re-ask; a capture repeated is not', () => {
    expect(turnSignals('and groceries?', turn({}), earlier, 'interpret.spend_total')).toContain('reask_same_intent');
    expect(turnSignals('coffee 4', turn({ intentId: 'capture.expense', bucket: 'capture' as AssistantTurn['bucket'] }), earlier, 'capture.expense'))
      .not.toContain('reask_same_intent');
  });

  it('UXA152-SIG-104 · outcomes and unavailability map to one code each', () => {
    expect(turnSignals('x', turn({ resolved: { outcome: 'needs_period' } }), [])).toEqual(['needs_period']);
    expect(turnSignals('x', turn({ unavailable: 'unverified_figures' as AssistantTurn['unavailable'] }), [])).toEqual(['figures_rejected']);
    expect(turnSignals('x', turn({ unavailable: 'limit' }), [])).toEqual(['limit']);
    expect(turnSignals('x', turn({ intentId: 'unsupported', clarify: true }), [])).toEqual(['unsupported']);
    expect(turnSignals('x', turn({ clarify: true }), [])).toEqual(['clarify']);
  });

  it('UXA152-SIG-105 · a clean answer records nothing', () => {
    expect(turnSignals('how much did we spend this month', turn({}), [])).toEqual([]);
  });
});

describe('cardEdits: what the person changed on a capture card (v10.152.0)', () => {
  it('UXA152-SIG-106 · amount, category and date changes are each a code; untouched fields are not', () => {
    const seed = { amount: 12.5, category: 'Groceries', date: '2026-12-10' };
    expect(cardEdits(seed, { ...seed })).toEqual([]);
    expect(cardEdits(seed, { amount: 15, category: 'Dining', date: '2026-12-09' }))
      .toEqual(['card_edited_amount', 'card_edited_category', 'card_edited_date']);
  });
});

describe('summariseFriction: the staff page totals (v10.152.0)', () => {
  const rows: FrictionRow[] = [
    { week: '2026-11-30', intent: 'interpret.spend_total', turns: 10, friction_turns: 4, friction_per_100: 40, answered_by_code: 6, signals: { mismatch: 3, thumbs_up: 2, rephrase: 1 } },
    { week: '2026-12-07', intent: 'interpret.spend_total', turns: 10, friction_turns: 1, friction_per_100: 10, answered_by_code: 4, signals: { mismatch: 1, card_saved: 5 } },
    { week: '2026-12-07', intent: 'capture.expense', turns: 30, friction_turns: 2, friction_per_100: 6.7, answered_by_code: 30, signals: { card_edited_amount: 2, card_saved: 28 } },
  ];

  it('UXA152-SIG-107 · totals per intent across weeks, worst first, with a weekly trend', () => {
    const [first, second] = summariseFriction(rows);
    expect(first.intent).toBe('interpret.spend_total');
    expect(first).toMatchObject({ turns: 20, frictionTurns: 5, per100: 25, codeShare: 0.5 });
    expect(first.trend).toEqual([{ week: '2026-11-30', per100: 40 }, { week: '2026-12-07', per100: 10 }]);
    expect(second.intent).toBe('capture.expense');
  });

  it('UXA152-SIG-108 · a thumbs-up and a saved card are never listed as friction', () => {
    const [first, second] = summariseFriction(rows);
    expect(first.top).toEqual([{ code: 'mismatch', count: 4 }, { code: 'rephrase', count: 1 }]);
    expect(second.top).toEqual([{ code: 'card_edited_amount', count: 2 }]);
    expect(FRICTION.has('thumbs_up')).toBe(false);
  });

  it('UXA152-SIG-109 · every code has a plain-words label', () => {
    for (const s of PIP_SIGNALS) expect(SIGNAL_LABELS[s]).toBeTruthy();
  });
});
