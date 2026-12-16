import { test, expect } from '../fixtures/app';
import { defaultSeed, seedWith } from '../fixtures/seed';
import { NetWorthPage } from '../pages/NetWorthPage';

// v10.148.1 — backlog rows promoted to executable tests: ASSET-FC-003, PRIV-FC-003, RESP-FC-003, ONB-FC-001.

test.describe('§8 ASSET-FC · deleting an asset', () => {
  const house = { id: '00000000-0000-4000-8000-0000000000d7', type: 'real_estate', name: 'E2E Holiday flat', value: 40000,
    currency: 'USD', liquidity: 'long' };
  test.use({ seed: seedWith({ assets: [...defaultSeed.assets!, house] }), contextOptions: { reducedMotion: 'reduce' } });

  // Re-scoped 10 Dec 2026: since v10.121.0 entries move ACCOUNTS, not assets, so there are no entries to relink
  // when an asset goes. What deleting must do is name the effect, take it off net worth, and keep history.
  test('ASSET-FC-003 · deleting an asset says what it does and takes it off net worth', async ({ page }) => {
    const networth = new NetWorthPage(page);
    await networth.goto();
    const before = await networth.readAmount(networth.totalAssetsRow);
    await page.getByRole('button', { name: 'Delete E2E Holiday flat' }).first().click();
    const confirm = page.getByRole('dialog', { name: 'Delete E2E Holiday flat?' });
    await expect(confirm).toContainText('Net worth drops by $40,000');
    await expect(confirm).toContainText('Past net worth history is not changed.');
    await confirm.getByRole('button', { name: 'Delete asset', exact: true }).click();
    await expect(page.getByText('Asset removed')).toBeVisible();
    await expect(networth.assetRow('E2E Holiday flat')).toHaveCount(0);
    const after = await networth.readAmount(networth.totalAssetsRow);
    expect(after).toBeCloseTo(before - 40000, 2);
    await page.reload();
    await expect(page.getByText('E2E Holiday flat')).toHaveCount(0);
  });
});

test.describe('§21 PRIV-FC · counts with excluded entries', () => {
  const hidden = { id: '00000000-0000-4000-8000-000000000009', type: 'expense', amount: 75, currency: 'USD', date: '2026-05-12',
    description: 'E2E Gift', category: 'shopping', excluded: true };
  test.use({ seed: seedWith({ transactions: [...defaultSeed.transactions!, hidden] }) });

  test('PRIV-FC-003 · Settings → Account stats counts every entry, excluded ones included', async ({ page }) => {
    await page.goto('/settings');
    await page.getByRole('main').getByRole('button', { name: /^Account stats/ }).click();
    const stat = (label: string) => page.getByText(label, { exact: true }).locator('..');
    await expect(stat('Transactions')).toContainText('4');      // salary, rent, grocery and the excluded gift
    await expect(stat('Expense txns')).toContainText('3');
    await expect(stat('Income txns')).toContainText('1');
  });
});

test.describe('§25 RESP-FC · a small phone', () => {
  test.use({ seed: defaultSeed, viewport: { width: 360, height: 740 } });

  // Re-scoped 10 Dec 2026: the KPI pair became one swipeable card row in v10.148.0, so the check is that the
  // dashboard reads as one column with nothing pushed off the side.
  test('RESP-FC-003 · on a 360px screen the dashboard is one column and nothing scrolls sideways', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { level: 2, name: 'Budget progress' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    const boxes = await page.getByRole('main').getByRole('heading', { level: 2 })
      .filter({ visible: true }).evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return { top: r.top, left: r.left, right: r.right }; }));
    expect(boxes.length).toBeGreaterThan(1);
    for (const b of boxes) {
      expect(b.left).toBeGreaterThanOrEqual(0);
      expect(b.right).toBeLessThanOrEqual(360 + 1);
    }
  });
});

test.describe('§20 ONB-FC · opening setup on purpose', () => {
  test.use({ seed: seedWith({ profile: { onboardedAt: '2026-01-01T00:00:00Z' } }) });

  test('ONB-FC-001 · an onboarded household can re-run setup from Settings, and it starts with who it is for', async ({ page }) => {
    await page.goto('/settings');
    await page.getByRole('link', { name: /Re-run the setup wizard/ }).click();
    await page.waitForURL('**/onboarding');
    await expect(page.getByRole('heading', { level: 1, name: 'A clear money picture, in two minutes.' })).toBeVisible();
    await page.getByRole('button', { name: "Let's go" }).click();
    for (const who of ['Just me', 'My household']) {
      await expect(page.getByText(who, { exact: true })).toBeVisible();
    }
  });
});
