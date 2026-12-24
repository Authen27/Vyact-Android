// v10.149.0 (interaction audit #7, plan Batch 3 #3) — the month-end review: a designed ending for every month.
//
// In the first 7 days of a month, the month just ended is summed up once: what came in, what went out, what was
// kept, the biggest spending category, and whether a budget exists for the new month. It ends on the next action
// (set the new month's budget, or look at it). It is shown until dismissed, once per month per household, and
// never for a month with nothing recorded.
import type { ExchangeRates, Transaction } from '../types';
import { monthlyData, spendByCategory } from './calculations';

export interface MonthClosed {
  monthKey: string;          // the month that closed, "2026-11"
  income: number;
  spent: number;
  kept: number;              // income − spent (can be negative)
  keptPct: number | null;    // of income, rounded; null without income
  topCategory: { id: string; amount: number } | null;
  entries: number;
}

export const SHOW_FOR_DAYS = 7;

export function previousMonthKey(now: Date): string {
  const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthClosed(txns: Transaction[], now: Date, baseCurrency: string, rates: ExchangeRates): MonthClosed | null {
  if (now.getDate() > SHOW_FOR_DAYS) return null;
  const monthKey = previousMonthKey(now);
  const entries = txns.filter(t => t.date.startsWith(monthKey) && (t.type === 'income' || t.type === 'expense')).length;
  if (!entries) return null;
  const { income, expense } = monthlyData(txns, monthKey, baseCurrency, rates);
  const byCat = Object.entries(spendByCategory(txns, monthKey, baseCurrency, rates)).sort((a, b) => b[1] - a[1]);
  const kept = Math.round((income - expense) * 100) / 100;
  return {
    monthKey, income, spent: expense, kept,
    keptPct: income > 0 ? Math.round((kept / income) * 100) : null,
    topCategory: byCat.length && byCat[0][1] > 0 ? { id: byCat[0][0], amount: byCat[0][1] } : null,
    entries,
  };
}

const key = (householdId: string, monthKey: string) => `vyact_month_closed_seen:${householdId}:${monthKey}`;
export function monthClosedSeen(householdId: string, monthKey: string): boolean {
  try { return localStorage.getItem(key(householdId, monthKey)) === '1'; } catch { return false; }
}
export function markMonthClosedSeen(householdId: string, monthKey: string): void {
  try { localStorage.setItem(key(householdId, monthKey), '1'); } catch { /* fault-ok: storage unavailable; the card shows again */ }
}
