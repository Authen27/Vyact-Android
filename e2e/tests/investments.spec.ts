import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/app';
import { defaultSeed, seedWith } from '../fixtures/seed';

// v10.148.1 — §22 INV-FC 001–003, promoted from the inventory backlog and re-scoped (10 Dec 2026): there is no
// "auto-update" switch any more. Since v10.26.0 (R4) an investment ASSET's value is its opening value, plus every
// buy into it, minus every withdrawal out of it, plus "Update value" corrections (lib/accountBalance.ts
// computeAssetValue). These tests hold that rule through the real flows.

const FUND = '00000000-0000-4000-8000-0000000000f2';
const BANK = '00000000-0000-4000-8000-0000000000a0';
const fund = { id: FUND, type: 'investment', name: 'E2E Index Fund', value: 2000, currency: 'USD', liquidity: 'short' };
const buy = { id: '00000000-0000-4000-8000-000000000021', type: 'investment', amount: 1000, currency: 'USD', date: '2026-05-15',
  description: 'E2E Fund buy', accountId: BANK, assetId: FUND };

type StoreWindow = Window & { __ff_store?: { getState(): { assets: { id: string; value: number }[]; transactions: { assetId?: string; type: string; amount: number; accountId?: string; toAccountId?: string }[] } } };
/** The live value the Net Worth page shows, worked out the same way (opening value ± entries + offset). */
const fundValue = (page: Page) => page.evaluate(id => {
  const s = (window as StoreWindow).__ff_store!.getState();
  const a = s.assets.find(x => x.id === id);
  if (!a) return null;
  let v = a.value;
  for (const t of s.transactions) if (t.type === 'investment' && t.assetId === id) v += t.toAccountId && !t.accountId ? -t.amount : t.amount;
  return v;
}, FUND);
const fundRow = (page: Page) => page.getByText('E2E Index Fund', { exact: true }).filter({ visible: true }).first().locator('xpath=ancestor::*[contains(@class,"flex")][1]/..');

test.describe('§22 INV-FC · Investments move the asset they go into', () => {
  test.use({ seed: seedWith({ assets: [...defaultSeed.assets!, fund], transactions: [...defaultSeed.transactions!, buy] }),
    contextOptions: { reducedMotion: 'reduce' } });

  test('INV-FC-001 · a buy raises the investment it goes into', async ({ page }) => {
    await page.goto('/networth');
    await expect.poll(() => fundValue(page)).toBe(3000);   // 2,000 opening + the 1,000 buy
    await expect(fundRow(page)).toContainText('$3,000');
  });

  test('INV-FC-002 · a withdrawal lowers the investment and leaves everyday spending alone', async ({ page, transactions, txnModal }) => {
    await transactions.goto();
    await transactions.openAdd();
    await txnModal.waitOpen();
    await txnModal.setType('investment');
    await txnModal.setAmount(400);
    await txnModal.descriptionInput.fill('E2E Fund withdrawal');
    // Out of the fund, into the bank: "Took money out" puts the investment in the FROM slot.
    await page.getByRole('button', { name: 'Took money out' }).or(page.getByRole('tab', { name: 'Took money out' })).or(page.getByRole('radio', { name: 'Took money out' })).filter({ visible: true }).first().click();
    await page.getByTestId('txn-source').selectOption({ label: 'E2E Index Fund' });
    await page.getByTestId('txn-destination').selectOption({ label: 'E2E Checking' });
    await page.getByRole('button', { name: 'Add investment', exact: true }).click();
    await txnModal.waitClosed();
    await expect.poll(() => fundValue(page)).toBe(2600);
    await page.goto('/networth');
    await expect(fundRow(page)).toContainText('$2,600');
  });

  test('INV-FC-003 · editing a buy moves the investment by the difference only', async ({ page, transactions, txnModal }) => {
    await transactions.goto();
    await transactions.openEdit('E2E Fund buy');
    await txnModal.waitOpen();
    await txnModal.setAmount(1500);
    await txnModal.submitButton.click();
    await txnModal.waitClosed();
    await expect.poll(() => fundValue(page)).toBe(3500);   // 2,000 + 1,500: the 500 difference, not a second buy
    await page.reload();
    await expect.poll(() => fundValue(page)).toBe(3500);
  });
});
