// v10.150.0 (interaction audit #7, the second designed moment) — a debt milestone, shown once.
//
// After a payment, one calm card on Debts marks real progress. It is not confetti, and it never repeats:
//   • paid off:  a loan cleared, its last payment within the last 30 days;
//   • halfway:   a loan crossed half of what was borrowed, a payment within the last 30 days;
//   • sooner:    the date a loan clears moved earlier since it was last seen (an extra payment). When that loan
//                is the one clearing last, the household's debt-free date moved, and the card says so.
// A payment made on schedule does not move a clear date, so "sooner" means money beyond the plan.
// Old history is never celebrated: the 30-day rule keeps a loan paid off years ago from showing the day this ships.
import type { Transaction } from '../types';
import type { LoanView } from './loanSchedule';

export type MilestoneKind = 'paid_off' | 'halfway' | 'sooner';

export interface DebtMilestone {
  key: string;               // what "seen" is stored against
  kind: MilestoneKind;
  debtId: string;
  name: string;
  /** For 'sooner': the new clear date and how many months it moved; whether it is the household's last loan. */
  clearsOn?: string;
  monthsSooner?: number;
  debtFree?: boolean;
  /** For 'paid_off' / 'halfway': what was cleared, against what was borrowed. */
  cleared?: number;
  borrowed?: number;
}

export const RECENT_DAYS = 30;

/** Whole months from one ISO date to a later one, by calendar month ("2029-05-08" → "2029-03-08" is 2). */
export function monthsBetween(laterIso: string, earlierIso: string): number {
  const [ly, lm] = laterIso.split('-').map(Number);
  const [ey, em] = earlierIso.split('-').map(Number);
  return (ly - ey) * 12 + (lm - em);
}

function lastPaymentOn(debtId: string, txns: readonly Transaction[]): string | null {
  let last: string | null = null;
  for (const t of txns) if (t.debtId === debtId && (!last || t.date > last)) last = t.date;
  return last;
}

function daysAgo(iso: string, today: string): number {
  return Math.round((Date.parse(today) - Date.parse(iso)) / 86_400_000);
}

/** A snapshot of when each loan clears, kept between visits to notice a date moving earlier. */
export type ClearsSnapshot = Record<string, { clearsOn: string; estimated: boolean }>;

export function clearsSnapshot(views: readonly LoanView[]): ClearsSnapshot {
  const out: ClearsSnapshot = {};
  for (const v of views) if (v.clears && v.clearsOn && !v.paidOff) out[v.debt.id] = { clearsOn: v.clearsOn, estimated: v.estimated };
  return out;
}

/** The milestone to show now, if any: the first one not seen, paid off before halfway before sooner. */
export function debtMilestone(
  views: readonly LoanView[],
  txns: readonly Transaction[],
  previous: ClearsSnapshot | null,
  seen: (key: string) => boolean,
  today: string,
): DebtMilestone | null {
  const candidates: DebtMilestone[] = [];
  const lastClearing = views
    .filter(v => v.clears && v.clearsOn && !v.paidOff)
    .reduce<string | null>((m, v) => (!m || v.clearsOn! > m ? v.clearsOn! : m), null);

  for (const v of views) {
    const id = v.debt.id;
    const name = v.debt.name;
    const borrowed = v.debt.principal || 0;
    const last = lastPaymentOn(id, txns);
    const recent = !!last && daysAgo(last, today) <= RECENT_DAYS && daysAgo(last, today) >= 0;

    if (v.paidOff && recent && borrowed > 0) {
      candidates.push({ key: `paid_off:${id}`, kind: 'paid_off', debtId: id, name, cleared: borrowed, borrowed });
      continue;
    }
    if (!v.paidOff && recent && borrowed > 0 && v.cleared / borrowed >= 0.5) {
      candidates.push({ key: `halfway:${id}`, kind: 'halfway', debtId: id, name, cleared: v.cleared, borrowed });
    }
    const before = previous?.[id];
    if (before && v.clears && v.clearsOn && !v.paidOff && !before.estimated && !v.estimated) {
      const moved = monthsBetween(before.clearsOn, v.clearsOn);
      if (moved >= 1) {
        candidates.push({
          key: `sooner:${id}:${v.clearsOn.slice(0, 7)}`, kind: 'sooner', debtId: id, name,
          clearsOn: v.clearsOn, monthsSooner: moved, debtFree: v.clearsOn === lastClearing,
        });
      }
    }
  }
  const order: MilestoneKind[] = ['paid_off', 'halfway', 'sooner'];
  candidates.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  return candidates.find(c => !seen(c.key)) ?? null;
}

const seenKey = (householdId: string, key: string) => `vyact_debt_milestone_seen:${householdId}:${key}`;
const snapKey = (householdId: string) => `vyact_loan_clears:${householdId}`;

export function milestoneSeen(householdId: string, key: string): boolean {
  try { return localStorage.getItem(seenKey(householdId, key)) === '1'; } catch { return false; }
}
export function markMilestoneSeen(householdId: string, key: string): void {
  try { localStorage.setItem(seenKey(householdId, key), '1'); } catch { /* fault-ok: storage unavailable; the card shows again */ }
}
export function readClearsSnapshot(householdId: string): ClearsSnapshot | null {
  try {
    const raw = localStorage.getItem(snapKey(householdId));
    return raw ? (JSON.parse(raw) as ClearsSnapshot) : null;
  } catch { return null; }
}
export function writeClearsSnapshot(householdId: string, snap: ClearsSnapshot): void {
  try { localStorage.setItem(snapKey(householdId), JSON.stringify(snap)); } catch { /* fault-ok: storage unavailable; no "sooner" moment */ }
}
