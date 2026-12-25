// v10.153.0 (owner decisions 19 Dec 2026) — the month-end projection in words, the same on the Dashboard, Budgets
// and Insights: "Bills paid €X. Day-to-day about €Y a day. On this pace you finish about €Z under budget." While the
// rate is an early estimate it says so ("Early estimate · based on last month"); with no rate it says nothing about
// the month's end.
import type { MonthOutlook } from './budgetProgress';
import { fmt } from './format';

/** Whole amounts, as in the approved copy ("Bills paid €2,115"). */
const whole = (n: number, currency: string) => fmt(Math.round(n), currency);

/** "Early estimate · based on last month" / "· based on your budget", or null once this month's rate is in use. */
export function outlookBasisLabel(o: Pick<MonthOutlook, 'basis'>): string | null {
  if (o.basis === 'last-month') return 'Early estimate · based on last month';
  if (o.basis === 'budget') return 'Early estimate · based on your budget';
  return null;
}

/** The projection sentence; null when there is no day-to-day rate yet (basis 'none'). */
export function outlookSentence(o: MonthOutlook, currency: string): string | null {
  if (o.basis === 'none') return null;
  const parts = [
    `Bills paid ${whole(o.billsPaid, currency)}.`,
    `Day-to-day about ${whole(o.dailyEveryday, currency)} a day.`,
  ];
  if (o.limit != null) {
    const diff = o.limit - o.projected;
    parts.push(`On this pace you finish about ${whole(Math.abs(diff), currency)} ${diff >= 0 ? 'under' : 'over'} budget.`);
  } else {
    parts.push(`On this pace you spend about ${whole(o.projected, currency)} this month.`);
  }
  return parts.join(' ');
}
