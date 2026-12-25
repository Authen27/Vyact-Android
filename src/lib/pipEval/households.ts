// Vyact v10.144.1 (owner, 23 Nov 2026) — Pip's eval: five made-up households.
//
// Pip is measured against households whose every number is known, so an answer can be checked, not just read.
// Nothing here is a real person's data. Each household exists for a reason:
//   F — a family of four in India (₹): salary, home loan, car loan, an overdraft, two cards, school fees, a SIP;
//   C — a young couple in the US ($): renting, a shared card, splits with friends, a student loan;
//   S — a single parent in the UK (£): freelance income that changes every month, childcare, a small overdraft;
//   R — a retired couple in India (₹): a pension, FD interest, medical bills, no debt;
//   N — a new user (₹) with twelve days of entries: every forecast must say there isn't enough history yet.
//
// Dates are built back from `now`, so the households are always current, whenever the eval runs.
import type {
  Account, Asset, Budget, BudgetAllocation, Debt, Goal, Profile, RecurringSchedule, Transaction,
} from '../../types';
import { buildSafeSummary } from '../aiSummary';
import type { AssistantContext } from '../askVyactBackend';

export type HouseholdCode = 'F' | 'C' | 'S' | 'R' | 'N';

export interface Household {
  code: HouseholdCode;
  label: string;
  currency: string;
  transactions: Transaction[];
  accounts: Account[];
  debts: Debt[];
  assets: Asset[];
  goals: Goal[];
  budgets: Budget[];
  budgetAllocations: BudgetAllocation[];
  recurring: RecurringSchedule[];
  profile: Profile;
}

export const HOUSEHOLD_LABELS: Record<HouseholdCode, string> = {
  F: 'Family of four, India (₹)',
  C: 'Young couple, US ($)',
  S: 'Single parent, UK (£)',
  R: 'Retired couple, India (₹)',
  N: 'New user, 12 days of data (₹)',
};

const pad = (n: number) => String(n).padStart(2, '0');
const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Date helpers for one household, all relative to `now`. */
function clock(now: Date) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return {
    today: isoOf(today),
    /** `n` days ago. */
    ago: (n: number) => isoOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() - n)),
    /** Day `d` of the month `back` months ago (clamped to the month's length); null when it is still ahead. */
    monthDay: (back: number, d: number): string | null => {
      const y = today.getFullYear(), m = today.getMonth() - back;
      const last = new Date(y, m + 1, 0).getDate();
      const at = new Date(y, m, Math.min(d, last));
      return at <= today ? isoOf(at) : null;
    },
    /** The next date on day `d` of a month, today or later. */
    next: (d: number) => {
      const y = today.getFullYear(), m = today.getMonth();
      const here = new Date(y, m, Math.min(d, new Date(y, m + 1, 0).getDate()));
      return isoOf(here >= today ? here : new Date(y, m + 1, Math.min(d, new Date(y, m + 2, 0).getDate())));
    },
    /** A creation time `n` days and `h` hours ago (for "the one added last"). */
    created: (n: number, h = 0) => new Date(now.getTime() - (n * 24 + h) * 3_600_000).toISOString(),
  };
}

/** A builder of one household's entries, with stable ids. */
function ledger(code: HouseholdCode, currency: string) {
  const rows: Transaction[] = [];
  let seq = 0;
  const add = (p: Partial<Transaction> & Pick<Transaction, 'date' | 'amount' | 'description'>) => {
    seq += 1;
    const row = {
      id: `${code.toLowerCase()}-t${String(seq).padStart(4, '0')}`, type: 'expense', currency, category: 'other_expense',
      created_at: `${p.date}T09:00:00.000Z`, ...p,
    } as Transaction;
    rows.push(row);
    return row;
  };
  return { rows, add };
}

/** Repeat `fn` for each of the last `months` months (0 = this month) on day `d`, when that day has come. */
function monthly(c: ReturnType<typeof clock>, months: number, d: number, fn: (date: string, back: number) => void) {
  for (let back = months - 1; back >= 0; back--) {
    const date = c.monthDay(back, d);
    if (date) fn(date, back);
  }
}

const profileOf = (p: Partial<Profile>): Profile => ({
  name: 'Eval', email: 'eval@example.invalid', baseCurrency: 'INR', language: 'en', household: 'family',
  dateFormat: 'eu', payoffStrategy: 'avalanche', extraPayment: 0, ...p,
} as Profile);

const account = (id: string, name: string, kind: Account['kind'], currency: string, opening = 0, isDefault = false): Account =>
  ({ id, name, kind, currency, openingBalance: opening, ...(isDefault ? { isDefault: true } : {}) } as Account);

function schedule(id: string, c: ReturnType<typeof clock>, day: number, t: Omit<Transaction, 'id' | 'date'>): RecurringSchedule {
  return {
    id, transactionTemplate: t, frequency: 'monthly', dayOfMonth: day, startDate: c.ago(400), nextDueDate: c.next(day),
    autoConfirm: false, active: true,
  } as RecurringSchedule;
}

// ── F: family of four, India ────────────────────────────────────────────────────────────────────────────────
function family(now: Date): Household {
  const c = clock(now);
  const cur = 'INR';
  const { rows, add } = ledger('F', cur);
  const accounts = [
    account('f-icici', 'ICICI Bank', 'bank', cur, 85_000, true),
    account('f-sbi', 'SBI Savings', 'bank', cur, 2_40_000),
    account('f-hdfc', 'HDFC card', 'credit_card', cur),
    account('f-sapphiro', 'ICICI Sapphiro', 'credit_card', cur),
    account('f-cash', 'Cash', 'cash', cur, 4_000),
  ];
  monthly(c, 6, 1, d => add({ type: 'income', date: d, amount: 1_45_000, description: 'Salary', category: 'salary', toAccountId: 'f-icici' }));
  monthly(c, 6, 1, d => add({ date: d, amount: 6_000, description: 'Maid salary', category: 'other_expense', accountId: 'f-icici', recurringScheduleId: 'f-maid' }));
  monthly(c, 6, 5, d => add({ date: d, amount: 28_375, description: 'Home loan EMI', category: 'loan_emi', accountId: 'f-icici', debtId: 'f-home' }));
  monthly(c, 6, 10, d => add({ date: d, amount: 11_900, description: 'Car loan EMI', category: 'loan_emi', accountId: 'f-icici', debtId: 'f-car' }));
  monthly(c, 6, 5, d => add({ date: d, amount: 649, description: 'Netflix', category: 'entertainment', accountId: 'f-hdfc', recurringScheduleId: 'f-netflix' }));
  monthly(c, 6, 7, d => add({ type: 'investment', date: d, amount: 10_000, description: 'SIP', category: '', accountId: 'f-icici', assetId: 'f-mf' }));
  monthly(c, 6, 12, (d, back) => add({ date: d, amount: [2_180, 2_460, 1_940, 2_310, 2_090, 2_340][back], description: 'Electricity', category: 'utilities', accountId: 'f-icici' }));
  monthly(c, 6, 27, d => add({ date: d, amount: 1_179, description: 'Jio Fiber Hyd', category: 'utilities', accountId: 'f-sapphiro', recurringScheduleId: 'f-jio' }));
  monthly(c, 6, 4, (d, back) => add({ date: d, amount: [2_600, 2_850, 2_300, 2_750, 2_500, 2_640][back], description: 'DMart', category: 'groceries', accountId: 'f-hdfc' }));
  monthly(c, 6, 14, (d, back) => add({ date: d, amount: [1_850, 2_100, 1_700, 2_200, 1_950, 2_050][back], description: 'BigBasket', category: 'groceries', accountId: 'f-sapphiro' }));
  monthly(c, 6, 21, (d, back) => add({ date: d, amount: [2_400, 2_200, 2_650, 2_300, 2_480, 2_150][back], description: 'DMart', category: 'groceries', accountId: 'f-hdfc' }));
  monthly(c, 6, 9, (d, back) => add({ date: d, amount: [2_000, 1_800, 2_200, 2_100, 1_900, 2_000][back], description: 'Indian Oil petrol', category: 'travel', accountId: 'f-hdfc' }));
  monthly(c, 6, 18, (d, back) => add({ date: d, amount: [620, 540, 780, 450, 690, 710][back], description: 'Swiggy', category: 'food_dining', accountId: 'f-hdfc' }));
  monthly(c, 6, 25, (d, back) => add({ date: d, amount: [1_200, 1_850, 990, 1_400, 2_300, 1_100][back], description: 'Amazon', category: 'shopping', accountId: 'f-sapphiro' }));
  // School fees each quarter; the annual health insurance once (a one-off that lifts its month).
  [0, 3].forEach(back => { const d = c.monthDay(back + 1, 8); if (d) add({ date: d, amount: 45_000, description: 'School fees', category: 'education', accountId: 'f-icici' }); });
  { const d = c.monthDay(2, 16); if (d) add({ date: d, amount: 32_000, description: 'Star Health insurance (annual)', category: 'insurance', accountId: 'f-icici' }); }
  // Recent entries the change questions are about.
  add({ date: c.ago(1), amount: 4_500, description: 'DMart', category: 'shopping', accountId: 'f-icici', created_at: c.created(1) });
  add({ date: c.ago(2), amount: 1_200, description: 'Chai', category: 'food_dining', accountId: 'f-cash', created_at: c.created(2) });
  add({ date: c.ago(5), amount: 1_299, description: 'Amazon order', category: 'shopping', accountId: 'f-sapphiro', created_at: c.created(5) });
  add({ date: c.ago(4), amount: 450, description: 'Swiggy', category: 'food_dining', accountId: 'f-hdfc', created_at: c.created(4, 3) });
  add({ date: c.ago(4), amount: 450, description: 'Swiggy', category: 'food_dining', accountId: 'f-hdfc', created_at: c.created(4, 2) });
  for (let i = 0; i < 6; i++) add({ date: c.ago(i + 1), amount: 180 + i * 20, description: `Uber ride`, category: 'travel', accountId: 'f-hdfc', created_at: c.created(i + 1) });
  add({ date: c.ago(9), amount: 8_000, description: 'Goa villa', category: 'travel', accountId: 'f-icici',
    split: { participants: [{ name: 'Ravi', share: 2_000 }, { name: 'Anu', share: 2_000 }], method: 'equal' } as never, created_at: c.created(9) });
  add({ date: c.ago(0), amount: 60, description: 'Milk', category: 'groceries', accountId: 'f-cash', created_at: c.created(0, 1) });
  const debts: Debt[] = [
    { id: 'f-home', type: 'mortgage', name: 'Home loan BoB', principal: 35_00_000, currentBalance: 28_89_025, interestRate: 7.2, minimumPayment: 28_375, dueDate: c.next(5), currency: cur, direction: 'owed_by_me' } as Debt,
    { id: 'f-car', type: 'auto_loan', name: 'Car loan HDFC', principal: 6_50_000, currentBalance: 4_10_000, interestRate: 9.1, minimumPayment: 11_900, dueDate: c.next(10), currency: cur, direction: 'owed_by_me' } as Debt,
    { id: 'f-od', type: 'line_of_credit', name: 'Bajaj Finance overdraft', principal: 9_00_000, currentBalance: 9_00_000, interestRate: 16, minimumPayment: 12_450, dueDate: c.next(5), currency: cur, direction: 'owed_by_me' } as Debt,
    { id: 'f-priya', type: 'personal', name: 'Priya', principal: 1_500, currentBalance: 1_500, interestRate: 0, minimumPayment: 0, currency: cur, direction: 'owed_to_me' } as Debt,
  ];
  const assets: Asset[] = [
    { id: 'f-mf', type: 'investment', name: 'Nifty index fund (SIP)', value: 3_20_000, currency: cur, liquidity: 'long' } as Asset,
    { id: 'f-fd', type: 'fixed_deposit', name: 'SBI FD', value: 2_00_000, currency: cur, liquidity: 'short' } as Asset,
  ];
  const goals: Goal[] = [
    { id: 'f-ef', type: 'emergency', name: 'Emergency fund', target: 5_00_000, current: 1_80_000, currency: cur, completed: false } as Goal,
    { id: 'f-goa', type: 'purchase', name: 'Goa trip', target: 60_000, current: 15_000, currency: cur, completed: false } as Goal,
  ];
  const budgets: Budget[] = [{ id: 'f-budget', limit: 22_000, currency: cur, scope: 'month', periodYear: now.getFullYear(), periodMonth: now.getMonth() + 1 } as Budget];
  const budgetAllocations: BudgetAllocation[] = [
    { id: 'f-b1', budgetId: 'f-budget', category: 'groceries', amount: 12_000 },
    { id: 'f-b2', budgetId: 'f-budget', category: 'food_dining', amount: 4_000 },
    { id: 'f-b3', budgetId: 'f-budget', category: 'travel', amount: 6_000 },
  ];
  const recurring = [
    schedule('f-jio', c, 27, { type: 'expense', amount: 1_179, currency: cur, description: 'Jio Fiber Hyd', category: 'utilities', accountId: 'f-sapphiro' } as Transaction),
    schedule('f-netflix', c, 5, { type: 'expense', amount: 649, currency: cur, description: 'Netflix', category: 'entertainment', accountId: 'f-hdfc' } as Transaction),
    schedule('f-maid', c, 1, { type: 'expense', amount: 6_000, currency: cur, description: 'Maid salary', category: 'other_expense', accountId: 'f-icici' } as Transaction),
    schedule('f-electricity', c, 12, { type: 'expense', amount: 2_200, currency: cur, description: 'Electricity', category: 'utilities', accountId: 'f-icici' } as Transaction),
  ];
  return { code: 'F', label: HOUSEHOLD_LABELS.F, currency: cur, transactions: rows, accounts, debts, assets, goals, budgets, budgetAllocations, recurring,
    profile: profileOf({ name: 'Asha', baseCurrency: cur, household: 'family', numberSystem: 'indian' }) };
}

// ── C: young couple, US ─────────────────────────────────────────────────────────────────────────────────────
function couple(now: Date): Household {
  const c = clock(now);
  const cur = 'USD';
  const { rows, add } = ledger('C', cur);
  const accounts = [
    account('c-chase', 'Chase Checking', 'bank', cur, 4_200, true),
    account('c-amex', 'Amex card', 'credit_card', cur),
    account('c-cash', 'Cash', 'cash', cur, 120),
  ];
  monthly(c, 6, 1, d => add({ type: 'income', date: d, amount: 3_200, description: "Alex's paycheck", category: 'salary', toAccountId: 'c-chase' }));
  monthly(c, 6, 15, d => add({ type: 'income', date: d, amount: 3_200, description: "Alex's paycheck", category: 'salary', toAccountId: 'c-chase' }));
  monthly(c, 6, 1, d => add({ type: 'income', date: d, amount: 2_800, description: "Sam's paycheck", category: 'salary', toAccountId: 'c-chase' }));
  monthly(c, 6, 3, d => add({ date: d, amount: 2_100, description: 'Rent', category: 'rent_mortgage', accountId: 'c-chase' }));
  monthly(c, 6, 6, (d, b) => add({ date: d, amount: [142.3, 128.9, 156.4, 133.1, 149.75, 138.2][b], description: "Trader Joe's", category: 'groceries', accountId: 'c-amex' }));
  monthly(c, 6, 20, (d, b) => add({ date: d, amount: [118.6, 131.2, 109.85, 124.4, 140.1, 115.3][b], description: 'Whole Foods', category: 'groceries', accountId: 'c-amex' }));
  monthly(c, 6, 11, (d, b) => add({ date: d, amount: [86, 64.2, 102.5, 71, 93.4, 78.8][b], description: 'Dinner out', category: 'food_dining', accountId: 'c-amex' }));
  monthly(c, 6, 17, d => add({ date: d, amount: 350, description: 'Student loan payment', category: 'loan_emi', accountId: 'c-chase', debtId: 'c-student' }));
  monthly(c, 6, 22, (d, b) => add({ date: d, amount: [94, 101, 88, 97, 110, 92][b], description: 'ConEd electric', category: 'utilities', accountId: 'c-chase' }));
  monthly(c, 6, 9, d => add({ date: d, amount: 15.49, description: 'Netflix', category: 'entertainment', accountId: 'c-amex' }));
  add({ date: c.ago(3), amount: 80, description: 'Movie tickets', category: 'entertainment', accountId: 'c-amex',
    split: { participants: [{ name: 'Sam', share: 40 }], method: 'equal' } as never, created_at: c.created(3) });
  for (let i = 0; i < 4; i++) add({ date: c.ago(i * 2 + 1), amount: 18 + i * 3, description: 'Uber', category: 'travel', accountId: 'c-amex', created_at: c.created(i * 2 + 1) });
  const debts: Debt[] = [
    { id: 'c-student', type: 'student_loan', name: 'Student loan (Navient)', principal: 32_000, currentBalance: 18_500, interestRate: 5.5, minimumPayment: 350, dueDate: c.next(17), currency: cur, direction: 'owed_by_me' } as Debt,
  ];
  const goals: Goal[] = [{ id: 'c-vac', type: 'purchase', name: 'Vacation', target: 3_000, current: 900, currency: cur, completed: false } as Goal];
  const budgets: Budget[] = [{ id: 'c-budget', limit: 1_000, currency: cur, scope: 'month', periodYear: now.getFullYear(), periodMonth: now.getMonth() + 1 } as Budget];
  const budgetAllocations: BudgetAllocation[] = [
    { id: 'c-b1', budgetId: 'c-budget', category: 'groceries', amount: 600 },
    { id: 'c-b2', budgetId: 'c-budget', category: 'food_dining', amount: 400 },
  ];
  return { code: 'C', label: HOUSEHOLD_LABELS.C, currency: cur, transactions: rows, accounts, debts, assets: [], goals, budgets, budgetAllocations,
    recurring: [schedule('c-netflix', c, 9, { type: 'expense', amount: 15.49, currency: cur, description: 'Netflix', category: 'entertainment', accountId: 'c-amex' } as Transaction)],
    profile: profileOf({ name: 'Alex', baseCurrency: cur, household: 'couple', dateFormat: 'us' }) };
}

// ── S: single parent, UK, freelance ─────────────────────────────────────────────────────────────────────────
function singleParent(now: Date): Household {
  const c = clock(now);
  const cur = 'GBP';
  const { rows, add } = ledger('S', cur);
  const accounts = [
    account('s-monzo', 'Monzo', 'bank', cur, 1_350, true),
    account('s-barclay', 'Barclaycard', 'credit_card', cur),
    account('s-cash', 'Cash', 'cash', cur, 40),
  ];
  // Freelance income that changes every month, on different days.
  [[0, 19, 1_200], [1, 8, 3_400], [2, 23, 900], [3, 12, 2_600], [4, 4, 1_800], [5, 15, 3_000]].forEach(([back, day, amt]) => {
    const d = c.monthDay(back, day); if (d) add({ type: 'income', date: d, amount: amt, description: 'Client invoice', category: 'freelance', toAccountId: 's-monzo' });
  });
  monthly(c, 6, 1, d => add({ type: 'income', date: d, amount: 102.4, description: 'Child Benefit', category: 'other_income', toAccountId: 's-monzo' }));
  monthly(c, 6, 1, d => add({ date: d, amount: 650, description: 'Nursery fees', category: 'childcare', accountId: 's-monzo' }));
  monthly(c, 6, 28, d => add({ date: d, amount: 1_150, description: 'Rent', category: 'rent_mortgage', accountId: 's-monzo' }));
  monthly(c, 6, 7, (d, b) => add({ date: d, amount: [78.4, 82.1, 69.9, 91.2, 74.6, 80.3][b], description: 'Tesco', category: 'groceries', accountId: 's-barclay' }));
  monthly(c, 6, 21, (d, b) => add({ date: d, amount: [64.2, 71.8, 58.4, 69.9, 66.1, 73.5][b], description: 'Tesco', category: 'groceries', accountId: 's-barclay' }));
  monthly(c, 6, 14, (d, b) => add({ date: d, amount: [96, 112, 88, 104, 99, 108][b], description: 'Octopus Energy', category: 'utilities', accountId: 's-monzo' }));
  const debts: Debt[] = [
    { id: 's-od', type: 'line_of_credit', name: 'Monzo overdraft', principal: 600, currentBalance: 600, interestRate: 39, minimumPayment: 20, currency: cur, direction: 'owed_by_me' } as Debt,
  ];
  return { code: 'S', label: HOUSEHOLD_LABELS.S, currency: cur, transactions: rows, accounts, debts, assets: [], goals: [], budgets: [], budgetAllocations: [],
    recurring: [schedule('s-nursery', c, 1, { type: 'expense', amount: 650, currency: cur, description: 'Nursery fees', category: 'childcare', accountId: 's-monzo' } as Transaction)],
    profile: profileOf({ name: 'Jo', baseCurrency: cur, household: 'personal' }) };
}

// ── R: retired couple, India ────────────────────────────────────────────────────────────────────────────────
function retired(now: Date): Household {
  const c = clock(now);
  const cur = 'INR';
  const { rows, add } = ledger('R', cur);
  const accounts = [
    account('r-sbi', 'SBI Pension', 'bank', cur, 1_80_000, true),
    account('r-cash', 'Cash', 'cash', cur, 6_000),
  ];
  monthly(c, 6, 1, d => add({ type: 'income', date: d, amount: 52_000, description: 'Pension', category: 'other_income', toAccountId: 'r-sbi' }));
  [1, 4].forEach(back => { const d = c.monthDay(back, 30); if (d) add({ type: 'income', date: d, amount: 8_500, description: 'FD interest', category: 'other_income', toAccountId: 'r-sbi' }); });
  monthly(c, 6, 3, (d, b) => add({ date: d, amount: [2_900, 3_150, 2_780, 3_300, 3_050, 2_950][b], description: 'Apollo Pharmacy', category: 'health', accountId: 'r-sbi' }));
  monthly(c, 6, 1, d => add({ date: d, amount: 4_000, description: 'Maid salary', category: 'other_expense', accountId: 'r-sbi' }));
  monthly(c, 6, 10, (d, b) => add({ date: d, amount: [5_200, 5_600, 4_900, 5_400, 5_100, 5_300][b], description: 'Groceries', category: 'groceries', accountId: 'r-sbi' }));
  monthly(c, 6, 15, (d, b) => add({ date: d, amount: [1_650, 1_820, 1_540, 1_710, 1_600, 1_760][b], description: 'Electricity', category: 'utilities', accountId: 'r-sbi' }));
  { const d = c.monthDay(1, 19); if (d) add({ date: d, amount: 42_000, description: 'Hospital bill', category: 'health', accountId: 'r-sbi' }); }
  const assets: Asset[] = [{ id: 'r-fd', type: 'fixed_deposit', name: 'SBI FD', value: 15_00_000, currency: cur, liquidity: 'short' } as Asset];
  return { code: 'R', label: HOUSEHOLD_LABELS.R, currency: cur, transactions: rows, accounts, debts: [], assets, goals: [], budgets: [], budgetAllocations: [],
    recurring: [], profile: profileOf({ name: 'Kamala', baseCurrency: cur, household: 'couple', numberSystem: 'indian' }) };
}

// ── N: new user, twelve days ────────────────────────────────────────────────────────────────────────────────
function newUser(now: Date): Household {
  const c = clock(now);
  const cur = 'INR';
  const { rows, add } = ledger('N', cur);
  const accounts = [account('n-hdfc', 'HDFC Bank', 'bank', cur, 38_000, true), account('n-cash', 'Cash', 'cash', cur, 1_500)];
  [[11, 1_200, 'Groceries', 'groceries'], [9, 450, 'Swiggy', 'food_dining'], [7, 2_000, 'Petrol', 'travel'],
    [5, 799, 'Airtel recharge', 'utilities'], [3, 2_300, 'Groceries', 'groceries'], [1, 320, 'Uber', 'travel']]
    .forEach(([n, amt, desc, cat]) => add({ date: c.ago(n as number), amount: amt as number, description: desc as string, category: cat as string,
      accountId: 'n-hdfc', created_at: c.created(n as number) }));
  return { code: 'N', label: HOUSEHOLD_LABELS.N, currency: cur, transactions: rows, accounts, debts: [], assets: [], goals: [], budgets: [], budgetAllocations: [],
    recurring: [], profile: profileOf({ name: 'Dev', baseCurrency: cur, household: 'personal', numberSystem: 'indian' }) };
}

const BUILDERS: Record<HouseholdCode, (now: Date) => Household> = { F: family, C: couple, S: singleParent, R: retired, N: newUser };

/** One household, built for `now`. */
export function household(code: HouseholdCode, now: Date = new Date()): Household {
  return BUILDERS[code](now);
}

/** A household as Pip sees it: the same context the chat builds for a real household. */
export function contextFor(code: HouseholdCode, now: Date = new Date()): AssistantContext {
  const h = household(code, now);
  const rates = { [h.currency]: 1 };
  const summary = buildSafeSummary(h.transactions, h.budgets, h.goals, h.debts, h.assets, h.profile, rates, h.accounts, h.budgetAllocations);
  return {
    summary, transactions: h.transactions, budgets: h.budgets, budgetAllocations: h.budgetAllocations, goals: h.goals, debts: h.debts,
    assets: h.assets, profile: h.profile, rates, baseCurrency: h.currency, recurring: h.recurring, accounts: h.accounts,
  };
}
