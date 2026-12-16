import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/app';
import { seedWith } from '../fixtures/seed';
import { seedLocalHousehold } from '../fixtures/localHousehold';

// v10.148.1 — §10 RECUR-FC, promoted from the inventory backlog (inventory-backlog.spec.ts) to executable tests.
// The fixture clock is Friday 2026-05-22 unless a test moves it before the first navigation.

type Schedule = { id: string; frequency: string; nextDueDate: string; rrule?: string; active?: boolean };
type Txn = { recurringScheduleId?: string; date: string; amount: number; type: string };
type StoreWindow = Window & { __ff_store?: { getState(): { transactions: Txn[]; recurringSchedules: Schedule[] } } };

const schedules = (page: Page) => page.evaluate(() => (window as StoreWindow).__ff_store!.getState().recurringSchedules);
const postedFor = (page: Page, id: string) => page.evaluate(scheduleId => (window as StoreWindow).__ff_store!.getState().transactions
  .filter(t => t.recurringScheduleId === scheduleId).map(t => t.date).sort(), id);

const schedule = (id: string, patch: Record<string, unknown>, template: Record<string, unknown>) => ({
  id, frequency: 'monthly', active: true, autoConfirm: true, reminderLeadDays: 3,
  transactionTemplate: { type: 'expense', currency: 'USD', accountId: 'bank', ...template },
  ...patch,
});

const household = (recurringSchedules: unknown[]) => seedWith({
  profile: { name: 'Alex', baseCurrency: 'USD', onboardedAt: '2026-01-01T00:00:00Z' },
  accounts: [{ id: 'bank', kind: 'bank', name: 'Everyday account', currency: 'USD', isDefault: true, openingBalance: 5000 }],
  // At least one entry: an empty store counts as a first run and boots the sample household instead.
  transactions: [{ id: 'opening', type: 'income', amount: 3000, currency: 'USD', date: '2026-05-01', category: 'salary', description: 'Opening pay', toAccountId: 'bank' }],
  recurringSchedules,
  goals: [], budgets: [], budgetAllocations: [], assets: [], debts: [], notifications: [],
});

async function openForm(page: Page) {
  await page.goto('/recurring');
  await page.getByRole('button', { name: 'Add schedule', exact: true }).click();
  return page.getByRole('dialog', { name: 'Add schedule' });
}

async function fillBasics(page: Page, form: ReturnType<Page['getByRole']>, description: string, amount: string) {
  await page.getByLabel('Description').fill(description);
  await page.getByLabel('Amount').fill(amount);
  await page.getByLabel('Pay from').selectOption({ label: 'Everyday account' });
  await form.getByRole('combobox', { name: 'Category', exact: true }).selectOption('other_expense');
}

test.describe('§10 RECUR-FC · Recurring schedules', () => {
  test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

  test.describe('created in the form', () => {
    const seed = household([]);
    test.use({ seed });
    test.beforeEach(async ({ page }) => seedLocalHousehold(page, seed));

    test('RECUR-FC-001 · creates a weekly recurring schedule', async ({ page }) => {
      const form = await openForm(page);
      await fillBasics(page, form, 'E2E Cleaner', '50');
      await form.getByRole('button', { name: 'Weekly', exact: true }).click();
      // Today (Friday) is chosen by default; move it to Wednesday.
      await form.getByRole('button', { name: 'We', exact: true }).click();
      await form.getByRole('button', { name: 'Fr', exact: true }).click();
      await expect(form.getByRole('button', { name: 'Fr', exact: true })).toHaveAttribute('aria-pressed', 'false');
      await form.getByRole('button', { name: 'Add schedule', exact: true }).click();

      await expect(page.getByTestId('schedule-row').filter({ hasText: 'E2E Cleaner' })).toHaveCount(1);
      await expect.poll(async () => (await schedules(page)).some(s => s.frequency === 'weekly')).toBe(true);   // the save lands asynchronously
      const saved = (await schedules(page)).find(s => s.frequency === 'weekly')!;
      expect(saved.nextDueDate).toBe('2026-05-27');   // the next Wednesday
      expect(saved.rrule).toMatch(/FREQ=WEEKLY/);
      expect(saved.rrule).toMatch(/BYDAY=WE\b/);
    });

    test('RECUR-FC-006 · a weekly schedule on chosen weekdays falls on those days', async ({ page }) => {
      const form = await openForm(page);
      await fillBasics(page, form, 'E2E Gym', '20');
      await form.getByRole('button', { name: 'Weekly', exact: true }).click();
      await form.getByRole('button', { name: 'Mo', exact: true }).click();
      await form.getByRole('button', { name: 'Th', exact: true }).click();
      await form.getByRole('button', { name: 'Fr', exact: true }).click();
      await form.getByRole('button', { name: 'Add schedule', exact: true }).click();

      await expect.poll(async () => (await schedules(page)).some(s => s.frequency === 'weekly')).toBe(true);   // the save lands asynchronously
      const saved = (await schedules(page)).find(s => s.frequency === 'weekly')!;
      expect(saved.nextDueDate).toBe('2026-05-25');                  // Monday, the first chosen day after Friday
      expect(new Date(`${saved.nextDueDate}T12:00:00Z`).getUTCDay()).toBe(1);
      expect(saved.rrule).toMatch(/BYDAY=(MO,TH|TH,MO)\b/);
      // The calendar lists it on Monday the 25th and Thursday the 28th, and never on the Friday.
      const calendar = page.getByRole('region', { name: 'Bill calendar', exact: true });
      await expect(calendar).toContainText(/Mon, May 25/);
      await expect(calendar).toContainText(/Thu, May 28/);
      await expect(calendar).not.toContainText(/Fri, May 29/);
    });
  });

  test.describe('an auto-approved bill that is due today', () => {
    const seed = household([
      schedule('water', { startDate: '2026-04-22', nextDueDate: '2026-05-22', dayOfMonth: 22, rrule: 'FREQ=MONTHLY;INTERVAL=1;BYMONTHDAY=22' },
        { amount: 40, description: 'Water bill', category: 'utilities' }),
    ]);
    test.use({ seed });
    test.beforeEach(async ({ page }) => seedLocalHousehold(page, seed));

    test('RECUR-FC-002 · autoConfirm posts the entry on its due date and moves the schedule on', async ({ page }) => {
      await page.goto('/recurring');
      await expect.poll(() => postedFor(page, 'water')).toEqual(['2026-05-22']);
      expect((await schedules(page)).find(s => s.id === 'water')!.nextDueDate).toBe('2026-06-22');
      // Posted once: a reload does not post it again.
      await page.reload();
      await expect.poll(() => postedFor(page, 'water')).toEqual(['2026-05-22']);
    });
  });

  test.describe('a bill due in two days', () => {
    const seed = household([
      schedule('internet', { startDate: '2026-04-24', nextDueDate: '2026-05-24', dayOfMonth: 24, reminderLeadDays: 3, rrule: 'FREQ=MONTHLY;INTERVAL=1;BYMONTHDAY=24' },
        { amount: 60, description: 'Internet', category: 'utilities' }),
    ]);
    test.use({ seed });
    test.beforeEach(async ({ page }) => seedLocalHousehold(page, seed));

    test('RECUR-FC-003 · reminderLeadDays raises a reminder in the bell before the bill is due', async ({ page }) => {
      await page.goto('/dashboard');
      await page.getByRole('button', { name: /notification/i }).first().click();
      const sheet = page.getByRole('dialog', { name: 'Notifications' });
      await expect(sheet.getByText(/^Internet · \$60(\.00)? — /)).toBeVisible();
      // A reminder is a heads-up, not something that needs the person.
      await expect(sheet.getByRole('heading', { name: /^Needs you/ })).toHaveCount(0);
      // Nothing was posted ahead of the due date.
      expect(await postedFor(page, 'internet')).toEqual([]);
    });
  });

  test.describe('a weekly bill that asks first', () => {
    const seed = household([
      schedule('cleaner', { frequency: 'weekly', autoConfirm: false, startDate: '2026-05-01', nextDueDate: '2026-05-22', rrule: 'FREQ=WEEKLY;INTERVAL=1;BYDAY=FR' },
        { amount: 50, description: 'Cleaner', category: 'other_expense' }),
    ]);
    test.use({ seed });
    test.beforeEach(async ({ page }) => seedLocalHousehold(page, seed));

    test('RECUR-FC-004 · skipping one occurrence leaves the rest of the schedule as it was', async ({ page }) => {
      await page.goto('/recurring');
      const calendar = page.getByRole('region', { name: 'Bill calendar', exact: true });
      await calendar.getByRole('button', { name: 'Skip once', exact: true }).click();
      await expect.poll(async () => (await schedules(page)).find(s => s.id === 'cleaner')!.nextDueDate).toBe('2026-05-29');
      const after = (await schedules(page)).find(s => s.id === 'cleaner')!;
      expect(after.frequency).toBe('weekly');
      expect(after.rrule).toBe('FREQ=WEEKLY;INTERVAL=1;BYDAY=FR');
      expect(after.active).not.toBe(false);
      expect(await postedFor(page, 'cleaner')).toEqual([]);
      // The following Fridays are still coming.
      await expect(calendar).toContainText(/Fri, May 29/);
      await expect(calendar).toContainText(/Fri, Jun 5/);
    });
  });

  test.describe('a bill on the 31st', () => {
    const seed = household([
      schedule('insurance', { startDate: '2026-12-31', nextDueDate: '2027-01-31', dayOfMonth: 31, rrule: 'FREQ=MONTHLY;INTERVAL=1;BYMONTHDAY=31' },
        { amount: 90, description: 'Insurance', category: 'insurance' }),
    ]);
    test.use({ seed });
    test.beforeEach(async ({ page, advanceClock }) => {
      await advanceClock('2027-01-31T12:00:00Z');
      await seedLocalHousehold(page, seed);
    });

    test('RECUR-FC-005 · a monthly bill on the 31st falls on the last day of February', async ({ page }) => {
      await page.goto('/recurring');
      await expect.poll(() => postedFor(page, 'insurance')).toEqual(['2027-01-31']);
      expect((await schedules(page)).find(s => s.id === 'insurance')!.nextDueDate).toBe('2027-02-28');
    });
  });

  test.describe('a monthly salary', () => {
    const seed = household([
      schedule('salary', { startDate: '2026-01-01', nextDueDate: '2026-06-01', dayOfMonth: 1, rrule: 'FREQ=MONTHLY;INTERVAL=1;BYMONTHDAY=1' },
        { type: 'income', amount: 3000, description: 'Monthly salary', category: 'salary', accountId: undefined, toAccountId: 'bank' }),
    ]);
    test.use({ seed });
    test.beforeEach(async ({ page }) => seedLocalHousehold(page, seed));

    // Re-scoped 10 Dec 2026: the backlog row named a "goal projection timeline", which the app does not have (goals
    // are out of scope in the 10 Dec plan). Recurring income is projected in the bill calendar, as money coming in.
    test('RECUR-FC-007 · recurring income shows in the bill calendar as money coming in', async ({ page }) => {
      await page.goto('/recurring');
      const calendar = page.getByRole('region', { name: 'Bill calendar', exact: true });
      await expect(calendar).toContainText(/Mon, Jun 1/);
      await expect(calendar.getByTestId('bill-occurrence').filter({ hasText: 'Monthly salary' })).toContainText('+$3,000');
      await expect(calendar).toContainText('Coming in$3,000');
    });
  });
});
