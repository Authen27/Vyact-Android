import { test, expect } from '../fixtures/app';
import { seedWith } from '../fixtures/seed';

// v10.49.1 (#45) — the template wizard these tests were written for ("Which best describes
// you?", "Skip — use Family with Kids template", primary concern) was replaced by Pip's
// two-minute setup (household-owned onboarding, v10.13+). ONB-FC-002/003/005 asserted the
// retired wizard and are retired with it; the new flow's rules are covered by the unit
// suites (onboarding / onboardingWiring / onboardingWorkflow). What still holds is pinned here.
test.describe('§20 ONB-FC · onboarding', () => {
  test.use({
    seed: seedWith({
      profile: {
        template: undefined,
        household: 'personal',
        onboardedAt: undefined,
      },
      transactions: [],
      budgets: [],
      goals: [],
      debts: [],
      assets: [],
      members: [],
    }),
  });

  test('ONB-FC-004 · fresh local users land on the dashboard without a forced onboarding redirect', async ({ page, dashboard }) => {
    await dashboard.goto();

    await expect(page).not.toHaveURL(/\/onboarding$/);
    await expect(dashboard.heading).toBeVisible();
    // v10.153.0: the subtitle follows the household type (Your / Our / Household money).
    await expect(page.getByText(/^(Your|Our|Household) money · /)).toBeVisible();
    // An empty local household gets the demo data on first run (dataSlice first-run seed),
    // so the dashboard is populated rather than empty.
    await expect(page.getByRole('heading', { level: 2, name: 'Budget progress' })).toBeVisible();
  });

  test('ONB-FC-006 · the setup opens with one promise and one button; the currency waits for the pay amount', async ({ page }) => {
    await page.goto('/onboarding');
    await page.waitForURL('**/onboarding');

    await expect(page.getByRole('heading', { level: 1, name: 'A clear money picture, in two minutes.' })).toBeVisible();
    // v10.50.0 — positioning leads with what Vyact does, not what it doesn't (owner rule).
    await expect(page.getByText(/your household's month/)).toBeVisible();
    await expect(page.getByText(/No bank login/)).toHaveCount(0);
    await expect(page.getByText(/Nothing is locked in/)).toBeVisible();
    // v10.148.0 (onboarding audit P1 #1) — no currency picker before anything is given back.
    await expect(page.getByRole('combobox', { name: 'Currency' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: "Let's go" })).toBeEnabled();
  });

  test('ONB-FC-007 · the currency sits beside the pay, the reveal answers what matters, and setup ends on a first entry', async ({ page }) => {
    await page.goto('/onboarding');
    await page.waitForURL('**/onboarding');
    await page.getByRole('button', { name: "Let's go" }).click();
    await page.getByLabel('Your first name').fill('Sam');
    await page.getByRole('button', { name: /Just me/ }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: /Pay off a loan or card/ }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P1 #1 — chosen where it matters, beside the amount.
    await page.getByRole('combobox', { name: 'Currency' }).selectOption('EUR');
    await page.getByLabel('Monthly take-home pay').fill('3000');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: "I'll add bills later" }).click();

    // P1 #3 — "pay off a loan or card" gets its own card.
    await expect(page.getByTestId('ob-concern-cards')).toContainText('Add the loan or card you want to clear');

    // P1 #5 — the last step is a real first entry, not a dashboard to look at.
    await page.getByRole('button', { name: "Log today's first spend" }).click();
    await page.waitForURL('**/transactions/new');
    await expect(page.getByRole('heading', { name: 'Add expense' })).toBeVisible();
  });
});
