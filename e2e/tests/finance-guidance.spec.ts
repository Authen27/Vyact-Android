import { test, expect } from '../fixtures/app';
import { seedWith } from '../fixtures/seed';
import { seedLocalHousehold } from '../fixtures/localHousehold';
import { INTENTS, intentExample } from '../../src/lib/askVyactIntents';

const seed = seedWith({
  profile: { name: 'Alex', baseCurrency: 'USD', onboardedAt: '2026-05-01T00:00:00Z' },
  members: [{ id: 'alex', name: 'Alex', role: 'primary', color: '#769782' }],
  accounts: [
    { id: 'bank', kind: 'bank', name: 'Everyday account', currency: 'USD', openingBalance: 1000 },
    { id: 'cash-account', kind: 'cash', name: 'Cash in Hand', currency: 'USD', openingBalance: 120 },
  ],
  transactions: [
    { id: 'income', type: 'income', amount: 12345678.9, currency: 'USD', date: '2026-05-02', category: 'salary', description: 'Salary', toAccountId: 'bank' },
    { id: 'need', type: 'expense', amount: 1234567.89, currency: 'USD', date: '2026-05-03', category: 'groceries', description: 'Groceries', accountId: 'bank' },
    { id: 'want', type: 'expense', amount: 987654.32, currency: 'USD', date: '2026-05-04', category: 'entertainment', description: 'Entertainment', accountId: 'bank' },
    { id: 'unclassified', type: 'expense', amount: 25, currency: 'USD', date: '2026-05-04', category: 'legacy-unknown', description: 'Unclassified entry', accountId: 'bank' },
    { id: 'neutral', type: 'transfer', amount: 250, currency: 'USD', date: '2026-05-05', category: '', description: 'Cash withdrawal', accountId: 'bank', toAccountId: 'cash-account' },
  ],
  goals: [], budgets: [], budgetAllocations: [], recurringSchedules: [], assets: [], debts: [], notifications: [],
});

// Authored against reduced motion with service workers blocked (see
// playwright.finance.config.ts). Pinned here so Lane A's default config runs it
// the same way — with smooth scrolling on, FIN-FC-002's clicks never settle.
test.use({ seed, serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });
test.beforeEach(async ({ page }) => seedLocalHousehold(page, seed));

test('FIN-FC-001 - Reports keeps full Needs and Wants amounts inside narrow containers', async ({ page }, testInfo) => {
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/reports');
    const report = page.getByTestId('reports-page');
    const mix = page.getByRole('region', { name: 'Needs vs Wants', exact: true });
    await expect(mix).toBeVisible();
    await expect(report.locator('.recharts-sector').first()).toBeVisible();
    // v10.153.0: one month of entries is a point, not a trend (the chart starts at the first month).
    await expect(report.getByText('Your trend starts next month')).toBeVisible();
    expect(await report.locator('.recharts-bar-rectangle').evaluateAll(elements => elements.some(element => element.getBoundingClientRect().height > 1))).toBe(true);
    await expect(mix.locator('dd')).toHaveCount(2);
    await expect(mix.getByText('Unclassified: $25', { exact: true })).toBeVisible();
    const geometry = await mix.evaluate(element => ({ width: element.clientWidth, scroll: element.scrollWidth,
      values: Array.from(element.querySelectorAll('dd')).map(value => ({ width: value.clientWidth, scroll: value.scrollWidth })) }));
    expect(geometry.scroll).toBeLessThanOrEqual(geometry.width);
    for (const value of geometry.values) expect(value.scroll).toBeLessThanOrEqual(value.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await expect(report.getByRole('heading', { name: 'Household position', exact: true })).toBeVisible();
    // Aurora 4.0 RP2 — the position is one row: net worth, liquid assets, the runway and a link to Net Worth.
    await expect(report.getByRole('region', { name: 'Essential-spend runway', exact: true })).toBeVisible();
    await expect(report.getByRole('link', { name: 'Net Worth →', exact: true })).toBeVisible();
    await expect(report.getByTestId('chart-window')).toBeVisible();
    await expect(report.getByText('By member', { exact: true })).toBeVisible();
    await expect(report.getByText('By account', { exact: true })).toBeVisible();
    await expect(report.getByRole('heading', { name: /Tax/ })).toHaveCount(0);
    await mix.scrollIntoViewIfNeeded();
    await testInfo.attach(`reports-needs-wants-${width}`, { body: await page.screenshot(), contentType: 'image/png' });
  }
  // v10.31.0 — groupings apply inside ONE date range. Over the default 12 months a
  // daily view would draw more than 60 bars and coarsens by design, so step
  // through the groupings on "This month", where every grouping fits.
  await page.getByLabel('Date range').selectOption('this-month');
  for (const period of ['Day', 'Week', 'Month', 'Quarter', 'Year']) {
    await page.getByRole('tab', { name: period, exact: true }).click();
    await expect(page.getByTestId('chart-window')).toContainText(`grouped by ${period.toLowerCase()}`);
  }
});

test('FIN-FC-002 - Ask examples fill the composer without calling Ask Vyact', async ({ page }, testInfo) => {
  // Two widths, several page loads and screenshots: ~22 s on an idle machine, so the default
  // 30 s budget timed out under parallel workers (a timing flake, not a product failure).
  test.setTimeout(60_000);
  let modelCalls = 0;
  await page.route('**/functions/v1/ask-vyact', route => { modelCalls += 1; return route.fulfill({ status: 503, body: '{}' }); });
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/chat');
    const composer = page.getByRole('textbox', { name: 'Your question or entry', exact: true });
    await expect(page.getByRole('heading', { name: 'Pip', exact: true })).toHaveCSS('font-weight', '400');
    // v10.148.0 (Pip review) — four examples show by default; the rest are one tap away.
    await expect(page.locator('[data-testid^="ask-intent-"]')).toHaveCount(4);
    await page.getByTestId('ask-more-examples').click();
    // v10.52.0 — each example is one chip: its visible text is the label, the full
    // sentence is its tooltip, and tapping it fills the composer. Touch target is
    // 44px tall on phones (36px from sm up).
    for (const intent of INTENTS) {
      const example = intentExample(intent);
      if (!example) continue;
      const useExample = page.getByRole('button', { name: `Use example: ${intent.label}`, exact: true });
      await expect(useExample).toHaveText(new RegExp(intent.label.replace(/[?]/g, '\\?')));
      await expect(useExample).toHaveAttribute('title', example);
      const height = await useExample.evaluate(button => button.getBoundingClientRect().height);
      expect(height).toBeGreaterThanOrEqual(width < 640 ? 44 : 36);
      await useExample.click();
      await expect(composer).toHaveValue(example);
      await expect(composer).toBeFocused();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.getByTestId('ask-intent-add-expense').scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, 0));
    await testInfo.attach(`ask-examples-${width}`, { body: await page.screenshot(), contentType: 'image/png' });
    await page.goto('/reports');
    await page.getByRole('button', { name: 'Ask Pip', exact: true }).click();
    await expect(page.getByTestId('ask-intent-spend-month')).toBeVisible();
    await page.getByRole('button', { name: 'Use example: Spend this month', exact: true }).click();
    await expect(page.locator('#ask-drawer-input')).toHaveValue('How much did I spend this month?');
    await expect(page.locator('#ask-drawer-input')).toBeFocused();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
  }
  expect(modelCalls).toBe(0);
});

// v10.141.0 (owner, 21 Nov 2026): once a chat has started there is no Show / Hide examples toggle; New chat
// brings the examples back.
test('FIN-FC-003 - follow-up questions remain editable, and the examples return with New chat', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.addInitScript(() => localStorage.setItem('vt_chat_history_local', JSON.stringify([
    { role: 'user', content: 'Show my spending' },
    { role: 'assistant', content: 'Review the recorded entries.', chips: [{ label: 'Categories', prompt: 'What are my top spending categories this month?' }] },
  ])));
  await page.goto('/chat');
  const followUp = page.getByTestId('ask-vyact-chip-0');
  expect(await followUp.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  await page.getByTestId('ask-vyact-chip-0').click();
  await expect(page.getByRole('textbox', { name: 'Your question or entry', exact: true })).toHaveValue('What are my top spending categories this month?');
  await expect(page.getByText('Review the recorded entries.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^(Show|Hide) examples$/ })).toHaveCount(0);
  await expect(page.getByTestId('ask-intent-add-expense')).toHaveCount(0);
  await page.getByRole('button', { name: 'New chat', exact: true }).first().click();
  await expect(page.getByTestId('ask-intent-add-expense')).toBeVisible();
});

test('FIN-FC-005 - Ask set-up buttons open the budget, debt and asset forms', async ({ page }) => {
  // v10.52.0 — these three used to render as rows with no button and no action.
  // From the drawer each one closes Ask and opens its form (forms are routes).
  for (const [label, path] of [['Add budget', '/budgets/new'], ['Add debt', '/debts/new'], ['Add asset', '/networth/assets/new']] as const) {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto('/reports');
    await page.getByRole('button', { name: 'Ask Pip', exact: true }).click();
    await page.getByTestId('ask-more-examples').click();   // v10.148.0 — behind More examples
    const setup = page.getByRole('region', { name: 'Set up with a form', exact: true });
    await setup.getByRole('button', { name: label }).click();
    await page.waitForURL(`**${path}`);
    await expect(page.locator('#ask-drawer-input')).toHaveCount(0);
  }
});

test('FIN-FC-004 - current household position preserves a negative net worth', async ({ page }) => {
  await seedLocalHousehold(page, seedWith({
    ...seed,
    transactions: [],
    accounts: [
      { id: 'cash-account', kind: 'cash', name: 'Cash in Hand', currency: 'USD', openingBalance: 0 },
      { id: 'card', kind: 'credit_card', name: 'Card', currency: 'USD', openingBalance: -500 },
    ],
  }));
  await page.goto('/reports');
  const position = page.getByRole('region', { name: 'Household position', exact: true });
  const netWorth = position.locator('div').filter({ has: page.locator('dt').filter({ hasText: /^Net worth$/ }) }).locator('dd');
  await expect(netWorth).toHaveText('−$500');
  await expect(position.getByText('Not available', { exact: true })).toBeVisible();
});