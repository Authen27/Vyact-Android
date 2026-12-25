// v10.150.1 — the owner's Pip review of 11 Dec 2026 (their 30 conversations since 24 Nov), replayed on a made-up
// household with the same shape: a home loan, a card overdraft whose payments only started being recorded this
// month, a monthly bill and a one-off purchase. No real figures. Each test names the question it stands for.
import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import type { IntentResult } from '../askVyactIntents';
import type { Account, Debt, Profile, RecurringSchedule, Transaction } from '../../types';

vi.mock('../supabase', () => ({ isCloudEnabled: () => false, supabase: null }));
const { resolve, runAssistant, LlmBackend, withPeriodFromWords, MISMATCH_PREFIX } = await import('../askVyactBackend');
const { buildSafeSummary } = await import('../aiSummary');
const { wantsPayoffPlan, simulatePayoff, extraOffered } = await import('../pipLoans');
const { spendByCategory, isLoanPrincipalRow } = await import('../calculations');
const { readFileSync } = await import('node:fs');
const { resolve: resolvePath } = await import('node:path');
type Ctx = import('../askVyactBackend').AssistantContext;
type ModelCall = import('../askVyactLlm').ModelCall;

const src = (p: string) => readFileSync(resolvePath(__dirname, '..', '..', p), 'utf8').replace(/\r\n/g, '\n');
const profile = { baseCurrency: 'INR', household: 'family', language: 'en', payoffStrategy: 'avalanche' } as unknown as Profile;
const pad = (n: number) => String(n).padStart(2, '0');
const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const iso = (offset: number) => { const d = new Date(); d.setDate(d.getDate() + offset); return isoOf(d); };
const today = iso(0);
const lastMonthDay = (day: number) => { const d = new Date(); return isoOf(new Date(d.getFullYear(), d.getMonth() - 1, day)); };

const HOME: Debt = { id: 'home', type: 'mortgage', name: 'Home loan', principal: 3000000, currentBalance: 2500000, interestRate: 8,
  minimumPayment: 25000, currency: 'INR', direction: 'owed_by_me', dueDate: today } as Debt;
const OD: Debt = { id: 'od', type: 'line_of_credit', name: 'Card overdraft', principal: 500000, currentBalance: 500000, interestRate: 14,
  minimumPayment: 6000, currency: 'INR', direction: 'owed_by_me' } as Debt;

/** A loan payment as the app records it: the interest an expense, the principal a transfer, one operation. */
function payment(debt: Debt, date: string, interest: number, principal: number): Transaction[] {
  const op = `op-${debt.id}-${date}`;
  const split = { interest, principal, debt_id: debt.id, kind: 'emi' as const, operation_id: op };
  return [
    { id: `${op}-i`, type: 'expense', category: 'loan_emi', amount: interest, currency: 'INR', date, description: `${debt.name} EMI`,
      accountId: 'bank', emiSplit: split, debtId: debt.id },
    { id: `${op}-p`, type: 'transfer', category: 'loan_emi', amount: principal, currency: 'INR', date, description: `${debt.name} EMI - principal`,
      accountId: 'bank', toAccountId: `loan-${debt.id}`, emiSplit: split, debtId: debt.id },
  ] as unknown as Transaction[];
}
const helmet = { id: 'helmet', type: 'expense', category: 'shopping', amount: 900, currency: 'INR', date: lastMonthDay(20), description: 'Helmet', accountId: 'bank' } as unknown as Transaction;
const TXNS: Transaction[] = [
  ...payment(HOME, lastMonthDay(10), 16800, 8200),
  ...payment(HOME, today, 16600, 8400),
  ...payment(OD, today, 5800, 200),   // the overdraft's first payment on record
  helmet,
];
const bill = { id: 'net', frequency: 'monthly', dayOfMonth: 28, startDate: '2026-01-28', nextDueDate: today, autoConfirm: false, active: true,
  transactionTemplate: { type: 'expense', amount: 999, currency: 'INR', description: 'Fibre broadband', category: 'utilities', accountId: 'bank' } } as unknown as RecurringSchedule;

function ctxFor(over: Partial<Ctx> = {}): Ctx {
  const accounts = [{ id: 'bank', name: 'Bank', kind: 'bank', currency: 'INR', openingBalance: 0 }] as unknown as Account[];
  const debts = over.debts ?? [HOME, OD];
  const transactions = over.transactions ?? TXNS;
  const summary = buildSafeSummary(transactions, [], [], debts, [], profile, { INR: 1 }, accounts);
  return { summary, transactions, budgets: [], goals: [], debts, assets: [], accounts, recurring: [bill], profile,
    rates: { INR: 1 }, baseCurrency: 'INR', ...over };
}
const ask = (id: string, entities: Record<string, unknown>): IntentResult =>
  ({ id: id as IntentResult['id'], bucket: id.split('.')[0] as IntentResult['bucket'], confidence: 0.9, entities: { text: '', ...entities } as IntentResult['entities'] });
function fakeModel(classified: Record<string, unknown>) {
  const calls = { phrase: 0 };
  const call: ModelCall = async ({ op }) => { if (op === 'classify') return JSON.stringify(classified); calls.phrase += 1; return 'A phrased answer.'; };
  return { backend: new LlmBackend(call), calls };
}
// v10.153.0: loan payments in full (interest + principal). Only the interest is spending since 19 Dec 2026.
const monthTotal = () => Math.round(spendByCategory(TXNS, today.slice(0, 7), 'INR', { INR: 1 }).loan_emi
  + TXNS.filter(t => isLoanPrincipalRow(t) && t.date.slice(0, 7) === today.slice(0, 7)).reduce((s, t) => s + t.amount, 0));
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

describe('1 · loan totals and lists agree, and a "doesn\'t match" is rechecked', () => {
  it('PR-001 · "show me all loan payments this month": one line per payment, interest + principal, adding up to the total', async () => {
    const { backend, calls } = fakeModel({ id: 'interpret.lookup', entities: { category: 'loan_emi', period: 'this month' }, confidence: 0.9 });
    const turn = await runAssistant('show me all loan payments this month', ctxFor(), backend, 0);
    expect(calls.phrase).toBe(0);
    expect(turn.reply).toMatch(/^Here are your 2 loan payments this month, newest first:/);
    expect(turn.reply).toContain('• ');
    expect(turn.reply).toMatch(/Home loan EMI · ₹25,000 \(₹16,600 interest \+ ₹8,400 principal\)/);
    expect(turn.reply).not.toMatch(/- principal/);
    expect(turn.reply).toContain(`Together: ${inr(monthTotal())}.`);
  });
  it('PR-002 · "how much on loans this month": the same total, per loan, no "more than usual", no model', async () => {
    const { backend, calls } = fakeModel({ id: 'interpret.lookup', entities: { category: 'loan_emi', period: 'this month' }, confidence: 0.9 });
    const turn = await runAssistant('how much on loan payments this month', ctxFor(), backend, 0);
    expect(calls.phrase).toBe(0);
    expect(turn.reply).toContain(`Your loan payments this month come to ${inr(monthTotal())}:`);
    expect(turn.reply).not.toMatch(/usual(?! month or suggest)/);
  });
  it('PR-003 · "this isn\'t matching what you said earlier": the previous question answered again, said first, never "matches"', async () => {
    const { backend } = fakeModel({ id: 'interpret.lookup', entities: { category: 'loan_emi', period: 'this month' }, confidence: 0.9 });
    const turn = await runAssistant('This isn\'t matching the figure you mentioned earlier', ctxFor(), backend, 0, undefined, [],
      [{ question: 'List of all loan transactions this month', reply: 'Here are your loan entries…' }]);
    expect(turn.reply.startsWith(MISMATCH_PREFIX)).toBe(true);
    expect(turn.reply).toContain(`Together: ${inr(monthTotal())}.`);
    expect(turn.reply).not.toMatch(/matches exactly/i);
  });
});

describe('2 · the question asked is the one answered', () => {
  it('PR-004 · "advise a payback plan… can I do daily 1k payments?": a payoff plan, worked out, highest rate first', async () => {
    const { backend, calls } = fakeModel({ id: 'interpret.diagnostic', entities: { category: 'loan_emi' }, confidence: 0.9 });
    const turn = await runAssistant("I'm tired of paying the home loan with such high interest; advise a payback plan that I can follow in a disciplined manner. Can I do daily 1k payments?",
      ctxFor(), backend, 0);
    expect(calls.phrase).toBe(0);
    expect(turn.reply).toContain('Here\'s a plan with ₹1,000 a day (about ₹30,000 a month) on top of your regular payments:');
    expect(turn.reply).toContain('prepay it once a month: lenders take part-prepayments as a lump, not daily.');
    expect(turn.reply).toMatch(/• First Card overdraft \(14%\), the highest interest rate.*: cleared by \w{3} \d{4} \(\d+ months?\)/);
    expect(turn.reply).toMatch(/• Then Home loan \(8%\), with the payments freed up rolled in: cleared by .* instead of .*less interest\./);
    expect(turn.reply).toMatch(/You asked about Home loan\. Card overdraft costs more \(14% against 8%\)/);
    expect(turn.reply).toContain('prepayment terms');
  });
  it('PR-005 · a plan with no amount asks for one (and says which loan goes first); "prepay or keep it?" is not a plan', async () => {
    const { backend } = fakeModel({ id: 'forecast.prescriptive', entities: {}, confidence: 0.9 });
    const turn = await runAssistant('Make a plan to pay off my loans faster', ctxFor(), backend, 0);
    expect(turn.reply).toMatch(/How much extra could you put towards your loans/);
    expect(turn.reply).toContain('Card overdraft (14%) goes first');
    expect(wantsPayoffPlan('got a 50k bonus. should i prepay a loan or keep it as savings?')).toBe(false);
    expect(wantsPayoffPlan('how fast can I clear my loans paying 10k extra a month')).toBe(true);
    expect(extraOffered('can I do daily 1k payments')).toEqual({ amount: 1000, cadence: 'day' });
  });
  it('PR-006 · the simulation: an interest-only loan never clears; extra money clears it, then rolls on', () => {
    const loans = [{ id: 'a', name: 'A', balance: 100000, rate: 12, payment: 1000 }, { id: 'b', name: 'B', balance: 50000, rate: 6, payment: 2000 }];
    const base = simulatePayoff(loans, 0, ['a', 'b']);
    expect(base.get('a')!.months).toBeNull();
    expect(base.get('b')!.months).toBeGreaterThan(20);
    const plan = simulatePayoff(loans, 5000, ['a', 'b']);
    expect(plan.get('a')!.months).toBeLessThan(25);
    expect(plan.get('b')!.months).toBeLessThan(base.get('b')!.months!);
  });
  it('PR-007 · "what bills do I still have to pay this month?" (no period from the model): the month, loans included', () => {
    const r = resolve(ask('interpret.bills', { text: 'what bills do I still have to pay this month?' }), ctxFor());
    const due = r.facts!.still_due_this_month as { category: string }[];
    expect(due.map(d => d.category)).toEqual(['Utilities', 'Loan payment']);
    expect(String(r.vars.headline)).toMatch(/^2 payments still to make this month/);
  });
  it('PR-008 · "what about the Bajaj OD I told you about?" when it isn\'t recorded: offered to be added', async () => {
    const { backend, calls } = fakeModel({ id: 'interpret.debts', entities: {}, confidence: 0.9 });
    const turn = await runAssistant('what about the bajaj OD debt that I informed you earlier? Did you not add it as well?', ctxFor(), backend, 0);
    expect(calls.phrase).toBe(0);
    expect(turn.reply).toMatch(/^I don't have a Bajaj debt in your records yet.*I'll set it up for you to confirm\.$/);
  });
  it('PR-009 · "what date is today..": the date, not a spending line', async () => {
    const turn = await runAssistant('what date is today..', ctxFor(), null, 0);
    expect(turn.reply).toMatch(/^Today is \w+day, \d{1,2} \w+ \d{4}\.$/);
  });
});

describe('3 · loan payments are commitments, not spending to cut', () => {
  it('PR-010 · "why is my loan payment spending so high": per loan, the newly recorded overdraft named, no "%" rise', async () => {
    const { backend, calls } = fakeModel({ id: 'interpret.diagnostic', entities: { category: 'loan_emi' }, confidence: 0.9 });
    const turn = await runAssistant('why is my loan payment spending so high', ctxFor(), backend, 0);
    expect(calls.phrase).toBe(0);
    expect(turn.reply).toMatch(/• Card overdraft · ₹6,000 \(the first one recorded\)/);
    expect(turn.reply).toContain('Card overdraft is new in your records this month, so earlier months didn\'t include it.');
    expect(turn.reply).not.toMatch(/\d+% (above|more)/);
  });
  it('PR-011 · a loan is never "above usual", the biggest rise, or a trim', () => {
    const facts = resolve(ask('interpret.lookup', { period: 'this month' }), ctxFor()).facts! as { categories_in_period: { category: string; usual_month: string }[] };
    expect(facts.categories_in_period.find(c => c.category === 'Loan payment')?.usual_month).toBe('not compared: loan payments are fixed commitments');
    const why = resolve(ask('interpret.diagnostic', { period: 'this month' }), ctxFor());
    expect(JSON.stringify(why.facts!.biggest_rise ?? '')).not.toContain('Loan payment');
  });
  it('PR-012 · "where can I cut back" with one bike helmet: no trim offered on a single purchase', () => {
    const r = resolve(ask('forecast.prescriptive', { period: 'last month' }), ctxFor());
    expect(r.facts!.easiest_trim).toBeUndefined();
    expect(String(r.facts!.note)).toMatch(/one-off purchase is not a pattern to cut/);
  });
  it('PR-013 · "where can I save money" with nothing spent yet this month: last month is looked at', () => {
    const lastOnly = TXNS.filter(t => t.date < `${today.slice(0, 7)}-01`);
    const r = resolve(ask('forecast.prescriptive', { text: 'where can I save money based on my expenses' }), ctxFor({ transactions: lastOnly }));
    expect(r.facts!.categories_period).toBe('last month');
  });
  it('PR-014 · the review says spending was above or below the usual month, never "saved … more than you spend"; chips use names', () => {
    const s = src('lib/askVyactBackend.ts');
    expect(s).toContain("spending_compared_with_usual: `spending was ${signedMoney(r.spending - r.usual, ctx, 'above', 'below')} the usual month (this compares spending, not savings)`");
    expect(s).toContain("prompt: `how much on ${getCat(worst.cat).label.toLowerCase()} ${when}`");
  });
});

describe('4 · the day in the person\'s words wins', () => {
  it('PR-015 · "check yesterday\'s transaction" with the model\'s wrong date → yesterday; "let week" → last week', () => {
    const wrong = ask('interpret.lookup', { period: '2026-11-11', date: '2026-11-11' });
    expect(withPeriodFromWords(wrong, "Check yesterday's transaction.").entities).toMatchObject({ period: 'yesterday' });
    expect(withPeriodFromWords(wrong, "Check yesterday's transaction.").entities.date).toBeUndefined();
    expect(withPeriodFromWords(ask('interpret.lookup', {}), 'What do I spend let week').entities.period).toBe('last week');
    expect(withPeriodFromWords(ask('interpret.lookup', {}), 'spent in the last 10 days').entities.period).toBe('last 10 days');
    expect(withPeriodFromWords(ask('capture.expense', { date: 'x' }), 'spent 500 yesterday').entities.date).toBe('x');
  });
});

describe('5 · a new overdraft is named by its lender, with its rate from the interest paid', () => {
  it('PR-016 · "At Bajaj Finance, I have an overdraft… I pay about 12450 interest every month on the 5th"', () => {
    const r = resolve(ask('capture.debt', {
      text: 'At Bajaj Finance, I have an overdraft loan in which I have utilized about 9 lakhs of the 25 lakhs limit. I pay about 12450 interest every month on the 5th.',
      amount: 900000, emi: 12450,
    }), ctxFor({ debts: [] }));
    expect(r.action).toMatchObject({ kind: 'debt', name: 'Bajaj Finance overdraft', debtType: 'line_of_credit', rate: 16.6, rateFromInterest: true });
  });
});
