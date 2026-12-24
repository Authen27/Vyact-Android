// v10.150.1 (owner's Pip review, 11 Dec 2026) — loans, answered in code, never by the model:
//
//   · loan payments are FIXED commitments. "Why is my loan spending so high" was answered "because it has risen by
//     114%", against a "usual" month that predated a loan; "where can I cut back" was offered a loan line. A month's
//     loan payments are listed per loan, with the reason they differ from earlier months (a loan whose payments only
//     started being recorded, a prepayment), and are never compared with a usual month or offered as a cut.
//   · "advise a payback plan… can I do daily 1k payments?" got a spending diagnosis. A payoff plan is worked out
//     here: the extra money turned into a monthly prepayment, the loan to pay first (the household's strategy:
//     highest rate first unless they chose smallest balance first), and when each loan clears with and without it.
//   · "what about the Bajaj OD I told you about?" was told to "update your records". A debt the words name that
//     isn't recorded is offered to be added, since Pip can add it.
//
// Pure: no store, no browser APIs (bundled into the server engine with askVyactBackend).
import type { Debt, Transaction } from '../types';
import type { AssistantContext } from './askVyactBackend';
import type { AssistantChip } from './askVyactResponses';
import { fmt, getMonthKey, wallClock } from './format';
import { normalise, statedAmounts } from './askVyactParser';

/** Categories that are commitments, not habits: never compared with a "usual" month, never a place to cut back. */
export const FIXED_COMMITMENTS: ReadonlySet<string> = new Set(['loan_emi']);

const MONTH_SHORT = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const monthShort = (monthKey: string) => {
  const [y, m] = monthKey.split('-').map(Number);
  return MONTH_SHORT.format(new Date(Date.UTC(y, m - 1, 1)));
};
const addMonths = (monthKey: string, n: number) => {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};
const money = (n: number, ctx: AssistantContext) => fmt(Math.round(n), ctx.baseCurrency);
const round2 = (n: number) => Math.round(n * 100) / 100;

/** The household's loans still being paid (not cards, not money owed to them). */
export function payingLoans(ctx: AssistantContext): Debt[] {
  return (ctx.debts ?? []).filter(d => (d.direction ?? 'owed_by_me') !== 'owed_to_me' && d.type !== 'credit_card'
    && !d.paidOffAt && d.currentBalance > 0);
}

// ── A month's loan payments ─────────────────────────────────────────────────────────────────────────────────────

export interface LoanMonthRow { debtId: string; name: string; amount: number; prepaid: number; firstRecorded: boolean }

/** Each loan's payments in a month: both legs of a payment (interest and principal) counted once, in full. */
export function loanPaymentsIn(ctx: AssistantContext, monthKey: string): LoanMonthRow[] {
  const debtIdOf = (t: Transaction) => t.emiSplit?.debt_id ?? t.linkedDebtId ?? t.debtId ?? '';
  const isLoanRow = (t: Transaction) => !!t.emiSplit || (t.type === 'expense' && t.category === 'loan_emi');
  const firstDate = new Map<string, string>();
  for (const t of ctx.transactions) {
    if (!isLoanRow(t)) continue;
    const id = debtIdOf(t);
    const seen = firstDate.get(id);
    if (!seen || t.date < seen) firstDate.set(id, t.date);
  }
  const rows = new Map<string, LoanMonthRow>();
  for (const t of ctx.transactions) {
    if (!isLoanRow(t) || getMonthKey(t.date) !== monthKey) continue;
    const id = debtIdOf(t);
    const debt = (ctx.debts ?? []).find(d => d.id === id);
    const row = rows.get(id) ?? {
      debtId: id, name: debt?.name ?? 'Other loan payments', amount: 0, prepaid: 0,
      firstRecorded: (firstDate.get(id) ?? '') >= `${monthKey}-01`,
    };
    row.amount = round2(row.amount + t.amount);
    const kind = t.emiSplit?.kind;
    if (kind === 'prepayment' || kind === 'payoff') row.prepaid = round2(row.prepaid + t.amount);
    rows.set(id, row);
  }
  return [...rows.values()].sort((a, b) => b.amount - a.amount);
}

/**
 * "How much on loans this month" / "why is my loan payment spending so high": the month's loan payments per loan,
 * and why the month differs from earlier ones. Null when there are no loan payments that month.
 */
export function loanPaymentsReply(ctx: AssistantContext, monthKey: string, when: string): { reply: string; chips: AssistantChip[] } | null {
  const rows = loanPaymentsIn(ctx, monthKey);
  if (!rows.length) return null;
  // The headline is the same figure every other answer and Reports use for the category.
  // v10.153.0: loan PAYMENTS in full (interest + principal); since the owner decision of 19 Dec only the interest is spending.
  const total = round2(rows.reduce((s, r) => s + r.amount, 0));
  const out = [`Your loan payments ${when} come to ${money(total, ctx)}:`];
  for (const r of rows) {
    const notes = [r.firstRecorded ? 'the first one recorded' : '', r.prepaid > 0 ? `includes a ${money(r.prepaid, ctx)} prepayment` : '']
      .filter(Boolean).join(', ');
    out.push(`• ${r.name} · ${money(r.amount, ctx)}${notes ? ` (${notes})` : ''}`);
  }
  const fresh = rows.filter(r => r.firstRecorded);
  const prepaid = rows.filter(r => r.prepaid > 0);
  const why: string[] = [];
  if (fresh.length) {
    why.push(`${fresh.map(r => r.name).join(' and ')} ${fresh.length === 1 ? 'is' : 'are'} new in your records ${when}, so earlier months didn't include ${fresh.length === 1 ? 'it' : 'them'}. That's why this month looks higher.`);
  }
  if (prepaid.length) why.push(`It includes ${prepaid.length === 1 ? 'a prepayment' : 'prepayments'}, on top of the regular payment.`);
  if (!fresh.length && !prepaid.length) why.push(rows.length === 1 ? "That's the loan's regular payment." : "Each is the loan's regular payment.");
  out.push('', ...why,
    "Loan payments are commitments, so I don't compare them with a usual month or suggest cutting them. To finish a loan sooner, ask me for a payoff plan.");
  return {
    reply: out.join('\n'),
    chips: [
      { label: 'Plan to pay off sooner', prompt: 'Make a plan to pay off my loans faster' },
      { label: 'List the payments', prompt: `list my loan payments ${when}` },
    ],
  };
}

// ── The payoff planner ──────────────────────────────────────────────────────────────────────────────────────────

const PAYOFF_WORDS = /\b(pay ?back|pay ?off|payoff|pay down|prepay(ment|ing)?|repay(ment|ing)?|clear (my|the|this|these|both|all) (loans?|debts?)|close (my|the) loans?|pay (my |the )?(loans?|debts?) (off|faster|sooner|quicker)|debt[- ]free|finish (my|the) loans?)\b/;
const PLAN_WORDS = /\b(plan|schedule|strategy|how (long|soon|fast|quickly)|faster|sooner|quicker|daily|every ?day|per day|a day|each day|weekly|a week|per week|monthly|a month|per month|each month|extra|disciplined|discipline)\b/;
const CHOICE_WORDS = /\b(or (keep|save|invest|put)|should i (prepay|pay) .* or\b|instead of (saving|investing))\b/;

/** "Advise a payback plan… can I do daily 1k payments?", "how fast can I clear my loans paying 10k extra a month". */
export function wantsPayoffPlan(text: string): boolean {
  const t = normalise(text);
  return PAYOFF_WORDS.test(t) && PLAN_WORDS.test(t) && !CHOICE_WORDS.test(t);
}

type Cadence = 'day' | 'week' | 'month';
/** The extra money the words offer, and how often: "1k daily" → 1,000 a day. */
export function extraOffered(text: string): { amount: number; cadence: Cadence } | null {
  const t = normalise(text);
  const amounts = statedAmounts(t).filter(n => n >= 1);
  if (!amounts.length) return null;
  const cadence: Cadence = /\b(daily|every ?day|per day|a day|each day|day)\b/.test(t) ? 'day'
    : /\b(weekly|a week|per week|each week|every week)\b/.test(t) ? 'week' : 'month';
  return { amount: amounts[0], cadence };
}
const PER_MONTH: Record<Cadence, number> = { day: 30, week: 52 / 12, month: 1 };

interface SimLoan { id: string; name: string; balance: number; rate: number; payment: number }
interface SimResult { months: number | null; interest: number }

/**
 * Month by month: every loan pays its own payment; with `extra`, the extra money and the payment of any loan already
 * cleared go to the first loan in `order` still owing. Months is null when a loan never clears (its payment does not
 * cover its interest). Capped at 50 years.
 */
export function simulatePayoff(loans: readonly SimLoan[], extra: number, order: readonly string[]): Map<string, SimResult> {
  const state = loans.map(l => ({ ...l, left: l.balance, interest: 0, cleared: null as number | null }));
  const byId = new Map(state.map(s => [s.id, s]));
  for (let month = 1; month <= 600 && state.some(s => s.left > 0.005); month++) {
    let spare = extra;
    for (const s of state) {
      if (s.left <= 0.005) { if (extra > 0) spare += s.payment; continue; }
      const interest = s.left * (s.rate / 1200);
      s.interest += interest;
      const pay = Math.min(s.left + interest, s.payment);
      s.left = s.left + interest - pay;
      if (s.left <= 0.005) { s.left = 0; s.cleared = month; if (extra > 0) spare += s.payment - pay; }
    }
    for (const id of order) {
      if (spare <= 0.005) break;
      const s = byId.get(id);
      if (!s || s.left <= 0.005) continue;
      const pay = Math.min(s.left, spare);
      s.left -= pay; spare -= pay;
      if (s.left <= 0.005) { s.left = 0; s.cleared ??= month; }
    }
  }
  return new Map(state.map(s => [s.id, { months: s.cleared, interest: round2(s.interest) }]));
}

/** The payoff plan, written out. Asks for the amount when none was given (and still says which loan goes first). */
export function payoffPlanReply(ctx: AssistantContext, text: string): { reply: string; chips: AssistantChip[] } | null {
  const loans = payingLoans(ctx).filter(d => d.minimumPayment > 0 || d.interestRate > 0);
  if (!loans.length) return null;
  const snowball = ctx.profile?.payoffStrategy === 'snowball';
  const ordered = [...loans].sort((a, b) => snowball ? a.currentBalance - b.currentBalance : b.interestRate - a.interestRate);
  const order = ordered.map(d => d.id);
  const why = snowball ? 'the smallest balance, your chosen strategy' : 'the highest interest rate, so each rupee saves the most';
  const rateOf = (d: Debt) => (d.interestRate > 0 ? ` (${d.interestRate}%)` : '');
  const offer = extraOffered(text);
  const first = ordered[0];

  if (!offer) {
    return {
      reply: [
        `I can work out a payoff plan. How much extra could you put towards your loans, a day or a month? For example, "1,000 a day" or "10,000 a month".`,
        loans.length > 1 ? `Whatever the amount, ${first.name}${rateOf(first)} goes first: ${why}.` : '',
      ].filter(Boolean).join('\n'),
      chips: [
        { label: '1,000 a day', prompt: 'Make a payoff plan paying 1000 extra a day' },
        { label: '10,000 a month', prompt: 'Make a payoff plan paying 10000 extra a month' },
      ],
    };
  }

  const perMonth = Math.round(offer.amount * PER_MONTH[offer.cadence]);
  const sim: SimLoan[] = loans.map(d => ({ id: d.id, name: d.name, balance: d.currentBalance, rate: d.interestRate || 0, payment: d.minimumPayment || 0 }));
  const now = wallClock(ctx.tz);
  const nowKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const base = simulatePayoff(sim, 0, order);
  const plan = simulatePayoff(sim, perMonth, order);
  const by = (months: number) => `${monthShort(addMonths(nowKey, months))} (${months} ${months === 1 ? 'month' : 'months'})`;

  const lines: string[] = [];
  const said = offer.cadence === 'month' ? `${money(offer.amount, ctx)} a month`
    : `${money(offer.amount, ctx)} a ${offer.cadence} (about ${money(perMonth, ctx)} a month)`;
  lines.push(`Here's a plan with ${said} on top of your regular payments:`);
  if (offer.cadence !== 'month') {
    lines.push(`• Set the ${money(offer.amount, ctx)} aside each ${offer.cadence} and prepay it once a month: lenders take part-prepayments as a lump, not ${offer.cadence === 'day' ? 'daily' : 'weekly'}.`);
  }
  ordered.forEach((d, i) => {
    const b = base.get(d.id)!; const p = plan.get(d.id)!;
    const step = i === 0 ? (loans.length > 1 ? `First ${d.name}${rateOf(d)}, ${why}` : `${d.name}${rateOf(d)}`)
      : `Then ${d.name}${rateOf(d)}, with the payments freed up rolled in`;
    if (p.months == null) { lines.push(`• ${step}: still not cleared in 50 years at this amount.`); return; }
    const before = b.months == null
      ? (d.minimumPayment > 0 ? 'At its current payment it never clears' : 'With no regular payment it never clears')
      : b.months === p.months ? 'No change from its current end date' : `instead of ${by(b.months)}`;
    const saved = b.months != null && b.interest - p.interest >= 1 ? `, about ${money(b.interest - p.interest, ctx)} less interest` : '';
    lines.push(b.months == null
      ? `• ${step}: cleared by ${by(p.months)}. ${before}.`
      : `• ${step}: cleared by ${by(p.months)}, ${before}${saved}.`);
  });

  // The person named a loan that isn't first: say why the plan starts elsewhere, and what their way would do.
  const named = loans.filter(d => normalise(d.name).split(/[^a-z0-9]+/).some(w => w.length >= 3 && new RegExp(`\\b${w}\\b`).test(normalise(text))));
  if (named.length === 1 && named[0].id !== first.id && loans.length > 1) {
    const mine = simulatePayoff(sim, perMonth, [named[0].id, ...order.filter(id => id !== named[0].id)]);
    const total = (m: Map<string, SimResult>) => [...m.values()].reduce((s, r) => s + r.interest, 0);
    const diff = total(mine) - total(plan);
    lines.push('', `You asked about ${named[0].name}. ${first.name} costs more${first.interestRate > 0 && named[0].interestRate > 0 ? ` (${first.interestRate}% against ${named[0].interestRate}%)` : ''}, so paying it first${diff >= 1 ? ` saves about ${money(diff, ctx)} more interest overall` : ' saves more interest'}.`);
  }
  lines.push('', "Check each loan's prepayment terms first: some charge a fee or limit how much you can prepay.");
  return {
    reply: lines.join('\n'),
    chips: [{ label: 'Prepay on Debts', prompt: 'list all my debts' }],
  };
}

// ── A debt the person mentions that isn't recorded ──────────────────────────────────────────────────────────────

const MISSING_WORDS = /\b(what about|did you not|didn'?t you|you forgot|forgot|missing|not (listed|there|added|included)|where is)\b/;
const DEBT_NOUN = /\b(od|overdraft|loan|debt|card|emi|credit line|line of credit)\b/;
const COMMON = new Set(['the', 'my', 'that', 'this', 'about', 'what', 'did', 'you', 'not', 'add', 'added', 'also', 'well', 'informed', 'told', 'earlier', 'mentioned', 'which', 'one', 'other', 'debt', 'loan', 'emi', 'card', 'od', 'overdraft', 'credit', 'line', 'and', 'too', 'yet', 'still', 'have', 'there', 'where', 'forgot', 'missing', 'listed', 'included']);

/** "What about the Bajaj OD debt I told you about?" when no recorded debt is called Bajaj: offered to be added. */
export function missingDebtReply(ctx: AssistantContext, text: string): string | null {
  const t = normalise(text);
  if (!MISSING_WORDS.test(t) || !DEBT_NOUN.test(t)) return null;
  const words = t.split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !COMMON.has(w) && !/^\d+$/.test(w));
  if (!words.length) return null;
  const names = (ctx.debts ?? []).map(d => normalise(d.name));
  const unknown = words.find(w => !names.some(n => n.split(/[^a-z0-9]+/).includes(w)));
  if (!unknown || words.some(w => names.some(n => n.split(/[^a-z0-9]+/).includes(w)))) return null;
  const label = unknown.charAt(0).toUpperCase() + unknown.slice(1);
  return `I don't have a ${label} debt in your records yet, so it isn't in your totals. Tell me what you owe on it, its interest rate (or what you pay in interest each month) and the day you pay, and I'll set it up for you to confirm.`;
}
