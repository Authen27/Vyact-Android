// v10.153.0 (owner decisions 19 Dec 2026) — the categories that are paid once, never a daily habit: rent or mortgage,
// insurance, utilities, loan payments, education fees and gifts & donations (money sent to family goes there until a
// Family support category exists). The projection counts them as spent but never multiplies them; Budgets suggests
// them at this month's amount; the daily allowance leaves them out. (No subscriptions category exists yet.)
export const FIXED_CATEGORIES: ReadonlySet<string> = new Set([
  'rent_mortgage', 'insurance', 'utilities', 'loan_emi', 'education', 'gifts_donations',
]);
