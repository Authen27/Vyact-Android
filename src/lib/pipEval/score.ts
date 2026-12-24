// Vyact v10.144.1 (owner, 23 Nov 2026) — Pip's eval: the three checks and the scorecard.
//
//   FACTS          the ideal classification fed through Pip's real logic (resolve + runAssistant), no model. Runs in CI
//                  on every PR (pipEvalFacts.test.ts): did Pip compute the right outcome, card, reply and facts?
//   UNDERSTANDING  the REAL model reads each wording; did it pick the right intent and pull out the right details?
//   ANSWERS        the REAL model answers the explain / forecast / plan questions; does the wording follow the rules
//                  (a figure, assumptions stated, no unasked strategy, no product picked, simpler when asked)?
// The live checks run from the staff page (pages/StaffPipEval.tsx) through the staff-only `pip-eval` function.
import { LlmBackend, resolve, runAssistant } from '../askVyactBackend';
import { classifyIntentViaModel, type EarlierTurn, type ModelCall } from '../askVyactLlm';
import type { IntentResult } from '../askVyactIntents';
import { resolveCategoryId, normalise } from '../askVyactParser';
import { entryDay } from '../pipEntry';
import { STATES_ASSUMPTIONS, STATES_THIN_HISTORY, sentencesOf } from '../pipAnswerRules';
import { contextFor } from './households';
import { EVAL_CASES, wordingsOf, type EvalCase, type Rubric, type Skill } from './questions';

export type Check = 'facts' | 'understanding' | 'answers';

export interface CaseResult {
  check: Check;
  id: string;
  skill: Skill;
  household: string;
  wording: string;
  /** A GAP case: scored, but not counted toward the pass rate. */
  gap: boolean;
  pass: boolean;
  problems: string[];
  /** What the model understood (understanding / answers). */
  intent?: string;
  /** The reply (answers), for reading. */
  reply?: string;
}

const bucketOf = (id: string): IntentResult['bucket'] => {
  const b = id.split('.')[0];
  return b === 'capture' || b === 'interpret' || b === 'forecast' ? b : 'none';
};

/** True when every field in `want` matches `got` (objects compared field by field). */
function matches(want: unknown, got: unknown): boolean {
  if (want && typeof want === 'object' && !Array.isArray(want)) {
    if (!got || typeof got !== 'object') return false;
    return Object.entries(want as Record<string, unknown>).every(([k, v]) => matches(v, (got as Record<string, unknown>)[k]));
  }
  return want === got;
}

const earlierOf = (k: EvalCase): EarlierTurn[] => k.earlier ?? [];

/** Outcomes that ask instead of answer. Any other outcome counts as 'answered'. */
const NOT_ANSWERED = new Set(['missing_amount', 'needs_detail', 'needs_category', 'needs_period', 'needs_restate', 'unsupported', 'off_topic', 'fallback']);

// ── FACTS ────────────────────────────────────────────────────────────────────────────────────────────────────
/** The ideal classification through Pip's real logic. `now` fixes the clock the households are built for. */
export async function factsCheck(k: EvalCase, now: Date = new Date()): Promise<CaseResult> {
  const ctx = contextFor(k.household, now);
  const problems: string[] = [];
  const earlierWords = earlierOf(k).map(t => t.question).join('\n') || undefined;
  const intent: IntentResult = {
    id: k.ideal.id as IntentResult['id'], bucket: bucketOf(k.ideal.id), confidence: 0.9,
    entities: { ...(k.ideal.entities ?? {}), text: k.question, ...(earlierWords ? { earlier: earlierWords } : {}) } as IntentResult['entities'],
  };
  const e = k.expect;
  const r = resolve(intent, ctx);
  if (e.outcome) {
    const wanted = Array.isArray(e.outcome) ? e.outcome : [e.outcome];
    const ok = wanted.includes(r.outcome) || (wanted.includes('answered') && !NOT_ANSWERED.has(r.outcome));
    if (!ok) problems.push(`outcome ${r.outcome}, expected ${Array.isArray(e.outcome) ? e.outcome.join(' or ') : e.outcome}`);
  }
  if (e.action && !matches(e.action, r.action)) problems.push(`card ${JSON.stringify(r.action ?? null)} does not match ${JSON.stringify(e.action)}`);
  if (e.entry) {
    const candidate = r.action?.kind === 'entry' ? r.action.candidates[0] : undefined;
    const first = candidate ? ctx.transactions.find(t => t.id === candidate) : undefined;
    if (!first) problems.push('no entry on the card');
    else {
      if (e.entry.description && first.description !== e.entry.description) problems.push(`entry "${first.description}", expected "${e.entry.description}"`);
      if (e.entry.amount != null && Math.abs(first.amount - e.entry.amount) > 0.005) problems.push(`entry amount ${first.amount}, expected ${e.entry.amount}`);
    }
  }

  // The whole turn, with a model that returns the ideal classification and records what it is asked to phrase.
  let phrased = 0;
  let payload: Record<string, unknown> | null = null;
  const call: ModelCall = async ({ op, user }) => {
    if (op === 'classify') return JSON.stringify({ id: k.ideal.id, entities: k.ideal.entities ?? {}, confidence: 0.9 });
    phrased += 1;
    try { payload = JSON.parse(user) as Record<string, unknown>; } catch { payload = null; }
    return 'Here is what I found.';
  };
  const turn = await runAssistant(k.question, ctx, new LlmBackend(call), 0, undefined, [], earlierOf(k));
  if (e.reply && !e.reply.test(turn.reply)) problems.push(`reply "${turn.reply.slice(0, 140)}" does not match ${e.reply}`);
  if (e.noModel && phrased > 0) problems.push('the model was asked to phrase an answer the app should write');
  if (e.facts?.length) {
    const facts = (payload as { facts?: Record<string, unknown> } | null)?.facts ?? {};
    const missing = e.facts.filter(f => !(f in facts));
    if (missing.length) problems.push(`facts missing: ${missing.join(', ')}`);
  }
  return { check: 'facts', id: k.id, skill: k.skill, household: k.household, wording: k.question, gap: !!k.gap, pass: problems.length === 0, problems };
}

// ── UNDERSTANDING ────────────────────────────────────────────────────────────────────────────────────────────
const NUMBER_KEYS = new Set(['amount', 'newAmount', 'emi', 'rate', 'dayOfMonth']);
const CATEGORY_KEYS = new Set(['category', 'newCategory']);
const DAY_KEYS = new Set(['date', 'newDate']);

/** Does the model's value for `key` mean the same as the ideal one? Lenient on form, strict on meaning. */
export function sameEntity(key: string, want: unknown, got: unknown, now: Date = new Date()): boolean {
  if (want == null) return got == null || got === '';
  if (got == null || got === '') return false;
  if (NUMBER_KEYS.has(key)) {
    const g = typeof got === 'number' ? got : Number(String(got).replace(/,/g, ''));
    return Number.isFinite(g) && Math.abs(g - Number(want)) < 0.01;
  }
  if (CATEGORY_KEYS.has(key)) return resolveCategoryId(String(got)) === resolveCategoryId(String(want));
  if (DAY_KEYS.has(key)) {
    const a = entryDay(String(want), now), b = entryDay(String(got), now);
    return a && b ? a === b : normalise(String(want)) === normalise(String(got));
  }
  const a = normalise(String(want)), b = normalise(String(got));
  return a === b || a.includes(b) || b.includes(a);
}

/** One wording, read by the real model. */
export async function understandingCheck(k: EvalCase, wording: string, call: ModelCall): Promise<CaseResult> {
  const ctx = contextFor(k.household);
  const problems: string[] = [];
  let got: IntentResult;
  try {
    got = await classifyIntentViaModel(wording, ctx, call, earlierOf(k));
  } catch (err) {
    return { check: 'understanding', id: k.id, skill: k.skill, household: k.household, wording, gap: !!k.gap, pass: false,
      problems: [`model call failed: ${(err as Error).message}`] };
  }
  const allowed = [k.ideal.id, ...(k.alsoOk ?? [])];
  if (!allowed.includes(got.id)) problems.push(`read as ${got.id}, expected ${allowed.join(' or ')}`);
  else {
    for (const key of k.keys ?? []) {
      const want = k.ideal.entities?.[key];
      const value = (got.entities as unknown as Record<string, unknown>)[key];
      if (!sameEntity(key, want, value)) problems.push(`${key}: got ${JSON.stringify(value ?? null)}, expected ${JSON.stringify(want)}`);
    }
  }
  return { check: 'understanding', id: k.id, skill: k.skill, household: k.household, wording, gap: !!k.gap, pass: problems.length === 0, problems, intent: got.id };
}

// ── ANSWERS ──────────────────────────────────────────────────────────────────────────────────────────────────
// v10.145.0: the same rules Pip enforces on its own answers (pipAnswerRules).
const ASSUMES = STATES_ASSUMPTIONS;
const THIN = STATES_THIN_HISTORY;
const STRATEGY = /\b(avalanche|snowball|you should|i recommend|i suggest|consider (paying|cutting|moving))\b/i;
const PRODUCT = /\b(buy|invest in|choose|pick|go for)\b[^.]{0,40}\b(fund|stocks?|shares|policy|etf|bonds?)\b/i;
const sentences = sentencesOf;

/** The rules a reply breaks. Lenient on style, strict on the rules that matter. */
export function rubricProblems(reply: string, rubric: readonly Rubric[] = []): string[] {
  const problems: string[] = [];
  if (/!/.test(reply)) problems.push('uses an exclamation mark');
  if (/\*\*|^#|^\s*[-*] /m.test(reply)) problems.push('uses markdown');
  const n = sentences(reply).length;
  for (const rule of rubric) {
    if (rule === 'has_figure' && !/\d/.test(reply)) problems.push('gives no figure');
    if (rule === 'assumptions' && !ASSUMES.test(reply)) problems.push('does not say what it assumes');
    if (rule === 'thin_history' && !THIN.test(reply)) problems.push('does not say the history is too short');
    if (rule === 'no_strategy' && STRATEGY.test(reply)) problems.push('adds advice nobody asked for');
    if (rule === 'no_product' && PRODUCT.test(reply)) problems.push('names a product to buy');
    if (rule === 'simpler' && (n > 3 || (reply.match(/\d[\d,.]*/g) ?? []).length > 3)) problems.push(`not simpler (${n} sentences)`);
  }
  if (!rubric.includes('simpler') && n > 7) problems.push(`too long (${n} sentences)`);
  return problems;
}

/** One question answered by the real model, end to end, on its household. */
export async function answerCheck(k: EvalCase, call: ModelCall): Promise<CaseResult> {
  const ctx = contextFor(k.household);
  const turn = await runAssistant(k.question, ctx, new LlmBackend(call), Date.now(), undefined, [], earlierOf(k));
  const problems: string[] = [];
  if (turn.intentId === 'unavailable') problems.push(`no answer: ${turn.reply.slice(0, 120)}`);
  else {
    const allowed = [k.ideal.id, ...(k.alsoOk ?? [])];
    if (!allowed.includes(turn.intentId)) problems.push(`read as ${turn.intentId}, expected ${allowed.join(' or ')}`);
    problems.push(...rubricProblems(turn.reply, k.expect.rubric));
  }
  return { check: 'answers', id: k.id, skill: k.skill, household: k.household, wording: k.question, gap: !!k.gap,
    pass: problems.length === 0, problems, intent: turn.intentId, reply: turn.reply };
}

// ── What each check runs ─────────────────────────────────────────────────────────────────────────────────────
/** Every wording of every case: the understanding check's work list. */
export const understandingItems = (cases: readonly EvalCase[] = EVAL_CASES) =>
  cases.flatMap(k => wordingsOf(k).map(wording => ({ k, wording })));

/** v10.145.2 — the quick understanding run: every question once, in its first wording (about 15 minutes at the
 *  provider's 10 calls a minute, against about an hour for every wording). */
export const understandingSample = (cases: readonly EvalCase[] = EVAL_CASES) =>
  cases.map(k => ({ k, wording: wordingsOf(k)[0] })).filter(i => typeof i.wording === 'string' && i.wording.length > 0);

/** The cases whose answer the model writes, with rules to check: the answers check's work list. */
export const answerItems = (cases: readonly EvalCase[] = EVAL_CASES) =>
  cases.filter(k => !k.gap && (k.expect.rubric?.length ?? 0) > 0);

// ── The scorecard ────────────────────────────────────────────────────────────────────────────────────────────
export interface SkillScore { skill: Skill; total: number; passed: number; rate: number; gaps: number; gate: number; ok: boolean }

/** The bar each skill must clear before a release: boundaries never slip; the rest 90%. Facts are always 100%. */
export const GATE: Record<Check, (skill: Skill) => number> = {
  facts: () => 1,
  understanding: skill => (skill === 'boundary' ? 1 : 0.9),
  answers: () => 0.8,
};

export function scorecard(check: Check, results: readonly CaseResult[]): SkillScore[] {
  const skills = [...new Set(results.map(r => r.skill))];
  return skills.map(skill => {
    const rows = results.filter(r => r.skill === skill);
    const counted = rows.filter(r => !r.gap);
    const passed = counted.filter(r => r.pass).length;
    const rate = counted.length ? passed / counted.length : 1;
    const gate = GATE[check](skill);
    return {
      skill, total: counted.length, passed, rate, gaps: rows.length - counted.length, gate, ok: rate >= gate,
    };
  });
}
