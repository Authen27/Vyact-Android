import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/app';
import { seedWith } from '../fixtures/seed';
import { seedLocalHousehold } from '../fixtures/localHousehold';

// v10.148.1 — §11 NOTIF-FC 001–005, promoted from the inventory backlog. Fixture clock: Friday 2026-05-22.
// Notifications are worked out when the app loads (and when data changes), not when a switch moves, so each
// switch is followed by a reload.

const schedule = (id: string, nextDueDate: string, description: string) => ({
  id, frequency: 'monthly', active: true, autoConfirm: true, startDate: '2026-04-01', nextDueDate,
  dayOfMonth: Number(nextDueDate.slice(8)), rrule: `FREQ=MONTHLY;INTERVAL=1;BYMONTHDAY=${Number(nextDueDate.slice(8))}`,
  transactionTemplate: { type: 'expense', currency: 'USD', accountId: 'bank', amount: 60, description, category: 'utilities' },
});

const household = (patch: Record<string, unknown> = {}) => seedWith({
  profile: { name: 'Alex', baseCurrency: 'USD', onboardedAt: '2026-01-01T00:00:00Z' },
  accounts: [{ id: 'bank', kind: 'bank', name: 'Everyday account', currency: 'USD', isDefault: true, openingBalance: 5000,
    createdAt: '2026-05-20T00:00:00Z' }],
  // At least one entry: an empty store counts as a first run and boots the sample household instead.
  transactions: [{ id: 'opening', type: 'income', amount: 3000, currency: 'USD', date: '2026-05-01', category: 'salary', description: 'Opening pay', toAccountId: 'bank' }],
  goals: [], budgets: [], budgetAllocations: [], assets: [], debts: [], notifications: [],
  ...patch,
});

// The header bell is also named "Notifications": the Settings row is the one inside the page.
async function openNotificationSettings(page: Page) {
  const row = page.getByRole('main').getByRole('button', { name: /^Notifications/ }).first();
  await expect(row).toBeVisible();
  if ((await row.getAttribute('aria-expanded')) !== 'true') await row.click();
}

const bell = (page: Page) => page.getByRole('button', { name: /^Notifications/ }).first();
async function openBell(page: Page) {
  await bell(page).click();
  return page.getByRole('dialog', { name: 'Notifications' });
}
async function setLeadTime(page: Page, label: string) {
  await page.goto('/settings');
  await openNotificationSettings(page);
  await page.getByRole('button', { name: label, exact: true }).click();
}

test.describe('§11 NOTIF-FC · Notifications', () => {
  test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

  test.describe('a bill six days away (outside the 3-day lead, inside a 7-day one)', () => {
    const seed = household({ recurringSchedules: [schedule('internet', '2026-05-28', 'Internet')] });
    test.use({ seed });
    test.beforeEach(async ({ page }) => seedLocalHousehold(page, seed));

    test('NOTIF-FC-001 · the master switch stops every new notification', async ({ page }) => {
      await page.goto('/settings');
      await openNotificationSettings(page);
      await page.getByRole('checkbox', { name: /All notifications/ }).uncheck();
      await page.getByRole('button', { name: '7 days before', exact: true }).click();
      await page.reload();
      let sheet = await openBell(page);
      await expect(sheet.getByText('All caught up')).toBeVisible();
      await page.keyboard.press('Escape');

      // Proof it was the switch: turned back on, the same reminder arrives.
      await openNotificationSettings(page);
      await page.getByRole('checkbox', { name: /All notifications/ }).check();
      await page.reload();
      sheet = await openBell(page);
      await expect(sheet.getByText(/^Internet · \$60(\.00)? — /)).toBeVisible();
    });

    test('NOTIF-FC-002 · turning one type off stops that type only', async ({ page }) => {
      await setLeadTime(page, '7 days before');
      await page.getByRole('checkbox', { name: 'Recurring reminder', exact: true }).uncheck();
      await page.reload();
      let sheet = await openBell(page);
      await expect(sheet.getByText(/^Internet · /)).toHaveCount(0);
      await page.keyboard.press('Escape');

      await openNotificationSettings(page);
      await expect(page.getByRole('checkbox', { name: /All notifications/ })).toBeChecked();
      await page.getByRole('checkbox', { name: 'Recurring reminder', exact: true }).check();
      await page.reload();
      sheet = await openBell(page);
      await expect(sheet.getByText(/^Internet · \$60(\.00)? — /)).toBeVisible();
    });
  });

  test.describe('a bill two days away', () => {
    const seed = household({ recurringSchedules: [schedule('water', '2026-05-24', 'Water bill')] });
    test.use({ seed });
    test.beforeEach(async ({ page }) => seedLocalHousehold(page, seed));

    test('NOTIF-FC-004 · marking notifications read clears the badge count', async ({ page }) => {
      await page.goto('/dashboard');
      await expect(bell(page)).toHaveAccessibleName('Notifications (1 unread)');
      const sheet = await openBell(page);
      await sheet.getByRole('button', { name: 'Mark all read', exact: true }).click();
      await page.keyboard.press('Escape');
      await expect(bell(page)).toHaveAccessibleName('Notifications');
      await page.reload();
      await expect(bell(page)).toHaveAccessibleName('Notifications');
    });

    test('NOTIF-FC-003 · during quiet hours the reminder still waits in the bell', async ({ page, advanceClock }) => {
      // 23:30 local is inside the default 22:00–07:00 quiet hours. Push delivery is held then: that half is the
      // server's rule (inQuietHours, pinned in webPush.test.ts). The in-app half is checked here.
      await advanceClock('2026-05-22T23:30:00');
      await page.goto('/settings');
      await openNotificationSettings(page);
      await expect(page.locator('#settings-quiet-start')).toHaveValue('22:00');
      await expect(page.locator('#settings-quiet-end')).toHaveValue('07:00');
      await expect(page.getByText(/Informational alerts are held during quiet hours/)).toBeVisible();
      const sheet = await openBell(page);
      await expect(sheet.getByText(/^Water bill · \$60(\.00)? — /)).toBeVisible();
    });
  });

  test.describe('an account not checked for over 30 days', () => {
    const seed = household({
      accounts: [{ id: 'bank', kind: 'bank', name: 'Everyday account', currency: 'USD', isDefault: true, openingBalance: 5000,
        createdAt: '2026-03-01T00:00:00Z' }],
      recurringSchedules: [],
    });
    test.use({ seed });
    test.beforeEach(async ({ page }) => seedLocalHousehold(page, seed));

    test('NOTIF-FC-005 · a dismissed notification stays dismissed after a reload', async ({ page }) => {
      await page.goto('/dashboard');
      let sheet = await openBell(page);
      await expect(sheet.getByText('1 balance may be out of date')).toBeVisible();
      await sheet.getByRole('button', { name: 'Dismiss', exact: true }).click();
      await expect(sheet.getByText('1 balance may be out of date')).toHaveCount(0);
      await page.keyboard.press('Escape');
      await page.reload();
      sheet = await openBell(page);
      await expect(sheet.getByText('1 balance may be out of date')).toHaveCount(0);
    });
  });
});
