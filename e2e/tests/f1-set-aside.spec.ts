import { test, expect } from '../fixtures/app';
import { seedWith } from '../fixtures/seed';

// F1 (v10.155.0) — money set aside on the Accounts page, at phone width (375 px), local-only demo household.
// Made-up household: Joint (2,000) and Savings (5,000), no transactions, so every figure is the opening balance.
const JOINT = '00000000-0000-4000-8000-0000000000e1';
const SAVINGS = '00000000-0000-4000-8000-0000000000e2';
const household = seedWith({
  // An empty ledger sends a local household to onboarding unless the profile says it is done.
  profile: { onboardedAt: '2026-01-02T00:00:00.000Z' },
  transactions: [],
  assets: [],
  accounts: [
    { id: JOINT, kind: 'bank', name: 'Joint', currency: 'USD', isDefault: true, openingBalance: 2000 },
    { id: SAVINGS, kind: 'bank', name: 'Savings', currency: 'USD', openingBalance: 5000 },
  ],
});

test.describe('F1 · money set aside on Accounts', () => {
  test.use({ seed: household, viewport: { width: 375, height: 812 } });

  // The phone summary card (the desktop tiles are hidden at this width).
  const spendable = (page: import('@playwright/test').Page) => page.getByTestId('accounts-spendable');

  test('F1-E2E-001 · the nudge shows for "Savings" next to "Joint", and "No" hides it for good', async ({ page }) => {
    await page.goto('/accounts');
    const nudge = page.getByTestId('set-aside-nudge');
    await expect(nudge).toBeVisible();
    await expect(nudge).toContainText('Is Savings money set aside? It would be kept out of Spendable now.');

    await nudge.getByRole('button', { name: "No, it's for everyday spending" }).click();
    await expect(nudge).toBeHidden();
    // Answered: nothing set aside, Spendable now still counts both accounts, and it stays gone after a reload.
    await expect(spendable(page)).toContainText('7,000');
    await expect(page.getByTestId('accounts-set-aside')).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Edit Savings' })).toBeVisible();
    await expect(page.getByTestId('set-aside-nudge')).toHaveCount(0);
  });

  test('F1-E2E-002 · "Yes, set aside" drops Spendable now by the balance, shows the line and the tag', async ({ page }) => {
    await page.goto('/accounts');
    await expect(spendable(page)).toContainText('7,000');
    await page.getByTestId('set-aside-nudge').getByRole('button', { name: 'Yes, set aside' }).click();

    await expect(page.getByTestId('set-aside-nudge')).toBeHidden();
    await expect(spendable(page)).toContainText('2,000');
    const line = page.locator('[data-testid="accounts-set-aside"]:visible');
    await expect(line).toContainText('Money set aside');
    await expect(line).toContainText('5,000');
    await expect(page.getByTestId('set-aside-tag')).toHaveCount(1);
  });

  test('F1-E2E-003 · marking an account set aside from its form does the same', async ({ page }) => {
    await page.goto('/accounts');
    await page.getByTestId('set-aside-nudge').getByRole('button', { name: "No, it's for everyday spending" }).click();
    await expect(spendable(page)).toContainText('7,000');

    await page.getByRole('button', { name: 'Edit Savings' }).click();
    await page.getByTestId('acct-purpose-set-aside').check({ force: true });
    await page.getByRole('button', { name: /^Save changes$/ }).click();

    await expect(spendable(page)).toContainText('2,000');
    const line = page.locator('[data-testid="accounts-set-aside"]:visible');
    await expect(line).toContainText('5,000');
    await expect(page.getByTestId('set-aside-tag')).toHaveCount(1);
  });
});

test.describe('F1 · India-style household gets no nudge', () => {
  test.use({
    seed: seedWith({
      profile: { onboardedAt: '2026-01-02T00:00:00.000Z' }, transactions: [], assets: [],
      accounts: [{ id: JOINT, kind: 'bank', name: 'HDFC Savings', currency: 'USD', isDefault: true, openingBalance: 3000 }],
    }),
    viewport: { width: 375, height: 812 },
  });

  test('F1-E2E-004 · a lone "HDFC Savings" shows no card and no set-aside line', async ({ page }) => {
    await page.goto('/accounts');
    await expect(page.getByRole('button', { name: 'Edit HDFC Savings' })).toBeVisible();
    await expect(page.getByTestId('set-aside-nudge')).toHaveCount(0);
    await expect(page.getByTestId('accounts-set-aside')).toHaveCount(0);
  });
});
