// v10.147.0 (UX audit, 8 Dec 2026, finding B) — ONE name, one plain definition and one precision rule for each
// figure the app shows in more than one place. The audit found the same number under five names ("Savings rate",
// "kept", "Kept this month"…) and at two precisions (74% and 73.7%), and two different "how long would it last"
// figures under different words. Pages import these instead of writing their own labels.

export interface Metric {
  /** The one label, in sentence case. */
  label: string;
  /** One plain sentence: what the figure is. */
  definition: string;
}

export const METRIC = {
  savingsRate: { label: 'Savings rate', definition: 'Share of income left after spending' },
  monthsCovered: { label: 'Months covered', definition: 'How long your cash would last at your usual spending' },
  monthsCoveredEssentials: { label: 'Months covered (essentials)', definition: 'How long your cash would last on essential spending only' },
  debtToIncome: { label: 'Debt-to-income', definition: 'Monthly debt payments as a share of income' },
  debtToAssets: { label: 'Debt-to-assets', definition: 'Share of what you own that is borrowed' },
  cashAvailable: { label: 'Cash available', definition: 'Cash and everyday bank balances you can use today' },
  spendableNow: { label: 'Spendable now', definition: 'Cash available after card dues. Money set aside is not included.' },
  // v10.155.0 (F1) — the Accounts line's label; never "Savings account" (D6).
  setAside: { label: 'Money set aside', definition: 'Money set aside: savings you keep apart from everyday spending. Counted in net worth and months covered, not in what you can spend.' },
  loanPayments: { label: 'Loan payments', definition: 'Monthly instalments on your loans' },
} as const satisfies Record<string, Metric>;

/** Percentages on summary cards are whole numbers: 74%, never 73.7% beside a 74% elsewhere. */
export function pctWhole(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value) ? '—' : `${Math.round(value)}%`;
}

/**
 * "EMI" is everyday language for a loan instalment in India and unclear elsewhere (the app is for households
 * anywhere). INR households see "EMI"; everyone else sees "loan payment".
 */
export function loanPaymentWord(currency: string | undefined, plural = false): string {
  if ((currency ?? '').toUpperCase() === 'INR') return plural ? 'EMIs' : 'EMI';
  return plural ? 'loan payments' : 'loan payment';
}
