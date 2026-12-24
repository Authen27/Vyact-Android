import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/app';
import { seedWith, sampleLoanDebt } from '../fixtures/seed';

// v10.148.1 — §7 DEBT-FC 004, 005 and 008, promoted from the inventory backlog. Desktop width (the default
// project): the Debts page lists loans in payoff order beside the selected loan.

const loan = (patch: Record<string, unknown>) => ({ ...sampleLoanDebt, ...patch });
const bigCheap = loan({ id: '00000000-0000-4000-8000-0000000000e2', name: 'E2E Home loan', principal: 12000, currentBalance: 12000, interestRate: 6, minimumPayment: 300 });
const smallDear = loan({ id: '00000000-0000-4000-8000-0000000000e3', name: 'E2E Card loan', principal: 2000, currentBalance: 2000, interestRate: 24, minimumPayment: 100 });
const midMid = loan({ id: '00000000-0000-4000-8000-0000000000e4', name: 'E2E Car loan', principal: 1000, currentBalance: 1000, interestRate: 9, minimumPayment: 80 });

function payoffOrder(page: Page) {
  return page.getByText('Payoff order', { exact: true }).locator('..').getByRole('button');
}

test.describe('§7 DEBT-FC · Payoff order', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test.describe('avalanche', () => {
    test.use({ seed: seedWith({ debts: [bigCheap, smallDear, midMid], profile: { payoffStrategy: 'avalanche', extraPayment: 200 } }) });

    test('DEBT-FC-004 · avalanche puts the highest interest rate first', async ({ page }) => {
      await page.goto('/debts');
      const order = payoffOrder(page);
      await expect(order).toHaveCount(3);
      await expect(order.nth(0)).toContainText('E2E Card loan');   // 24%
      await expect(order.nth(1)).toContainText('E2E Car loan');    // 9%
      await expect(order.nth(2)).toContainText('E2E Home loan');   // 6%
      await expect(page.getByText('Highest interest rate: pay this first').filter({ visible: true })).toBeVisible();
    });
  });

  test.describe('snowball', () => {
    test.use({ seed: seedWith({ debts: [bigCheap, smallDear, midMid], profile: { payoffStrategy: 'snowball', extraPayment: 200 } }) });

    test('DEBT-FC-005 · snowball puts the smallest balance first, and switching back reorders by rate', async ({ page }) => {
      await page.goto('/debts');
      const order = payoffOrder(page);
      await expect(order.nth(0)).toContainText('E2E Car loan');    // 1,000
      await expect(order.nth(1)).toContainText('E2E Card loan');   // 2,000
      await expect(order.nth(2)).toContainText('E2E Home loan');   // 12,000
      await expect(page.getByText('Smallest balance — pay this first').filter({ visible: true })).toBeVisible();

      await page.getByRole('tab', { name: 'Avalanche', exact: true }).click();
      await expect(order.nth(0)).toContainText('E2E Card loan');
    });
  });

  test.describe('a loan on its last payment', () => {
    const last = loan({ id: '00000000-0000-4000-8000-0000000000e5', name: 'E2E Last loan', principal: 100, currentBalance: 100,
      interestRate: 0, minimumPayment: 100, tenureMonths: 1 });
    test.use({ seed: seedWith({ debts: [last] }) });

    test('DEBT-FC-008 · paying a loan down to zero moves it to Paid off', async ({ page }) => {
      await page.goto('/debts');
      await page.getByRole('button', { name: 'Pay', exact: true }).filter({ visible: true }).first().click();
      const sheet = page.getByRole('dialog', { name: 'Pay E2E Last loan' });
      await sheet.getByRole('button', { name: /record (payment|prepayment)/i }).click();
      await expect(sheet).toHaveCount(0);
      await expect(page.getByText('No loans being repaid')).toBeVisible();
      const paidOff = page.getByText('Paid off', { exact: true }).locator('..').locator('..');
      await expect(paidOff).toContainText('E2E Last loan');
      await expect(paidOff).toContainText('Closed 2026-05-22');
    });
  });
});
