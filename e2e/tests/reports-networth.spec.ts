import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/app';
import { defaultSeed, seedWith } from '../fixtures/seed';
import { NetWorthPage, parseMoney } from '../pages/NetWorthPage';

// v10.148.1 — backlog rows promoted to executable tests: RPT-FC-004/006, PERF-FC-002, NWRT-FC-001/005/006.
// Rows re-scoped on 10 Dec 2026 say so beside the test.

const heroNetWorth = async (page: Page) => parseMoney(await page.getByTestId('networth-hero').locator('.text-display').first().innerText());
const MEMBERS = [
  { id: '00000000-0000-4000-8000-0000000000a1', name: 'Alex', role: 'primary' },
  { id: '00000000-0000-4000-8000-0000000000a3', name: 'Sam', role: 'partner' },
];

test.describe('§12 RPT-FC · Reports', () => {
  test.describe('two people spending', () => {
    const spend = (id: string, amount: number, memberId: string, description: string) => ({
      id, type: 'expense', amount, currency: 'USD', date: '2026-05-12', description, category: 'food', memberId,
    });
    test.use({ seed: seedWith({ members: MEMBERS, transactions: [
      defaultSeed.transactions![0],
      spend('00000000-0000-4000-8000-000000000401', 120, MEMBERS[0].id, 'E2E Alex groceries'),
      spend('00000000-0000-4000-8000-000000000402', 80, MEMBERS[1].id, 'E2E Sam groceries'),
      spend('00000000-0000-4000-8000-000000000403', 30, MEMBERS[1].id, 'E2E Sam coffee'),
    ] }) });

    // Re-scoped: Reports has no member FILTER; it breaks the range down by member instead.
    test('RPT-FC-004 · the "By member" breakdown splits the range by who spent, and adds up', async ({ page }) => {
      await page.goto('/reports');
      await page.getByLabel('Date range').selectOption('this-month');
      const byMember = page.locator('.panel').filter({ has: page.getByRole('heading', { name: 'By member', exact: true }) }).first();
      await expect(byMember).toContainText('Alex');
      await expect(byMember).toContainText('Sam');
      await expect(byMember).toContainText('$120');
      await expect(byMember).toContainText('$110');   // 80 + 30
    });

    test('RPT-FC-006 · printing Reports prints the report, without the app\'s bars and buttons', async ({ page }) => {
      await page.goto('/reports');
      await expect(page.getByRole('heading', { level: 1, name: 'Reports' })).toBeVisible();
      await page.emulateMedia({ media: 'print' });
      await expect(page.getByRole('heading', { level: 1, name: 'Reports' })).toBeVisible();
      await expect(page.getByRole('button', { name: /Search everything/ })).toBeHidden();
      await expect(page.getByRole('link', { name: 'Skip to content' })).toBeHidden();
      await expect(page.getByRole('navigation').filter({ visible: true })).toHaveCount(0);
      const mainWidth = await page.locator('main').evaluate(el => el.getBoundingClientRect().width);
      expect(mainWidth).toBeGreaterThan(page.viewportSize()!.width - 2);
    });
  });

  test.describe('5,000 entries', () => {
    const many = Array.from({ length: 5000 }, (_, i) => ({
      id: `00000000-0000-4000-8000-${String(200000000000 + i)}`, type: i % 10 === 0 ? 'income' : 'expense',
      amount: 5 + (i % 40), currency: 'USD',
      date: `2026-${String(1 + Math.floor(i / 1000)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`,
      description: `E2E Bulk ${i}`, category: i % 10 === 0 ? 'salary' : 'food' }));
    test.use({ seed: seedWith({ transactions: many }) });

    test('PERF-FC-002 · switching the report period over 5,000 entries stays quick', async ({ page }) => {
      await page.goto('/reports');
      // One month: a day-by-day view of all five months would be coarsened (over 60 bars). The store still holds all 5,000.
      await page.getByLabel('Date range').selectOption('this-month');
      const rail = page.getByRole('tablist', { name: 'Report period' });
      for (const tab of ['Day', 'Week', 'Month', 'Quarter', 'Year']) {
        const started = Date.now();
        await rail.getByRole('tab', { name: tab }).click();
        await expect(rail.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true');
        await expect(page.getByTestId('chart-window')).toContainText(/grouped by/);
        expect(Date.now() - started, `${tab} took too long`).toBeLessThan(3000);
      }
    });
  });
});

test.describe('§4 NWRT-FC · Net worth follows the money', () => {
  test.use({ seed: defaultSeed, contextOptions: { reducedMotion: 'reduce' } });

  // Re-scoped from "Auto-Linking Phase A": since v10.121.0 an entry moves its ACCOUNT, and accounts count in net worth.
  test('NWRT-FC-001 · an expense lowers its account and net worth by the same amount', async ({ page, transactions, txnModal }) => {
    await page.goto('/networth');
    await expect(page.getByTestId('networth-hero')).toBeVisible();
    const before = await heroNetWorth(page);
    await transactions.goto();
    await transactions.openAdd();
    await txnModal.waitOpen();
    await txnModal.fill({ type: 'expense', amount: 250, description: 'E2E Fridge', category: 'shopping', account: 'E2E Checking' });
    await txnModal.submit();
    await page.goto('/networth');
    await expect.poll(() => heroNetWorth(page)).toBe(before - 250);
  });

  // Re-scoped (D14, v10.66.0): one currency per household, so a row labelled in another currency counts at face value.
  test.describe('an asset labelled in another currency', () => {
    test.use({ seed: seedWith({ assets: [...defaultSeed.assets!, { id: '00000000-0000-4000-8000-0000000000d8', type: 'gold',
      name: 'E2E Gold', value: 1000, currency: 'EUR', liquidity: 'long' }] }) });

    test('NWRT-FC-005 · it counts at face value in the household\'s currency', async ({ page }) => {
      await page.goto('/networth');
      const row = page.getByText('E2E Gold', { exact: true }).filter({ visible: true }).first().locator('xpath=ancestor::*[contains(@class,"flex")][1]/..');
      await expect(row).toContainText('$1,000');
      await expect(row).not.toContainText('€');
    });
  });

  test('NWRT-FC-006 · liquid assets and net worth move when an account balance changes', async ({ page, transactions, txnModal }) => {
    const networth = new NetWorthPage(page);
    await networth.goto();
    const before = await networth.readAmount(networth.liquidAssets());
    expect(before).toBeGreaterThan(0);
    await transactions.goto();
    await transactions.openAdd();
    await txnModal.waitOpen();
    await txnModal.fill({ type: 'income', amount: 400, description: 'E2E Bonus', category: 'salary', account: 'E2E Checking' });
    await txnModal.submit();
    await page.goto('/networth');
    await expect.poll(() => networth.readAmount(networth.liquidAssets())).toBe(before + 400);
  });
});
