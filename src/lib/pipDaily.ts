// v10.154.0 (owner decisions 19 Dec 2026, persona review ED-BUG-05) — "how much can we spend per day for the rest of
// the month?" Pip refused it ("cannot answer for the rest of the month") while Budgets showed "spend up to €83.61 a
// day". It is answered here, in code, from the same figure Budgets shows: the day-to-day budget left ÷ the days left
// (fixed bills never shrink it), with a share for each day-to-day category the question names. With no budget it says
// so and gives the current day-to-day pace from the month-end projection.
import type { Budget, BudgetAllocation, RecurringSchedule, Transaction, ExchangeRates } from '../types';
import { budgetLinesNow, dayToDayLeftOf, monthOutlook, FIXED_CATEGORIES } from './budgetProgress';
import { getCat } from '../constants';
import { today } from './format';

const DAILY = /\b(per day|a day|each day|every day|daily|day to day|day-to-day)\b/;
const REST = /\b(rest of (the |this )?month|till|until|left|remaining|to stay on budget|for the month)\b/;
const SPEND = /\b(spend|spending|use|have|left)\b/;

/** True when the question asks for a daily spending figure for the rest of the month. */
export function wantsDailyAllowance(text: string): boolean {
  const t = text.toLowerCase();
  // "How much do I spend a day on coffee?" is a lookup of the past, not this: it needs "rest of the month" or "can we spend".
  return DAILY.test(t) && SPEND.test(t) && (REST.test(t) || /\bcan (we|i|you)\s+(still\s+)?spend\b/.test(t));
}

/** Words people use for a category, beyond its label. */
const CATEGORY_WORDS: Record<string, RegExp> = {
  groceries: /\bgrocer(y|ies)\b|\bsupermarket\b/,
  food_dining: /\b(going out|eating out|dining|restaurants?|takeaway|food)\b/,
  entertainment: /\b(entertainment|fun|going out)\b/,
  travel: /\b(travel|transport|commute|train|fuel)\b/,
  shopping: /\bshopping\b/,
  personal_care: /\bpersonal care\b/,
};

export function dailyAllowanceReply(input: {
  text: string; budgets: Budget[]; allocations: BudgetAllocation[]; transactions: Transaction[];
  schedules?: RecurringSchedule[]; baseCurrency: string; rates: ExchangeRates;
  money: (n: number) => string; now?: string;
}): string {
  const now = input.now ?? today();
  const [y, m, d] = now.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const daysLeft = Math.max(1, daysInMonth - d + 1);
  const lines = budgetLinesNow(input.budgets, input.allocations, input.transactions, { baseCurrency: input.baseCurrency, rates: input.rates, now });
  const month = lines.month;
  if (!month) {
    const o = monthOutlook({ transactions: input.transactions, schedules: input.schedules, baseCurrency: input.baseCurrency, rates: input.rates, now });
    return o.basis === 'none'
      ? 'Set a budget for this month and I can give you a daily figure. There is not enough day-to-day spending yet to give a pace.'
      : `Set a budget for this month to get a daily figure. At your current pace you spend about ${input.money(o.dailyEveryday)} a day on day-to-day things.`;
  }
  const left = Math.max(0, dayToDayLeftOf(month) ?? month.left);
  const perDay = left / daysLeft;
  const t = input.text.toLowerCase();
  const named = month.lines.filter(l => l.planned && !FIXED_CATEGORIES.has(l.category)
    && ((CATEGORY_WORDS[l.category]?.test(t)) || t.includes(getCat(l.category).label.toLowerCase())));
  const out = [`You can spend up to ${input.money(perDay)} a day for the rest of the month (${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}, day-to-day budget left ${input.money(left)}). Fixed bills are not in it.`];
  if (named.length) {
    out.push(named.map(l => `${getCat(l.category).label}: about ${input.money(Math.max(0, l.left) / daysLeft)} a day`).join(' · ') + '.');
  }
  return out.join(' ');
}
