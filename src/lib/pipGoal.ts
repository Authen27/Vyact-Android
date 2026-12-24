// v10.154.0 (owner decisions 19 Dec 2026, persona reviews ED-BUG-01 / A-BUG-08) — a savings goal, worked out in code.
//
// Pip told a couple that €500 a month was "on track" for €750,000 by 45 (it reaches about a quarter of that), and told
// a first-job earner the whole wedding target was still needed although she had saved part of it. The sum is now
// done here, never by the model: what is already saved grows, the monthly amount is added, at an ASSUMED return that
// every answer states (6% a year, compounded monthly). The reply is written here too, so it can never say "on track"
// unless the sum says so. There is no Goals screen (backlog); this is the arithmetic Pip owes the question.

export const GOAL_RETURN_PA = 0.06;
/** The longest horizon Pip works out (50 years). */
const MAX_MONTHS = 600;

export interface GoalInput {
  target: number;
  /** Already saved or invested towards it (0 when not stated). */
  saved: number;
  /** What goes in each month now (0 when not stated). */
  monthly: number;
  /** Months until the goal date. */
  months: number;
  /** Yearly return assumed (default 6%). */
  returnPa?: number;
}

export interface GoalPlan {
  /** What the plan reaches by the goal date. */
  projected: number;
  onTrack: boolean;
  /** The monthly amount that reaches the target by the date (0 when already reached). */
  monthlyNeeded: number;
  /** target − projected, at least 0. */
  gap: number;
  /** Months the current plan takes to reach the target; null when it never does within 50 years. */
  monthsToReach: number | null;
  returnPa: number;
}

const round = (n: number) => Math.round(n);

/** Value after n months: saved compounding monthly, plus `monthly` paid in at each month's end. */
export function futureValue(saved: number, monthly: number, months: number, returnPa = GOAL_RETURN_PA): number {
  const r = returnPa / 12;
  if (r === 0) return saved + monthly * months;
  const g = (1 + r) ** months;
  return saved * g + monthly * ((g - 1) / r);
}

export function goalPlan(input: GoalInput): GoalPlan {
  const returnPa = input.returnPa ?? GOAL_RETURN_PA;
  const months = Math.max(1, Math.round(input.months));
  const r = returnPa / 12;
  const projected = futureValue(input.saved, input.monthly, months, returnPa);
  const fromSaved = futureValue(input.saved, 0, months, returnPa);
  const still = Math.max(0, input.target - fromSaved);
  const g = (1 + r) ** months;
  const monthlyNeeded = still <= 0 ? 0 : r === 0 ? still / months : still * r / (g - 1);
  let monthsToReach: number | null = null;
  for (let m = 0; m <= MAX_MONTHS; m++) {
    if (futureValue(input.saved, input.monthly, m, returnPa) >= input.target) { monthsToReach = m; break; }
  }
  return {
    projected: round(projected), onTrack: projected >= input.target, monthlyNeeded: round(monthlyNeeded),
    gap: round(Math.max(0, input.target - projected)), monthsToReach, returnPa,
  };
}

/** "3 years and 4 months", "8 months". */
export function spanWords(months: number): string {
  const y = Math.floor(months / 12), m = months % 12;
  const ys = y ? `${y} year${y === 1 ? '' : 's'}` : '';
  const ms = m ? `${m} month${m === 1 ? '' : 's'}` : '';
  return [ys, ms].filter(Boolean).join(' and ') || 'under a month';
}

/**
 * The answer, result first ("Not on track."), with the assumed return named and nothing the sum does not support.
 * `money` formats an amount in the household's currency; `when` names the goal date ("by 45", "in 3 years").
 */
export function goalReply(input: GoalInput, plan: GoalPlan, money: (n: number) => string, when: string): string {
  const pct = `${Math.round(plan.returnPa * 1000) / 10}% a year`;
  const savedNote = input.saved > 0 ? `${money(input.saved)} already saved` : 'nothing saved yet (tell me if you have started)';
  const lines: string[] = [];
  if (input.monthly > 0) {
    if (plan.onTrack) {
      lines.push(`On track. ${money(input.monthly)} a month, with ${savedNote}, reaches about ${money(plan.projected)} ${when}, assuming ${pct}.`);
    } else {
      lines.push(`Not on track. ${money(input.monthly)} a month, with ${savedNote}, reaches about ${money(plan.projected)} ${when}, assuming ${pct}.`);
      lines.push(`${money(input.target)} needs about ${money(plan.monthlyNeeded)} a month.`);
      lines.push(plan.monthsToReach != null
        ? `At ${money(input.monthly)} a month it takes about ${spanWords(plan.monthsToReach)}.`
        : `At ${money(input.monthly)} a month it is not reached within 50 years.`);
    }
  } else {
    lines.push(plan.monthlyNeeded === 0
      ? `What you have saved already reaches ${money(input.target)} ${when}, assuming ${pct}.`
      : `To reach ${money(input.target)} ${when}, with ${savedNote}, put in about ${money(plan.monthlyNeeded)} a month, assuming ${pct}.`);
  }
  lines.push('Returns are not guaranteed: a lower return needs more each month.');
  return lines.join(' ');
}
