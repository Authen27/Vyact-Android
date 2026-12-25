// v10.152.0 — Pip learning P1: friction signals, one row per turn, NEVER any text.
//
// The owner's rule: what people type to Pip is never stored (only the staff-only transcript keeps text, opt-in). To
// learn where Pip fails for everyone, each turn records CODES: what kind of question it was (intent), how it ended
// (outcome), whether the app or the model wrote the answer, and what went wrong (signals: "this doesn't match",
// "say it simpler", the same question asked again, 👎 with a reason, a card edited before saving or left unsaved).
// Staff read them as friction per 100 turns by intent (admin_pip_friction, /staff/pip-learning).
//
// The codes here MUST match public.pip_signal_codes() in the migration (parity test UXA152-SIG-005).
import { isCloudEnabled, supabase } from './supabase';
import { asksToRephrase, isMismatchComplaint, type AssistantTurn } from './askVyactBackend';
import type { EarlierTurn } from './askVyactLlm';
import type { Transaction } from '../types';

export const PIP_SIGNALS = [
  // the turn
  'mismatch', 'rephrase', 'reask_same_intent', 'clarify', 'unsupported', 'needs_period', 'needs_category',
  'unavailable', 'figures_rejected', 'off_scope', 'limit',
  // the rating
  'thumbs_up', 'thumbs_down', 'down_wrong_numbers', 'down_wrong_question', 'down_wrong_period', 'down_too_long', 'down_other',
  // the card
  'card_saved', 'card_cancelled', 'card_abandoned', 'card_to_form', 'card_edited_amount', 'card_edited_category', 'card_edited_date',
] as const;
export type PipSignal = typeof PIP_SIGNALS[number];

/** Signals that mean the person had to work around Pip. Everything except a thumbs-up and a card saved as proposed. */
export const FRICTION: ReadonlySet<PipSignal> = new Set(PIP_SIGNALS.filter(s => s !== 'thumbs_up' && s !== 'card_saved'));

/** The reasons offered after 👎, in order. */
export const DOWN_REASONS: { code: PipSignal; label: string }[] = [
  { code: 'down_wrong_numbers', label: 'Wrong numbers' },
  { code: 'down_wrong_question', label: "Didn't answer my question" },
  { code: 'down_wrong_period', label: 'Wrong date or period' },
  { code: 'down_too_long', label: 'Too long' },
  { code: 'down_other', label: 'Something else' },
];

/** Intents where asking the same kind of question again means the answer didn't land. */
const ANSWER_INTENTS = /^(interpret|forecast)\./;

/** What went wrong in a turn, from the turn itself and the person's words (the words are read here, never kept). */
export function turnSignals(utterance: string, turn: AssistantTurn, earlier: readonly EarlierTurn[], previousIntent?: string): PipSignal[] {
  const out = new Set<PipSignal>();
  if (earlier.length && isMismatchComplaint(utterance)) out.add('mismatch');
  if (earlier.length && asksToRephrase(utterance)) out.add('rephrase');
  if (previousIntent && previousIntent === turn.intentId && ANSWER_INTENTS.test(turn.intentId)) out.add('reask_same_intent');
  if (turn.intentId === 'unsupported') out.add('unsupported');
  const outcome = turn.resolved?.outcome;
  if (outcome === 'needs_period') out.add('needs_period');
  if (outcome === 'needs_category') out.add('needs_category');
  if (turn.unavailable === 'unverified_figures') out.add('figures_rejected');
  else if (turn.unavailable === 'off_scope') out.add('off_scope');
  else if (turn.unavailable === 'limit') out.add('limit');
  else if (turn.unavailable) out.add('unavailable');
  if (turn.clarify && !turn.unavailable && turn.intentId !== 'unsupported' && !outcome) out.add('clarify');
  return [...out];
}

/** Which details the person changed on a capture card before saving it. */
export function cardEdits(seed: Partial<Transaction>, saved: Partial<Transaction>): PipSignal[] {
  const out: PipSignal[] = [];
  if (seed.amount != null && saved.amount != null && Math.abs(Number(seed.amount) - Number(saved.amount)) > 0.001) out.push('card_edited_amount');
  if ((seed.category ?? '') !== (saved.category ?? '') && saved.category) out.push('card_edited_category');
  if (seed.date && saved.date && seed.date !== saved.date) out.push('card_edited_date');
  return out;
}

const usable = (householdId: string, turnId: string) =>
  isCloudEnabled() && !!supabase && !!householdId && householdId !== 'local' && !!turnId;

export interface TurnRecord {
  householdId: string;
  turnId: string;
  intent: string;
  outcome: string;
  answeredBy: 'model' | 'code';
  signals: PipSignal[];
  latencyMs: number;
}

/** One row per turn. Cloud households only; never blocks or fails the chat. */
export async function recordTurnSignals(r: TurnRecord): Promise<void> {
  if (!usable(r.householdId, r.turnId)) return;
  try {
    await supabase!.rpc('record_pip_turn', {
      p_household_id: r.householdId, p_turn_id: r.turnId.slice(0, 100), p_intent: r.intent.slice(0, 60),
      p_outcome: r.outcome.slice(0, 30), p_answered_by: r.answeredBy, p_signals: r.signals, p_latency_ms: Math.max(0, Math.round(r.latencyMs)),
    });
  } catch { /* fault-ok: signals are a review aid; the conversation is unaffected */ }
}

/** Signals that arrive after the answer: a rating, its reason, what happened to a card. */
export async function addTurnSignals(householdId: string, turnId: string, signals: PipSignal[]): Promise<void> {
  if (!usable(householdId, turnId) || !signals.length) return;
  try {
    await supabase!.rpc('add_pip_turn_signals', { p_turn_id: turnId.slice(0, 100), p_signals: signals });
  } catch { /* fault-ok: signals are a review aid; the conversation is unaffected */ }
}

/** Plain-words names for the signals, for the staff page. */
export const SIGNAL_LABELS: Record<PipSignal, string> = {
  mismatch: "Said it doesn't match", rephrase: 'Asked for simpler words', reask_same_intent: 'Asked the same kind of question again',
  clarify: 'Pip had to ask what they meant', unsupported: "Pip can't do this yet", needs_period: 'Pip needed a period',
  needs_category: 'Pip needed a category', unavailable: 'Pip was unavailable', figures_rejected: 'Answer withheld (figures failed the check)',
  off_scope: 'Off topic', limit: 'Daily limit reached',
  thumbs_up: '👍', thumbs_down: '👎', down_wrong_numbers: '👎 Wrong numbers', down_wrong_question: "👎 Didn't answer the question",
  down_wrong_period: '👎 Wrong date or period', down_too_long: '👎 Too long', down_other: '👎 Something else',
  card_saved: 'Card saved', card_cancelled: 'Card cancelled', card_abandoned: 'Card left unsaved', card_to_form: 'Card opened in the full form',
  card_edited_amount: 'Card amount changed', card_edited_category: 'Card category changed', card_edited_date: 'Card date changed',
};

/** One row of admin_pip_friction: a week and an intent. */
export interface FrictionRow {
  week: string; intent: string; turns: number; friction_turns: number; friction_per_100: number;
  answered_by_code: number; signals: Record<string, number> | null;
}

/** One intent over the whole period: where Pip makes people work hardest comes first. */
export interface FrictionSummary {
  intent: string; turns: number; frictionTurns: number; per100: number; codeShare: number;
  /** The friction signals, most frequent first (thumbs-up and saved cards are left out). */
  top: { code: string; count: number }[];
  /** Friction per 100 turns, oldest week first. */
  trend: { week: string; per100: number }[];
}

/** Totals per intent over every week returned, ordered by friction turns, then turns. */
export function summariseFriction(rows: readonly FrictionRow[]): FrictionSummary[] {
  const by = new Map<string, FrictionRow[]>();
  for (const r of rows) by.set(r.intent, [...(by.get(r.intent) ?? []), r]);
  const out: FrictionSummary[] = [];
  for (const [intent, list] of by) {
    const turns = list.reduce((a, r) => a + Number(r.turns), 0);
    const frictionTurns = list.reduce((a, r) => a + Number(r.friction_turns), 0);
    const code = list.reduce((a, r) => a + Number(r.answered_by_code), 0);
    const counts = new Map<string, number>();
    for (const r of list) for (const [s, c] of Object.entries(r.signals ?? {})) {
      if (FRICTION.has(s as PipSignal)) counts.set(s, (counts.get(s) ?? 0) + Number(c));
    }
    out.push({
      intent, turns, frictionTurns,
      per100: turns ? Math.round((1000 * frictionTurns) / turns) / 10 : 0,
      codeShare: turns ? code / turns : 0,
      top: [...counts].map(([c, n]) => ({ code: c, count: n })).sort((a, b) => b.count - a.count || a.code.localeCompare(b.code)),
      trend: [...list].sort((a, b) => a.week.localeCompare(b.week)).map(r => ({ week: r.week, per100: Number(r.friction_per_100) })),
    });
  }
  return out.sort((a, b) => b.frictionTurns - a.frictionTurns || b.turns - a.turns || a.intent.localeCompare(b.intent));
}
