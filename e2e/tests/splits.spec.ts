import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/app';
import { seedWith } from '../fixtures/seed';
import { seedLocalHousehold } from '../fixtures/localHousehold';

// v10.148.1 — §9 SPLIT-FC 001–004, promoted from the inventory backlog. Local-only lane: people are added by name
// (an email is only needed in the cloud, to notify them). Fixture clock: Friday 2026-05-22.

type Participant = { name: string; isYou?: boolean; share: number; paid: boolean };
type SplitTxn = { description: string; amount: number; split?: { yourShare: number; paidBy: string; participants: Participant[] } };
type StoreWindow = Window & { __ff_store?: { getState(): { transactions: SplitTxn[] } } };
const splitNamed = (page: Page, description: string) => page.evaluate(d => (window as StoreWindow).__ff_store!.getState()
  .transactions.find(t => t.description === d && t.split), description);

const base = {
  profile: { name: 'Alex', baseCurrency: 'USD', onboardedAt: '2026-01-01T00:00:00Z' },
  accounts: [{ id: 'bank', kind: 'bank', name: 'Everyday account', currency: 'USD', isDefault: true, openingBalance: 5000 }],
  goals: [], budgets: [], budgetAllocations: [], assets: [], debts: [], notifications: [], recurringSchedules: [],
};
// At least one entry: an empty store counts as a first run and boots the sample household instead.
const opening = { id: 'opening', type: 'income', amount: 3000, currency: 'USD', date: '2026-05-01', category: 'salary', description: 'Opening pay', toAccountId: 'bank' };

async function startSplit(page: Page, description: string, amount: string) {
  await page.goto('/splits');
  await page.getByRole('button', { name: 'Add split', exact: true }).first().click();
  await page.getByRole('textbox', { name: 'Amount' }).fill(amount);
  await page.getByLabel('Description').fill(description);
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption('other_expense');
  await page.getByLabel('Paid with').selectOption({ index: 1 });
  // The form opens with you and one blank person.
  await page.getByRole('textbox', { name: 'Name', exact: true }).first().fill('Sam');
  await page.getByRole('button', { name: '+ Add by name' }).click();
  await page.getByRole('textbox', { name: 'Name', exact: true }).last().fill('Kim');
}

const save = (page: Page) => page.getByRole('button', { name: 'Add split', exact: true }).last().click();

test.describe('§9 SPLIT-FC · Splits', () => {
  test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

  test.describe('made in the form', () => {
    const seed = seedWith({ ...base, transactions: [opening] });
    test.use({ seed });
    test.beforeEach(async ({ page }) => seedLocalHousehold(page, seed));

    test('SPLIT-FC-001 · creates an even split across participants', async ({ page }) => {
      await startSplit(page, 'E2E Dinner', '90');
      await expect(page.getByLabel('Sam share')).toHaveText(/^\$30(\.00)?$/);
      await expect(page.getByLabel('Kim share')).toHaveText(/^\$30(\.00)?$/);
      await expect(page.getByLabel('Your share')).toHaveText(/^\$30(\.00)?$/);
      await save(page);

      await expect.poll(() => splitNamed(page, 'E2E Dinner')).toBeTruthy();
      const txn = (await splitNamed(page, 'E2E Dinner'))!;
      expect(txn.split!.paidBy).toBe('me');
      expect(txn.split!.yourShare).toBe(30);
      expect(txn.split!.participants.map(p => p.share)).toEqual([30, 30, 30]);
      await expect(page.getByTestId('split-counts').first()).toContainText('1 open');
      await expect(page.getByText(/^\+\$60(\.00)? owed to you$/)).toBeVisible();
    });

    test('SPLIT-FC-002 · an uneven split must add up to the total before it saves', async ({ page }) => {
      await startSplit(page, 'E2E Groceries run', '90');
      await page.getByTestId('split-by-amount').click();
      const shares = page.getByRole('spinbutton', { name: /^(Your share|Share)$/ });
      await shares.nth(0).fill('50');
      await shares.nth(1).fill('30');
      await shares.nth(2).fill('20');
      await expect(page.getByText(/Shares add up to \$100(\.00)? of \$90(\.00)? — they must match/)).toBeVisible();
      await save(page);
      // Not saved: the form says what is wrong where it is wrong.
      await expect(page.locator('[data-split-error="shares"]')).toBeVisible();
      expect(await splitNamed(page, 'E2E Groceries run')).toBeUndefined();

      await shares.nth(2).fill('10');
      await expect(page.getByText(/Shares add up to \$90(\.00)? of \$90(\.00)? ✓/)).toBeVisible();
      await save(page);
      await expect.poll(() => splitNamed(page, 'E2E Groceries run')).toBeTruthy();
      const txn = (await splitNamed(page, 'E2E Groceries run'))!;
      expect(txn.split!.yourShare).toBe(50);
      expect(txn.split!.participants.map(p => p.share)).toEqual([50, 30, 10]);
    });
  });

  test.describe('a split Sam still owes', () => {
    const seed = seedWith({ ...base, transactions: [opening, {
      id: 'split-cinema', type: 'expense', amount: 60, currency: 'USD', date: '2026-05-20', category: 'other_expense',
      description: 'Cinema', accountId: 'bank',
      split: { isSplit: true, totalAmount: 60, yourShare: 30, paidBy: 'me', participants: [
        { name: 'me', isYou: true, share: 30, paid: true }, { name: 'Sam', share: 30, paid: false },
      ] },
    }] });
    test.use({ seed });
    test.beforeEach(async ({ page }) => seedLocalHousehold(page, seed));

    test('SPLIT-FC-003 · settling a participant clears what they owe from the Splits page', async ({ page }) => {
      await page.goto('/splits');
      await expect(page.getByText(/^\+\$30(\.00)? owed to you$/)).toBeVisible();
      await page.getByRole('button', { name: /^Cinema/ }).click();
      await page.getByRole('button', { name: 'Mark paid', exact: true }).click();
      await expect(page.getByText(/Marked Sam as settled/)).toBeVisible();
      await expect(page.getByText(/owed to you$/)).toHaveCount(0);
      await expect(page.getByTestId('split-counts').first()).toContainText('0 open · 1 settled');
      const sam = (await splitNamed(page, 'Cinema'))!.split!.participants.find(p => p.name === 'Sam')!;
      expect(sam.paid).toBe(true);
    });
  });

  test.describe('a bill you paid in full, Sam owing half', () => {
    // v10.134.0 (Q6): the paying account carries the whole bill; a repayment comes back into an account you choose.
    // Re-scoped 10 Dec 2026 from "Auto-Linking Phase D / A": settlement now persists and reflects through accounts.
    const seed = seedWith({ ...base, transactions: [opening, {
      id: 'split-dinner', type: 'expense', amount: 60, currency: 'USD', date: '2026-05-20', category: 'other_expense',
      description: 'Team dinner', accountId: 'bank',
      split: { isSplit: true, fullDebit: true, totalAmount: 60, yourShare: 30, paidBy: 'me', participants: [
        { name: 'me', isYou: true, share: 30, paid: true }, { name: 'Sam', share: 30, paid: false },
      ] },
    }] });
    test.use({ seed });
    test.beforeEach(async ({ page }) => seedLocalHousehold(page, seed));

    async function recordSamsRepayment(page: Page) {
      await page.goto('/splits');
      await page.getByRole('button', { name: /^Team dinner/ }).click();
      await page.getByRole('button', { name: 'Mark paid', exact: true }).click();
      const sheet = page.getByRole('dialog', { name: 'Sam paid you back' });
      await expect(sheet.getByLabel('Came back into')).toHaveValue(/.+/);
      await sheet.getByRole('button', { name: 'Record repayment', exact: true }).click();
      await expect(page.getByText(/Recorded Sam.s repayment/)).toBeVisible();
    }

    test('SPLIT-FC-005 · a settlement persists across a reload', async ({ page }) => {
      await recordSamsRepayment(page);
      await expect(page.getByTestId('split-counts').first()).toContainText('0 open · 1 settled');
      await page.reload();
      await expect(page.getByTestId('split-counts').first()).toContainText('0 open · 1 settled');
      await expect(page.getByText(/owed to you$/)).toHaveCount(0);
      const sam = (await splitNamed(page, 'Team dinner'))!.split!.participants.find(p => p.name === 'Sam')!;
      expect(sam.paid).toBe(true);
    });

    test('SPLIT-FC-006 · the repayment lands in the chosen account, and net worth rises with it', async ({ page }) => {
      // 5,000 opening + 3,000 pay − the whole 60 bill = 7,940 before Sam pays back 30.
      await page.goto('/accounts');
      await expect(page.getByText('$7,940').filter({ visible: true }).first()).toBeVisible();
      await recordSamsRepayment(page);
      await page.goto('/accounts');
      await expect(page.getByText('$7,970').filter({ visible: true }).first()).toBeVisible();
      await expect(page.getByText('$7,940').filter({ visible: true })).toHaveCount(0);
      // It is not income: May still has one entry in (the pay) and your spending on the dinner stays your share.
      await page.goto('/transactions');
      await expect(page.getByText(/Out\s*\$30(\.00)?\b/).first()).toBeVisible();
    });
  });

  test.describe('a bill Sam paid', () => {
    const seed = seedWith({ ...base, transactions: [opening, {
      id: 'split-taxi', type: 'expense', amount: 120, currency: 'USD', date: '2026-05-21', category: 'other_expense',
      description: 'Airport taxi',
      split: { isSplit: true, totalAmount: 120, yourShare: 40, paidBy: 'external', participants: [
        { name: 'me', isYou: true, share: 40, paid: false }, { name: 'Sam', share: 40, paid: true }, { name: 'Kim', share: 40, paid: true },
      ] },
    }] });
    test.use({ seed });
    test.beforeEach(async ({ page }) => seedLocalHousehold(page, seed));

    test('SPLIT-FC-004 · when someone else paid, only your share counts as your spending', async ({ page }) => {
      await page.goto('/splits');
      await expect(page.getByText(/^−\$40(\.00)? you owe$/)).toBeVisible();
      await page.goto('/transactions');
      // May: the opening pay in, and only your $40 share of the $120 taxi out.
      await expect(page.getByText(/Out\s*\$40(\.00)?\b/).first()).toBeVisible();
      await expect(page.getByText(/Out\s*\$120/)).toHaveCount(0);
    });
  });
});
