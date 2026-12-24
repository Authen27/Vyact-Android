// v10.154.0 (owner decision 19 Dec 2026, persona reviews Ravi BUG-10 / BUG-11) — when a change in a category is worth
// saying. "Other down 100%" compared a few coins with zero, and a newly added loan was called "over 100% above your
// usual". A change is shown only when it is at least 1% of the month's income AND at least about $20 (₹1,000), the
// category has 2+ earlier months behind it, and it is not a fixed commitment (a new loan or bill is not "unusual").
import { FIXED_CATEGORIES } from './fixedCategories';

/** About $20 in each household currency (whole, round amounts). */
const MIN_CHANGE: Record<string, number> = {
  INR: 1_000, USD: 20, EUR: 20, GBP: 20, AUD: 30, CAD: 30, SGD: 30, NZD: 30, AED: 75, SAR: 75, QAR: 75,
  JPY: 3_000, CHF: 20, SEK: 200, NOK: 200, DKK: 150, ZAR: 350, HKD: 150, MYR: 90, PHP: 1_100, IDR: 300_000,
};

export function minChange(currency: string): number {
  return MIN_CHANGE[currency.toUpperCase()] ?? 20;
}

export function isMaterialChange(input: {
  category: string; delta: number; monthlyIncome: number; baseCurrency: string; priorMonthsWithCategory: number;
}): boolean {
  if (FIXED_CATEGORIES.has(input.category)) return false;
  if (input.priorMonthsWithCategory < 2) return false;
  const size = Math.abs(input.delta);
  return size >= minChange(input.baseCurrency) && size >= 0.01 * Math.max(0, input.monthlyIncome);
}
