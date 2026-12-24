import { test, expect } from '../fixtures/app';
import { defaultSeed, seedWith, sampleLoanDebt } from '../fixtures/seed';

// v10.148.1 — backlog rows promoted to executable tests: FX-FC-002/003 (money precision), ERR-FC-004 (time zones),
// PERF-FC-001/003/004 (scale and size). Budgets are generous on purpose: they catch a regression of an order of
// magnitude (a list that renders every row, a schedule that recomputes per row), not machine-to-machine noise.

test.describe('§23 FX-FC · money adds up to the cent', () => {
  const cents = [0.1, 0.2, 0.3, 19.99, 0.01].map((amount, i) => ({
    id: `00000000-0000-4000-8000-0000000003${String(i).padStart(2, '0')}`, type: 'expense', amount, currency: 'USD',
    date: '2026-05-12', description: `E2E Cents ${i}`, category: 'food',
  }));
  test.use({ seed: seedWith({ transactions: [defaultSeed.transactions![0], ...cents] }) });

  test('FX-FC-003 · the month total equals the rows it is made of, with no floating-point drift', async ({ page }) => {
    await page.goto('/transactions');
    // 0.10 + 0.20 + 0.30 + 19.99 + 0.01 = 20.60 exactly (in binary floating point it is 20.599999…).
    await expect(page.getByTestId('month-in-out').first()).toContainText(/Out \$20\.60\b/);
  });
});

test.describe('§23 FX-FC / §26 PERF-FC · a 30-year loan schedule', () => {
  const mortgage = { ...sampleLoanDebt, id: '00000000-0000-4000-8000-0000000000e9', name: 'E2E Mortgage', type: 'mortgage',
    principal: 250000, currentBalance: 250000, interestRate: 6.75, minimumPayment: 1621.50, tenureMonths: 360 };
  test.use({ seed: seedWith({ debts: [mortgage] }), viewport: { width: 390, height: 844 } });

  test('FX-FC-002 · PERF-FC-003 · all 360 instalments render quickly and the last one leaves exactly nothing', async ({ page }) => {
    await page.goto('/debts');
    await page.getByRole('button', { name: 'Schedule' }).first().click();
    const started = Date.now();
    await page.getByRole('button', { name: /^Show all \d+ instalments$/ }).click();
    const rows = page.getByTestId('loan-schedule').filter({ visible: true }).locator('tbody tr');
    await expect(rows.last()).toBeVisible();
    expect(Date.now() - started).toBeLessThan(3000);
    const count = await rows.count();
    expect(count).toBeGreaterThanOrEqual(355);
    expect(count).toBeLessThanOrEqual(360);
    // No per-step drift: the final "Left" cell is exactly zero.
    await expect(rows.last().locator('td').last()).toHaveText(/^\$0(\.00)?$/);
  });
});

for (const timezoneId of ['Pacific/Auckland', 'America/Los_Angeles']) {
  test.describe(`§27 ERR-FC · in ${timezoneId}`, () => {
    test.use({ seed: defaultSeed, timezoneId });

    test(`ERR-FC-004 · a dated entry keeps its date when the device is in ${timezoneId}`, async ({ page }) => {
      await page.goto('/transactions');
      // E2E Grocery is dated 2026-05-10 and E2E Rent 2026-05-05: neither may move a day either side.
      await expect(page.locator('[data-testid="day-group"][data-date="2026-05-10"]')).toContainText('E2E Grocery');
      await expect(page.locator('[data-testid="day-group"][data-date="2026-05-05"]')).toContainText('E2E Rent');
      await expect(page.locator('[data-testid="day-group"][data-date="2026-05-09"]')).toHaveCount(0);
      await expect(page.locator('[data-testid="day-group"][data-date="2026-05-11"]')).toHaveCount(0);
    });
  });
}

test.describe('§26 PERF-FC · 5,000 entries', () => {
  const many = Array.from({ length: 5000 }, (_, i) => {
    const day = 1 + (i % 28);
    const month = 1 + Math.floor(i / 1000);              // Jan–May 2026
    return { id: `00000000-0000-4000-8000-${String(100000000000 + i)}`, type: 'expense', amount: 5 + (i % 40),
      currency: 'USD', date: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      description: `E2E Bulk ${i}`, category: 'food' };
  });
  test.use({ seed: seedWith({ transactions: [defaultSeed.transactions![0], ...many] }) });

  test('PERF-FC-001 · 5,000 entries open and scroll without stalling', async ({ page }) => {
    const started = Date.now();
    await page.goto('/transactions');
    // CI runners are slower than a laptop: the budget catches a list that renders everything (minutes), not noise.
    await expect(page.getByTestId('day-group').first()).toBeVisible({ timeout: 25_000 });
    expect(Date.now() - started).toBeLessThan(25_000);
    // The list pages by month: the latest three months first, older ones on request.
    await expect(page.getByText('Showing 3 of 5 months')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Load previous 3 months' })).toBeVisible();
    for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 4000);
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await expect(page.getByTestId('txn-row').first()).toBeAttached();
    expect(errors).toEqual([]);
  });
});

test.describe('§26 PERF-FC · what the browser downloads', () => {
  test.use({ seed: defaultSeed });

  test('PERF-FC-004 · the app\'s entry script stays under its size budget', async ({ page, request }) => {
    await page.goto('/dashboard');
    const entry = await page.evaluate(() => {
      const s = [...document.querySelectorAll<HTMLScriptElement>('script[type="module"][src]')].find(x => /\/assets\/index-[^/]+\.js$/.test(x.src));
      return s?.src ?? null;
    });
    expect(entry).not.toBeNull();
    const body = await (await request.get(entry!)).body();
    // GATE-06 (scripts/assert-bundle-budget.mjs) holds the build to 350 KB; the served file must be the same one.
    expect(body.byteLength).toBeLessThan(350 * 1024);
  });
});
