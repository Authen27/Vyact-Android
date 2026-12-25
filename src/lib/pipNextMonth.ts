// v10.154.0 (owner decisions 19 Dec 2026, persona review A-BUG-13) — "can I afford a ₹12,000 exam fee next month?"
// Pip answered no from today's free cash alone, ignoring next month's salary. Next month is now worked out in code:
// free cash today + next month's expected income (its income schedules, else last month's income) − next month's
// scheduled bills and loan payments, and the answer says what it assumed.
import type { Debt, ExchangeRates, RecurringSchedule, Transaction } from '../types';
import { advanceSchedule, isLoanEmiSchedule } from './recurring';
import { effectiveAmount, reportableTxns } from './calculations';
import { convert, getMonthKey } from './format';

/** True when the question is about next month ("next month", "agle mahine"). */
export function asksAboutNextMonth(text: string, period?: string): boolean {
  return /\b(next month|agle (mahine|mahina|month)|coming month)\b/i.test(`${period ?? ''} ${text}`);
}

const monthKeyAfter = (mk: string) => {
  const [y, m] = mk.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
};
const monthKeyBefore = (mk: string) => {
  const [y, m] = mk.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
};

/** What a month's schedules of one type add up to (each occurrence in the month counted). */
function scheduledIn(schedules: RecurringSchedule[], type: 'income' | 'expense', monthKey: string, base: string): number {
  let total = 0;
  for (const s of schedules) {
    const tpl = s.transactionTemplate;
    // A loan's instalment schedule is counted once, with the loans.
    if (s.active === false || !tpl || tpl.type !== type || !(tpl.amount > 0) || isLoanEmiSchedule(s)) continue;
    let cur: RecurringSchedule = s;
    for (let i = 0; i < 60 && cur.nextDueDate && cur.nextDueDate.slice(0, 7) <= monthKey; i++) {
      if (cur.nextDueDate.slice(0, 7) === monthKey) total += convert(tpl.amount, tpl.currency || base, base, {});
      const next = advanceSchedule(cur);
      if (!next.nextDueDate || next.nextDueDate <= cur.nextDueDate) break;
      cur = next;
    }
  }
  return total;
}

export interface NextMonthPosition {
  freeToday: number;
  income: number;
  incomeBasis: 'schedules' | 'last month' | 'none';
  bills: number;
  loans: number;
  available: number;
}

export function nextMonthPosition(input: {
  freeToday: number; transactions: Transaction[]; schedules: RecurringSchedule[]; debts: Debt[];
  baseCurrency: string; rates: ExchangeRates; thisMonth: string;
}): NextMonthPosition {
  const next = monthKeyAfter(input.thisMonth);
  const scheduled = scheduledIn(input.schedules, 'income', next, input.baseCurrency);
  let income = scheduled, incomeBasis: NextMonthPosition['incomeBasis'] = scheduled > 0 ? 'schedules' : 'none';
  if (!(scheduled > 0)) {
    const last = monthKeyBefore(input.thisMonth);
    const lastIncome = reportableTxns(input.transactions)
      .filter(t => t.type === 'income' && getMonthKey(t.date) === last)
      .reduce((s, t) => s + effectiveAmount(t, input.baseCurrency, input.rates), 0);
    if (lastIncome > 0) { income = lastIncome; incomeBasis = 'last month'; }
  }
  const bills = scheduledIn(input.schedules, 'expense', next, input.baseCurrency);
  const loans = input.debts
    .filter(d => (d.direction ?? 'owed_by_me') === 'owed_by_me' && !d.paidOffAt && d.minimumPayment > 0)
    .reduce((s, d) => s + d.minimumPayment, 0);
  const round = (n: number) => Math.round(n);
  return { freeToday: round(input.freeToday), income: round(income), incomeBasis, bills: round(bills), loans: round(loans),
    available: round(input.freeToday + income - bills - loans) };
}

/** v10.155.0 (F1) — the clause Pip adds when money is set aside: those savings are not in the free figure. */
export function setAsideClause(amount: string): string {
  return `not counting ${amount} you keep set aside`;
}

/** The answer, verdict first, with what it assumed. */
export function nextMonthReply(price: number, p: NextMonthPosition, money: (n: number) => string, setAside = 0): string {
  const yes = p.available >= price;
  const income = p.incomeBasis === 'schedules' ? `your scheduled income of ${money(p.income)}`
    : p.incomeBasis === 'last month' ? `income like last month's, ${money(p.income)}`
    : 'no income (none is scheduled and last month had none)';
  const lines = [
    yes ? `Yes, it looks affordable next month.` : `Not comfortably next month.`,
    `Next month you would have about ${money(p.available)} after bills and loan payments, so ${money(price)} ${yes ? `leaves about ${money(p.available - price)}` : `is ${money(price - p.available)} more than that`}.`,
    `That assumes ${income} arrives, ${money(p.bills)} of scheduled bills and ${money(p.loans)} of loan payments, and the ${money(p.freeToday)} free today stays put${setAside > 0 ? `, ${setAsideClause(money(setAside))}` : ''}.`,
  ];
  return lines.join(' ');
}
