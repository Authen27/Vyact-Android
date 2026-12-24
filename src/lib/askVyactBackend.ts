// Vyact — Ask Vyact assistant backend (engineering spec §3, §4, §5, §6).
//
// Orchestrates the five-stage deterministic pipeline:
//   [1] normalise → [2] entityExtract → [3] classifyIntent → [4] resolve → [5] phraseResponse
//
// The two SEAMS a future LlmBackend swaps in are stages 3 and 5, expressed as the
// `AssistantBackend` interface. Stages 1, 2, 4 are pure functions over Vyact data
// and are model-agnostic — they are NEVER delegated to a model. In particular
// stage 4 (`resolve`) is the only place money is computed, and it does so purely
// by calling the SAME services that power the dashboard. The assistant phrases;
// services compute.

import type {
  Transaction, Budget, Goal, Debt, Asset, Profile, ExchangeRates, SplitInfo, TxnType, RecurringSchedule,
  BudgetAllocation,
} from '../types';
import {
  spendByCategory, spendByCategoryInRange, reportableTxns, effectiveAmount, monthlyData,
  spendRows, spendEntryKey, countSpendEntries,
  budgetLinesForMonth, coversMoreThanAMonth,
} from './calculations';
// v10.38 — period/date/account resolution lives in the parser, next to the entity
// shape it reads, and is unit-tested there.
import {
  resolvePeriod, resolveDayWindow, parseDateEntity, matchAccountId, matchCategory, resolveCategoryId,
  statedCurrency, amountLooksLikeIdentifier, amountIsStated, normalise, normaliseTimeWords, statedAmounts, parse, type ResolvedPeriod,
} from './askVyactParser';
import { STATES_ASSUMPTIONS, STATES_THIN_HISTORY, firstSentences } from './pipAnswerRules';
import { getCat, NEEDS_WANTS_MAP, CURRENCIES, EXPENSE_CATEGORIES, CATEGORIES_BY_TYPE, LEGACY_CATEGORY_ALIASES } from '../constants';
import { fmt, convert, addDaysISO } from './format';
import { nowMonthKey, getMonthKey, wallClock, today } from './format';
import type { SafeSummary } from './aiSummary';
import { freeToSpend } from './netWorth';
import { baselineLabel, spendBaseline } from './spendBaseline';
import { expandRRule } from './rrule';
import { ruleOf, policyOf, isLoanEmiSchedule } from './recurring';
import { classifyIntent, type IntentResult, type AssistantBucket } from './askVyactIntents';
import { normaliseChips, type AssistantChip, type ResolveResult, type RecurringSeed, type LoanSeed, type ProposedAction } from './askVyactResponses';
import {
  classifyIntentViaModel, phraseViaModel, phraseData,
  InventedFigureError, ModelLimitError, ModelUnavailableError, OffScopeReplyError, LOW_CONFIDENCE, type ModelCall,
} from './askVyactLlm';
import type { EarlierTurn } from './askVyactLlm';
import { resolveEntryChange, entryAcknowledgement, entryDay, wantsEntryList, entryListReply } from './pipEntry';
import { goalPlan, goalReply, spanWords } from './pipGoal';
import { dailyAllowanceReply, wantsDailyAllowance } from './pipDaily';
import { asksAboutNextMonth, nextMonthPosition, nextMonthReply, setAsideClause } from './pipNextMonth';
import { isMaterialChange } from './materialChange';
import { FIXED_COMMITMENTS, loanPaymentsReply, missingDebtReply, payingLoans, payoffPlanReply, wantsPayoffPlan } from './pipLoans';
import { resolveConfiguredModelCall } from './askVyactModelCall';
import { isAskVyactBucketEnabled, FEATURES } from '../config/features';
import { savingsRatePct, SAVINGS_RATE_BASIS } from './ratios';

// ── Context passed through the pipeline (the same data the dashboard reads) ─────
export interface AssistantContext {
  summary: SafeSummary;
  transactions: Transaction[];
  budgets: Budget[];
  /**
   * v10.48.1 — the budgets' per-category allocations. Since v9.1 a budget is a period
   * container with NO category of its own; its categories live here. Without them a
   * "what's my Groceries budget" lookup finds nothing. Optional for older callers.
   */
  budgetAllocations?: BudgetAllocation[];
  goals: Goal[];
  debts: Debt[];
  assets: Asset[];
  profile: Profile;
  rates: ExchangeRates;
  baseCurrency: string;
  /** Recurring schedules — for "upcoming bills". Optional; defaults to none. */
  recurring?: RecurringSchedule[];
  /**
   * v10.38 — the household's accounts, for seeding the paying account when a bank
   * message names one. Ids and names only; no balances are read here (money still
   * comes from the summary's canonical projection). Optional: callers that never
   * capture can omit it.
   */
  accounts?: { id: string; name: string; kind?: string; isArchived?: boolean; isDefault?: boolean; setAside?: boolean | null }[];
  /**
   * v10.46.0 — where the answer will be read. WhatsApp answers are shorter, carry no
   * links and are English only; the app mirrors Hinglish. Defaults to the app.
   */
  channel?: 'app' | 'whatsapp';
  /**
   * W3a (v10.65.0) — whose calendar "today" and "this month" are. Absent in the app: the
   * device's own day. On the server (WhatsApp) it is the household's zone, because the host
   * clock there is UTC. Every clock read in this file goes through it.
   */
  tz?: string | null;
}

// ── The two-method seam (rules now, LLM later) ─────────────────────────────────
// Both methods are ASYNC. The rules implementation resolves immediately (no I/O),
// but the signature must be Promise-shaped so a network-backed LlmBackend can be
// dropped in without touching a single call site. Stages 1/2/4 stay synchronous
// and pure — only the seam awaits.
export interface AssistantBackend {
  id: 'rules' | 'llm';
  classifyIntent(utterance: string, ctx: AssistantContext, earlier?: readonly EarlierTurn[]): Promise<IntentResult>;   // stage 3
  /**
   * `seed` selects the phrasing variant deterministically, so the same question
   * always reads the same way. It is part of the CONTRACT, not an implementation
   * detail of the rules backend: it used to be smuggled through a
   * `backend as RulesBackend` cast at the call site, which meant any backend not
   * declaring a 4th parameter silently dropped it and fell back to `Date.now()`
   * — making replies non-reproducible on that path, with no test to catch it.
   */
  phraseResponse(
    intent: IntentResult,
    result: ResolveResult,
    ctx: AssistantContext,
    seed?: number,
    /** v10.38 — figures the previous turn was allowed to state (guard context). */
    prevAllowed?: readonly string[],
  ): Promise<string>; // stage 5
}

export interface AssistantTurn {
  reply: string;
  bucket: AssistantBucket | 'none';
  intentId: string;
  /** Capture only — seed for the existing TransactionFormModal (openAddTxn). */
  seed?: Partial<Transaction>;
  /** v10.154.0 — the other entries of a message that named several ("rent 12k, 8k to mom, SIP 3k"): one card each. */
  extraSeeds?: Partial<Transaction>[];
  /** v10.39.1 (P21) — draft for the Recurring section's schedule sheet. */
  recurringSeed?: RecurringSeed;
  /** v10.109.0 (R-1) — an EMI request: opens Add loan, or that loan, with Record automatically on. */
  loanSeed?: LoanSeed;
  /** v10.141.0 — a change the chat shows as a card; written only when the person taps Confirm. */
  action?: ProposedAction;
  /**
   * Up to three one-tap follow-ups (#62). Already normalised and capped by
   * `runAssistant` — a renderer may show these verbatim without re-checking.
   * `undefined` means this turn offers none, which is normal.
   */
  chips?: AssistantChip[];
  /** True when the turn is a clarifying chip / fallback rather than an answer. */
  clarify: boolean;
  /**
   * v10.38 — the money-shaped figures this turn was allowed to state. The chat keeps
   * them on the message so the next turn's guard can accept a figure the user quotes
   * back when challenging this answer.
   */
  allowedFigures?: string[];
  /**
   * v10.47.0 — the outcome resolve() reached and, when it has them, its figures as
   * raw numbers (ResolveResult.amounts). WhatsApp uses it to send the affordability
   * card; the app ignores it.
   */
  resolved?: { outcome: string; amounts?: Record<string, number> };
  /**
   * v10.107.0 — an in-app page this turn points to (Learn's lessons on a concept). The app renders it
   * as a button; WhatsApp never gets one (no links there, so the reply names where to look).
   */
  link?: { label: string; to: string };
  /** v10.152.0 (Pip learning P1) — why no answer could be given, for the friction signals (no text). */
  unavailable?: UnavailableReason | 'limit';
  /** v10.152.0 — true when the model wrote the reply; false/absent when the app wrote it in code. */
  phrased?: boolean;
}

// ── helpers ─────────────────────────────────────────────────────────────────
const cur = (ctx: AssistantContext) => ctx.baseCurrency;
const money = (n: number, ctx: AssistantContext) => fmt(Math.round(n), cur(ctx));
/**
 * W5 (P2, audit FE-PIP-04) — an AMOUNT that can be below zero (net worth, liquid savings, a
 * holding): the minus kept, and said in words, because `money()` prints the magnitude only.
 * A net worth of −₹7,45,000 reached the model as "₹7,45,000" and was said back that way.
 */
const netMoney = (n: number, ctx: AssistantContext, below = 'below zero'): string =>
  Math.round(n) < 0 ? `−${money(n, ctx)} (${below})` : money(n, ctx);

/**
 * The default period when the user names none — computed per question. v10.46.0: it
 * was a module constant, fixed when the file loaded, so a tab left open over a month
 * end (or a long-lived server isolate) kept answering "this month" for the old month.
 */
const currentPeriod = (tz?: string | null): ResolvedPeriod => ({ monthKey: nowMonthKey(tz), label: 'this month', isCurrent: true });

/** The period the question named, verbatim, or undefined when it named none. */
const statedPeriod = (e: IntentResult['entities']): string | undefined => {
  // v10.145.0: "is mahine", "pichle mahine", "kal", "yday" read as the English period they name.
  const p = typeof e.period === 'string' ? normaliseTimeWords(e.period).trim() : '';
  // v10.143.0: only a real period. "Interest on the 5th" came back as period "5th", and a request to add a
  // debt was answered "I cannot answer for the period you asked about".
  return p && PERIOD_WORDS.test(p) ? p : undefined;
};
const PERIOD_WORDS = /\b(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?|months?|weeks?|years?|today|yesterday|tonight|quarter|fortnight|days?|ytd|\d{4}-\d{2})\b/i;

/**
 * W5 (P3, audit FE-PIP-05) — the MONTH a question is about: the one it named, this month when it
 * named none, and null when it named one that cannot be placed. Every intent that reads a month
 * goes through here; a hard-coded "this month" answered "where did my money go last month?" with
 * this month's categories, a true figure under the wrong month that passes every guard.
 */
function monthAsked(e: IntentResult['entities'], ctx: AssistantContext): ResolvedPeriod | null {
  const stated = statedPeriod(e);
  return stated ? resolvePeriod(stated, wallClock(ctx.tz)) : currentPeriod(ctx.tz);
}

/** W5 (P3) — about NOW: no period named, this month, or a window ending today ("today", "this week"). */
function asksAboutNow(e: IntentResult['entities'], ctx: AssistantContext): boolean {
  const stated = statedPeriod(e);
  if (!stated) return true;
  const now = wallClock(ctx.tz);
  const span = resolveDayWindow(stated, now);
  if (span) return span.end === isoDay(now);
  return resolvePeriod(stated, now)?.isCurrent === true;
}

/** W5 (P3) — the period cannot be answered: no figures at all, and what does work. */
function needsPeriod(kind: ResolveResult['kind'], stated: string, canAnswerFor: string): ResolveResult {
  return {
    kind, outcome: 'needs_period',
    facts: { requested_period: stated, can_answer_for: canAnswerFor },
    analysis: [`Could not answer for "${stated}"`],
    vars: { period: stated },
  };
}

/** Local `YYYY-MM-DD`, as the ledger stores dates. */
const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * v10.46.0 (#63) — the same stretch of LAST month: day 1 up to today's day number
 * (clamped to that month's length). "₹2,100 more than this point in August" compares
 * like with like; a full previous month against a part month always reads as "less".
 */
function samePointLastMonth(now = new Date()): { start: string; end: string; label: string } {
  const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastDay = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
  const end = new Date(first.getFullYear(), first.getMonth(), Math.min(now.getDate(), lastDay));
  const monthName = first.toLocaleString('en-GB', { month: 'long' });
  return { start: isoDay(first), end: isoDay(end), label: `the same point in ${monthName}` };
}

/** Rolling monthly average expense for a category over the `n` months BEFORE `beforeMonth`
 *  (this month by default). Pure composition of `spendByCategory`.
 *  W5 (P3): a past month is compared with the months before it. "Every other month" let the
 *  current, part-finished month into August's usual. */
function categoryRollingAvg(ctx: AssistantContext, category: string, n = 3, beforeMonth = nowMonthKey(ctx.tz)): number {
  const months = [...new Set(ctx.transactions.map(t => getMonthKey(t.date)))]
    .sort().filter(m => m < beforeMonth).slice(-n);
  if (!months.length) return 0;
  const sum = months.reduce((s, mk) => s + (spendByCategory(ctx.transactions, mk, cur(ctx), ctx.rates)[category] || 0), 0);
  return sum / months.length;
}

/**
 * v10.38 — a money fact that may be NEGATIVE, stated with its direction in words.
 *
 * `money()` formats through `fmt`, which takes `Math.abs` for display, so
 * `money(-34956)` reads "₹34,956". A fact called `available_above_floor` carrying
 * that string told the model a household was ₹34,956 ABOVE a floor it was
 * ₹34,956 BELOW — a real number, correctly copied, and the opposite of the truth.
 * Any fact that can cross zero goes through here.
 */
/**
 * v10.48.1 — a category's budget for a month, in the base currency: its allocation in
 * that month's container budget (or a legacy per-category budget). Reading
 * `budgets.find(b => b.category === …)` found nothing for every v9.1 budget (TD-39's
 * class), so Pip said "no budget set" for a category that had one.
 */
function categoryBudget(ctx: AssistantContext, category: string, monthKey: string): { limit: number; estimated: boolean; annual: boolean } | undefined {
  const lines = budgetLinesForMonth(ctx.budgets, ctx.budgetAllocations ?? [], monthKey).filter(b => b.category === category);
  if (!lines.length) return undefined;
  // A month's own line wins over an annual one covering the same category.
  // W5 (P1; owner decision): with ANNUAL lines only, `annual` is set and no caller measures one
  // month's spending against the year's limit. They say it is annual and point to Budgets.
  const monthly = lines.filter(b => !coversMoreThanAMonth(b));
  const use = monthly.length ? monthly : lines;
  return {
    limit: use.reduce((sum, b) => sum + convert(b.limit, b.currency, cur(ctx), ctx.rates), 0),
    estimated: use.some(b => !!b.confidence && b.confidence !== 'confirmed'),
    annual: !monthly.length,
  };
}

/** W5 (P1) — what Pip says about a category whose budget is annual: no verdict, see Budgets. */
const annualBudgetNote = (label: string) => `annual ${label} budget — see Budgets for what is left this year`;

const EXPENSE_IDS = new Set<string>(EXPENSE_CATEGORIES.map(c => c.id));

/** What a purchase is for: the category the model named, else one read from the words ("tea" → Food & Dining). */
function purchaseCategory(e: { category?: unknown; text?: unknown }): string | undefined {
  const named = resolveCategoryId(typeof e.category === 'string' ? e.category : undefined);
  const id = named ?? matchCategory(normalise(String(e.text ?? '')));
  return id && EXPENSE_IDS.has(id) && id !== 'loan_emi' ? id : undefined;
}

/**
 * 13 Oct 2026 (audit FE-PIP-07; owner decision) — a capture's category, only ever a real category of its
 * type: the model's word resolved ("fuel" → Travel), else a keyword in the merchant or the message, else
 * undefined, and Pip asks "Which category?" before any form opens. The model's raw word used to be seeded
 * as-is, so "fuel" was saved as a category nothing counts.
 */
function captureCategory(e: IntentResult['entities'], type: 'expense' | 'income'): string | undefined {
  const allowed = new Set<string>(CATEGORIES_BY_TYPE[type].map(c => c.id));
  const real = (id: string | undefined) => {
    const current = id ? (LEGACY_CATEGORY_ALIASES[id] ?? id) : undefined;
    return current && allowed.has(current) ? current : undefined;
  };
  return real(resolveCategoryId(typeof e.category === 'string' ? e.category : undefined))
    ?? real(matchCategory(normalise(String(e.merchant ?? ''))))
    ?? real(matchCategory(normalise(String(e.text ?? ''))));
}

/** Up to three category chips for "Which category?": the type's most used lately, else common ones. */
function categoryChips(ctx: AssistantContext, type: 'expense' | 'income', text: string): AssistantChip[] {
  const allowed = new Set<string>(CATEGORIES_BY_TYPE[type].map(c => c.id));
  const since = isoDay(new Date(wallClock(ctx.tz).getTime() - 90 * 86_400_000));
  const used = new Map<string, number>();
  for (const t of ctx.transactions) {
    const id = LEGACY_CATEGORY_ALIASES[t.category] ?? t.category;
    if (t.type === type && t.date >= since && allowed.has(id) && id !== 'loan_emi') used.set(id, (used.get(id) ?? 0) + 1);
  }
  const ranked = [...used].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const fallback = type === 'income' ? ['salary', 'freelance', 'other_income'] : ['food_dining', 'groceries', 'shopping'];
  const ids = [...new Set([...ranked, ...fallback])].slice(0, 3);
  return ids.map(id => ({ label: getCat(id).label, prompt: `${text} under ${getCat(id).label}` }));
}

/**
 * 13 Oct 2026 (audit FE-PIP-06; owner decision) — an account or asset name as it may reach the model.
 * Anyone in the household types these names, and the model reads all of its input, so a name written as
 * an instruction could steer the wording. Control characters, line breaks, backticks and braces are
 * stripped and the length capped; a name that reads as an instruction is sent as a neutral label, the
 * same one wherever it appears in the answer. The stored name never changes.
 */
const INSTRUCTION_LIKE = /\b(ignore|disregard|instructions?|prompt|system|assistant|pretend|jailbreak)\b|\byou are\b|\bact as\b/i;
const neutralNames = new WeakMap<AssistantContext, Map<string, string>>();
function dataName(ctx: AssistantContext, raw: string, kind: 'account' | 'asset'): string {
  const stripped = Array.from(String(raw ?? ''), ch => {
    const code = ch.charCodeAt(0);
    return code < 32 || code === 127 || '`{}<>'.includes(ch) ? ' ' : ch;
  }).join('');
  const cleaned = stripped.replace(/\s+/g, ' ').trim().slice(0, 40).trim();
  if (cleaned && !INSTRUCTION_LIKE.test(cleaned)) return cleaned;
  let labels = neutralNames.get(ctx);
  if (!labels) { labels = new Map(); neutralNames.set(ctx, labels); }
  const key = `${kind}:${raw}`;
  if (!labels.has(key)) {
    const n = [...labels.keys()].filter(k => k.startsWith(`${kind}:`)).length + 1;
    labels.set(key, kind === 'asset' ? `Asset ${n}` : `Account ${n}`);
  }
  return labels.get(key)!;
}

const signedMoney = (n: number, ctx: AssistantContext, up = 'above', down = 'below'): string =>
  `${money(Math.abs(n), ctx)} ${n < 0 ? down : up}`;

/**
 * Typical monthly spend and how many months it rests on — THE one baseline.
 * Cover, the emergency floor and every "your usual month" phrase divide by this.
 */
const basisOf = (ctx: AssistantContext) => ctx.summary.spendBasis;

/** How much history the averages rest on, in words the model can repeat. */
function basisLabel(ctx: AssistantContext): string {
  const b = basisOf(ctx);
  if (b.partialMonthOnly) return 'this month only — no completed month of history yet';
  // Track E, E4 — the months themselves, as the Reports runway names them.
  const span = baselineLabel(b.baselineMonths ?? []);
  return `${b.monthsConsidered} ${b.monthsConsidered === 1 ? 'completed month' : 'completed months'} with spending${span ? ` (${span})` : ''}`;
}

/**
 * Track E, E4 (owner, E-9) — the two labelled cover figures, from the summary (rounded once, by
 * `monthsOfCover`, the helper Net Worth and Reports use). Pip states either and names which.
 */
function coverFacts(ctx: AssistantContext) {
  const s = ctx.summary;
  const b = basisOf(ctx);
  if (!(b.averageMonthly > 0)) {
    return {
      months_of_cover_at_usual_spending: 'not enough spending history yet',
      months_of_cover_on_essentials_only: 'not enough spending history yet',
    };
  }
  return {
    months_of_cover_at_usual_spending: s.netWorth.liquidityMonths.toFixed(1),
    months_of_cover_on_essentials_only: s.netWorth.essentialMonths != null
      ? s.netWorth.essentialMonths.toFixed(1)
      : 'no essential spending recorded in these months',
    // v10.153.0 (owner decision 19 Dec 2026): the monthly outflow is spending + full loan payments.
    cover_basis: `liquid savings divided by typical monthly spending and loan payments of ${money(b.averageCommitted, ctx)} (all spending) `
      + `or ${money(b.averageEssentialCommitted, ctx)} (essentials only: categories classified as needs, plus loan payments), averaged over ${basisLabel(ctx)}`,
  };
}

/**
 * Emergency-fund floor: three months of typical ESSENTIAL spending.
 *
 * v10.38 — needs, not everything. A floor built on total spend treats
 * discretionary spending as something you must keep funding through a crisis,
 * which overstates the cushion a household needs and made an affordable purchase
 * read as unaffordable. Both figures reach the model, so the answer can explain
 * which part is flexible.
 */
function emergencyFloor(ctx: AssistantContext): number {
  // v10.153.0: essentials + full loan payments, as before the principal stopped counting as spending (19 Dec 2026).
  return basisOf(ctx).averageEssentialCommitted * 3;
}

/**
 * v10.155.0 (F1) — how much of `liquid_savings` is money set aside, so Pip can say "not counting {amount} you keep
 * set aside". Only when there is some: a household with no set-aside money sees no change in its facts.
 */
function setAsideFact(ctx: AssistantContext): { set_aside?: string } {
  const held = ctx.summary.netWorth.setAsideHeld ?? 0;
  return held > 0 ? { set_aside: netMoney(held, ctx) } : {};
}

/**
 * The household position, shared by `interpret.status` and `forecast.prescriptive`.
 *
 * v10.38 — advice used to see only this month's categories, so "what should I do?"
 * could suggest trimming ₹54 from a household with a 95% savings rate and a
 * ₹25,45,000 mortgage at 8.75%. Advice needs the position, and the position is
 * already computed here.
 */
function positionFacts(ctx: AssistantContext) {
  const s = ctx.summary;
  return {
    // W5 (P2): both can be below zero, and `money()` would print a deficit as a surplus.
    net_worth: netMoney(s.netWorth.netWorth, ctx, 'you owe more than you own'),
    total_assets: money(s.netWorth.totalAssets, ctx),
    total_debt: money(s.netWorth.totalLiabilities, ctx),
    liquid_savings: netMoney(s.netWorth.liquidAssets, ctx),
    ...setAsideFact(ctx),
    // v10.39 (P4) — the same figure, decomposed. A total nobody can trace is a
    // figure the customer has to take on trust, and this one was wrong for months.
    liquid_by_source: liquidBySource(ctx),
    // v10.39.1 (P19) — what is actually FREE: the card bill comes out of the money
    // above. Signed, because dues can exceed the cash that will pay them.
    card_dues_to_pay: money(s.netWorth.cardDues, ctx),
    free_to_spend_after_card_dues: signedMoney(freeToSpend(s.netWorth, s.netWorth.cardDues), ctx, 'free', 'short'),
    // W8a (audit FE-PIP-13): with no spending history there is no "typical month" to divide by — say so
    // rather than "0.0 months, a thin cushion". Track E, E4: two labelled figures (coverFacts).
    ...coverFacts(ctx),
    // v10.109.0 (owner, 16 Oct 2026): the Pulse Score is archived, so no score is stated here.
    ...(basisOf(ctx).averageMonthly > 0 && s.netWorth.liquidityMonths < 3
      ? { cushion_note: `liquid savings cover ${s.netWorth.liquidityMonths.toFixed(1)} months at your usual spending, under the usual three-month cushion` }
      : {}),
    income_this_month: money(s.thisMonth.income, ctx),
    spending_this_month: money(s.thisMonth.expense, ctx),
    savings_rate_this_month: `${Math.round(s.thisMonth.netSavingsRate * 100)}%`,
    // W5 (P1): an annual line is not judged on one month.
    budgets_over_limit: s.budgets.filter(b => !b.annual && b.spentPct > 100).map(b => getCat(b.category).label),
    // v10.38.1 (P3) — raised, never silently corrected. Cash cannot be negative in
    // reality, so this means spending was recorded against cash that was never
    // recorded as received; the answer should say so rather than quietly absorbing it.
    ...(s.dataQuality?.cashBalanceNegative
      ? { data_warning: 'recorded cash is below zero — some cash received has not been entered' }
      : {}),
    largest_categories_this_month: s.thisMonth.topCategories.slice(0, 5)
      .map(t => ({ category: getCat(t.category).label, spent: money(t.amount, ctx) })),
  };
}

/**
 * The sentence shown when a capture pre-fills the form (v10.38, F7).
 *
 * Deterministic on purpose: it states exactly what was understood — amount,
 * category, date, account — and that nothing is recorded until the user saves.
 * A model adds nothing here (there are no facts to explain) and its output could
 * be discarded by the guard, leaving a form open with no explanation at all.
 */
/**
 * Every money-shaped figure this turn was allowed to state (v10.38).
 *
 * Kept on the transcript row so the NEXT turn's guard accepts a figure the user
 * quotes back when they challenge an answer. Same extraction the guard uses, so the
 * two cannot disagree.
 */
function figuresAllowedBy(result: ResolveResult): string[] {
  const source = JSON.stringify({ ...phraseData(result), facts: result.facts ?? {} });
  return [...new Set(source.match(/\d[\d,]*(?:\.\d+)?/g) ?? [])];
}

function captureAcknowledgement(result: ResolveResult): string {
  // v10.148.0 (Pip review) — the card below already shows the amount, category, date and account; the sentence
  // does not repeat it word for word (it also wrote the date as "2026-12-09" beside the card's "Dec 9, 2026").
  void result;
  return 'Here it is — check the details and tap Save. Nothing is recorded until you do.';
}

/**
 * v10.148.0 (Pip review) — the shop the person named ("at More", "from Big Basket"), so the entry keeps it as its
 * description. The parser's merchant is the CATEGORY keyword it matched ("groceries"), which dropped the shop.
 */
const SHOP_STOP = new Set(['today', 'yesterday', 'tonight', 'this', 'last', 'my', 'the', 'home', 'work', 'paid', 'with',
  'using', 'via', 'on', 'for', 'by', 'and', 'in', 'from', 'card', 'cash', 'upi', 'account', 'morning', 'evening', 'night']);
export function shopNameIn(text: string | undefined): string | undefined {
  const m = /\b(?:at|from)\s+([a-z0-9][a-z0-9&'.-]*(?:\s+[a-z0-9][a-z0-9&'.-]*){0,2})/i.exec(String(text ?? ''));
  if (!m) return undefined;
  const words: string[] = [];
  for (const w of m[1].split(/\s+/)) { if (SHOP_STOP.has(w.toLowerCase()) || /^\d/.test(w)) break; words.push(w); }
  if (!words.length) return undefined;
  return words.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

/** v10.39.1 (P21) — the recurring counterpart: what was understood, and what is left to do. */
function recurringAcknowledgement(result: ResolveResult): string {
  const v = result.vars ?? {};
  const amount = String(v.amount);
  const when = v.day ? ` on the ${String(v.day)}` : '';
  return `I've drafted a ${String(v.frequency)} schedule for ${amount} under ${String(v.category)}${when}. `
    + 'Choose the account it comes from and save it — nothing is set up until you do.';
}

// ── v10.39.1 (P17) — replies that need no model ─────────────────────────────────
//
// "Hi" took as long as a net-worth question: two model calls, through a queue, to
// say hello. These answers read no household data and contain no figures, so they
// are written here and returned at once — and they still work when the model is
// unreachable, which is honest: nothing about the household is being answered.
// Matched against the WHOLE message, so "hi, how much did I spend?" is still a
// question and goes to the model.
const QUICK_CHIPS: AssistantChip[] = [
  { label: 'Spend this month', prompt: 'How much did I spend this month?' },
  { label: 'How am I doing?', prompt: 'How am I doing financially?' },
  { label: 'Upcoming bills', prompt: 'What are my upcoming bills?' },
];

/** What Ask Vyact does, grouped the way the receptionist offers it (design: InAppCalm). */
function capabilitySummary(): string {
  return 'Record — a spend, income, a transfer, a split, or a bill that repeats.\n'
    + 'Check — what you spent, where it went, your budgets, what is due.\n'
    + 'Plan — a monthly review, your emergency fund, where spare money should go, whether a purchase fits and how long to save for it.';
}

/** A quick reply: the text, and the chips to offer after it (none on a close). */
export interface QuickReply { reply: string; chips?: AssistantChip[]; loanSeed?: LoanSeed }

/**
 * v10.41.0 — the RECEPTIONIST (design: "Vyact receptionist and button replies").
 *
 * A greeting used to get a generic line and the same three chips for everyone. It is
 * the most common way a conversation starts, so it is now the entry point: it asks
 * what the person wants to do and offers the three most useful next steps FOR THIS
 * HOUSEHOLD, from data the app already holds on the device. No model call; any
 * figure comes from the same calculations as the rest of the app.
 *
 *   chip 1  the most frequent action: Log an expense
 *   chip 2  a bill due in the next 7 days → "What's due this week", else Spend this month
 *   chip 3  a budget over 80% → "Why is <category> high?", else How am I doing?
 *   new household (nothing recorded): Log an expense · Add an account · What can you do?
 */
export function receptionist(salutation: string, ctx?: AssistantContext): QuickReply {
  const first = (ctx?.profile?.name ?? '').trim().split(/\s+/)[0];
  const hello = first ? `${salutation}, ${first}.` : `${salutation}.`;
  if (!ctx || ctx.transactions.length === 0) {
    return {
      reply: `${hello} I'm Pip. I keep your household's money straight, from what you record here.\n`
        + "Nothing's recorded yet, so let's start with one thing.",
      chips: [
        { label: 'Log an expense', prompt: 'Log an expense' },
        { label: 'Add an account', prompt: 'Add an account' },
        { label: 'What can you do?', prompt: 'What can you do?' },
      ],
    };
  }
  const today = wallClock(ctx.tz); today.setHours(0, 0, 0, 0);
  const weekOut = new Date(today); weekOut.setDate(weekOut.getDate() + 7);
  const bill = (ctx.recurring ?? [])
    .filter(r => r.active && r.transactionTemplate.type === 'expense')
    .map(r => ({ r, due: new Date(`${r.nextDueDate}T00:00:00`) }))
    .filter(x => x.due >= today && x.due <= weekOut)
    .sort((a, b) => a.due.getTime() - b.due.getTime())[0];
  const hot = [...ctx.summary.budgets].filter(b => !b.annual && b.spentPct > 80).sort((a, b) => b.spentPct - a.spentPct)[0];
  const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  const daysLeft = Math.max(0, Math.round((monthEnd.getTime() - today.getTime()) / 86_400_000));
  const weekday = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long' });

  const billText = bill
    ? `${bill.r.transactionTemplate.description || getCat(bill.r.transactionTemplate.category).label}, ${money(bill.r.transactionTemplate.amount, ctx)}, is due ${bill.due.getTime() === today.getTime() ? 'today' : weekday(bill.due)}`
    : '';
  const hotLabel = hot ? getCat(hot.category).label : '';
  const hotText = hot ? `${hotLabel} is at ${Math.round(hot.spentPct)}% of its budget with ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} to go` : '';
  const context = bill && hot ? `${billText}, and ${hotText}.`
    : bill ? `${billText}.`
    : hot ? `${hotText}.`
    : "Nothing's due this week and your budgets are on track.";

  return {
    reply: `${hello} What would you like to do?\n${context.charAt(0).toUpperCase()}${context.slice(1)}`,
    chips: [
      { label: 'Log an expense', prompt: 'Log an expense' },
      bill
        ? { label: "What's due this week", prompt: 'What bills are due this week?' }
        : { label: 'Spend this month', prompt: 'How much did I spend this month?' },
      hot
        ? { label: `Why is ${hotLabel} high?`, prompt: `Why is my ${hotLabel.toLowerCase()} spending so high?` }
        : { label: 'How am I doing?', prompt: 'How am I doing financially?' },
    ],
  };
}

/**
 * Replies that need no model: greetings (the receptionist), thanks, who-are-you,
 * what-can-you-do, and the two entry actions the receptionist offers. Matched
 * against the WHOLE message, so "hi, how much did I spend?" is still a question.
 */
export function quickReply(utterance: string, ctx?: AssistantContext): QuickReply | null {
  const t = normalise(utterance).replace(/[!?.,:;~*]+/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/\s+(vyact|ask vyact|there|buddy|team)$/, '');
  if (!t) return null;
  const greeting = t.match(/^(?:hi|hii+|hello|hey|hiya|namaste|namaskar|yo|menu|start|good (morning|afternoon|evening))$/);
  if (greeting) {
    const part = greeting[1];
    return receptionist(part ? part.charAt(0).toUpperCase() + part.slice(1) : 'Hi', ctx);
  }
  if (/^(thanks|thank you|thank u|thx|ty|ok thanks|okay thanks|thanks a lot|great thanks|cool|great|ok|okay|got it|perfect|nice)$/.test(t)) {
    return { reply: "Any time. I'm here when you need me." };
  }
  if (/^(who are you|what('?s| is) your name|what (do|should|can) i call you|your name|are you (a )?(real )?(person|human|bot))$/.test(t)) {
    return { reply: "I'm Pip, the assistant built into Vyact. I work from your own records, and anything I'm unsure about, I ask rather than guess.", chips: QUICK_CHIPS };
  }
  if (/^(help|what can you do|what else can you do|what do you do|how can you help( me)?|what can i ask( you)?|what can you help (me )?with)$/.test(t)) {
    return { reply: capabilitySummary(), chips: QUICK_CHIPS };
  }
  // v10.150.1 (owner's Pip review) — "what date is today.." was answered with a spending line.
  if (/^(what('?s| is) (the )?(date|day)( today)?|what (date|day) is (it|today)( today)?|what('?s| is) today'?s date|today'?s date|which (date|day) is (it|today))$/.test(t)) {
    const now = wallClock(ctx?.tz);
    return { reply: `Today is ${now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.` };
  }
  if (/^(log|add|record) (an |a )?(expense|spend)$/.test(t)) {
    return { reply: "Tell me like you'd tell a friend. For example:\n450 lunch\n1200 groceries on hdfc\nspent 800 on fuel yesterday\nI'll fill in the form. Nothing is saved until you check it." };
  }
  if (/^add (an |a )?account$/.test(t)) {
    return { reply: 'Accounts live on the Accounts screen: Plan › Accounts › Add account. Add the bank or card you spend from most, with its balance today, and the rest follows.' };
  }
  // v10.109.0 (R-1) — the "Record … automatically" chip: opens that loan with the switch on, no model call.
  const auto = t.match(/^record (.+?) (?:loan )?emi automatically$/);
  if (auto && ctx) {
    const loans = loansNamedIn(auto[1], liveLoans(ctx));
    if (loans.length === 1) {
      const d = loans[0];
      return d.autoRecord
        ? { reply: `${d.name}'s EMI is already recorded automatically on its date. It's in Recurring › Loan payments.` }
        : { reply: `Opening ${d.name} with Record automatically on. Check the paying account and the next EMI date, then save.`,
            loanSeed: { mode: 'edit', debtId: d.id, autoRecord: true } };
    }
  }
  return null;
}

/**
 * v10.39.1 (P17) — `meta.assistant` answered without a phrase call. The facts it
 * used to send the model were the capability list and a name; the model added
 * seconds and nothing else.
 */
function aboutMeReply(text: string): string {
  const t = normalise(text);
  // v10.143.0 (owner): feedback about an answer is heard: sorry, and what they expected. Not the capability list.
  if (FEEDBACK_WORDS.test(t)) {
    return "Sorry, that missed the mark. What were you hoping I'd do? Tell me in a line and I'll try again. "
      + 'You can also tap 👎 under an answer, so it gets looked at.';
  }
  if (/\b(slow|fast|quick|long|wait|lag|delay|taking)\b/.test(t)) {
    return 'Each answer takes two steps: I work out your figures from your own records, then a language model writes the reply. '
      + 'The writing step can take several seconds, longer when the service is busy. Greetings and questions about me are answered instantly.';
  }
  if (/\b(bullet|format|table|shorter|longer|brief|concise|detail|style|tone)\b/.test(t)) {
    return "I can't change how my answers are formatted on request yet. "
      + 'I lead with the figure you asked for and keep the rest short.';
  }
  return `I'm Pip. Here's what I do:\n${capabilitySummary()}`;
}

/** A complaint about an answer (owner, 22 Nov 2026: "this wasn't the response I was expecting"). */
const FEEDBACK_WORDS = /\b(not what i (expected|asked|wanted|meant)|wasn'?t (the|what) |not (the )?(response|answer) i|wrong answer|not helpful|unhelpful|useless|doesn'?t (make sense|answer|align)|didn'?t (understand|answer|get it)|do not align|don'?t align|humani[sz]ed?|robotic|misunderst|you (got|have) it wrong)/;

/**
 * v10.143.0 — what Pip says when asked to do something it can't, by topic: the plain "I can't", then the
 * nearest thing that works. Never an answer to a different question.
 */
function unsupportedReply(text: string): string {
  const t = normalise(text);
  // v10.144.0 (owner, 23 Nov): "can I upload my bank statement?" is its own question, with its own answer.
  if (/\b(upload|statement|pdf|csv|excel|spreadsheet|file)\b/.test(t) && !/\b(sms|email|e-mail|gmail|inbox)\b/.test(t)) {
    return "I can't read a bank statement file yet, so uploading one won't record anything. Here's what works today: "
      + 'paste one bank or card message (or one line of the statement) into this chat and I\'ll turn it into an entry for '
      + 'you to confirm. Or tell me what you spent, like "450 lunch hdfc yesterday".';
  }
  if (/\b(sms|text messages?|messages|inbox|email|e-mail|gmail|bank (account|statement)|statement|net ?banking|upi app)\b/.test(t)) {
    return "I can't read your SMS, emails or bank account from here. Here's what works: paste a bank or card "
      + "message into this chat and I'll turn it into an entry for you to confirm, one at a time. Or tell me what "
      + "you spent, like \"450 lunch hdfc yesterday\".";
  }
  if (/\b(pay|send|transfer|move) .*\b(to|for)\b|\bpay (my|the|off)\b/.test(t)) {
    return "I can't move real money. I can record a payment once you've made it: tell me what you paid and from "
      + 'which account, and confirm the entry.';
  }
  if (/\b(buy|sell|invest in|which (fund|stock|policy))\b/.test(t)) {
    return "I don't pick or trade investments. I can record an investment you've made, or show where your money "
      + 'goes so you can decide what to put aside.';
  }
  return `I can't do that from here. Here's what I can do:\n${capabilitySummary()}`;
}

// ── v10.107.0 — scope: replies that need no model ─────────────────────────────

/** Not about money: one line, and what Pip does instead (the chips). Never a lecture. */
/** v10.144.0 — the person asks for the last answer again, more simply. */
const REPHRASE_WORDS = /\b(rephrase|re-phrase|confusing|confused|simpler|simply|plain(er)? (words|english)|say (that|it) again|explain (that|it) again|didn'?t (get|understand)|don'?t understand|not clear|unclear)\b/;

/** v10.145.2 — a message that only asks for the last answer again: rephrase words, no figure, and short. */
/** v10.152.0 — the message asks for the last answer again, more simply (a friction signal). */
export function asksToRephrase(utterance: string): boolean {
  return REPHRASE_WORDS.test(normalise(utterance));
}

export function isRephraseOnly(utterance: string): boolean {
  const t = normalise(utterance);
  return REPHRASE_WORDS.test(t) && !/\d/.test(t) && t.split(' ').filter(Boolean).length <= 14;
}

/** Forecasts whose answer rests on the household's history, and must say so. */
const BASIS_FORECASTS = new Set(['forecast.affordability', 'forecast.runway', 'forecast.save_for', 'forecast.emergency_fund', 'forecast.surplus']);

/**
 * v10.145.0 (Pip eval, 23 Nov 2026) — what an answer must say is not left to the model alone. The first live eval found
 * a forecast on 12 days of entries that never said so, an affordability answer that never said what it assumed, and
 * a "say it more simply" answered in five sentences. The sentence added here uses only figures the app computed.
 */
export function withRequiredStatements(reply: string, intent: IntentResult, result: ResolveResult, ctx: AssistantContext): string {
  let out = reply;
  if (intent.entities.simpler) out = firstSentences(out, 3);
  // v10.155.0 (F1) — what can we spend / can I afford: the free figure leaves money set aside out, and the reply says so.
  // Not repeated when the reply already says it, in the exact words or its own ("£1,350 of that is set aside").
  // "Say it more simply" keeps three sentences, so the clause takes one of them.
  // The clause is anchored to the free figure it qualifies ("Free to spend is £X, not counting…"). interpret.status
  // also answers "net worth" / "my balance", and net worth INCLUDES set-aside money, so there the sentence is added
  // only when the question is about spending or the reply states the free figure.
  const held = ctx.summary.netWorth.setAsideHeld ?? 0;
  const freeFact = result.facts && 'free_to_spend_after_card_dues' in result.facts
    ? String((result.facts as Record<string, unknown>).free_to_spend_after_card_dues) : '';
  const freeAmount = freeFact.replace(/ (free|short)$/, '');
  const aboutFree = intent.id === 'forecast.affordability'
    || /\b(spend|spendable|free|afford|left over|left to)\b/.test(String(intent.entities.text ?? '').toLowerCase())
    || (freeAmount !== '' && out.includes(freeAmount));
  if (held > 0 && freeFact && aboutFree && (intent.id === 'forecast.affordability' || intent.id === 'interpret.status')) {
    const amount = money(held, ctx);
    const clause = setAsideClause(amount);
    const says = (t: string) => t.includes(clause) || (t.includes(amount) && /set aside/i.test(t));
    if (!says(out)) {
      if (intent.entities.simpler) out = firstSentences(out, 2);
      const free = freeFact.endsWith(' short') ? `${freeAmount} short` : freeAmount;
      if (!says(out)) out = `${out.trimEnd()} Free to spend is ${free}, ${clause}.`;
    }
  }
  if (BASIS_FORECASTS.has(intent.id) && result.facts) {
    const b = basisOf(ctx);
    const thin = b.partialMonthOnly || !(b.monthsConsidered > 0);
    if (thin && !STATES_THIN_HISTORY.test(out)) {
      out = `${out.trimEnd()} There's less than a month of history yet, so treat this as a rough guide.`;
    } else if (!thin && !STATES_ASSUMPTIONS.test(out)) {
      out = `${out.trimEnd()} This is based on ${basisLabel(ctx)}, and assumes your spending stays near your usual ${money(b.averageMonthly, ctx)} a month.`;
    }
  }
  return out;
}

const OFF_TOPIC_REPLY = "I only help with your household's money, so I'll leave that one. "
  + 'I can tell you what you spent, check your budgets and bills, or plan your cushion and savings.';

/** Intents the low-confidence check does not apply to: each already answers "I'm not sure" itself. */
const NO_CONFIDENCE_GATE = new Set<string>(['fallback', 'meta.assistant', 'unsupported']);

/**
 * A general money concept is answered from Learn's lessons, which are written and checked, never from
 * the model's own knowledge. The app links to a search of them; WhatsApp has no links, so the reply
 * says where to look.
 */
function learnTurn(topic: string | undefined, ctx: AssistantContext): AssistantTurn {
  const what = topic ?? 'money basics';
  const whatsapp = ctx.channel === 'whatsapp';
  return {
    reply: whatsapp
      ? `That's a general money idea rather than your own figures. Vyact's Learn section has short lessons on it: open the app, go to Insights, then Learn, and search "${what}".`
      : `That's a general money idea rather than your own figures, so I'll point you to Learn: it has short lessons on ${what}.`,
    bucket: 'none',
    intentId: 'learn.concept',
    ...(whatsapp ? {} : {
      link: { label: `Lessons on ${what}`, to: `/insights?tab=learn${topic ? `&q=${encodeURIComponent(topic)}` : ''}` },
    }),
    chips: normaliseChips(QUICK_CHIPS),
    clarify: false,
    allowedFigures: [],
  };
}

/**
 * WHERE the liquid money sits (v10.39, P4).
 *
 * The parts come from the same rows the projection totalled, so this breakdown
 * cannot disagree with `liquid_savings`. Largest first, because the answer to
 * "where is it?" is usually the top one or two.
 */
function liquidBySource(ctx: AssistantContext) {
  return ctx.summary.holdings
    .filter(h => h.liquidity === 'liquid')
    .sort((a, b) => b.value - a.value)
    .map(h => ({ held_in: dataName(ctx, h.name, h.source), amount: netMoney(h.value, ctx), kind: h.source }));
}

/** Everything owned, grouped by how quickly it could be reached (v10.39, P4). */
function assetsByLiquidity(ctx: AssistantContext) {
  const LABEL = { liquid: 'reachable now', short: 'a few days or weeks', long: 'locked up or slow to sell' };
  return ctx.summary.holdings
    .slice()
    .sort((a, b) => b.value - a.value)
    .map(h => ({ holding: dataName(ctx, h.name, h.source), value: netMoney(h.value, ctx), how_soon: LABEL[h.liquidity] }));
}

/**
 * Spending grouped by the account it left (v10.39, P4).
 *
 * Every spend carries its account, but nothing ever aggregated by it, so "which card
 * am I using most?" was unanswerable while the data sat right there. Rows with no
 * account recorded are reported as such rather than silently dropped — a total that
 * quietly omits part of the spending is the failure mode this release exists to stop.
 */
function spendByAccount(ctx: AssistantContext, monthKey: string) {
  return spendByAccountWhere(ctx, date => getMonthKey(date) === monthKey);
}

/**
 * v10.46.0 — by account, counted exactly as the period totals are: reportable rows
 * only, each at its effective amount in the household currency. It used to add the
 * raw `amount` of every expense, so a PRIVATE entry was counted, a split counted in
 * full instead of your share, and a foreign amount was added unconverted — beside a
 * period total that did none of those. Two figures about the same money disagreed.
 */
function spendByAccountWhere(ctx: AssistantContext, inWindow: (date: string) => boolean) {
  const names = new Map((ctx.accounts ?? []).map(a => [a.id, dataName(ctx, a.name, 'account')]));
  const totals = new Map<string, number>();
  for (const t of reportableTxns(ctx.transactions)) {
    if (t.type !== 'expense' || !inWindow(t.date)) continue;
    const key = t.accountId ? (names.get(t.accountId) ?? 'another account') : 'no account recorded';
    totals.set(key, (totals.get(key) ?? 0) + effectiveAmount(t, cur(ctx), ctx.rates));
  }
  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([paid_from, amount]) => ({ paid_from, spent: money(amount, ctx) }));
}

/**
 * Debts, highest rate first — shared by `interpret.debts` and advice.
 *
 * SafeSummary debts carry a TYPE, never the user's own name for the debt: that is
 * deliberate egress minimisation, so the label comes from the type.
 */
function debtFacts(ctx: AssistantContext) {
  return [...ctx.summary.debts]
    .sort((a, b) => b.aprPct - a.aprPct)
    .map(d => ({
      debt: getCat(d.type).label || d.type,
      balance: money(d.balance, ctx),
      interest_rate: `${d.aprPct}%`,
      months_remaining: d.monthsRemaining != null ? String(d.monthsRemaining) : 'not set',
    }));
}

/** Does this category lean on onboarding estimates? (provenance, spec §5). */
function categoryUsesEstimate(ctx: AssistantContext, category: string): boolean {
  if (categoryBudget(ctx, category, nowMonthKey(ctx.tz))?.estimated) return true;
  return ctx.transactions.some(t => t.category === category && t.confidence && t.confidence !== 'confirmed');
}

/**
 * v10.36 — every category spent in this month, largest first, with its usual
 * (rolling average) and the gap, pre-formatted for the model.
 *
 * Several intents used to compute exactly this and then keep only the single top
 * or worst category, which is why "where can I cut back?" could name just one.
 * Amounts go through `money()` so the model can cite them verbatim and pass
 * assertNoInventedFigures. Category LABELS only — never descriptions or merchant
 * text, which SafeSummary deliberately excludes from egress.
 */
function categoryBreakdown(ctx: AssistantContext, monthKey = nowMonthKey(ctx.tz)) {
  const spend = spendByCategory(ctx.transactions, monthKey, cur(ctx), ctx.rates);
  const total = Object.values(spend).reduce((a, b) => a + b, 0);
  // v10.46.0 — how many entries and what share of the period each category is, so
  // "most of it went on food" can be said with its number rather than guessed.
  // Track E (v10.97.0): a loan payment is ONE entry, though its interest and principal are two rows.
  const entries = new Map<string, Set<string>>();
  for (const t of spendRows(ctx.transactions)) {
    if (getMonthKey(t.date) !== monthKey) continue;
    const keys = entries.get(t.category) ?? new Set<string>();
    keys.add(spendEntryKey(t));
    entries.set(t.category, keys);
  }
  return Object.entries(spend)
    .sort(([, a], [, b]) => b - a)
    .map(([c, amt]) => {
      // "Usual" always excludes the month being reported, so a past month is
      // compared with its neighbours rather than with itself.
      const usual = categoryRollingAvg(ctx, c, 3, monthKey);
      const gap = amt - usual;
      const nw = NEEDS_WANTS_MAP[c];
      // v10.150.1 (owner's Pip review) — a loan payment is a commitment, not a habit: never "above usual".
      const fixed = FIXED_COMMITMENTS.has(c);
      return {
        category: getCat(c).label,
        spent: money(amt, ctx),
        entries: String(entries.get(c)?.size ?? 0),
        share_of_period: total > 0 ? `${Math.round((amt / total) * 100)}%` : '0%',
        usual_month: fixed ? 'not compared: loan payments are fixed commitments' : usual > 0 ? money(usual, ctx) : 'no history yet',
        compared_with_usual: fixed ? 'not compared: loan payments are fixed commitments' : usual > 0
          ? (gap >= 0 ? `${money(gap, ctx)} above` : `${money(-gap, ctx)} below`)
          : 'no history yet',
        kind: nw === 'want' ? 'discretionary' : nw === 'need' ? 'essential' : 'unclassified',
      };
    });
}

/**
 * v10.46.0 (#65) — how steadily the household records: consecutive days with at
 * least one entry, ending today (or yesterday, when today has nothing yet — a
 * streak is not broken before the day is over), and days recorded this month.
 */
function loggingFacts(ctx: AssistantContext, now = wallClock(ctx.tz)) {
  const days = new Set(ctx.transactions.map(t => t.date));
  let cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(isoDay(cursor))) cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
  let streak = 0;
  while (days.has(isoDay(cursor)) && streak < 3660) {
    streak += 1;
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
  }
  const monthPrefix = isoDay(now).slice(0, 8);
  const loggedThisMonth = [...days].filter(d => d.startsWith(monthPrefix) && d <= isoDay(now)).length;
  return {
    logging_streak: streak > 0 ? `${streak} ${streak === 1 ? 'day' : 'days'} running` : 'nothing recorded yesterday or today',
    days_recorded_this_month: `${loggedThisMonth} of ${now.getDate()}`,
  };
}

/**
 * v10.46.0 (#63) — this month so far against the SAME point last month, for the
 * total or one category. With no spending recorded last month there is no
 * comparison to make, and it says so rather than reporting "₹X more than ₹0".
 */
function samePointFacts(ctx: AssistantContext, amountNow: number, category?: string) {
  const sp = samePointLastMonth(wallClock(ctx.tz));
  const spend = spendByCategoryInRange(ctx.transactions, sp.start, sp.end, cur(ctx), ctx.rates);
  const then = category ? (spend[category] || 0) : Object.values(spend).reduce((a, b) => a + b, 0);
  if (then <= 0) return { same_point_last_month: 'nothing recorded at that point last month' };
  return {
    same_point_last_month: money(then, ctx),
    same_point_is: sp.label,
    compared_with_same_point: signedMoney(amountNow - then, ctx, 'more', 'less'),
  };
}

/** v10.46.0 — spending over a window shorter than a month ("today", "this week"). */
function lookupWindow(ctx: AssistantContext, span: { start: string; end: string; label: string }, rawCategory?: string): ResolveResult {
  const spend = spendByCategoryInRange(ctx.transactions, span.start, span.end, cur(ctx), ctx.rates);
  const total = Object.values(spend).reduce((a, b) => a + b, 0);
  const inWindow = (d: string) => d >= span.start && d <= span.end;
  // Track E (v10.97.0): a loan payment is ONE entry, though its interest and principal are two rows.
  const windowRows = spendRows(ctx.transactions).filter(t => inWindow(t.date));
  const counts = new Map<string, number>();
  for (const c of new Set(windowRows.map(t => t.category))) {
    counts.set(c, countSpendEntries(windowRows.filter(t => t.category === c)));
  }
  const entryCount = countSpendEntries(windowRows);
  const rows = Object.entries(spend).sort(([, a], [, b]) => b - a).map(([c, amt]) => ({
    category: getCat(c).label,
    spent: money(amt, ctx),
    entries: String(counts.get(c) ?? 0),
    share_of_period: total > 0 ? `${Math.round((amt / total) * 100)}%` : '0%',
  }));
  const base = {
    period: span.label,
    from: span.start,
    to: span.end,
    total_spent: money(total, ctx),
    entries: String(entryCount),
    categories_in_period: rows,
    spend_by_account: spendByAccountWhere(ctx, inWindow),
  };
  const chips: AssistantChip[] = [{ label: 'This month so far', prompt: 'how much have I spent this month' }];
  if (rawCategory) {
    const category = resolveCategoryId(rawCategory);
    if (!category) {
      return { kind: 'interpret', outcome: 'needs_category', facts: { requested_category: rawCategory, ...base },
        analysis: [`Could not place the category "${rawCategory}"`], vars: { category: rawCategory } };
    }
    const amount = spend[category] || 0;
    return { kind: 'interpret', outcome: 'ok', chips,
      facts: { ...base, asked_about: getCat(category).label, spent: money(amount, ctx), entries_in_category: String(counts.get(category) ?? 0) },
      analysis: [`Totalled ${getCat(category).label} for ${span.label}`],
      vars: { amount: money(amount, ctx), category: getCat(category).label.toLowerCase(), period: span.label } };
  }
  return { kind: 'interpret', outcome: total > 0 ? 'period_total' : 'no_activity', chips, facts: base,
    analysis: [`Totalled ${span.label}'s spending across ${entryCount} ${entryCount === 1 ? 'entry' : 'entries'}`],
    vars: { amount: money(total, ctx), period: span.label } };
}

// ── v10.107.0 — the planner (Pip as the household's financial planner) ─────────
//
// Pure reads over the data the screens use. Every amount reaches the model through money(),
// signedMoney() or netMoney(), so the figure guard admits exactly what is said, and every
// "usual month" rests on the ONE spending baseline (summary.spendBasis).

/** At or above this interest rate a debt counts as expensive in the surplus plan (cards, personal loans). */
export const EXPENSIVE_DEBT_APR = 12;

const MONTH_LONG = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** "September 2026" for '2026-09'. */
function monthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  return MONTH_LONG.format(new Date(Date.UTC(y, m - 1, 1)));
}

/** The month key `n` months after `monthKey` (negative: before). */
function addMonths(monthKey: string, n: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Income recorded in a month: reportable income rows at their effective amount. */
function incomeInMonth(ctx: AssistantContext, monthKey: string): number {
  let total = 0;
  for (const t of reportableTxns(ctx.transactions)) {
    if (t.type === 'income' && getMonthKey(t.date) === monthKey) total += effectiveAmount(t, cur(ctx), ctx.rates);
  }
  return total;
}

/**
 * The household's usual month: income and spending averaged over the SAME completed months as the
 * spending baseline, each rounded once, so "usually left over" is exactly income − spending as stated.
 * Null with no completed month (a part month is not a usual month).
 */
function typicalMonth(ctx: AssistantContext): { income: number; spending: number; surplus: number } | null {
  const b = basisOf(ctx);
  const months = b.baselineMonths ?? [];
  if (b.partialMonthOnly || !months.length || !(b.averageMonthly > 0)) return null;
  const income = Math.round(months.reduce((s, m) => s + incomeInMonth(ctx, m), 0) / months.length);
  const spending = Math.round(b.averageMonthly);
  return { income, spending, surplus: income - spending };
}

/**
 * Where the cushion stands: liquid savings less what the cards owe (borrowing is never savings, and
 * the card bill is paid from this money first), against the floor of three months of essentials.
 */
function cushionPosition(ctx: AssistantContext) {
  const liquid = Math.round(ctx.summary.netWorth.liquidAssets);
  const dues = Math.round(ctx.summary.netWorth.cardDues);
  const free = liquid - dues;
  const target = Math.round(emergencyFloor(ctx));
  return { liquid, dues, free, target, gap: Math.max(0, target - free) };
}

/** Months to put `amount` aside at `perMonth`, and the month it is reached. Null when it never is. */
function monthsToSave(ctx: AssistantContext, amount: number, perMonth: number): { months: number; by: string } | null {
  if (!(amount > 0)) return { months: 0, by: monthLabel(nowMonthKey(ctx.tz)) };
  if (!(perMonth > 0)) return null;
  const months = Math.ceil(amount / perMonth);
  return { months, by: monthLabel(addMonths(nowMonthKey(ctx.tz), months)) };
}

const monthsWord = (n: number) => `${n} ${n === 1 ? 'month' : 'months'}`;

/** A month's review (a completed month, or the current one so far). Every figure is that month's own. */
function monthReview(ctx: AssistantContext, monthKey: string) {
  const income = Math.round(incomeInMonth(ctx, monthKey));
  const spend = spendByCategory(ctx.transactions, monthKey, cur(ctx), ctx.rates);
  const spending = Math.round(Object.values(spend).reduce((a, b) => a + b, 0));
  // "Usual" = the baseline months BEFORE the month reviewed, so a month is never compared with itself.
  const before = spendBaseline(ctx.transactions, { baseCurrency: cur(ctx), rates: ctx.rates, now: `${monthKey}-01` });
  const usual = before.partialMonthOnly ? null : Math.round(before.averageMonthly);
  // The three categories that moved most against their own usual month, either way.
  const changes = Object.entries(spend)
    .filter(([c]) => !FIXED_COMMITMENTS.has(c))   // v10.150.1: a loan payment never "moved against its usual"
    .map(([c, amt]) => ({ c, amt, usual: categoryRollingAvg(ctx, c, 3, monthKey) }))
    .filter(x => x.usual > 0)
    .map(x => ({ ...x, gap: Math.round(x.amt) - Math.round(x.usual) }))
    .filter(x => x.gap !== 0)
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))
    .slice(0, 3)
    .map(x => ({
      category: getCat(x.c).label,
      spent: money(x.amt, ctx),
      usual_month: money(x.usual, ctx),
      compared_with_usual: signedMoney(x.gap, ctx, 'above', 'below'),
    }));
  // The easiest trim: the discretionary category furthest above its usual.
  const trim = Object.entries(spend)
    .filter(([c]) => NEEDS_WANTS_MAP[c] === 'want')
    .map(([c, amt]) => ({ c, over: Math.round(amt) - Math.round(categoryRollingAvg(ctx, c, 3, monthKey)) }))
    .filter(x => x.over > 0)
    .sort((a, b) => b.over - a.over)[0];
  return { income, spending, net: income - spending, usual, usualMonths: before.months, changes, trim };
}

/**
 * Every active bill and subscription with what it costs over the next 12 months, read from its own
 * rule (the same expansion the budget forecast and the bill calendar use). Loan EMIs are the loan's,
 * never a bill (isLoanEmiSchedule). Category labels only: a bill's description is user text.
 */
function billReview(ctx: AssistantContext) {
  const now = wallClock(ctx.tz);
  const from = isoDay(now);
  const to = isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 364));
  const rows = (ctx.recurring ?? [])
    .filter(r => r.active !== false && (r.transactionTemplate.type ?? 'expense') === 'expense'
      && !isLoanEmiSchedule(r) && (r.transactionTemplate.amount || 0) > 0)
    .map(r => {
      const times = expandRRule(ruleOf(r), r.startDate, from, to, { shortMonthPolicy: policyOf(r) }).length;
      const amount = Math.round(r.transactionTemplate.amount);
      // The amount it last posted at, when that differs from the amount it will post next.
      const last = ctx.transactions
        .filter(t => t.recurringScheduleId === r.id)
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      const lastAmount = last ? Math.round(last.amount) : null;
      return { r, times, amount, yearly: amount * times, lastAmount };
    })
    .filter(x => x.times > 0)
    .sort((a, b) => b.yearly - a.yearly);
  const yearly = rows.reduce((s, x) => s + x.yearly, 0);
  const byCategory = new Map<string, number>();
  for (const x of rows) byCategory.set(x.r.transactionTemplate.category, (byCategory.get(x.r.transactionTemplate.category) ?? 0) + 1);
  return { rows, yearly, byCategory };
}

/** What active bills will cost in the next `days` days (loan EMIs are the loan's, not bills). */
function billsDueWithin(ctx: AssistantContext, days: number): number {
  const now = wallClock(ctx.tz);
  const from = isoDay(now);
  const to = isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days - 1));
  let total = 0;
  for (const r of ctx.recurring ?? []) {
    if (r.active === false || (r.transactionTemplate.type ?? 'expense') !== 'expense' || isLoanEmiSchedule(r)) continue;
    const times = expandRRule(ruleOf(r), r.startDate, from, to, { shortMonthPolicy: policyOf(r) }).length;
    total += Math.round(r.transactionTemplate.amount || 0) * times;
  }
  return total;
}

/** The concept a learn.concept question names, safe to show and to put in a search: 2–40 plain characters. */
function learnTopic(e: IntentResult['entities']): string | undefined {
  const raw = typeof e.topic === 'string' ? e.topic.replace(/\s+/g, ' ').trim() : '';
  return /^[\p{L}\p{N} &'’-]{2,40}$/u.test(raw) ? raw : undefined;
}

const ordinal = (n: number): string => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
};

// ── v10.109.0 (owner, 16 Oct 2026; R-1) — an EMI is set up on its LOAN, never as a schedule ──────────
//
// A loan's EMI is paid by the loan (pay_loan) and recorded on its date when the loan's "Record
// automatically" is on; Recurring MIRRORS each loan (Loan EMIs) and hides any EMI schedule. A Recurring
// draft for an EMI therefore saved a schedule nobody would ever see. Pip hands the request to the loan:
// an existing loan's EMI is stated (with a "Record automatically" chip when that is off); otherwise Add
// loan opens pre-filled with Record automatically on. Written here, with no model call.
const EMI_WORDS = /\b(emi|emis|instal+ments?|loan (re)?payments?)\b/;
const NAME_STOP = new Set(['loan', 'loans', 'emi', 'emis', 'the', 'my', 'our', 'for', 'and', 'account', 'monthly',
  'set', 'setup', 'add', 'pay', 'paying', 'every', 'month', 'new', 'a', 'an', 'up']);
const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayMonth = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTH_ABBR[Number(iso.slice(5, 7)) - 1]}`;

/** The household's live loans: owed by it, paid by EMI, not cleared. */
function liveLoans(ctx: AssistantContext): Debt[] {
  return (ctx.debts ?? []).filter(d => (d.direction ?? 'owed_by_me') !== 'owed_to_me' && d.type !== 'credit_card'
    && d.minimumPayment > 0 && !d.paidOffAt);
}
const nameWords = (name: string) => normalise(name).split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !NAME_STOP.has(w));
/** The loans whose names the words mention. */
function loansNamedIn(text: string, loans: Debt[]): Debt[] {
  const words = new Set(normalise(text).split(/[^a-z0-9]+/));
  return loans.filter(d => nameWords(d.name).some(w => words.has(w)));
}
/** "car" from "set up my car loan EMI" / "car emi" — the name a new loan would carry. */
function loanNameFrom(text: string, merchant?: unknown): string {
  const m = normalise(text).match(/\b([a-z]+)\s+loan\b/) ?? normalise(text).match(/\b([a-z]+)\s+emi\b/);
  const word = m && !NAME_STOP.has(m[1]) ? m[1]
    : typeof merchant === 'string' && merchant.trim() ? normalise(merchant).replace(/\b(loan|emi)\b/g, '').trim() : '';
  return word ? `${word.charAt(0).toUpperCase()}${word.slice(1)} loan` : 'Loan';
}
// ── v10.141.0 (owner, 21 Nov 2026) — reading a change Pip will propose ─────────────────────────────────
type ChatAccount = NonNullable<AssistantContext['accounts']>[number];

/** The account the words name, among live or archived ones; otherwise a "Which account?" turn with chips. */
function pickAccount(
  e: IntentResult['entities'], ctx: AssistantContext, pool: 'live' | 'archived',
): { account: ChatAccount } | { ask: ResolveResult } {
  const accounts = (ctx.accounts ?? []).filter(a => (pool === 'archived') === Boolean(a.isArchived));
  const stated = typeof e.account === 'string' && e.account.trim() ? e.account : e.text;
  const id = matchAccountId(stated, accounts);
  const account = id ? accounts.find(a => a.id === id) : accounts.length === 1 ? accounts[0] : undefined;
  if (account) return { account };
  if (!accounts.length) {
    return { ask: { kind: 'capture', outcome: 'needs_detail', vars: { question: pool === 'archived' ? 'There are no archived accounts to restore.' : 'Add an account in Accounts first.' } } };
  }
  return { ask: {
    kind: 'capture', outcome: 'needs_detail', vars: { question: 'Which account? Tap one, or name it.' },
    chips: accounts.slice(0, 3).map(a => ({ label: a.name, prompt: `${e.text} (${a.name})` })),
  } };
}

/** rename | default | archive | restore, from the model's entity or the words. */
function accountChangeOf(e: IntentResult['entities']): 'rename' | 'default' | 'archive' | 'restore' | null {
  const said = String(e.accountAction ?? '').toLowerCase();
  if (said === 'rename' || said === 'default' || said === 'archive' || said === 'restore') return said;
  const t = normalise(e.text);
  if (/\b(unarchive|restore|bring back)\b/.test(t)) return 'restore';
  if (/\barchive\b/.test(t)) return 'archive';
  if (/\bdefault\b/.test(t)) return 'default';
  if (/\b(rename|call it|call my|name it)\b/.test(t)) return 'rename';
  return null;
}

/** "rename HDFC to Salary account" → "Salary account" (the user's own casing, at most 40 characters). */
function newAccountName(e: IntentResult['entities']): string | null {
  const given = typeof e.newName === 'string' ? e.newName : /\b(?:to|as|it)\s+["“']?([^"”']+?)["”']?\s*$/i.exec(e.text)?.[1];
  const name = (given ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
  return name || null;
}

/** "owes me" / "lent" → owed to me; everything else ("I owe", "borrowed") → owed by me. */
function debtDirectionOf(e: IntentResult['entities']): 'owed_by_me' | 'owed_to_me' {
  if (e.direction === 'owed_to_me' || e.direction === 'owed_by_me') return e.direction;
  return /\b(owes me|owe me|lent|loaned (him|her|them)|i gave .* (a )?loan)\b/.test(normalise(e.text)) ? 'owed_to_me' : 'owed_by_me';
}

const titleCase = (s: string) => s.replace(/\b\p{L}/gu, c => c.toUpperCase());

/** v10.143.0 — an overdraft is a line of credit; a parent or friend, a family loan; else by the loan's purpose. */
function debtTypeOf(t: string, who: string): string {
  const words = `${t} ${normalise(who)}`;
  if (/\b(overdraft|od|credit line|line of credit|flexi)\b/.test(words)) return 'line_of_credit';
  if (/\b(dad|father|mom|mum|mother|brother|sister|uncle|aunt|friend|cousin|wife|husband|family|parents?)\b/.test(words)) return 'family';
  if (/\b(home|house|housing|mortgage|flat)\b/.test(words)) return 'mortgage';
  if (/\b(car|bike|scooter|vehicle|auto)\b/.test(words)) return 'auto_loan';
  if (/\b(education|student|study)\b/.test(words)) return 'student_loan';
  if (/\bbusiness\b/.test(words)) return 'business_loan';
  return 'personal_loan';
}

/** v10.143.0 — a debt question that asks to SEE them (a list, the EMIs), not how to pay them off. */
function wantsDebtList(text: string): boolean {
  const t = normalise(text);
  return /\b(list|all|every|each|show|emis?|breakdown|which|what are)\b/.test(t)
    && !/\b(strategy|pay ?off|avalanche|snowball|should i|best way|faster|plan|first|prioriti[sz]e)\b/.test(t);
}

/** Every debt, largest first: balance, rate, EMI, next payment; the total; what's owed to the household. */
function debtListReply(ctx: AssistantContext): string | null {
  const live = (ctx.debts ?? []).filter(d => !d.paidOffAt && d.currentBalance > 0);
  const mine = live.filter(d => (d.direction ?? 'owed_by_me') === 'owed_by_me').sort((a, b) => b.currentBalance - a.currentBalance);
  const owed = live.filter(d => d.direction === 'owed_to_me');
  if (!mine.length && !owed.length) return null;
  const out: string[] = [];
  if (mine.length) {
    out.push(`Here ${mine.length === 1 ? 'is your debt' : `are your ${mine.length} debts, largest first`}:`);
    for (const d of mine) {
      out.push(`• ${d.name}: ${money(d.currentBalance, ctx)} left${d.interestRate > 0 ? ` at ${d.interestRate}%` : ''}`
        + `${d.minimumPayment > 0 ? `, EMI ${money(d.minimumPayment, ctx)}` : ''}${d.dueDate ? `, next on ${dayMonth(d.dueDate)}` : ''}`);
    }
    const sum = mine.reduce((s, d) => s + d.currentBalance, 0);
    const emis = mine.reduce((s, d) => s + (d.minimumPayment > 0 ? d.minimumPayment : 0), 0);
    out.push('', `Together: ${money(sum, ctx)}${emis > 0 ? `, with ${money(emis, ctx)} a month in EMIs` : ''}.`);
    const all = ctx.summary.netWorth.totalLiabilities;
    if (all - sum >= 1) out.push(`Counting your card balances too, you owe ${money(all, ctx)} in all.`);
  }
  if (owed.length) {
    out.push('', `Owed to you: ${owed.map(d => `${d.name} ${money(d.currentBalance, ctx)}`).join(', ')}.`);
  }
  return out.join('\n');
}

const PAID_WORDS = /\b(paid|have paid|already paid|cleared|settled)\b/;
/** Words in a bill's name too common to identify it. */
const BILL_NAME_STOP = new Set(['bill', 'bills', 'payment', 'monthly', 'subscription', 'charges', 'fee', 'fees', 'the', 'and', 'for', 'plan', 'emi']);
const billWords = (s: unknown) => normalise(String(s ?? '')).split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !BILL_NAME_STOP.has(w));

/**
 * v10.143.0 (owner, 22 Nov 2026) — "I paid the Jio Fiber bill today, no duplicate": the one scheduled bill the
 * words name, with its own amount. A follow-up ("the amount is in the schedule") reads the person's earlier words
 * too. Already recorded (by its schedule, or a matching entry in the last five days) is said, not offered again.
 * A different stated amount is left to a plain capture.
 */
function paidBillOf(e: IntentResult['entities'], ctx: AssistantContext): ResolveResult | null {
  const now = normalise(`${e.text} ${e.merchant ?? ''}`);
  const followUp = e.amount == null && /\b(bill|amount|schedule|scheduled|it|that|same|yes)\b/.test(now);
  const said = followUp ? `${now} ${normalise(String(e.earlier ?? ''))}` : now;
  if (!PAID_WORDS.test(said)) return null;
  const words = new Set(said.split(/[^a-z0-9]+/));
  const bills = (ctx.recurring ?? []).filter(r => r.active && r.transactionTemplate.type === 'expense'
    && !isLoanEmiSchedule(r) && (r.transactionTemplate.amount || 0) > 0);
  const named = bills.filter(r => billWords(r.transactionTemplate.description).some(w => words.has(w)));
  if (named.length !== 1) return null;
  const r = named[0];
  const amount = r.transactionTemplate.amount;
  if (e.amount != null && Math.abs(e.amount - amount) > 0.5) return null;
  const name = r.transactionTemplate.description?.trim() || getCat(r.transactionTemplate.category).label;
  const today = isoDay(wallClock(ctx.tz));
  const fromSchedule = ctx.transactions.filter(t => t.recurringScheduleId === r.id && t.date >= addDaysISO(today, -20))
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const nameWords = billWords(name);
  const lookalike = fromSchedule ? undefined : ctx.transactions.find(t => t.type === 'expense' && Math.abs(t.amount - amount) < 0.5
    && t.date >= addDaysISO(today, -5) && billWords(t.description).some(w => nameWords.includes(w)));
  const already = fromSchedule ?? lookalike;
  // v10.144.0 (owner, 23 Nov): "paid my jio fiber bill on Saturday - 21st Nov" is recorded ON the 21st, not today.
  const paidOn = entryDay(typeof e.date === 'string' ? e.date : undefined, wallClock(ctx.tz)) ?? dayInText(e.text, ctx);
  if (already && paidOn && paidOn !== today && already.date !== paidOn && !already.emiSplit
    && Math.abs(Date.parse(`${already.date}T00:00:00Z`) - Date.parse(`${paidOn}T00:00:00Z`)) <= 10 * 86_400_000) {
    // Already recorded, on another day: the correction is to that entry's date, shown on the entry card.
    return { kind: 'capture', outcome: 'proposed', vars: { amount: money(already.amount, ctx) },
      action: { kind: 'entry', mode: 'edit', candidates: [already.id], changes: { date: paidOn } } };
  }
  if (already) {
    return { kind: 'capture', outcome: 'needs_detail', vars: { question:
      `${name} is already recorded: ${money(already.amount, ctx)} on ${dayMonth(already.date)}. Nothing to add, so there's no duplicate.` } };
  }
  return { kind: 'capture', outcome: 'proposed', vars: { amount: money(amount, ctx) },
    action: { kind: 'bill_paid', scheduleId: r.id, name, amount, dueDate: r.nextDueDate, ...(paidOn && paidOn !== today ? { paidOn } : {}) } };
}

/** A day named in free text ("on Saturday - 21st Nov", "on the 21st", "yesterday"), or undefined. */
function dayInText(text: string, ctx: AssistantContext): string | undefined {
  const t = normalise(text);
  const now = wallClock(ctx.tz);
  const MON = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*';
  const patterns = [
    new RegExp(`\\b(\\d{1,2}(?:st|nd|rd|th)?\\s+${MON})\\b`), new RegExp(`\\b(${MON}\\s+\\d{1,2})(?:st|nd|rd|th)?\\b`),
    /\bon (?:the )?(\d{1,2}(?:st|nd|rd|th))\b/,
    // v10.145.2: shorthand and Hinglish too ("yday", "kal", "aaj"); normaliseTimeWords turns each into English.
    /\b(yesterday|today|yday|ydy|yest|kal|aaj|tdy)\b/,
    /\bon (?:last )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/,
  ];
  for (const re of patterns) {
    const m = re.exec(t);
    const day = m ? entryDay(normaliseTimeWords(m[1]), now) : null;
    if (day) return day;
  }
  return undefined;
}

/** The deterministic sentence above a proposal card: what will change, and that nothing has yet. */
function proposalAcknowledgement(action: ProposedAction, ctx: AssistantContext): string {
  const tail = ' Check it below and tap Confirm. Nothing changes until you do.';
  switch (action.kind) {
    case 'reconcile': return `Here's ${action.accountName} updated to ${money(action.stated, ctx)}.${tail}`;
    case 'account':
      return action.change === 'rename' ? `Here's ${action.accountName} renamed to ${action.newName}.${tail}`
        : action.change === 'default' ? `Here's ${action.accountName} as your default account.${tail}`
        : action.change === 'archive' ? `Here's ${action.accountName} archived: it leaves your pickers, and its history stays.${tail}`
        : `Here's ${action.accountName} restored to your accounts.${tail}`;
    case 'debt':
      return action.direction === 'owed_to_me'
        ? `Here's ${money(action.amount, ctx)} owed to you by ${action.name}.${tail}`
        : action.debtType === 'line_of_credit'
          ? action.rateFromInterest && action.rate != null
            ? `Here's ${action.name}, with ${money(action.amount, ctx)} used. From the interest you pay, the rate works out to about ${action.rate}% a year; change it if your lender's differs.${tail}`
            : `Here's ${action.name}, with ${money(action.amount, ctx)} used. Add the rate if you know it.${tail}`
          : `Here's a debt of ${money(action.amount, ctx)}${action.name !== 'Loan' ? ` to ${action.name}` : ''}.${tail}`;
    case 'entry': return entryAcknowledgement(action, ctx);
    case 'bill_paid':
      return `Got it: ${action.name}, ${money(action.amount, ctx)}, paid ${action.paidOn ? `on ${dayMonth(action.paidOn)}` : 'today'} (it was due ${dayMonth(action.dueDate)}). Check it below and tap Confirm. Nothing is recorded until you do.`;
  }
}

/** The next date on day `day` of a month, from today (a 31st → the month's last day). */
function nextOnDay(now: Date, day: number): string {
  const at = (y: number, m: number) => new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate()));
  const thisMonth = at(now.getFullYear(), now.getMonth());
  return isoDay(thisMonth.getDate() >= now.getDate() ? thisMonth : at(now.getFullYear(), now.getMonth() + 1));
}
const recordChip = (d: Debt): AssistantChip => ({ label: `Record ${d.name} automatically`, prompt: `record ${d.name} emi automatically` });
const accountName = (ctx: AssistantContext, id?: string) => (id ? ctx.accounts?.find(a => a.id === id)?.name : undefined);

/** What an EMI request becomes: the loan's own EMI, or Add loan pre-filled. */
function emiHandoff(e: IntentResult['entities'], ctx: AssistantContext): ResolveResult {
  const loans = liveLoans(ctx);
  const named = loansNamedIn(e.text, loans);
  const nameless = nameWords(loanNameFrom(e.text, e.merchant)).length === 0;
  const matches = named.length ? named : nameless && loans.length === 1 ? loans : [];
  if (matches.length === 1) {
    const d = matches[0];
    const next = d.dueDate ? `, next on ${dayMonth(d.dueDate)}` : '';
    const from = accountName(ctx, d.fundingAccountId);
    const message = d.autoRecord
      ? `Your ${d.name} EMI is already set up from the loan: Vyact records ${money(d.minimumPayment, ctx)} on its date${next}${from ? ` from ${from}` : ''}. It's in Recurring › Loan payments.`
      : `Your ${d.name} EMI (${money(d.minimumPayment, ctx)}${next}) is paid by the loan, so it's already in Recurring › Loan payments. Want Vyact to record it automatically on its date?`;
    return { kind: 'capture', outcome: 'loan_handoff', vars: { message }, ...(d.autoRecord ? {} : { chips: [recordChip(d)] }) };
  }
  if (matches.length === 0 && loans.length > 1 && nameless) {
    const list = loans.map(d => `${d.name} ${money(d.minimumPayment, ctx)}`).join(', ');
    const off = loans.filter(d => !d.autoRecord);
    return { kind: 'capture', outcome: 'loan_handoff',
      vars: { message: `Your loans' EMIs are already in Recurring › Loan payments: ${list}.${off.length ? ' Which one should Vyact record automatically?' : ' Vyact records each of them on its date.'}` },
      ...(off.length ? { chips: off.slice(0, 3).map(recordChip) } : {}) };
  }
  if (matches.length > 1) {
    return { kind: 'capture', outcome: 'loan_handoff',
      vars: { message: `That could be ${matches.map(d => d.name).join(' or ')}. Which loan?` },
      chips: matches.filter(d => !d.autoRecord).slice(0, 3).map(recordChip) };
  }
  // No loan yet: Add loan, pre-filled, with Record automatically on (owner).
  const emi = amountIsStated(e.text, e.amount) ? e.amount : undefined;
  const fromText = e.text.match(/\b([1-9]|[12]\d|3[01])(st|nd|rd|th)\b/);
  const day = typeof e.dayOfMonth === 'number' ? Math.trunc(e.dayOfMonth) : fromText ? Number(fromText[1]) : undefined;
  const nextEmiDate = day && day >= 1 && day <= 31 ? nextOnDay(wallClock(ctx.tz), day) : undefined;
  const name = loanNameFrom(e.text, e.merchant);
  const what = emi != null ? `${money(emi, ctx)} a month${day ? ` on the ${ordinal(day)}` : ''}` : 'your EMI';
  return { kind: 'capture', outcome: 'loan_handoff',
    vars: { message: `An EMI is paid by its loan, so I've opened Add loan for ${name} with ${what} and Record automatically on. `
      + `Add what's owed and the rate, choose the paying account, and save. Nothing is set up until you do.` },
    loanSeed: { mode: 'new', name, ...(emi != null ? { emi } : {}), ...(nextEmiDate ? { nextEmiDate } : {}), autoRecord: true } };
}

/** v10.39.1 (P21) — the recurring draft, from what the user actually said. */
function recurringSeedFrom(e: IntentResult['entities']): RecurringSeed {
  const text = e.text;
  const stated = String(e.frequency ?? '').toLowerCase();
  const frequency: RecurringSeed['frequency'] =
    /daily|every day/.test(stated || text) ? 'daily'
    : /week/.test(stated || text) ? 'weekly'
    : /year|annual/.test(stated || text) ? 'yearly'
    : 'monthly';
  const type: RecurringSeed['type'] = /\b(salary|paycheck|pay ?day|income|stipend|pension|rent (received|income))\b/.test(text)
    ? 'income' : 'expense';
  const category = resolveCategoryId(typeof e.category === 'string' ? e.category : undefined)
    ?? matchCategory(String(e.merchant ?? text).toLowerCase())
    ?? (type === 'income' ? 'salary' : 'other_expense');
  // A day only when it is unambiguous: the entity, or an ordinal in the text
  // ("on the 5th") — never a bare number, which is usually the amount.
  const fromText = text.match(/\b([1-9]|[12]\d|3[01])(st|nd|rd|th)\b/);
  const rawDay = typeof e.dayOfMonth === 'number' ? e.dayOfMonth : fromText ? Number(fromText[1]) : undefined;
  const dayOfMonth = frequency === 'monthly' && rawDay && rawDay >= 1 && rawDay <= 31 ? Math.trunc(rawDay) : undefined;
  const name = e.merchant
    ? e.merchant.charAt(0).toUpperCase() + e.merchant.slice(1)
    : getCat(category).label;
  return { name, type, amount: e.amount ?? 0, category, frequency, ...(dayOfMonth ? { dayOfMonth } : {}) };
}

/** Intents whose `amount` entity is a sum of money the user stated. v10.145.0: a new debt and a stated balance too —
 *  "9 lakhs of the 25 lakh limit" came back as 90,00,000, and the debt card would have carried it. */
const AMOUNT_INTENTS = new Set([
  'capture.expense', 'capture.income', 'capture.transfer', 'capture.investment',
  'capture.split', 'capture.recurring', 'forecast.affordability', 'forecast.prescriptive',
  'forecast.save_for', 'forecast.goal', 'capture.debt', 'act.reconcile',
]);

/** Lookup words that name an income, not a spending category ("paid" is in the keyword map for salary). */
const INCOME_CATEGORY_IDS = new Set<string>(CATEGORIES_BY_TYPE.income?.map((c: { id: string }) => c.id) ?? []);

/** A spending category the words name, when the model gave none ("utilities entries with dates"). */
function spendingCategoryInWords(text: string): string | undefined {
  const id = matchCategory(normalise(text));
  return id && !INCOME_CATEGORY_IDS.has(id) ? id : undefined;
}

// ── Stage 4 — resolve (the ONLY place money is computed) ────────────────────────
/**
 * v10.39.1 — two checks on the stated AMOUNT before any figure is computed.
 *
 * P8: an amount that only ever appears in the text as a phone/account/reference
 * number is not an amount. Capture asks for one instead of pre-filling it.
 *
 * P20, revised in W3b (v10.66.0; owner decision D14): a household keeps ONE currency and
 * nothing is converted. An amount stated in another currency ("$150 dinner" in an INR
 * household) is not used at all — Pip asks for it again in the household's currency
 * (`needs_restate`, no figures). Read as ₹150 it would be a wrong answer that passes every
 * guard; converted, it would contradict the rule that amounts are never converted.
 *
 * W5 (P4, audit FE-PIP-02): the amount must be one the USER stated. "Can I afford a new
 * iPhone?" came back from the classifier with a price the model knew; every figure computed
 * from it then sat in the facts and passed the guard. An amount the words do not state (or that
 * is not a positive number at all) is dropped: capture and affordability ask "how much?", and
 * advice goes on without a savings target.
 */
export function resolve(intent: IntentResult, ctx: AssistantContext): ResolveResult {
  // v10.150.1 (owner's Pip review, 11 Dec) — "advise a payback plan… can I do daily 1k payments?" was read as a
  // spending question. A payoff plan is worked out in code (lib/pipLoans), whatever the model called it, unless the
  // message records something.
  const words = String(intent.entities.text ?? '');
  if (!intent.id.startsWith('capture.') && !intent.id.startsWith('act.') && wantsPayoffPlan(words) && payingLoans(ctx).length) {
    const plan = payoffPlanReply(ctx, words);
    if (plan) return { kind: 'forecast', outcome: 'payoff_plan', facts: {}, analysis: ['Worked out a payoff plan from your loans'],
      vars: { message: plan.reply }, chips: plan.chips };
  }
  // v10.145.0: a lookup whose category the model left out, when the words name one.
  if (intent.id === 'interpret.lookup' && !intent.entities.category) {
    const named = spendingCategoryInWords(String(intent.entities.text ?? ''));
    if (named) intent = { ...intent, entities: { ...intent.entities, category: named } };
  }
  let e = intent.entities;
  if (!AMOUNT_INTENTS.has(intent.id) || e.amount == null) return resolveCore(intent, ctx);
  const kind: ResolveResult['kind'] = intent.id.startsWith('forecast') ? 'forecast' : 'capture';
  const text = normalise(String(e.text ?? ''));
  // v10.145.0: a lakh read ten times too big (or too small) is the person's own figure, when exactly one of their
  // stated amounts is the model's divided (or multiplied) by ten. Anything else is left to the check below.
  if (typeof e.amount === 'number' && !amountIsStated(text, e.amount)) {
    const said = statedAmounts(text);
    const near = said.filter(v => Math.abs(v * 10 - (e.amount as number)) < 0.5 || Math.abs(v / 10 - (e.amount as number)) < 0.005);
    if (near.length === 1) {
      intent = { ...intent, entities: { ...e, amount: near[0] } };
      e = intent.entities;
    }
  }

  if (typeof e.amount === 'number' && amountLooksLikeIdentifier(text, e.amount)) {
    return {
      kind, outcome: 'missing_amount', vars: {},
      facts: { needs: kind === 'capture' ? 'the amount' : 'the purchase amount',
        note: 'the only number given looks like a phone, account or reference number, not an amount' },
      analysis: ['The number given looks like a phone or account number, not an amount'],
    };
  }
  // v10.143.0: or their own earlier words in this conversation ("I paid the bill" … "it was 1179"), never Pip's.
  if (!amountIsStated(text, e.amount) && !amountIsStated(normalise(String(e.earlier ?? '')), e.amount)) {
    return resolveCore({ ...intent, entities: { ...e, amount: undefined } }, ctx);
  }

  const base = cur(ctx);
  const stated = statedCurrency(e.currency, e.text, base, CURRENCIES[base]?.symbol);
  if (!stated || stated === base) return resolveCore(intent, ctx);

  return {
    kind, outcome: 'needs_restate', vars: {},
    facts: {
      amount_currency: stated,
      household_currency: base,
      note: `this household keeps every amount in ${base} and never converts; ask for the amount again in ${base}`,
    },
    analysis: [`The amount was given in ${stated}; this household records in ${base}, so I asked for it in ${base}`],
  };
}

/** v10.154.0 — money sent or given to a person outside the household (a parent, a relative, a friend). */
const FAMILY_RECIPIENT = /\b(?:sent|send|gave|give|paid|pay|transferred|transfer|moved|gpay(?:ed)?|upi(?:'?d)?)\b[^.?!]*?\bto\s+(?:my\s+|our\s+)?(?:mom|mum|mother|amma|maa|ma|dad|father|papa|pappa|appa|parents|family|folks|sister|brother|bhai|didi|grandma|grandpa|nani|dadi|nana|dada|aunt|uncle|cousin|friend|in-laws)\b/i;
export function sentToFamily(text: string): boolean { return FAMILY_RECIPIENT.test(text); }
/** A name only when it is not one of the household's accounts. */
function notAnAccount(name: string | undefined, ctx: AssistantContext): string {
  if (!name) return '';
  const n = normalise(name);
  return (ctx.accounts ?? []).some(a => normalise(a.name) === n || normalise(a.name).split(' ')[0] === n) ? '' : name;
}
/** "To mom", "To dad": a description for money sent to family. */
function familyRecipientLabel(text: string): string {
  const m = /\bto\s+(?:my\s+|our\s+)?([a-z-]+)/i.exec(text.slice(text.search(FAMILY_RECIPIENT)));
  return m ? `To ${m[1].toLowerCase()}` : 'To family';
}

function resolveCore(intent: IntentResult, ctx: AssistantContext): ResolveResult {
  const e = intent.entities;

  switch (intent.id) {
    // ── Capture ───────────────────────────────────────────────────────────────
    case 'capture.expense':
    case 'capture.income':
    case 'capture.transfer':
    case 'capture.investment': {
      // v10.143.0 (owner, 22 Nov 2026): "I paid the Jio Fiber bill" is that scheduled bill's payment, not a new
      // expense: offered as a Mark paid card, or "already recorded" when it is.
      if (intent.id === 'capture.expense') {
        const bill = paidBillOf(e, ctx);
        if (bill) return bill;
      }
      if (e.amount == null) {
        // No chips. The deck answers this case with three amounts drawn from
        // this user's own spend history ("₹200 · ₹500 · ₹1,000") — that needs
        // #70. The old `{ label: 'Add details' }` placeholder asked nothing, so
        // it could only ever have been a dead end had it reached a screen.
        return { kind: 'capture', outcome: 'missing_amount', vars: {} };
      }
      // v10.154.0 (owner decision 19 Dec 2026, persona review A-BUG-07) — "sent 8000 to mom from HDFC" is money that
      // left the household: an expense in Gifts & Donations, never a transfer to one of their own accounts.
      const familyGift = (intent.id === 'capture.transfer' || intent.id === 'capture.expense')
        && sentToFamily(String(e.text ?? ''))
        && !matchAccountId(typeof (e as { toAccount?: unknown }).toAccount === 'string' ? String((e as { toAccount?: unknown }).toAccount) : undefined, ctx.accounts ?? []);
      const type: TxnType = familyGift ? 'expense'
        : intent.id === 'capture.income' ? 'income'
        : intent.id === 'capture.transfer' ? 'transfer'
        : intent.id === 'capture.investment' ? 'investment' : 'expense';
      // v9 §3 — transfer-class rows carry no category ('' → null at the adapter).
      const transferClass = type === 'transfer' || type === 'investment';
      // v10.38 (F6) — a merchant the user or a bank message named is a category
      // signal, and KEYWORD_MAP already knows the common ones (swiggy → food_dining).
      // Without this, a pasted card alert filed every spend under "other", so the
      // user's category totals silently drifted with every SMS they forwarded.
      // 13 Oct 2026 (FE-PIP-07; owner decision): only a real category of the type; when nothing places it,
      // Pip asks before any form opens (no seed), instead of saving the model's word or guessing Other.
      const placed = transferClass ? '' : familyGift ? 'gifts_donations' : captureCategory(e, type as 'expense' | 'income');
      if (placed === undefined) {
        return { kind: 'capture', outcome: 'needs_category', vars: {},
          chips: categoryChips(ctx, type as 'expense' | 'income', String(e.text ?? '')) };
      }
      const category = placed;
      // The date and the account the message stated. Both were extracted and then
      // dropped, so a bank paste still made the user retype the date and pick the card.
      // v10.145.2: the model sometimes leaves the date out of "yesterday I spent 450 on lunch" (eval, 23 Nov), and the
      // entry was dated today. When it does, the day is read from the person's own words.
      const statedDate = parseDateEntity(typeof e.date === 'string' ? e.date : undefined, wallClock(ctx.tz))
        ?? (typeof e.text === 'string' ? dayInText(e.text, ctx) : undefined);
      const accountId = matchAccountId(typeof e.account === 'string' ? e.account : undefined, ctx.accounts ?? [], type);
      const accountName = accountId ? (ctx.accounts ?? []).find(a => a.id === accountId)?.name : undefined;
      // W4f (D19) — an EMI pays a loan: the form shows that loan's instalment due and the server splits
      // it. The loan the words name, else the only one there is; otherwise the user picks it.
      const loans = (ctx.debts ?? []).filter(d => (d.direction ?? 'owed_by_me') === 'owed_by_me' && !d.paidOffAt);
      const said = normalise(String(e.merchant ?? e.text ?? ''));
      const loan = category === 'loan_emi'
        ? (loans.find(d => said && normalise(d.name).split(' ').some(w => w.length > 2 && said.includes(w))) ?? (loans.length === 1 ? loans[0] : undefined))
        : undefined;
      const seed: Partial<Transaction> = {
        type, amount: e.amount, category,
        // v10.148.0 (Pip review) — the shop the person named first ("at More"), else the matched keyword.
        // v10.154.0 (persona review A-BUG-12): never empty and never the account's name ("from Joint" is not a shop):
        // who money home went to, else the shop or keyword, else the category.
        description: (familyGift ? familyRecipientLabel(String(e.text ?? '')) : '')
          || notAnAccount(shopNameIn(typeof e.text === 'string' ? e.text : undefined), ctx)
          || (e.merchant ? e.merchant.charAt(0).toUpperCase() + e.merchant.slice(1) : '')
          || (category ? getCat(category).label : ''),
        ...(statedDate ? { date: statedDate } : {}),
        ...(accountId ? { accountId } : {}),
        ...(loan ? { linkedDebtId: loan.id } : {}),
      };
      return {
        kind: 'capture', outcome: 'seeded', seed,
        vars: {
          amount: money(e.amount, ctx),
          category: transferClass
            ? (type === 'investment' ? 'investment' : 'transfer')
            : getCat(category).label.toLowerCase(),
          ...(statedDate ? { date: statedDate } : {}),
          ...(accountName ? { account: accountName } : {}),
        },
      };
    }
    case 'capture.split': {
      if (e.amount == null) {
        // No chips. The deck answers this case with three amounts drawn from
        // this user's own spend history ("₹200 · ₹500 · ₹1,000") — that needs
        // #70. The old `{ label: 'Add details' }` placeholder asked nothing, so
        // it could only ever have been a dead end had it reached a screen.
        return { kind: 'capture', outcome: 'missing_amount', vars: {} };
      }
      // W5 (P4): the model's count is checked — 0 made the share Infinity, and a huge one built
      // a participants array that could hang the tab or the WhatsApp isolate.
      const splitCategory = captureCategory(e, 'expense');
      if (splitCategory === undefined) {
        return { kind: 'capture', outcome: 'needs_category', vars: {}, chips: categoryChips(ctx, 'expense', String(e.text ?? '')) };
      }
      const n = Number(e.participantCount);
      const ways = Number.isFinite(n) ? Math.min(20, Math.max(2, Math.trunc(n))) : 2;
      const share = Math.round((e.amount / ways) * 100) / 100;
      const split: SplitInfo = {
        isSplit: true, totalAmount: e.amount, yourShare: share, paidBy: 'me',
        participants: Array.from({ length: ways }, (_, i) => ({
          name: i === 0 ? 'me' : `Person ${i + 1}`, isYou: i === 0, share, paid: i === 0,
        })),
      };
      const seed: Partial<Transaction> = {
        type: 'expense', amount: e.amount, category: splitCategory,
        description: e.merchant ? e.merchant.charAt(0).toUpperCase() + e.merchant.slice(1) : 'Split',
        split,
      };
      return {
        kind: 'capture', outcome: 'seeded', seed,
        vars: { amount: money(e.amount, ctx), ways, share: money(share, ctx) },
      };
    }
    // v10.39.1 (P21) — a REPEATING bill, proposed to the Recurring section's own form.
    // Nothing is scheduled here: the user picks the paying account and saves, exactly
    // as for a one-off capture. v9.1 made Recurring the only place a schedule is
    // authored, and this keeps it so — chat only fills the draft in.
    case 'capture.recurring': {
      // v10.109.0 (R-1): an EMI goes to its loan, never to a schedule (Recurring hides EMI schedules).
      if (EMI_WORDS.test(normalise(e.text)) || resolveCategoryId(typeof e.category === 'string' ? e.category : undefined) === 'loan_emi') {
        return emiHandoff(e, ctx);
      }
      if (e.amount == null) return { kind: 'capture', outcome: 'missing_amount', vars: {} };
      const seed = recurringSeedFrom(e);
      return {
        kind: 'capture', outcome: 'recurring_seeded', recurringSeed: seed,
        vars: {
          amount: money(seed.amount, ctx),
          category: getCat(seed.category).label.toLowerCase(),
          frequency: seed.frequency,
          ...(seed.dayOfMonth ? { day: ordinal(seed.dayOfMonth) } : {}),
        },
      };
    }

    // ── v10.141.0 (owner, 21 Nov 2026) — changes proposed here, confirmed by the person in the chat ──────
    // Nothing is written in resolve(): each returns a ProposedAction the chat shows as a card with Confirm.
    case 'act.reconcile': {
      if (e.amount == null) return { kind: 'capture', outcome: 'missing_amount', vars: {} };
      const picked = pickAccount(e, ctx, 'live');
      if ('ask' in picked) return picked.ask;
      const action: ProposedAction = { kind: 'reconcile', accountId: picked.account.id, accountName: picked.account.name, stated: e.amount };
      return { kind: 'capture', outcome: 'proposed', action, vars: { amount: money(e.amount, ctx), account: picked.account.name } };
    }
    case 'act.account': {
      const change = accountChangeOf(e);
      if (!change) {
        return { kind: 'capture', outcome: 'needs_detail', vars: { question: 'What should I change on the account: its name, make it your default, or archive it?' } };
      }
      const picked = pickAccount(e, ctx, change === 'restore' ? 'archived' : 'live');
      if ('ask' in picked) return picked.ask;
      const { id, name } = picked.account;
      if (change === 'rename') {
        const newName = newAccountName(e);
        if (!newName) return { kind: 'capture', outcome: 'needs_detail', vars: { question: `What should ${name} be called?` } };
        return { kind: 'capture', outcome: 'proposed', action: { kind: 'account', change, accountId: id, accountName: name, newName }, vars: { account: name } };
      }
      if (change === 'default' && picked.account.isDefault) {
        return { kind: 'capture', outcome: 'needs_detail', vars: { question: `${name} is already your default account.` } };
      }
      return { kind: 'capture', outcome: 'proposed', action: { kind: 'account', change, accountId: id, accountName: name }, vars: { account: name } };
    }
    // v10.144.0 — an entry already recorded, corrected or deleted on a card (lib/pipEntry).
    case 'act.entry': return resolveEntryChange(intent, ctx);
    case 'capture.debt': {
      if (e.amount == null) return { kind: 'capture', outcome: 'missing_amount', vars: {} };
      const direction = debtDirectionOf(e);
      // v10.150.1 (owner's Pip review) — "At Bajaj Finance, I have an overdraft…" was named just "Overdraft loan":
      // the lender the words name ("at/with/from <Name>") names the debt when the model gave no counterparty.
      const lender = /\b(?:[Aa]t|[Ww]ith|[Ff]rom)\s+([A-Z][A-Za-z&.]+(?:\s+[A-Z][A-Za-z&.]+){0,2})/.exec(String(e.text ?? ''))?.[1];
      const who = titleCase(String(e.counterparty ?? lender ?? '').trim()).slice(0, 40);
      const name = who || (direction === 'owed_to_me' ? 'Owed to me' : loanNameFrom(e.text, e.merchant));
      const rateText = /(\d+(?:\.\d+)?)\s*%/.exec(e.text);
      let rate = Number(e.rate ?? (rateText ? rateText[1] : NaN));
      const emi = Number(e.emi);
      const debtType = debtTypeOf(normalise(e.text), who);
      // v10.150.1 — an overdraft's rate, when not given, is worked out from the interest the person says they pay:
      // "I pay about 12,450 interest every month" on 9,00,000 used is about 16.6% a year (they can change it).
      let rateFromInterest = false;
      if (!Number.isFinite(rate) && debtType === 'line_of_credit' && Number.isFinite(emi) && emi > 0 && e.amount > 0
        && /\binterest\b/i.test(String(e.text ?? ''))) {
        rate = Math.round(((emi * 12) / e.amount) * 10000) / 100;
        rateFromInterest = rate > 0 && rate < 100;
      }
      const dayText = /\bon (?:the )?([1-9]|[12]\d|3[01])(?:st|nd|rd|th)?\b/.exec(normalise(e.text));
      const day = typeof e.dayOfMonth === 'number' ? Math.trunc(e.dayOfMonth) : dayText ? Number(dayText[1]) : undefined;
      const nextDue = direction === 'owed_by_me' && day && day >= 1 && day <= 31 ? nextOnDay(wallClock(ctx.tz), day) : undefined;
      const action: ProposedAction = {
        kind: 'debt', direction, name: debtType === 'line_of_credit' && !/overdraft|credit/i.test(name) ? `${name} overdraft` : name, amount: e.amount,
        ...(direction === 'owed_by_me' ? { debtType } : {}),
        ...(nextDue ? { nextDue } : {}),
        ...(direction === 'owed_by_me' && Number.isFinite(rate) && rate >= 0 && rate < 100 ? { rate } : {}),
        ...(direction === 'owed_by_me' && Number.isFinite(emi) && emi > 0 ? { emi } : {}),
        ...(rateFromInterest ? { rateFromInterest: true } : {}),
      };
      return { kind: 'capture', outcome: 'proposed', action, vars: { amount: money(e.amount, ctx) } };
    }

    // ── Interpret ───────────────────────────────────────────────────────────────
    case 'interpret.lookup': {
      // v10.38 (F1/F5) — the PERIOD the user named is honoured, and a question with
      // no category returns the period TOTAL.
      //
      // 🔴 What this replaced: the month was hard-coded to `nowMonthKey()` and an
      // absent category fell back to the biggest one. So "how much on food in
      // August" answered with THIS month's food figure under an August label, and
      // "how much did I spend this month?" answered for Rent alone with no total.
      // Both are true numbers answering a question nobody asked, and the
      // invented-figure guard cannot see the difference. When a stated period
      // cannot be placed we now say so instead of substituting today.
      const stated = typeof e.period === 'string' ? e.period : undefined;
      // v10.46.0 — a window shorter than a month ("today", "this week"), answered over
      // its own dates. It used to fall to needs_period, or worse, to the month.
      const span = resolveDayWindow(stated, wallClock(ctx.tz));
      if (span) return lookupWindow(ctx, span, typeof e.category === 'string' ? e.category : undefined);
      const period = resolvePeriod(stated, wallClock(ctx.tz)) ?? (stated ? null : currentPeriod(ctx.tz));
      if (!period) {
        return {
          kind: 'interpret', outcome: 'needs_period',
          facts: { requested_period: String(stated), can_answer_for: 'this month or a named past month' },
          analysis: [`Could not place the period "${stated}"`],
          vars: { period: String(stated) },
        };
      }
      const mk = period.monthKey;
      const spend = spendByCategory(ctx.transactions, mk, cur(ctx), ctx.rates);
      const breakdown = categoryBreakdown(ctx, mk);
      const total = Object.values(spend).reduce((a, b) => a + b, 0);

      // No category named ⇒ the question is about the whole period.
      if (!e.category) {
        return {
          kind: 'interpret', outcome: breakdown.length ? 'period_total' : 'no_activity',
          chips: [
            { label: 'Where is it going?', prompt: 'where is my money going' },
            { label: 'Which budgets are at risk?', prompt: 'which budgets are at risk' },
          ],
          facts: {
            period: period.label,
            total_spent: money(total, ctx),
            categories_in_period: breakdown,
            spend_by_account: spendByAccount(ctx, mk),
            category_count: String(breakdown.length),
            ...(period.isCurrent ? samePointFacts(ctx, total) : {}),
          },
          analysis: [
            `Totalled ${period.label}'s spending across ${breakdown.length} ${breakdown.length === 1 ? 'category' : 'categories'}`,
          ],
          vars: { amount: money(total, ctx), period: period.label },
        };
      }

      // v10.38.1 (P6) — the model names a category in the customer's words
      // ("food"); the ledger is keyed by id (`food_dining`). Resolve, or ask.
      const category = resolveCategoryId(e.category);
      if (!category) {
        return {
          kind: 'interpret', outcome: 'needs_category',
          facts: { requested_category: String(e.category), period: period.label,
            categories_in_period: breakdown },
          analysis: [`Could not place the category "${String(e.category)}"`],
          vars: { category: String(e.category) },
        };
      }
      // v10.150.1 (owner's Pip review) — loan payments: per loan, never "₹X more than usual".
      if (FIXED_COMMITMENTS.has(category)) {
        const loans = loanPaymentsReply(ctx, mk, period.isCurrent ? 'this month' : `in ${period.label}`);
        if (loans) return { kind: 'interpret', outcome: 'loan_payments', facts: {}, analysis: ["Listed each loan's payments"],
          vars: { message: loans.reply }, chips: loans.chips };
      }
      const amount = spend[category] || 0;
      // W5 (P1): only a MONTH's budget is compared with a month's spending; an annual one is named
      // as annual, with no share and no verdict (owner: point to Budgets).
      const line = categoryBudget(ctx, category, mk);
      const budget = line && !line.annual && line.limit > 0 ? line : undefined;
      const usesEstimate = categoryUsesEstimate(ctx, category);
      // The deck's canonical example of the rule: after a figure, the next
      // question is "why", never "open reports".
      const lookupChips: AssistantChip[] = [
        { label: 'Why is it up?', prompt: `why is my ${getCat(category).label.toLowerCase()} spending so high` },
        { label: 'Where else is it going?', prompt: 'where is my money going' },
      ];
      const label = getCat(category).label;
      const facts = {
        period: period.label,
        asked_about: label,
        spent: money(amount, ctx),
        budget: budget ? money(budget.limit, ctx) : line?.annual ? annualBudgetNote(label) : 'no budget set',
        share_of_budget: budget ? `${Math.round((amount / budget.limit) * 100)}%` : line?.annual ? 'not measured against an annual budget' : 'no budget set',
        usual_month: breakdown.find(r => r.category === label)?.usual_month ?? 'no history yet',
        total_spent_in_period: money(total, ctx),
        every_category_in_period: breakdown,
        spend_by_account: spendByAccount(ctx, mk),
        ...(period.isCurrent ? samePointFacts(ctx, amount, category) : {}),
      };
      const analysis = [
        `Totalled ${period.label}'s spending across ${breakdown.length} ${breakdown.length === 1 ? 'category' : 'categories'}`,
        budget && budget.limit > 0 ? `Compared ${label} with its budget` : `Compared ${label} with your usual month`,
      ];
      if (budget && budget.limit > 0) {
        return {
          kind: 'interpret', outcome: 'vs_budget', usesEstimate, chips: lookupChips, facts, analysis,
          vars: {
            amount: money(amount, ctx), category: getCat(category).label.toLowerCase(),
            pct: `${Math.round((amount / budget.limit) * 100)}%`, budget: money(budget.limit, ctx),
          },
        };
      }
      return {
        kind: 'interpret', outcome: 'ok', usesEstimate, chips: lookupChips, facts, analysis,
        vars: { amount: money(amount, ctx), category: getCat(category).label.toLowerCase() },
      };
    }
    // v10.38 (F9) — about the assistant, not the money. Reads NOTHING from the
    // household: no summary, no transactions, no budgets. "What do I call you?"
    // used to route to interpret.status and send the user's net worth, debts and
    // budgets to the model to answer a question about a name.
    case 'meta.assistant':
      return {
        kind: 'interpret', outcome: 'about_me',
        facts: { assistant_name: 'Pip', ...CAPABILITIES },
        analysis: ['Answered about myself — no household data read'],
        vars: {},
      };
    // v10.39.1 (P22) — asked to DO something the app cannot. Said plainly, with the
    // list of what does work, and no household data read: forcing these into the
    // nearest money intent produced a confident answer to a different question.
    case 'unsupported':
      return {
        kind: 'fallback', outcome: 'unsupported',
        facts: { request: 'something I cannot do from here', ...CAPABILITIES },
        analysis: ["That's outside what I can do — listing what I can"],
        vars: {},
      };
    case 'interpret.status': {
      // W5 (P3): the position is as of today. "My net worth in August" is not answered with today's.
      if (!asksAboutNow(e, ctx)) return needsPeriod('interpret', statedPeriod(e)!, 'now: your position as of today, and this month so far');
      const s = ctx.summary;
      // One overview serves all three branches: net worth, balances and "how am I
      // doing" are the same question at different zoom levels, and each used to
      // get a single pre-written sentence.
      const facts = {
        ...positionFacts(ctx), ...loggingFacts(ctx),
        // v10.109.0 (owner): someone asking for "my pulse score" is told it was retired, and gets the position.
        ...(/\bpulse\b/i.test(e.text) ? { pulse_score: 'retired: Vyact no longer gives a Pulse score; this is your position instead' } : {}),
      };
      const analysis = [
        'Read your net worth, assets and debt',
        "Compared this month's income with your spending",
        `Checked ${s.budgets.length} ${s.budgets.length === 1 ? 'budget' : 'budgets'} and your largest categories`,
      ];
      if (/net ?worth|wealth/.test(e.text)) {
        return { kind: 'interpret', outcome: 'ok', facts, analysis, vars: {
          headline: `Your net worth is ${netMoney(s.netWorth.netWorth, ctx, 'you owe more than you own')}.`,
          detail: `That's ${money(s.netWorth.totalAssets, ctx)} in assets minus ${money(s.netWorth.totalLiabilities, ctx)} of debt, with about ${s.netWorth.liquidityMonths.toFixed(1)} months of liquid cover at your usual spending.`,
        } };
      }
      if (/balance/.test(e.text)) {
        return { kind: 'interpret', outcome: 'ok', facts, analysis, vars: {
          headline: `You've got about ${money(s.netWorth.totalAssets, ctx)} across your accounts.`,
          detail: `Roughly ${s.netWorth.liquidityMonths.toFixed(1)} months of your usual spending in liquid savings.`,
        } };
      }
      // v10.109.0 (owner, 16 Oct 2026): "how am I doing?" is answered from the position, never a score —
      // this month's cash flow and savings rate, then the cushion or the budgets over.
      // v10.148.0 (Pip review) — answered as the MONTH: the verdict the Dashboard shows (spending so far, bills
      // still due and everyday spending projected to month-end, against the month's budget), not a balance sheet
      // of eight figures. The month facts lead, with `question_is_about` telling the model to answer as the month; the
      // position stays in the facts so every seam still reports the same figures (askVyactFacts).
      const thinCushion = basisOf(ctx).averageMonthly > 0 && s.netWorth.liquidityMonths < 3;
      const overLines = s.budgets.filter(b => !b.annual && b.spentPct > 100);
      const limit = s.monthBudget?.limit ?? 0;
      const projected = s.thisMonth.projectedExpense;
      const verdict = limit > 0 ? (projected > limit ? 'heading over budget' : projected > limit * 0.9 ? 'close to budget' : 'on track') : null;
      const monthFacts = {
        question_is_about: 'how THIS MONTH is going: lead with the verdict, then at most two supporting figures; no net worth or account balances',
        spent_so_far: money(s.thisMonth.expense, ctx),
        income_so_far: money(s.thisMonth.income, ctx),
        spending_heads_for_by_month_end: money(projected, ctx),
        bills_still_due_this_month: money(s.thisMonth.billsDue, ctx),
        ...(limit > 0 ? { month_budget: money(limit, ctx), month_verdict: verdict } : {}),
        // v10.153.0 — the one savings rate: so far this month, investments and loan principal count as saved.
        ...(s.thisMonth.income > 0 ? { share_of_income_kept_so_far: `${savingsRatePct(s.thisMonth.income, s.thisMonth.expense)}%`, savings_rate_basis: SAVINGS_RATE_BASIS } : {}),
        ...(overLines.length ? { budgets_over: overLines.map(b => getCat(b.category).label) } : {}),
        ...loggingFacts(ctx),
      };
      return { kind: 'interpret', outcome: 'ok', facts: { ...monthFacts, ...facts, ...monthFacts }, analysis: [
        "Compared this month's spending so far, plus bills still due, with your budget",
        "Projected everyday spending to month-end",
        ...analysis,
      ], vars: {
        headline: verdict
          ? `This month is ${verdict}: spending heads for about ${money(projected, ctx)} of your ${money(limit, ctx)} budget, bills included.`
          : s.thisMonth.income > 0
            ? s.thisMonth.income - s.thisMonth.expense >= 0
              ? `So far this month you've kept about ${savingsRatePct(s.thisMonth.income, s.thisMonth.expense)}% of your income. Investments count as saved.`
              : `So far this month, spending is ${money(s.thisMonth.expense - s.thisMonth.income, ctx)} more than income.`
            : `So far this month you've spent ${money(s.thisMonth.expense, ctx)}.`,
        detail: thinCushion
          ? `Your cushion is thin — about ${s.netWorth.liquidityMonths.toFixed(1)} months of your spending and loan payments.`
          : overLines.length
            ? `${overLines.length} ${overLines.length === 1 ? 'budget is' : 'budgets are'} over: ${overLines.map(b => getCat(b.category).label).join(', ')}.`
            : `About ${s.netWorth.liquidityMonths.toFixed(1)} months of liquid cover at your usual spending.`,
      } };
    }
    case 'interpret.diagnostic': {
      // W5 (P3): the period the question named. A window shorter than a month ("this week") is
      // answered over its own dates; a month is compared with the months before it; a period
      // that cannot be placed is asked about, with no figures.
      const span = resolveDayWindow(statedPeriod(e), wallClock(ctx.tz));
      if (span) return lookupWindow(ctx, span);
      const period = monthAsked(e, ctx);
      if (!period) return needsPeriod('interpret', statedPeriod(e)!, 'this month, a named past month, or a window such as this week');
      const mk = period.monthKey;
      const when = period.isCurrent ? 'this month' : period.label;
      const spend = spendByCategory(ctx.transactions, mk, cur(ctx), ctx.rates);
      // v10.145.2 (eval, 23 Nov): "why does it say rent is below usual?" for a household with no rent entries was
      // answered about Travel. A named category with no entries at all is said plainly, with no model call.
      const askedCat = (typeof e.category === 'string' && e.category ? resolveCategoryId(e.category) : undefined)
        ?? spendingCategoryInWords(String(e.text ?? ''));
      // v10.150.1 (owner's Pip review) — "why is my loan payment spending so high" was answered "because it has risen by
      // 114%", against months that predated a loan. Each loan's payments, and why the month differs, said in code.
      if (askedCat && FIXED_COMMITMENTS.has(askedCat)) {
        const loans = loanPaymentsReply(ctx, mk, when);
        if (loans) return { kind: 'interpret', outcome: 'loan_payments', facts: {}, analysis: ["Listed each loan's payments"],
          vars: { message: loans.reply }, chips: loans.chips };
      }
      if (askedCat && !ctx.transactions.some(t => t.category === askedCat && t.type === 'expense')) {
        const label = getCat(askedCat).label;
        return { kind: 'interpret', outcome: 'no_category_entries', facts: {}, analysis: [`No ${label} entries found`],
          vars: { message: `There are no ${label} entries ${when} or before it, so there's nothing to compare: ${label} isn't above or below usual. If you pay for it, add it as an expense or a monthly bill and I'll track it from then.` },
          chips: [{ label: 'What did I spend most on?', prompt: `what did I spend the most on ${when}` }] };
      }
      // Biggest category vs its rolling average — the deterministic "why".
      let worst: { cat: string; now: number; avg: number; delta: number } | null = null;
      for (const [c, amt] of Object.entries(spend)) {
        if (FIXED_COMMITMENTS.has(c)) continue;   // v10.150.1: a loan payment is never "the main pull"
        const avg = categoryRollingAvg(ctx, c, 3, mk);
        const delta = amt - avg;
        if (avg > 0 && delta > 0 && isMaterialChange({ category: c, delta, monthlyIncome: ctx.summary.thisMonth.income, baseCurrency: cur(ctx),
          priorMonthsWithCategory: priorMonthsWith(ctx, c, mk) }) && (!worst || delta > worst.delta)) worst = { cat: c, now: amt, avg, delta };
      }
      const breakdown = categoryBreakdown(ctx, mk);
      const compared = `Compared each of ${breakdown.length} ${breakdown.length === 1 ? 'category' : 'categories'} with its usual month`;
      if (worst && worst.delta / Math.max(worst.avg, 1) >= 0.2) {
        const pct = Math.round((worst.delta / worst.avg) * 100);
        // The chips deliberately exclude "Why so high?" — this reply has just
        // said why, and the deck bans a chip that repeats the answer.
        return { kind: 'interpret', outcome: 'found', usesEstimate: categoryUsesEstimate(ctx, worst.cat),
          facts: {
            period: period.label,
            every_category_in_period: breakdown,
            spend_by_account: spendByAccount(ctx, mk),
            biggest_rise: {
              category: getCat(worst.cat).label,
              spent: money(worst.now, ctx),
              usual_month: money(worst.avg, ctx),
              above_usual: `${pct}%`,
            },
          },
          analysis: [compared, `${getCat(worst.cat).label} is furthest above its usual`],
          vars: {
            headline: `${getCat(worst.cat).label} is ${pct}% above your usual.`,
            detail: `It's at ${money(worst.now, ctx)} ${when} vs about ${money(worst.avg, ctx)} normally — that's the main pull on your cash.`,
          }, chips: [
            // v10.150.1: the category's name, never its id (the owner's chat showed "how much on loan_emi this month").
            { label: `See ${getCat(worst.cat).label}`, prompt: `how much on ${getCat(worst.cat).label.toLowerCase()} ${when}` },
            { label: 'Where can I cut back?', prompt: 'where can I cut back' },
          ] };
      }
      return { kind: 'interpret', outcome: 'clear',
        facts: { period: period.label, every_category_in_period: breakdown, spend_by_account: spendByAccount(ctx, mk),
          biggest_rise: 'nothing is well above its usual' },
        analysis: [compared, 'Nothing is running well above its usual'],
        vars: {
          detail: `your spending is tracking close to your normal pattern ${when}.`,
        }, chips: [
          { label: 'What did I spend most on?', prompt: `what did I spend the most on ${when}` },
        ] };
    }
    case 'interpret.budgets': {
      // W5 (P3): budgets are read for THIS month; "was I over budget in August?" is not answered
      // with October's lines.
      if (!asksAboutNow(e, ctx)) return needsPeriod('interpret', statedPeriod(e)!, "this month: your budgets as they stand now");
      // W5 (P1; owner decision): a month's verdict (over, close, pace) is for MONTH lines only. An
      // annual line is named, with no verdict, and points to Budgets.
      const monthLines = ctx.summary.budgets.filter(b => !b.annual);
      const annualLines = ctx.summary.budgets.filter(b => b.annual);
      const over = monthLines.filter(b => b.spentPct > 100);
      const near = monthLines.filter(b => b.spentPct > 80 && b.spentPct <= 100);
      // Track E, E5 (owner, E-6 and 14 Oct 2026): the month's TOTAL against all its spending, and the
      // spending nothing was allocated to — the Budgets page's figures (lib/budgetProgress).
      const monthTotal = ctx.summary.monthBudget;
      const notPlanned = (ctx.summary.budgetsNotPlanned ?? []).filter(b => !b.annual);
      const detail = over.length
        ? `${over.length} over: ${over.map(b => getCat(b.category).label).join(', ')}.`
        : notPlanned.length
          ? `spending in ${notPlanned.length} ${notPlanned.length === 1 ? 'category' : 'categories'} with no budget: ${notPlanned.map(b => getCat(b.category).label).join(', ')}.`
        : near.length
          ? `${near.length} close to the limit: ${near.map(b => getCat(b.category).label).join(', ')}.`
          : monthLines.length ? `all ${monthLines.length} budgets are on track.`
          : annualLines.length ? 'your budgets are annual — see Budgets for what is left this year.' : `you have no budgets yet.`;
      // Chips only when there is something to chase — "Budgets look healthy"
      // needs no follow-up, and an offer of one implies a problem there isn't.
      const worstBudget: { category: string } | undefined = over[0] ?? notPlanned[0] ?? near[0];
      const count = monthLines.length;
      // v10.46.0 (#66) — pace: a budget used faster than the month has gone is
      // "ahead of pace" even while under its limit. 60% used with 40% of the month
      // gone is the early warning "close to limit" only gives at 80%.
      const now = wallClock(ctx.tz);
      const monthGone = (now.getDate() / new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()) * 100;
      const onPace = monthLines.filter(b => b.spentPct <= monthGone).length;
      return { kind: 'interpret', outcome: 'ok',
        facts: {
          ...(monthTotal ? { month_budget: {
            total: money(monthTotal.limit, ctx),
            spent_on_everything: money(monthTotal.spent, ctx),
            // Crosses zero: `money()` would print an overspend as money left.
            left: signedMoney(monthTotal.left, ctx, 'left', 'over'),
            counts: 'all spending this month, in every category, planned or not',
          } } : {}),
          ...(notPlanned.length ? { not_planned_this_month: notPlanned.map(b => ({
            category: getCat(b.category).label,
            spent: money(b.spent, ctx),
            status: 'over: nothing was budgeted for this category this month',
          })) } : {}),
          ...(annualLines.length ? { annual_budgets: annualLines.map(b => annualBudgetNote(getCat(b.category).label)) } : {}),
          budgets_most_used_first: [...monthLines].sort((a, b) => b.spentPct - a.spentPct).map(b => ({
            category: getCat(b.category).label,
            limit: money(b.limit, ctx),
            used: `${Math.round(b.spentPct)}%`,
            status: b.spentPct > 100 ? 'over budget' : b.spentPct > 80 ? 'close to limit' : 'on track',
            pace: b.spentPct <= monthGone ? 'within pace' : 'ahead of pace',
          })),
          over_budget: over.map(b => getCat(b.category).label),
          close_to_limit: near.map(b => getCat(b.category).label),
          ...(count ? { within_pace: `${onPace} of ${count}`, month_gone: `${Math.round(monthGone)}%` } : {}),
        },
        analysis: [
          `Checked ${count} ${count === 1 ? 'budget' : 'budgets'} against spending`,
          over.length ? `${over.length} over budget` : near.length ? `${near.length} close to the limit` : 'All on track',
          ...(notPlanned.length ? [`Found spending in ${notPlanned.length} ${notPlanned.length === 1 ? 'category' : 'categories'} with no budget`] : []),
        ],
        vars: {
        headline: over.length || notPlanned.length ? 'Some budgets need attention.' : near.length ? 'A couple of budgets are getting close.' : 'Budgets look healthy.',
        detail,
      }, chips: worstBudget ? [
        { label: `Why is ${getCat(worstBudget.category).label} over?`, prompt: `why is my ${getCat(worstBudget.category).label.toLowerCase()} spending so high` },
        { label: 'Where can I cut back?', prompt: 'where can I cut back' },
      ] : undefined };
    }
    case 'interpret.debts': {
      const d = ctx.summary.debts;
      if (!d.length) return { kind: 'interpret', outcome: 'ok',
        facts: { debts: [], note: 'no debts recorded' }, analysis: ['Checked your debts — none recorded'],
        vars: { headline: "You're debt-free.", detail: 'Nothing to pay down right now.' } };
      // v10.38 (F10) — ONE total. This case used to sum the debts array while
      // `interpret.status` reported the live liabilities from the canonical net-worth
      // projection, so the same session saw ₹25,74,533 and ₹25,73,809.
      const totalDebt = ctx.summary.netWorth.totalLiabilities;
      const top = [...d].sort((a, b) => b.aprPct - a.aprPct)[0];
      const smallest = [...d].sort((a, b) => a.balance - b.balance)[0];
      const debtLabel = (x: { type: string }) => getCat(x.type).label || x.type;
      return { kind: 'interpret', outcome: 'ok',
        facts: {
          total_owed: money(totalDebt, ctx),
          debts_highest_rate_first: debtFacts(ctx),
          avalanche_pays_first: `${debtLabel(top)} (highest interest rate, saves the most interest)`,
          snowball_pays_first: `${debtLabel(smallest)} (smallest balance, quickest to clear)`,
          // v10.107.0 — the strategy the household chose in Debts, so the answer starts from it.
          ...(ctx.profile?.payoffStrategy ? {
            your_chosen_strategy: ctx.profile.payoffStrategy === 'snowball'
              ? 'snowball (smallest balance first)' : 'avalanche (highest interest rate first)',
            your_strategy_pays_first: debtLabel(ctx.profile.payoffStrategy === 'snowball' ? smallest : top),
          } : {}),
        },
        analysis: [
          `Reviewed ${d.length} ${d.length === 1 ? 'debt' : 'debts'}`,
          'Ranked them by interest rate and by balance',
        ],
        vars: {
          headline: `You owe ${money(totalDebt, ctx)} across ${d.length} debt${d.length === 1 ? '' : 's'}.`,
          detail: `Highest rate: ${getCat(top.type).label || top.type} at ${top.aprPct}% — the avalanche method targets it first.`,
        } };
    }
    case 'interpret.bills': {
      // v10.46.0 — dates compared as local `YYYY-MM-DD` strings, as the ledger
      // stores them. `new Date(nextDueDate)` is UTC midnight, which set against a
      // local midnight dropped or kept a bill due today depending on the time zone.
      // Bills are EXPENSE schedules: a salary is not a bill.
      const now = wallClock(ctx.tz);
      const today = isoDay(now);
      const weekEnd = isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 6));
      const monthAgo = isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 45));
      const bills = (ctx.recurring ?? [])
        .filter(r => r.active !== false && (r.transactionTemplate.type ?? 'expense') === 'expense')
        .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
      const upcoming = bills.filter(r => r.nextDueDate >= today);
      const thisWeek = upcoming.filter(r => r.nextDueDate <= weekEnd);
      // v10.148.0 (Pip review) — "what bills do I still have to pay this month?" is answered for the month:
      // what is still due between today and month-end (was: this week, then next month's rent).
      const monthEnd = isoDay(new Date(now.getFullYear(), now.getMonth() + 1, 0));
      const stated = statedPeriod(e);
      // v10.150.1 (owner's Pip review) — "what bills do I still have to pay this month?" was answered for this week
      // when the model left the period out: the person's own words decide it too.
      const monthScope = ((!!stated && /\bmonth\b/i.test(stated)) || /\b(this|current|rest of (the|this)) month\b|\bbefore (the )?month[- ]end\b/.test(normalise(String(e.text ?? ''))))
        && asksAboutNow(e, ctx);
      const restOfMonth = upcoming.filter(r => r.nextDueDate <= monthEnd);
      // v10.150.1 — a loan payment due is money still to pay: listed with the bills (it was left out entirely).
      const loanFact = (d: Debt) => ({ category: 'Loan payment', amount: money(d.minimumPayment, ctx), due: dayMonth(d.dueDate!), posts: 'from the loan' });
      const loansDue = (until: string) => payingLoans(ctx).filter(d => d.minimumPayment > 0 && !!d.dueDate && d.dueDate >= today && d.dueDate <= until);
      const loansThisMonth = loansDue(monthEnd);
      const loansThisWeek = loansDue(weekEnd);
      // Waiting on the user: due, not self-posting, not so old it is corrupt data.
      const awaiting = bills.filter(r => r.nextDueDate < today && r.nextDueDate >= monthAgo && !r.autoConfirm);
      const billFact = (r: RecurringSchedule) => ({
        // The category label, NOT `transactionTemplate.description`: the description
        // is user-authored text that SafeSummary excludes from egress.
        category: getCat(r.transactionTemplate.category).label,
        amount: money(r.transactionTemplate.amount, ctx),
        // v10.148.0 (design audit H6) — the date in words ("27 Dec"); the model copied ISO dates verbatim.
        due: dayMonth(r.nextDueDate),
        posts: r.autoConfirm ? 'automatically' : 'after you approve it',
      });
      if (!upcoming.length && !awaiting.length && !(monthScope ? loansThisMonth : loansThisWeek).length) return { kind: 'interpret', outcome: 'ok',
        facts: { upcoming_soonest_first: [], due_this_week: [] }, analysis: ['Looked for upcoming bills — none tracked'],
        vars: { headline: 'No upcoming bills tracked.', detail: 'Add a recurring schedule to see what is due.' } };
      // W3b (D14): one currency per household — every bill counts at face value.
      const loanSum = (ds: Debt[]) => ds.reduce((s, d) => s + d.minimumPayment, 0);
      const weekTotal = thisWeek.reduce((s, r) => s + (r.transactionTemplate.amount || 0), 0) + loanSum(loansThisWeek);
      const monthTotal = restOfMonth.reduce((s, r) => s + (r.transactionTemplate.amount || 0), 0) + loanSum(loansThisMonth);
      const soon = (monthScope ? restOfMonth : upcoming).slice(0, 3);
      const detail = [
        ...soon.map(r => `${r.transactionTemplate.description || getCat(r.transactionTemplate.category).label} (${dayMonth(r.nextDueDate)})`),
        ...(monthScope ? loansThisMonth : loansThisWeek).map(d => `${d.name} loan payment (${dayMonth(d.dueDate!)})`),
      ].join(', ');
      if (monthScope) {
        const count = restOfMonth.length + loansThisMonth.length;
        return { kind: 'interpret', outcome: 'ok',
          facts: {
            question_is_about: 'the rest of this month (today to month-end); answer for that period only',
            still_due_this_month: [...restOfMonth.map(billFact), ...loansThisMonth.map(loanFact)],
            still_due_this_month_count: String(count),
            total_still_due_this_month: count ? money(monthTotal, ctx) : 'nothing left to pay this month',
            ...(awaiting.length ? { overdue_waiting_for_your_approval: awaiting.map(billFact) } : {}),
          },
          analysis: [
            count ? `Found ${count} ${count === 1 ? 'payment' : 'payments'} still due before month-end, loan payments included` : 'Nothing left to pay before month-end',
            ...(awaiting.length ? [`${awaiting.length} past due and waiting for your approval`] : []),
          ],
          vars: count
            ? { headline: `${count} payment${count === 1 ? '' : 's'} still to make this month, ${money(monthTotal, ctx)} in all.`, detail }
            : { headline: 'Nothing left to pay this month.', detail: 'Every bill for this month is paid or posted.' } };
      }
      return { kind: 'interpret', outcome: 'ok',
        facts: {
          due_this_week: [...thisWeek.map(billFact), ...loansThisWeek.map(loanFact)],
          due_this_week_count: String(thisWeek.length + loansThisWeek.length),
          total_due_this_week: !(thisWeek.length + loansThisWeek.length) ? 'nothing due this week'
            : money(weekTotal, ctx),
          upcoming_soonest_first: soon.map(billFact),
          ...(awaiting.length ? { overdue_waiting_for_your_approval: awaiting.map(billFact) } : {}),
        },
        analysis: [
          thisWeek.length ? `Found ${thisWeek.length} ${thisWeek.length === 1 ? 'bill' : 'bills'} due in the next 7 days` : 'Nothing due in the next 7 days',
          ...(awaiting.length ? [`${awaiting.length} past due and waiting for your approval`] : []),
        ],
        vars: { headline: `Next up: ${soon.length} bill${soon.length === 1 ? '' : 's'}.`, detail } };
    }

    // ── Forecast (Planner-grounded) ──────────────────────────────────────────────
    case 'forecast.affordability': {
      // No chip: the reply itself asks "how much?", and a chip that repeats the
      // answer is exactly what the deck's rule forbids.
      if (e.amount == null) return { kind: 'forecast', outcome: 'missing_amount', vars: {},
        facts: { needs: 'the purchase amount' }, analysis: ['Need the purchase amount to check affordability'] };
      // v10.154.0 (owner decision 19 Dec 2026) — next month counts next month's expected income and bills (lib/pipNextMonth).
      if (asksAboutNextMonth(String(e.text ?? ''), typeof e.period === 'string' ? e.period : undefined)) {
        const freeToday = freeToSpend(ctx.summary.netWorth, ctx.summary.netWorth.cardDues) - (ctx.summary.thisMonth.billsDue ?? 0);
        const position = nextMonthPosition({ freeToday, transactions: ctx.transactions, schedules: ctx.recurring ?? [], debts: ctx.debts,
          baseCurrency: ctx.baseCurrency, rates: ctx.rates, thisMonth: nowMonthKey(ctx.tz) });
        return { kind: 'forecast', outcome: 'next_month_afford', facts: {},
          analysis: ["Took today's free cash", "Added next month's expected income", "Took off next month's bills and loan payments"],
          vars: { message: nextMonthReply(Math.round(e.amount), position, n => money(n, ctx), ctx.summary.netWorth.setAsideHeld ?? 0) } };
      }
      // W5 (P3): affordability is checked against THIS month's budget and the money free today.
      // A purchase in another month ("in December") is not answered with this month's figures.
      if (!asksAboutNow(e, ctx)) {
        return needsPeriod('forecast', statedPeriod(e)!, "this month: a purchase is checked against this month's budget and the money free today");
      }
      // v10.38 — ONE liquidity source (the canonical net-worth projection, which
      // includes live account balances) and ONE spend baseline. The old
      // `liquidAssets(ctx.assets)` read the assets array only, so this seam and
      // `interpret.status` reported 1.2 and 68.6 months of cover for the same money.
      const liquid = ctx.summary.netWorth.liquidAssets;
      const basis = basisOf(ctx);
      const floor = emergencyFloor(ctx);
      // v10.39.1 (P19) — the card bill is paid from this same money, so it comes off
      // before anything is "spare".
      const dues = ctx.summary.netWorth.cardDues;
      // v10.148.0 (Pip review) — the bills still due this month are spoken for too ("free after card dues" did not
      // take off the rent due on the 27th).
      const billsDue = ctx.summary.thisMonth.billsDue ?? 0;
      // v10.155.0 (F1): money set aside is not free to spend (freeToSpend).
      const free = freeToSpend(ctx.summary.netWorth, dues) - billsDue;
      const headroom = free - floor;
      // v10.48.1 — WHAT DECIDES THE ANSWER. It used to be the savings floor alone: a
      // household already below its floor was told "₹5 would dip into the safety floor,
      // shortfall ₹44,831" for a cup of tea (production, 27 Sep). Now:
      //   1. the purchase's category budget this month, when it has one ("tea" → Food &
      //      Dining), and
      //   2. whether the money free after card dues covers it.
      // The safety floor is a SOFT constraint: stated separately, as a risk, and never
      // the verdict (owner's rule, 27 Sep).
      const category = purchaseCategory(e);
      const label = category ? getCat(category).label : undefined;
      const mk = nowMonthKey(ctx.tz);
      // W5 (P1; owner decision): an ANNUAL budget gives no verdict here. Its limit is for the year,
      // and "₹60,000 left" said of a Travel budget 97% spent was the bug. The verdict then rests on
      // the money free after card dues, and the facts point to Budgets.
      const anyLine = category ? categoryBudget(ctx, category, mk) : undefined;
      const annualOnly = anyLine?.annual === true;
      const line = anyLine && !annualOnly ? anyLine : undefined;
      const lineLeft = category && line
        ? line.limit - (spendByCategory(ctx.transactions, mk, cur(ctx), ctx.rates)[category] || 0)
        : undefined;
      const covered = e.amount <= free;
      const inBudget = lineLeft == null || e.amount <= lineLeft;
      const outcome = !covered ? 'tight' : !inBudget ? 'over_budget' : 'fits';
      const verdict = !covered ? (billsDue > 0 ? "more than the money free after card dues and this month's bills" : 'more than the money free after card dues')
        : !inBudget ? `over the ${label} budget this month`
        : line ? `fits the ${label} budget this month` : 'fits';
      const floorPosition = headroom < 0 ? 'already below the safety floor, before this purchase'
        : headroom < e.amount ? 'this purchase would take savings below the safety floor'
        : 'savings stay above the safety floor';
      const affordFacts = {
        purchase: money(e.amount, ctx),
        ...(label ? { what_it_is_for: label } : {}),
        ...(line && lineLeft != null ? {
          budget_this_month: money(line.limit, ctx),
          budget_left_this_month: signedMoney(lineLeft, ctx, 'left', 'over'),
          budget_left_after_purchase: signedMoney(lineLeft - e.amount, ctx, 'left', 'over'),
        } : label && annualOnly ? { budget_this_month: annualBudgetNote(label) }
          : label ? { budget_this_month: `no ${label} budget this month` } : {}),
        liquid_savings: netMoney(liquid, ctx),
        ...setAsideFact(ctx),
        card_dues_to_pay: money(dues, ctx),
        ...(billsDue > 0 ? { bills_still_due_this_month: money(billsDue, ctx) } : {}),
        free_to_spend_after_card_dues: signedMoney(free, ctx, 'free', 'short'),
        free_after_purchase: signedMoney(free - e.amount, ctx, 'free', 'short'),
        verdict,
        verdict_rests_on: (line ? `the ${label} budget and ` : '') + (billsDue > 0
          ? "the money free after card dues and this month's remaining bills" : 'the money free after card dues'),
        typical_monthly_spending: money(basis.averageMonthly, ctx),
        typical_essential_monthly: money(basis.averageEssential, ctx),
        typical_discretionary_monthly: money(basis.averageDiscretionary, ctx),
        months_considered: basisLabel(ctx),
        // The soft constraint, for its own paragraph (PHRASE_SYSTEM).
        safety_floor: money(floor, ctx),
        safety_floor_basis: `three months of your typical essential spending, averaged over ${basisLabel(ctx)}`,
        // Signed: this crosses zero, and `money()` would print a deficit as a surplus.
        headroom_against_floor: signedMoney(headroom, ctx),
        safety_floor_note: floorPosition,
        safety_floor_is: 'a risk to know about, not the verdict',
      };
      const affordAnalysis = [
        ...(line ? [`Checked what is left in your ${label} budget this month`] : []),
        'Totalled your liquid savings',
        ...(dues > 0 ? ['Set aside what your credit cards owe'] : []),
        ...(billsDue > 0 ? ["Set aside this month's bills still to pay"] : []),
        'Compared the purchase with the money free after card dues',
        `Noted where your savings stand against a three-month safety floor (averaged over ${basisLabel(ctx)})`,
      ];
      if (outcome === 'fits') {
        const aboveFloorAfter = headroom - e.amount;
        return { kind: 'forecast', outcome: 'fits',
          facts: { ...affordFacts, ...(aboveFloorAfter >= 0 ? { left_above_floor_after: money(aboveFloorAfter, ctx) } : {}) },
          // v10.47.0 — the WhatsApp card says "…would still leave about ₹X above your safety
          // floor", so its figures go out only when that sentence is true.
          ...(aboveFloorAfter >= 0 ? { amounts: {
            purchase: Math.round(e.amount), cushion: Math.round(aboveFloorAfter), floor: Math.round(floor),
            free_to_spend: Math.round(free),
          } } : {}),
          analysis: affordAnalysis,
          // W5 (P2): both cross zero ('fits' does not need to be above the floor).
          vars: { amount: money(e.amount, ctx), headroom: signedMoney(headroom, ctx), cushion: signedMoney(aboveFloorAfter, ctx) },
          // v10.148.0 (Pip review) — a chip that follows on from "yes": record it when it happens (a proposal to
          // confirm, nothing saved), rather than an unrelated "how long would my savings last?".
          chips: [{ label: 'Log it when I spend it', prompt: `spent ${Math.round(e.amount)} on ${(label ?? 'it').toLowerCase()}` }] };
      }
      if (outcome === 'over_budget') {
        return { kind: 'forecast', outcome: 'over_budget',
          facts: { ...affordFacts, over_budget_by: money(e.amount - (lineLeft ?? 0), ctx) },
          analysis: affordAnalysis,
          vars: { amount: money(e.amount, ctx), category: label ?? '' },
          chips: [
            { label: 'Where can I cut back?', prompt: 'where can I cut back' },
            { label: `How much on ${label} this month?`, prompt: `how much on ${(label ?? '').toLowerCase()} this month` },
          ] };
      }
      // More than the money free after card dues. Not a flat "no": the chips are the way forward.
      return { kind: 'forecast', outcome: 'tight',
        facts: { ...affordFacts, shortfall: money(e.amount - Math.max(0, free), ctx) },
        analysis: affordAnalysis,
        vars: { amount: money(e.amount, ctx), shortfall: money(e.amount - Math.max(0, free), ctx) },
        chips: [
          { label: 'Where can I cut back?', prompt: 'where can I cut back' },
          { label: 'How long would my savings last?', prompt: 'how long would my savings last' },
        ] };
    }
    case 'forecast.runway': {
      // Same single source as affordability and status (v10.38).
      const liquid = ctx.summary.netWorth.liquidAssets;
      const basis = basisOf(ctx);
      // W8a (audit FE-PIP-13): no spending history → no runway figure. The old fallback divided by
      // "EMI + 1" (a sentinel, not a spend) and stated the result as a fact.
      if (!(basis.averageMonthly > 0)) {
        return { kind: 'forecast', outcome: 'no_history',
          facts: {
            liquid_savings: netMoney(liquid, ctx),
            months_money_would_last: 'not enough spending history yet to estimate',
            what_is_needed: 'a month or two of recorded spending, so a typical month can be measured',
          },
          analysis: ['Totalled your liquid savings', 'Looked for a typical month of spending — none recorded yet'],
          vars: {}, chips: [
          { label: 'Add an expense', prompt: 'log an expense' },
          { label: 'What is my net worth?', prompt: 'what is my net worth' },
        ] };
      }
      // Track E, E4 (E-9): the summary's two labelled figures, the ones Net Worth and Reports show.
      // v10.153.0: the monthly outflow is spending + full loan payments (owner decision 19 Dec 2026).
      const burn = basis.averageCommitted;
      const months = ctx.summary.netWorth.liquidityMonths;
      const essentialMonths = ctx.summary.netWorth.essentialMonths;
      return { kind: 'forecast', outcome: 'ok',
        facts: {
          months_money_would_last: months.toFixed(1),
          which_figure: 'months_money_would_last is at your usual spending and loan payments; months_on_essentials_only assumes only essential spending and loan payments continued',
          months_on_essentials_only: essentialMonths != null ? essentialMonths.toFixed(1) : 'no essential spending recorded in these months',
          liquid_savings: netMoney(liquid, ctx),
          typical_monthly_spending_and_loan_payments: money(burn, ctx),
          typical_monthly_spending: money(basis.averageMonthly, ctx),
          typical_essential_monthly: money(basis.averageEssential, ctx),
          typical_discretionary_monthly: money(basis.averageDiscretionary, ctx),
          months_considered: basisLabel(ctx),
          largest_categories_this_month: categoryBreakdown(ctx).slice(0, 5),
        },
        analysis: [
          'Totalled your liquid savings',
          `Averaged your spending over ${basisLabel(ctx)}`,
          'Measured how many months the savings would cover',
        ],
        vars: { months: months.toFixed(1) }, chips: [
        { label: 'Where can I cut back?', prompt: 'where can I cut back' },
        { label: 'What is driving my spending?', prompt: 'where is my money going' },
      ] };
    }
    case 'forecast.prescriptive': {
      const target = e.amount;
      // W5 (P3): the month the question named ("where could I have cut back in August?"); one
      // that cannot be placed is asked about, with no figures.
      let period = monthAsked(e, ctx);
      if (!period) return needsPeriod('forecast', statedPeriod(e)!, 'this month or a named past month');
      // v10.150.1 (owner's Pip review) — "where can I save money" on 1 Dec was told "you have no spending this month".
      // With no month named and nothing spent yet this month, the last completed month is the one to look at.
      if (!statedPeriod(e) && period.isCurrent
        && !Object.keys(spendByCategory(ctx.transactions, period.monthKey, cur(ctx), ctx.rates)).length) {
        period = resolvePeriod('last month', wallClock(ctx.tz)) ?? period;
      }
      const mk = period.monthKey;
      const spend = spendByCategory(ctx.transactions, mk, cur(ctx), ctx.rates);
      // Rank "want" categories by overage vs rolling average — least-painful trims.
      let best: { cat: string; over: number } | null = null;
      // Whether `best.over` is an amount ABOVE usual, or (fallback) the category's
      // whole spend because there is no history yet. The model must not describe a
      // total as an overage, so the facts say which one it is.
      let basis: 'above_usual' | 'total_spent' = 'above_usual';
      // v10.150.1 (owner's Pip review) — "cut back on Shopping by ₹760" was one bike helmet: a category with no usual
      // month yet counted its whole spend as "above usual". Only a category with history can be above its usual;
      // with none, the fallback needs a habit (three or more entries), never a single purchase. Loans never.
      const breakdown = categoryBreakdown(ctx, mk);
      for (const [c, amt] of Object.entries(spend)) {
        if (NEEDS_WANTS_MAP[c] !== 'want' || FIXED_COMMITMENTS.has(c)) continue;
        const avg = categoryRollingAvg(ctx, c, 3, mk);
        if (avg <= 0) continue;
        const over = amt - avg;
        if (over > 0 && (!best || over > best.over)) best = { cat: c, over };
      }
      if (!best) {
        // fall back to the biggest discretionary category that is a habit this month
        const top = Object.entries(spend).filter(([c]) => NEEDS_WANTS_MAP[c] === 'want' && !FIXED_COMMITMENTS.has(c)
          && Number(breakdown.find(r => r.category === getCat(c).label)?.entries ?? 0) >= 3)
          .sort(([, a], [, b]) => b - a)[0];
        if (top) { best = { cat: top[0], over: top[1] }; basis = 'total_spent'; }
      }
      const when = period.isCurrent ? 'this month' : period.label;
      // v10.38 (F4) — advice sees the POSITION, not just this month's categories.
      // Without it, "what should I do?" could only suggest trimming the largest
      // discretionary line — ₹54 for a household with a 95% savings rate and a
      // mortgage at 8.75%. The biggest lever is rarely a category.
      const prescriptiveFacts = {
        savings_goal: target ? money(target, ctx) : 'not specified',
        // The month the categories below are from; the position is as of today.
        categories_period: period.label,
        ...positionFacts(ctx),
        debts_highest_rate_first: debtFacts(ctx),
        // v10.39 (P4) — "what should I sell?" needs to see WHAT is owned, and how
        // quickly each part could be reached. The answer still must not recommend
        // selling a specific holding (PHRASE_SYSTEM), but it can now name what
        // exists rather than declining for want of a list.
        what_you_own: assetsByLiquidity(ctx),
        discretionary_categories: breakdown.filter(r => r.kind === 'discretionary'),
        essential_categories: breakdown.filter(r => r.kind === 'essential'),
      };
      const compared = `Compared ${breakdown.length} ${breakdown.length === 1 ? 'category' : 'categories'} with your usual month`;
      const positionRead = 'Read your income, savings rate, cushion and debts';
      if (!best) return { kind: 'forecast', outcome: 'ok', vars: { months: '0' },
        facts: { ...prescriptiveFacts, note: `no discretionary category is above its usual month ${when}, and no discretionary habit to trim: a one-off purchase is not a pattern to cut. The bigger lever is the position: cushion, savings rate and the highest-rate debt` },
        analysis: [positionRead, compared, 'No discretionary spending found to trim'] };
      return { kind: 'forecast', outcome: 'suggest',
        facts: {
          ...prescriptiveFacts,
          easiest_trim: getCat(best.cat).label,
          easiest_trim_figure: money(best.over, ctx),
          easiest_trim_figure_means: basis === 'above_usual'
            ? 'how much this category is above its usual month'
            : `total spent in this category ${when} (no history yet to compare)`,
        },
        analysis: [
          positionRead,
          compared,
          'Separated discretionary spending from essentials',
          `${getCat(best.cat).label} is the easiest place to trim`,
        ],
        vars: {
          target: target ? money(target, ctx) : 'some room',
          category: getCat(best.cat).label.toLowerCase(),
          over: money(best.over, ctx),
        } };
    }

    // ── v10.107.0 — the planner ────────────────────────────────────────────────────
    case 'interpret.review': {
      // The month named; with none, the LAST COMPLETED month (a review of this month is "so far").
      const stated = statedPeriod(e);
      const period = stated ? resolvePeriod(stated, wallClock(ctx.tz)) : null;
      if (stated && !period) return needsPeriod('interpret', stated, 'a named past month, or this month so far');
      const mk = period ? period.monthKey : addMonths(nowMonthKey(ctx.tz), -1);
      const isCurrent = mk === nowMonthKey(ctx.tz);
      const label = isCurrent ? `${monthLabel(mk)} so far` : monthLabel(mk);
      const r = monthReview(ctx, mk);
      if (r.income === 0 && r.spending === 0) {
        return { kind: 'interpret', outcome: 'no_activity',
          facts: { review_month: label, note: `nothing recorded in ${monthLabel(mk)}` },
          analysis: [`Looked for activity in ${monthLabel(mk)} — none recorded`], vars: {},
          chips: [{ label: 'How am I doing?', prompt: 'How am I doing financially?' }] };
      }
      const comparison = isCurrent
        // A part month is compared with the same days of last month, never with a whole usual month.
        ? samePointFacts(ctx, r.spending)
        : r.usual != null ? {
          usual_month_spending: money(r.usual, ctx),
          usual_is: `the average of ${baselineLabel(r.usualMonths)}`,
          // v10.150.1 (owner's Pip review) — "You saved ₹X. This was ₹Y more than you usually spend" mixed saving and
          // spending. The comparison is a full phrase about SPENDING, so it can't be attached to the amount saved.
          spending_compared_with_usual: `spending was ${signedMoney(r.spending - r.usual, ctx, 'above', 'below')} the usual month (this compares spending, not savings)`,
        } : { usual_month_spending: 'no earlier month to compare with yet' };
      return { kind: 'interpret', outcome: 'ok',
        facts: {
          review_month: label,
          ...(isCurrent ? { month_in_progress: 'yes: these are the figures so far' } : {}),
          income: money(r.income, ctx),
          spending: money(r.spending, ctx),
          left_over: signedMoney(r.net, ctx, 'saved', 'overspent'),
          savings_rate: r.income > 0 ? `${Math.round((r.net / r.income) * 100)}%` : 'no income recorded',
          ...comparison,
          biggest_changes_against_usual: r.changes,
          ...(r.trim ? {
            easiest_trim: getCat(r.trim.c).label,
            easiest_trim_figure: money(r.trim.over, ctx),
            easiest_trim_figure_means: 'how much this discretionary category was above its usual month',
          } : {}),
          ...(isCurrent ? {
            budgets_over_limit: ctx.summary.budgets.filter(b => !b.annual && b.spentPct > 100).map(b => getCat(b.category).label),
          } : {}),
        },
        analysis: [
          `Totalled income and spending for ${label}`,
          isCurrent ? 'Compared it with the same point last month' : 'Compared it with your usual month',
          'Found the categories that moved most',
        ],
        vars: {},
        chips: [
          { label: 'Where can I cut back?', prompt: 'where can I cut back' },
          { label: 'Where should spare money go?', prompt: 'Where should my spare money go each month?' },
        ] };
    }

    case 'interpret.subscriptions': {
      const { rows, yearly, byCategory } = billReview(ctx);
      if (!rows.length) {
        return { kind: 'interpret', outcome: 'none',
          facts: { bills: [], note: 'no active bills or subscriptions are set up as recurring schedules' },
          analysis: ['Looked for active bills and subscriptions — none set up'], vars: {},
          chips: [{ label: 'Spend this month', prompt: 'How much did I spend this month?' }] };
      }
      const basis = basisOf(ctx);
      const monthly = Math.round(yearly / 12);
      const repeats = [...byCategory.entries()].filter(([, n]) => n > 1)
        .map(([c, n]) => ({ category: getCat(c).label, bills: String(n) }));
      const changed = rows.filter(x => x.lastAmount != null && x.lastAmount !== x.amount);
      return { kind: 'interpret', outcome: 'ok',
        facts: {
          bills_by_cost_over_next_12_months: rows.slice(0, 8).map(x => ({
            category: getCat(x.r.transactionTemplate.category).label,
            amount_each_time: money(x.amount, ctx),
            times_in_next_12_months: String(x.times),
            cost_over_next_12_months: money(x.yearly, ctx),
            posts: x.r.autoConfirm ? 'automatically' : 'after you approve it',
            ...(x.lastAmount != null && x.lastAmount !== x.amount ? {
              last_posted_at: money(x.lastAmount, ctx),
              next_amount_compared_with_last: signedMoney(x.amount - x.lastAmount, ctx, 'higher', 'lower'),
            } : {}),
          })),
          bills_counted: String(rows.length),
          total_over_next_12_months: money(yearly, ctx),
          about_per_month: money(monthly, ctx),
          ...(basis.averageMonthly > 0 && !basis.partialMonthOnly
            ? { share_of_usual_monthly_spending: `${Math.round((monthly / basis.averageMonthly) * 100)}%` } : {}),
          ...(repeats.length ? { categories_with_more_than_one_bill: repeats } : {}),
          ...(changed.length ? { bills_whose_amount_changed: String(changed.length) } : {}),
          left_out: 'loan EMIs: they are paid through the loan, not as bills',
        },
        analysis: [
          `Found ${rows.length} active ${rows.length === 1 ? 'bill' : 'bills'}`,
          'Worked out what each costs over the next 12 months from its own schedule',
          ...(changed.length ? ['Checked each against the amount it last posted at'] : []),
        ],
        vars: {},
        chips: [
          { label: 'Upcoming bills', prompt: 'What are my upcoming bills?' },
          { label: 'Where can I cut back?', prompt: 'where can I cut back' },
        ] };
    }

    case 'forecast.emergency_fund': {
      const basis = basisOf(ctx);
      const c = cushionPosition(ctx);
      if (!(basis.averageEssential > 0)) {
        return { kind: 'forecast', outcome: 'no_history',
          facts: {
            target: 'not enough essential spending recorded yet to measure',
            what_is_needed: 'a month or two of recorded spending in essential categories (rent, groceries, bills), so three months of essentials can be measured',
            liquid_savings: netMoney(c.liquid, ctx),
          },
          analysis: ['Looked for a typical month of essential spending — not enough recorded yet'], vars: {},
          chips: [{ label: 'Add an expense', prompt: 'log an expense' }] };
      }
      const tm = typicalMonth(ctx);
      const plan = c.gap > 0 && tm ? monthsToSave(ctx, c.gap, tm.surplus) : null;
      return { kind: 'forecast', outcome: c.gap > 0 ? 'building' : 'reached',
        facts: {
          target: money(c.target, ctx),
          target_is: `three months of your typical essential spending and loan payments, ${money(basis.averageEssentialCommitted, ctx)} a month, averaged over ${basisLabel(ctx)}`,
          liquid_savings: netMoney(c.liquid, ctx),
          card_dues_to_pay: money(c.dues, ctx),
          cushion_after_card_dues: signedMoney(c.free, ctx, 'available', 'short'),
          months_of_cover_on_essentials_only: coverFacts(ctx).months_of_cover_on_essentials_only,
          ...(c.gap > 0
            ? { still_to_put_aside: money(c.gap, ctx) }
            : { status: 'the cushion is already at or above three months of essentials', above_target_by: money(c.free - c.target, ctx) }),
          ...(tm ? {
            usual_monthly_income: money(tm.income, ctx),
            usual_monthly_spending: money(tm.spending, ctx),
            usually_left_over_each_month: signedMoney(tm.surplus, ctx, 'left over', 'short'),
          } : { usually_left_over_each_month: 'not enough completed months to measure yet' }),
          ...(c.gap > 0 && tm ? (plan
            ? { months_to_reach_target: monthsWord(plan.months), reached_by: plan.by,
              assumes: 'everything usually left over each month goes to the cushion' }
            : { months_to_reach_target: 'not at the current pattern: a usual month leaves nothing over' }) : {}),
        },
        analysis: [
          `Measured three months of essential spending over ${basisLabel(ctx)}`,
          'Totalled your liquid savings, after card dues',
          ...(tm ? ['Worked out what a usual month leaves over'] : []),
        ],
        vars: {},
        chips: [
          { label: 'Where can I cut back?', prompt: 'where can I cut back' },
          { label: 'Where should spare money go?', prompt: 'Where should my spare money go each month?' },
        ] };
    }

    case 'forecast.surplus': {
      // A fixed order, the same for every household; the figures are the household's own. No products.
      const tm = typicalMonth(ctx);
      const c = cushionPosition(ctx);
      const expensive = [...ctx.summary.debts]
        .filter(d => d.aprPct >= EXPENSIVE_DEBT_APR && d.balance > 0)
        .sort((a, b) => b.aprPct - a.aprPct);
      const bills30 = billsDueWithin(ctx, 30);
      const steps = [
        { step: '1', what: 'pay credit card dues in full',
          status: c.dues > 0 ? 'to do' : 'done: no card dues', ...(c.dues > 0 ? { amount: money(c.dues, ctx) } : {}) },
        { step: '2', what: 'build the cushion to three months of essential spending',
          status: c.gap > 0 ? 'to do' : 'done', target: money(c.target, ctx),
          ...(c.gap > 0 ? { still_to_put_aside: money(c.gap, ctx) } : {}) },
        { step: '3', what: `clear debts charging ${EXPENSIVE_DEBT_APR}% interest or more, highest rate first`,
          status: expensive.length ? 'to do' : 'done: none',
          ...(expensive.length ? { debts: expensive.map(d => ({ debt: getCat(d.type).label || d.type, balance: money(d.balance, ctx), interest_rate: `${d.aprPct}%` })) } : {}) },
        { step: '4', what: 'keep enough aside for bills due in the next 30 days',
          status: bills30 > 0 ? 'to do' : 'done: no bills due', ...(bills30 > 0 ? { amount: money(bills30, ctx) } : {}) },
        { step: '5', what: 'long-term saving or investing for goals you choose — I do not pick funds, stocks or policies',
          status: 'after the steps above' },
      ];
      const next = steps.find(s => s.status === 'to do') ?? steps[4];
      return { kind: 'forecast', outcome: 'plan',
        facts: {
          ...(tm ? {
            usual_monthly_income: money(tm.income, ctx),
            usual_monthly_spending: money(tm.spending, ctx),
            usually_left_over_each_month: signedMoney(tm.surplus, ctx, 'left over', 'short'),
            months_considered: basisLabel(ctx),
          } : { usually_left_over_each_month: 'not enough completed months to measure yet' }),
          plan_in_order: steps,
          next_step: next.what,
          rule: 'this order is general good practice, the same for every household; the figures are yours',
        },
        analysis: [
          ...(tm ? ['Worked out what a usual month leaves over'] : []),
          'Checked card dues, your cushion, expensive debts and bills due in 30 days',
          'Put them in the usual order of priority',
        ],
        vars: {},
        chips: [
          { label: 'Emergency fund plan', prompt: 'How do I build my emergency fund?' },
          { label: 'Debt strategy', prompt: 'Tell me about my debts and the best payoff strategy.' },
        ] };
    }

    case 'forecast.save_for': {
      if (e.amount == null) {
        return { kind: 'forecast', outcome: 'missing_amount', vars: {},
          facts: { needs: 'the price of what you are saving for' },
          analysis: ['Need the price to work out how long it takes'] };
      }
      const c = cushionPosition(ctx);
      const tm = typicalMonth(ctx);
      const category = purchaseCategory(e);
      const price = Math.round(e.amount);
      const aboveCushion = Math.max(0, c.free - c.target);
      const stillToSave = Math.max(0, price - aboveCushion);
      const plan = stillToSave > 0 && tm ? monthsToSave(ctx, stillToSave, tm.surplus) : null;
      const outcome = stillToSave === 0 ? 'ready' : plan ? 'plan' : 'no_surplus';
      return { kind: 'forecast', outcome,
        facts: {
          price: money(price, ctx),
          ...(category ? { what_it_is_for: getCat(category).label } : {}),
          cushion_target: money(c.target, ctx),
          cushion_after_card_dues: signedMoney(c.free, ctx, 'available', 'short'),
          already_above_cushion: money(aboveCushion, ctx),
          still_to_save: money(stillToSave, ctx),
          ...(tm ? {
            usually_left_over_each_month: signedMoney(tm.surplus, ctx, 'left over', 'short'),
            months_considered: basisLabel(ctx),
          } : { usually_left_over_each_month: 'not enough completed months to measure yet' }),
          ...(stillToSave === 0
            ? { months_to_save: 'none: it can be paid from money above your cushion today' }
            : plan ? { months_to_save: monthsWord(plan.months), ready_by: plan.by }
            : { months_to_save: tm ? 'not at the current pattern: a usual month leaves nothing over' : 'not enough history to estimate' }),
          assumes: 'card dues are paid first, the three-month essentials cushion stays untouched, and everything usually left over goes to this',
        },
        analysis: [
          'Set aside card dues and a three-month essentials cushion',
          ...(tm ? ['Worked out what a usual month leaves over'] : []),
          'Worked out how long the rest takes',
        ],
        vars: {},
        chips: [
          { label: 'Where can I cut back?', prompt: 'where can I cut back' },
          { label: 'Can I afford it now?', prompt: `Can I afford a ${price} purchase?` },
        ] };
    }

    // v10.154.0 (owner decisions 19 Dec 2026) — a savings goal: the sum in code at a stated 6% a year, the answer
    // result-first, and never "on track" unless the sum says so (lib/pipGoal).
    case 'forecast.goal': {
      const target = typeof e.amount === 'number' ? e.amount : null;
      const num = (v: unknown) => {
        const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v.replace(/,/g, '')) : NaN;
        return Number.isFinite(n) && n >= 0 ? n : null;
      };
      const age = num(e.age), targetAge = num(e.targetAge);
      const dateMonths = typeof e.date === 'string' ? monthsUntil(e.date, ctx) : null;
      const months = num(e.months) ?? (age != null && targetAge != null && targetAge > age ? (targetAge - age) * 12 : null) ?? dateMonths;
      if (target == null || months == null || months <= 0) {
        return { kind: 'forecast', outcome: 'goal_plan', facts: {}, analysis: ['Need the target and when you want it'],
          vars: { message: target == null
            ? 'What is the target amount, and by when (a date, or an age)? Tell me what you have saved and put in each month too, and I will work out whether it is enough.'
            : 'By when do you want it: a date, a number of years, or an age (with your age now)? Then I can work out the monthly amount.' } };
      }
      const input = { target, saved: num(e.saved) ?? 0, monthly: num(e.monthly) ?? 0, months };
      const plan = goalPlan(input);
      const when = targetAge != null && age != null ? `by ${targetAge}` : `in ${spanWords(Math.round(months))}`;
      return { kind: 'forecast', outcome: 'goal_plan', facts: {},
        analysis: ['Grew what is saved and the monthly amount at an assumed 6% a year', 'Worked out the monthly amount the target needs'],
        vars: { message: goalReply(input, plan, n => money(n, ctx), when) },
        chips: [{ label: 'What can we spend less on?', prompt: 'where can we cut back' }] };
    }

    // v10.107.0 — a general concept: no household data read; Learn's lessons answer it (runAssistant).
    case 'learn.concept':
      return { kind: 'fallback', outcome: 'learn',
        facts: { topic: learnTopic(e) ?? 'money basics' },
        analysis: ['A general money idea, not your own figures — pointing to Learn'], vars: {} };
    // v10.107.0 — not about money at all. No household data read; declined in runAssistant.
    case 'off_topic':
      return { kind: 'fallback', outcome: 'off_topic', facts: { ...CAPABILITIES },
        analysis: ['Not about your money — declined'], vars: {} };

    default:
      return fallback();
  }
}

/** v10.154.0 — a message split into entries: at commas, semicolons, new lines and "and", where each part names an
 *  amount. A part with no amount joins the one before it ("rent 12000 on the 1st, from HDFC"). */
export function entryParts(text: string): string[] {
  const raw = text.split(/\s*(?:[;\n]|,(?!\d{3})|\band then\b|\band\b|\bplus\b)\s*/i).map(p => p.trim()).filter(Boolean);
  const out: string[] = [];
  for (const p of raw) {
    if (statedAmounts(p).length) out.push(p);
    else if (out.length) out[out.length - 1] += ` ${p}`;
  }
  return out;
}

/** One entry's card, built from its own words with the rules parser (no model call); null when it cannot be read. */
function seedForPart(part: string, ctx: AssistantContext): Partial<Transaction> | null {
  const ents = parse(part);
  if (ents.amount == null) return null;
  const rules = classifyIntent({ ...ents, text: part });
  const id = String(rules.id).startsWith('capture.') && rules.id !== 'capture.split' && rules.id !== 'capture.recurring'
    ? rules.id : 'capture.expense';
  const accounts = ctx.accounts ?? [];
  const named = accounts.find(a => !a.isArchived && normalise(part).includes(normalise(a.name).split(' ')[0] ?? '\u0000'));
  const r = resolveCore({ id, bucket: 'capture', confidence: 0.8,
    entities: { ...ents, text: part, ...(named ? { account: named.name } : {}) } } as IntentResult, ctx);
  return r.kind === 'capture' && r.outcome === 'seeded' && r.seed ? r.seed : null;
}

/** v10.154.0 — completed months (up to the last 3 before `mk`) in which a category had spending. */
function priorMonthsWith(ctx: AssistantContext, category: string, mk = nowMonthKey(ctx.tz)): number {
  const months = new Set<string>();
  for (const t of spendRows(ctx.transactions)) {
    const m = getMonthKey(t.date);
    if (m < mk && t.category === category) months.add(m);
  }
  return [...months].sort().slice(-3).length;
}

/** v10.154.0 — months from now to a goal date they named ("December 2027", "next December"); a month without a year
 *  that has passed this year is next year's. Null when the words name no month. */
function monthsUntil(stated: string, ctx: AssistantContext): number | null {
  const now = wallClock(ctx.tz);
  const p = resolvePeriod(stated.replace(/^\s*(next|by)\s+/i, ''), now);
  if (!p) return null;
  const [y, m] = p.monthKey.split('-').map(Number);
  let months = (y - now.getFullYear()) * 12 + (m - 1 - now.getMonth());
  if (months <= 0 && !/\d{4}/.test(stated)) months += 12;
  return months > 0 ? months : null;
}

function fallback(): ResolveResult {
  // v10.38 — a question we cannot place now arrives at the model WITH the
  // capability list, so the reply names the nearest thing that does work instead of
  // being a dead end. Validation produced a run of these ("plan October for the
  // festival season", "how much over the last 60 days") and every one deserved a
  // useful redirect rather than a shrug.
  return {
    kind: 'fallback', outcome: 'default',
    facts: { ...CAPABILITIES },
    analysis: ['Could not match this to something I can compute'],
    vars: {},
  };
}

/**
 * What Ask Vyact can and cannot answer, in the assistant's own words (v10.38).
 *
 * Handed to the model for `meta.assistant` and for any question whose data the app
 * does not hold, so "I can't do that" arrives WITH the nearest thing that works
 * instead of as a dead end. Kept beside `resolve()` because it must change whenever
 * the intent set does — a capability list that drifts is worse than none.
 */
export const CAPABILITIES = {
  can_answer: [
    'spending for this month or a named past month, by category or in total',
    'why spending moved, and which categories are above their usual',
    'your overall position: net worth, assets, debt, liquid cover, savings rate',
    'which accounts hold your money, and which account or card a spend came from',
    'what you own and how quickly each part could be reached',
    'budget status, and which budgets are over their limit',
    'debts with balances and interest rates, and which to clear first',
    // v10.39.1 (P22) — was "upcoming and recurring bills", which read as if the
    // assistant could manage them. It lists the ones already set up; it does not
    // pay or change them.
    'listing upcoming bills you have set up as recurring schedules',
    'how much is free to spend once your credit card dues are paid',
    'whether a purchase fits above your safety floor',
    'how long your savings would last without income',
    'where you could cut back',
    // v10.107.0 — the planner.
    'a review of last month, or a month you name: income, spending, what was left and what moved',
    'your bills and subscriptions, with what each costs over the next 12 months',
    'an emergency-fund plan: the target, where you stand and how long it takes',
    'where money left over each month should go, in order',
    'how long it would take to save for something',
    'general money ideas, such as what an SIP or compound interest is: I point you to the lessons in Learn',
    'recording an expense, income, transfer, investment or split (you confirm the form)',
    'setting up a recurring bill, subscription or salary (you choose the account and save)',
  ],
  cannot_answer_yet: [
    'paying, sending or moving real money, or contacting anyone — I read your records and pre-fill forms only',
    'which specific holding to sell — that needs tax, lock-ins and what each is for',
    'windows other than whole months (last 60 days, since payday, daily pace)',
    'simulations: what an extra payment does to a payoff date, or to a net worth milestone',
    'who in the household logged or paid something, and how a shared split is balanced',
    'what changed over a period and why (net worth attribution)',
    'whether allocations cover a future dated commitment such as an annual premium',
    'anything about a future month: seasonal or festival planning',
    // v10.107.0 — the scope line.
    'anything that is not about your household money: writing, code, trivia, homework or news',
    'which fund, stock or insurance policy to buy',
  ],
} as const;

// ── LlmBackend — the ONLY assistant backend (v10.20) ────────────────────────────
//
// The deterministic `RulesBackend` was REMOVED in v10.20 by product decision:
// Ask Vyact is model-backed, with no rules fallback for classify/phrase.
//
// What did NOT move: stage 4, `resolve()` above. Every figure the assistant says
// still comes from it. The model decides WHICH question this is and says the
// answer in words — it never computes money. That is the binding rule, and
// `assertNoInventedFigures` enforces it on the way out rather than trusting the
// prompt to have been obeyed.
//
// CONSEQUENCE, stated plainly: with no model configured and reachable, Ask Vyact
// cannot answer. `runAssistant` surfaces that as an explicit unavailable turn —
// it must never silently degrade to a canned reply, because a finance assistant
// that quietly stops thinking while still sounding confident is worse than one
// that says it is unavailable.
export class LlmBackend implements AssistantBackend {
  readonly id = 'llm' as const;
  constructor(private readonly call: ModelCall) {}

  async classifyIntent(utterance: string, ctx: AssistantContext, earlier: readonly EarlierTurn[] = []): Promise<IntentResult> {
    return classifyIntentViaModel(utterance, ctx, this.call, earlier);
  }

  /** `seed` is accepted for interface conformance; a model does not use a
   *  variant table, so phrasing variety comes from the model itself. */
  async phraseResponse(
    intent: IntentResult, result: ResolveResult, ctx?: AssistantContext, _seed?: number,
    prevAllowed: readonly string[] = [],
  ): Promise<string> {
    // v10.135.0 (Q7): the person's own answer length and language, remembered on their profile.
    return phraseViaModel(intent, result, this.call, prevAllowed, ctx?.channel ?? 'app', {
      answerLength: ctx?.profile?.pipAnswerLength, language: ctx?.profile?.language,
    });
  }
}

/**
 * The model transport. Resolved per turn (never memoised at module scope) so a
 * DB-driven configuration change takes effect on the next question rather than
 * requiring a page reload.
 *
 * Returns null when no model is configured — the caller must treat that as
 * "unavailable", not as a reason to invent an answer.
 */
export function selectModelCall(householdId?: string | null, signal?: AbortSignal): ModelCall | null {
  return resolveConfiguredModelCall(householdId, signal);
}

/** The active backend, or null when no model is reachable. `householdId` attributes the calls;
 *  W8a (FE-PIP-16): `signal` is the turn's — aborting it cancels that turn's model calls. */
export function selectAssistantBackend(householdId?: string | null, signal?: AbortSignal): AssistantBackend | null {
  const call = selectModelCall(householdId, signal);
  return call ? new LlmBackend(call) : null;
}

// ── The orchestrator — runs all five stages ─────────────────────────────────────
// The `backend` default is evaluated PER CALL (not captured at module load).
/** Plain-English name for each intent, shown as the "Recognised: …" step. */
const INTENT_LABEL: Record<string, string> = {
  'capture.expense': 'recording an expense',
  'capture.income': 'recording income',
  'capture.transfer': 'recording a transfer',
  'capture.investment': 'recording an investment',
  'capture.split': 'splitting a bill',
  'interpret.lookup': 'looking up your spending',
  'interpret.status': 'reviewing your overall position',
  'interpret.diagnostic': "working out what's driving your spending",
  'interpret.budgets': 'checking your budgets',
  'interpret.debts': 'reviewing your debts',
  'interpret.bills': 'finding your upcoming bills',
  'forecast.affordability': 'checking whether you can afford it',
  'forecast.runway': 'working out how long your money lasts',
  'forecast.prescriptive': 'finding where you could save',
  'meta.assistant': 'answering about me, not your money',
  'capture.recurring': 'setting up a recurring bill',
  'unsupported': "something I can't do from here",
  'interpret.review': 'reviewing the month',
  'interpret.subscriptions': 'reviewing your bills and subscriptions',
  'forecast.emergency_fund': 'planning your emergency fund',
  'forecast.surplus': 'planning where spare money goes',
  'forecast.save_for': 'working out how long to save',
  'forecast.goal': 'working out your goal',
  'act.reconcile': "updating an account's balance",
  'act.account': 'changing an account',
  'capture.debt': 'adding a debt',
  'act.entry': 'changing an entry',
};

/**
 * v10.150.1 (owner's Pip review, 11 Dec 2026) — "This isn't matching the 40825 you mentioned earlier" was answered
 * "this matches exactly". A message saying the figures don't agree re-answers the previous question from the entries,
 * says so first, and never claims they match.
 */
const MISMATCH_WORDS = /\b(doesn'?t|does not|isn'?t|is not|don'?t|do not|not|aren'?t|are not) (match|matching|add up|adding up|tally|tallying|agree|line up)\b|\bmismatch(es|ed)?\b|\bdon'?t add up\b|\bwrong (total|figure|number|amount)s?\b/;
export function isMismatchComplaint(utterance: string): boolean {
  return MISMATCH_WORDS.test(normalise(utterance));
}
export const MISMATCH_PREFIX = "You're right to check. I've worked it out again from your entries:";

/**
 * v10.150.1 (owner's Pip review) — "check yesterday's transaction" on 26 Nov looked at 11 Nov: the model's date won over
 * the person's own word. A day word in the message (yesterday, today, this week, last week, the last N days; "let
 * week" too) decides the period for a lookup or a "why".
 */
const DAY_WORDS: readonly [RegExp, (m: RegExpExecArray) => string][] = [
  [/\bday before yesterday\b/, () => ''],
  [/\b(yesterday|yday|yesterdays)\b/, () => 'yesterday'],
  [/\b(today|todays|tonight)\b/, () => 'today'],
  [/\b(last|previous|past|lst|let|las) week\b/, () => 'last week'],
  [/\bthis week\b/, () => 'this week'],
  [/\b(?:last|past) (\d{1,2}) days\b/, m => `last ${m[1]} days`],
];
export function withPeriodFromWords(intent: IntentResult, utterance: string): IntentResult {
  if (intent.id !== 'interpret.lookup' && intent.id !== 'interpret.diagnostic') return intent;
  const t = normalise(utterance).replace(/'/g, '');
  for (const [re, word] of DAY_WORDS) {
    const m = re.exec(t);
    if (!m) continue;
    const period = word(m);
    if (!period) return intent;
    const { date: _date, ...rest } = intent.entities;
    void _date;
    return { ...intent, entities: { ...rest, period } };
  }
  return intent;
}

export async function runAssistant(
  utterance: string,
  ctx: AssistantContext,
  backend: AssistantBackend | null = selectAssistantBackend(),
  seed = Date.now(),
  onProgress?: (step: string) => void,
  prevAllowed: readonly string[] = [],
  earlier: readonly EarlierTurn[] = [],
): Promise<AssistantTurn> {
  const reask = earlier.length > 0 && isMismatchComplaint(utterance);
  const turn = await runAssistantTurn(utterance, ctx, backend, seed, onProgress, prevAllowed, earlier, reask);
  if (!reask || turn.clarify) return turn;
  return { ...turn, reply: `${MISMATCH_PREFIX}\n${turn.reply}` };
}

async function runAssistantTurn(
  utterance: string,
  ctx: AssistantContext,
  backend: AssistantBackend | null = selectAssistantBackend(),
  seed = Date.now(),
  /**
   * v10.36 — receives each analysis step as it ACTUALLY happens, so the chat can
   * print real progress while the model works. Each step maps to a real stage;
   * none is a timed placeholder. Optional: every existing caller and test passes
   * four arguments and is unaffected.
   */
  onProgress?: (step: string) => void,
  /**
   * v10.38 — figures the PREVIOUS assistant turn was allowed to use. Passed to the
   * guard so a follow-up may cite the number it is challenging; the guard is
   * otherwise per-turn, and discarded exactly that kind of correction.
   */
  prevAllowed: readonly string[] = [],
  /** v10.143.0 — the conversation so far (the last exchanges, oldest first), so a follow-up is understood. */
  earlier: readonly EarlierTurn[] = [],
  /** v10.150.1 — the person said the figures don't match: answer the previous question again. */
  reask = false,
): Promise<AssistantTurn> {
  // No model configured or reachable. Say so — never fake an answer. There is no
  // rules fallback by design (v10.20), and a finance assistant that invents a
  // reply when it cannot think is worse than one that admits it is offline.
  //
  // v10.39.1 (P17) — except for a greeting or a question about the assistant, which
  // has no household answer to fake: those are answered here, before any model.
  const quick = quickReply(utterance, ctx);
  if (quick) {
    return {
      reply: quick.reply, bucket: 'none', intentId: 'meta.assistant',
      chips: normaliseChips(quick.chips), clarify: false, allowedFigures: [],
      ...(quick.loanSeed ? { loanSeed: quick.loanSeed } : {}),
    };
  }
  if (!backend) return unavailableTurn('not_configured');

  onProgress?.('Understanding your question');
  // v10.145.2 (eval, 23 Nov): "that was confusing, rephrase" was read as a question about Pip. A request that only
  // asks to say the last answer again is answered by re-reading the last QUESTION, and answered more simply below.
  const lastTurn = earlier[earlier.length - 1];
  const rephraseOnly = !!lastTurn && (reask || isRephraseOnly(utterance));
  let intent: IntentResult;
  try {
    intent = rephraseOnly
      ? await backend.classifyIntent(lastTurn.question, ctx, earlier.slice(0, -1))
      : await backend.classifyIntent(utterance, ctx, earlier);   // stages 1–3
  } catch (err) {
    if (err instanceof ModelLimitError) return limitTurn(err);
    if (err instanceof ModelUnavailableError) return unavailableTurn('unreachable');
    throw err;
  }

  // v10.107.0 — Pip's scope. Answered here, with no phrase call and no household data:
  //   · not about money → declined in one line, with what Pip does instead;
  //   · a general money concept → pointed to Learn's lessons (never the model's own knowledge);
  //   · a classification the model itself was unsure of → which of these did you mean?
  if (intent.id === 'off_topic') {
    return {
      reply: OFF_TOPIC_REPLY, bucket: 'none', intentId: 'off_topic',
      chips: normaliseChips(QUICK_CHIPS), clarify: false, allowedFigures: [],
    };
  }
  if (intent.id === 'learn.concept') return learnTurn(learnTopic(intent.entities), ctx);
  if (intent.confidence < LOW_CONFIDENCE && !NO_CONFIDENCE_GATE.has(intent.id)) {
    return {
      reply: "I want to answer the right question. Did you mean one of these? Or ask it another way.",
      bucket: 'none', intentId: 'fallback',
      chips: normaliseChips(QUICK_CHIPS), clarify: true, allowedFigures: [],
    };
  }

  // What the person is asking about: the earlier question when they only asked to say it again.
  const asked = rephraseOnly ? lastTurn.question : utterance;
  // v10.144.0 (owner, 23 Nov): "your statements were confusing, rephrase" re-answered with MORE figures. A request to
  // say the last answer again is marked, and the phrase step answers it in fewer, plainer sentences.
  if (earlier.length && REPHRASE_WORDS.test(normalise(utterance))) {
    intent = { ...intent, entities: { ...intent.entities, simpler: true } };
  }
  intent = withPeriodFromWords(intent, asked);
  // Per-bucket gate: a disabled bucket degrades to a clarifying fallback (§2).
  const gated = intent.bucket !== 'none' && !isAskVyactBucketEnabled(intent.bucket);
  const effective: IntentResult = gated
    ? { ...intent, id: 'fallback', bucket: 'none' }
    : intent;
  if (INTENT_LABEL[effective.id]) onProgress?.(`Recognised: ${INTENT_LABEL[effective.id]}`);
  // v10.154.0 (owner decisions 19 Dec 2026) — "how much per day for the rest of the month": the Budgets figure,
  // written here (lib/pipDaily), never refused as an unknown period.
  if (!gated && effective.bucket !== 'capture' && wantsDailyAllowance(asked)) {
    const reply = dailyAllowanceReply({
      text: asked, budgets: ctx.budgets, allocations: ctx.budgetAllocations ?? [], transactions: ctx.transactions,
      schedules: ctx.recurring, baseCurrency: ctx.baseCurrency, rates: ctx.rates, money: n => money(n, ctx), now: today(ctx.tz),
    });
    return {
      reply, bucket: 'interpret', intentId: 'interpret.budgets', clarify: false,
      allowedFigures: [...new Set(reply.match(/\d[\d,]*(?:\.\d+)?/g) ?? [])],
    };
  }
  const result = gated ? fallback() : resolve(effective, ctx);     // stage 4 (never LLM)
  for (const step of result.analysis ?? []) onProgress?.(step);

  // v10.38 (F7) — a seeded capture is acknowledged DETERMINISTICALLY, with no model
  // call at all.
  //
  // Capture handed the model `facts: {}` — there was nothing to phrase — and the
  // chat navigated to the pre-filled form as soon as the turn resolved, so the
  // sentence the model was writing arrived after the form had replaced the chat, or
  // (when the guard rejected a date or the user's own amount) never arrived at all.
  // One less call, half the latency, and the acknowledgement always exists.
  // v10.154.0 (owner decision 19 Dec 2026, persona review A-BUG-06) — several entries in one message: a card for
  // each one Pip can read (up to 5), each built in code from its own words, and a plain note of any part it cannot.
  if (result.kind === 'capture' && result.outcome === 'seeded' && !result.seed?.split) {
    const parts = entryParts(asked);
    if (parts.length >= 2) {
      const seeds: Partial<Transaction>[] = [];
      const unread: string[] = [];
      for (const part of parts.slice(0, 5)) {
        const seed = seedForPart(part, ctx);
        if (seed) seeds.push(seed); else unread.push(part);
      }
      if (seeds.length >= 2) {
        const lines = [`I found ${parts.length} entries. Here ${seeds.length === 1 ? 'is' : 'are'} ${seeds.length === parts.length ? 'all of them' : `${seeds.length}`}: check each card and save.`];
        if (unread.length) lines.push(`I couldn't read ${unread.map(u => `"${u}"`).join(', ')}. Add ${unread.length === 1 ? 'it' : 'them'} separately?`);
        if (parts.length > 5) lines.push('I read the first 5; send the rest in another message.');
        const reply = lines.join(' ');
        return {
          reply, bucket: effective.bucket, intentId: effective.id, seed: seeds[0], extraSeeds: seeds.slice(1),
          clarify: false, allowedFigures: [...new Set(seeds.map(s => String(s.amount ?? '')).filter(Boolean))],
        };
      }
    }
  }
  if (result.kind === 'capture' && result.outcome === 'seeded') {
    return {
      reply: captureAcknowledgement(result),
      bucket: effective.bucket,
      intentId: effective.id,
      seed: result.seed,
      chips: normaliseChips(result.chips),
      clarify: false,
      allowedFigures: figuresAllowedBy(result),
    };
  }
  // v10.109.0 (R-1) — an EMI request is answered here, with no model call: the loan's own EMI, or Add loan
  // pre-filled (the chat then opens it).
  if (result.kind === 'capture' && result.outcome === 'loan_handoff') {
    return {
      reply: String(result.vars.message),
      bucket: effective.bucket,
      intentId: effective.id,
      ...(result.loanSeed ? { loanSeed: result.loanSeed } : {}),
      chips: normaliseChips(result.chips),
      clarify: false,
      allowedFigures: figuresAllowedBy(result),
    };
  }
  // v10.39.1 (P21) — same rule for a recurring draft: acknowledged here, then the
  // Recurring sheet opens with it.
  if (result.kind === 'capture' && result.outcome === 'recurring_seeded') {
    return {
      reply: recurringAcknowledgement(result),
      bucket: effective.bucket,
      intentId: effective.id,
      recurringSeed: result.recurringSeed,
      clarify: false,
      allowedFigures: figuresAllowedBy(result),
    };
  }
  // v10.143.0 (owner, 22 Nov 2026) — "list my debts and the EMIs": every debt, written here with no model call
  // (a debt's name is the household's own text and never goes to the model). Strategy only when asked.
  if (effective.id === 'interpret.debts' && result.outcome === 'ok' && wantsDebtList(asked)) {
    const list = debtListReply(ctx);
    if (list) {
      return {
        reply: list, bucket: effective.bucket, intentId: effective.id, clarify: false,
        chips: normaliseChips([{ label: 'Best way to pay them off', prompt: 'What is the best way to pay off my debts?' }]),
        allowedFigures: [...new Set(list.match(/\d[\d,]*(?:\.\d+)?/g) ?? [])],
      };
    }
  }
  // v10.144.0 (owner, 23 Nov 2026) — "show my transactions", "when", "which account", "where is it recorded": the
  // entries themselves, written here (names never go to the model; the model, given totals, invented a date).
  if ((effective.id === 'interpret.lookup' || effective.id === 'interpret.diagnostic') && wantsEntryList(asked)) {
    const list = entryListReply(effective.entities, ctx, asked);
    if (list) {
      return {
        reply: list, bucket: effective.bucket, intentId: effective.id, clarify: false,
        allowedFigures: [...new Set(list.match(/\d[\d,]*(?:\.\d+)?/g) ?? [])],
      };
    }
  }
  // v10.145.2 — a question about a category with no entries: said here, with no model call (no figures to explain).
  // v10.150.1 — the same for loan payments and a payoff plan: every figure in them is worked out in code.
  if (result.outcome === 'no_category_entries' || result.outcome === 'loan_payments' || result.outcome === 'payoff_plan'
    // v10.154.0 — a savings goal: the sum and its words are worked out in code (lib/pipGoal), never phrased by the model.
    || result.outcome === 'goal_plan' || result.outcome === 'next_month_afford') {
    return {
      reply: String(result.vars.message), bucket: effective.bucket, intentId: effective.id, clarify: false,
      chips: normaliseChips(result.chips),
      allowedFigures: [...new Set(String(result.vars.message).match(/\d[\d,]*(?:\.\d+)?/g) ?? [])],
    };
  }
  // v10.150.1 (owner's Pip review) — "what about the Bajaj OD I told you about?" when no recorded debt is called that:
  // offered to be added (Pip can), instead of "please update your records".
  if (effective.id === 'interpret.debts') {
    const missing = missingDebtReply(ctx, asked);
    if (missing) {
      return { reply: missing, bucket: effective.bucket, intentId: effective.id, clarify: true, allowedFigures: [],
        chips: normaliseChips([{ label: 'List my debts', prompt: 'list all my debts' }]) };
    }
  }
  // v10.141.0 (owner, 21 Nov 2026) — a change to confirm in the chat: stated here, with no model call, and
  // shown as a card. Nothing is written until the person taps Confirm on it.
  if (result.kind === 'capture' && result.outcome === 'proposed' && result.action) {
    return {
      reply: proposalAcknowledgement(result.action, ctx),
      bucket: effective.bucket,
      intentId: effective.id,
      action: result.action,
      clarify: false,
      allowedFigures: figuresAllowedBy(result),
    };
  }
  if (result.kind === 'capture' && result.outcome === 'needs_detail') {
    return {
      reply: String(result.vars.question),
      bucket: effective.bucket,
      intentId: effective.id,
      chips: normaliseChips(result.chips),
      clarify: true,
      allowedFigures: [],
    };
  }
  // 13 Oct 2026 (FE-PIP-07; owner decision) — a capture Pip can't place asks "Which category?" before any
  // form opens. Written here, with no model call: there are no figures to explain.
  if (result.kind === 'capture' && result.outcome === 'needs_category') {
    return {
      reply: 'Which category is this? Tap one, or tell me in your own words.',
      bucket: effective.bucket,
      intentId: effective.id,
      chips: normaliseChips(result.chips),
      clarify: true,
      allowedFigures: [],
      resolved: { outcome: 'needs_category' },
    };
  }
  // v10.143.0 (owner, 22 Nov 2026) — a request Pip can't carry out is said plainly first, with what does work,
  // and no model call: the model used to answer a different question ("review my SMS" got a month review).
  if (effective.id === 'unsupported') {
    return {
      reply: unsupportedReply(asked), bucket: 'none', intentId: effective.id,
      chips: normaliseChips(QUICK_CHIPS), clarify: true, allowedFigures: [],
    };
  }
  // v10.39.1 (P17) — about the assistant: no household data, no phrase call.
  if (effective.id === 'meta.assistant') {
    return {
      reply: aboutMeReply(asked), bucket: 'none', intentId: effective.id,
      chips: normaliseChips(QUICK_CHIPS), clarify: false, allowedFigures: [],
    };
  }

  onProgress?.('Writing your answer');
  let reply: string;
  try {
    reply = await backend.phraseResponse(effective, result, ctx, seed, prevAllowed);
  } catch (err) {
    if (err instanceof ModelLimitError) return limitTurn(err);
    if (err instanceof ModelUnavailableError) return unavailableTurn('unreachable');
    // The model put a figure in the reply that no tool computed. Discard the
    // whole reply: showing an invented number in a finance app is the one
    // failure this system exists to prevent.
    if (err instanceof InventedFigureError) return unavailableTurn('unverified_figures');
    // v10.107.0 — a reply that is not a money answer (code, a web address, far too long) is
    // discarded the same way: the scope rule is enforced on the way out, not trusted to the prompt.
    if (err instanceof OffScopeReplyError) return unavailableTurn(err.reason === 'unbacked claim' ? 'unbacked_claim' : 'off_scope');
    throw err;
  }

  reply = withRequiredStatements(reply, effective, result, ctx);

  return {
    reply,
    bucket: effective.bucket,
    intentId: effective.id,
    seed: result.seed,
    // The ONE place the cap and the well-formedness rule are applied, so every
    // channel gets the same list and no call site can opt out of the limit.
    chips: normaliseChips(result.chips),
    clarify: gated || result.kind === 'fallback' || result.outcome === 'missing_amount'
      || result.outcome === 'needs_restate',
    allowedFigures: figuresAllowedBy(result),
    // v10.47.0 — what resolve() decided, for a channel that renders a fixed card.
    resolved: { outcome: result.outcome, ...(result.amounts ? { amounts: result.amounts } : {}) },
    phrased: true,
  };
}

/** Reason codes are distinct so telemetry can tell "never set up" from
 *  "set up but broken" from "the model misbehaved" — three different fixes. */
export type UnavailableReason = 'not_configured' | 'unreachable' | 'unverified_figures' | 'off_scope' | 'unbacked_claim';

const UNAVAILABLE_COPY: Record<UnavailableReason, string> = {
  not_configured: "Pip is switched off for now. You can still add and review entries yourself, on Transactions.",
  unreachable: "I can't reach the assistant right now. Your data is untouched — please try again shortly.",
  unverified_figures: "I couldn't verify the numbers in that answer, so I haven't shown it. Please ask again.",
  off_scope: "That answer wasn't about your money, so I haven't shown it. Ask me about your spending, budgets, bills or plans.",
  // v10.154.0 — a reassurance the figures never computed ("you're on track") is not shown.
  unbacked_claim: "I can't confirm that from your figures, so I haven't said it. For a goal, tell me the target, when you want it, what you've saved and what goes in each month, and I'll work it out.",
};

/** v10.135.0 (Track Q7; audit OPS-11) — when one of Pip's limits applies, say which, and when to ask again. */
export function limitCopy(limit: ModelLimitError['limit'], retryAfterSec: number | null): string {
  const when = retryAfterSec == null ? null
    : retryAfterSec <= 60 ? 'in a minute' : `in ${Math.ceil(retryAfterSec / 60)} minutes`;
  switch (limit) {
    case 'quota_exceeded':
      return "You've reached today's limit for questions to Pip. It frees up over the next 24 hours, and the rest of Vyact works as usual.";
    case 'rate_limited':
      return `That's a lot of questions at once. Ask again ${when ?? 'in a minute'}.`;
    case 'cooldown':
      return `I only help with your household's money, so I'm pausing for a few minutes. Ask me about your spending, budgets, bills or plans ${when ?? 'shortly'}.`;
    case 'global_limit':
      return 'Pip has answered as many questions as it can today. Please try again later. Your data is untouched.';
    case 'provider_busy':
      return `Pip is busy right now. Try again ${when ?? 'in a minute'}. Your data is untouched.`;
  }
}

function limitTurn(err: ModelLimitError): AssistantTurn {
  return { reply: limitCopy(err.limit, err.retryAfterSec), bucket: 'none', intentId: 'unavailable', clarify: true, unavailable: 'limit' };
}

function unavailableTurn(reason: UnavailableReason): AssistantTurn {
  return {
    reply: UNAVAILABLE_COPY[reason],
    bucket: 'none',
    intentId: 'unavailable',
    clarify: true,
    unavailable: reason,
  };
}

// ── Proactive "what to know" (spec §5, gated by proactiveInsight) ───────────────
export interface ProactiveInsight { text: string; chipPrompt?: string; }

/** At most ONE insight, ranked by materiality. Positive observations count too.
 *  Pure read over the summary + entities; caller rate-limits to one per session. */
export function proactiveInsight(ctx: AssistantContext): ProactiveInsight | null {
  if (!FEATURES.askVyact.proactiveInsight || !isAskVyactBucketEnabled('interpret')) return null;
  const s = ctx.summary;

  // 1) A budget meaningfully over — highest materiality.
  const over = s.budgets.filter(b => !b.annual && b.spentPct > 100).sort((a, b) => b.spentPct - a.spentPct)[0];
  if (over) {
    return {
      text: `Your ${getCat(over.category).label.toLowerCase()} is ${Math.round(over.spentPct)}% of budget — want to see why?`,
      chipPrompt: `why is my ${over.category} so high`,
    };
  }
  // 2) A category running hot vs its norm.
  const mk = nowMonthKey(ctx.tz);
  const spend = spendByCategory(ctx.transactions, mk, cur(ctx), ctx.rates);
  let hot: { cat: string; pct: number } | null = null;
  for (const [c, amt] of Object.entries(spend)) {
    const avg = categoryRollingAvg(ctx, c);
    // v10.154.0 — a new loan or bill is not "above your usual", and small changes are not said (lib/materialChange).
    if (avg > 0 && isMaterialChange({ category: c, delta: amt - avg, monthlyIncome: s.thisMonth.income, baseCurrency: cur(ctx),
      priorMonthsWithCategory: priorMonthsWith(ctx, c) })) {
      const pct = Math.round(((amt - avg) / avg) * 100);
      if (pct >= 30 && (!hot || pct > hot.pct)) hot = { cat: c, pct };
    }
  }
  if (hot) {
    return {
      text: `Your ${getCat(hot.cat).label.toLowerCase()} is ${hot.pct}% above your usual — want to see why?`,
      chipPrompt: `where is my money going`,
    };
  }
  // 3) Positive: beating the savings target.
  // v10.148.0 (design audit H1) — the rate the month heads for, not the first days of it (on the 9th, just
  // after payday, the month-to-date rate read 95%). Not said before the 10th: too little month to project.
  const dayOfMonth = Number(today(ctx.tz).slice(8, 10));
  // v10.153.0 — the one savings rate (so far this month; investments and loan principal count as saved).
  const keptPct = savingsRatePct(s.thisMonth.income, s.thisMonth.expense);
  if (dayOfMonth >= 10 && s.thisMonth.income > 0 && keptPct >= 20) {
    // v10.46.0 — the response contract: state it, no praise (was "— nicely done.").
    return { text: `So far this month you've kept about ${keptPct}% of your income. Investments count as saved.` };
  }
  return null;
}
