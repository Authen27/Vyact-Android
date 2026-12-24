import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/app';
import { defaultSeed, seedWith } from '../fixtures/seed';

// v10.149.0 — the 10 Dec 2026 interaction-design audit, through the real UI.

const FOOD_BUDGET = { id: '00000000-0000-4000-8000-0000000000b2', scope: 'month', periodYear: 2026, periodMonth: 5,
  periodStart: '2026-05-01', periodEnd: '2026-05-31', limit: 300, currency: 'USD' };
const FOOD_ALLOC = { id: '00000000-0000-4000-8000-0000000000c2', budgetId: FOOD_BUDGET.id, category: 'food_dining', amount: 300 };
const MEMBER = { id: '00000000-0000-4000-8000-0000000000a1', name: 'E2E Member', role: 'primary' };

type StoreWindow = Window & { __ff_store?: { getState(): { budgets: { id: string }[] } } };
const budgetIds = (page: Page) => page.evaluate(() => (window as StoreWindow).__ff_store!.getState().budgets.map(b => b.id));

test.describe('Finding 1 · a list delete offers Undo instead of asking', () => {
  test.use({ seed: seedWith({ budgets: [FOOD_BUDGET], budgetAllocations: [FOOD_ALLOC], members: [MEMBER] }),
    contextOptions: { reducedMotion: 'reduce' } });

  test('UXA149-E2E-001 · deleting a budget asks nothing, Undo brings it back, and nothing was deleted', async ({ page }) => {
    await page.goto('/budgets');
    await page.getByRole('button', { name: /More actions|Budget actions|⋯/ }).first().click();
    await page.getByRole('menuitem', { name: 'Delete budget' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);                       // no question
    await expect(page.getByText(/budget deleted · its spending stays/)).toBeVisible();
    await expect(page.getByText('Food & Dining').filter({ visible: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(page.getByText('Food & Dining').filter({ visible: true }).first()).toBeVisible();
    expect(await budgetIds(page)).toContain(FOOD_BUDGET.id);
  });
});

test.describe('Finding 4 · pull to refresh on a phone', () => {
  test.use({ seed: defaultSeed, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  async function pull(page: Page, distance: number) {
    await page.evaluate(async d => {
      const at = (y: number) => [new Touch({ identifier: 1, target: document.body, clientX: 180, clientY: y })];
      const fire = (type: string, y: number) => window.dispatchEvent(new TouchEvent(type, {
        touches: type === 'touchend' ? [] : at(y), changedTouches: at(y), bubbles: true }));
      fire('touchstart', 200);
      for (let y = 200; y <= 200 + d; y += 20) { fire('touchmove', y); await new Promise(r => setTimeout(r, 16)); }
      fire('touchend', 200 + d);
    }, distance);
  }

  test('UXA149-E2E-002 · a long pull at the top refreshes; a short one springs back', async ({ page }) => {
    await page.goto('/transactions');
    const indicator = page.getByTestId('pull-to-refresh');
    await expect(indicator).toHaveAttribute('data-phase', 'idle');
    await pull(page, 60);                              // half speed: 30px, short of the 70px threshold
    await expect(indicator).toHaveAttribute('data-phase', 'idle');
    await pull(page, 220);                             // 96px (capped): past the threshold
    await expect(indicator).toHaveAttribute('data-phase', /refreshing|done/);
    await expect(indicator).toContainText(/Refreshing…|Up to date/);
    await expect(indicator).toHaveAttribute('data-phase', 'idle', { timeout: 5000 });
  });

  test('UXA149-E2E-003 · pages that are not money lists have no pull', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.getByTestId('pull-to-refresh')).toHaveCount(0);
  });
});

test.describe('Finding 5 · Select mode on Transactions', () => {
  test.use({ seed: defaultSeed, contextOptions: { reducedMotion: 'reduce' } });

  type TxnWindow = Window & { __ff_store?: { getState(): { transactions: { description: string; category: string }[] } } };
  const categoryOf = (page: Page, d: string) => page.evaluate(desc => (window as TxnWindow).__ff_store!.getState()
    .transactions.find(t => t.description === desc)?.category, d);

  test('UXA149-E2E-004 · tick entries, change their category, and Undo puts it back', async ({ page }) => {
    await page.goto('/transactions');
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await page.getByRole('checkbox').filter({ hasText: 'E2E Grocery' }).click();
    await page.getByRole('checkbox').filter({ hasText: 'E2E Rent' }).click();
    const bar = page.getByRole('toolbar', { name: 'Selected entries' });
    await expect(bar).toContainText('2 selected');
    await bar.getByRole('combobox').selectOption('shopping');
    await expect(page.getByText('Category changed on 2 entries')).toBeVisible();
    await expect.poll(() => categoryOf(page, 'E2E Grocery')).toBe('shopping');
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect.poll(() => categoryOf(page, 'E2E Grocery')).toBe('food');
    await expect.poll(() => categoryOf(page, 'E2E Rent')).toBe('housing');
  });

  test('UXA149-E2E-005 · delete several with one Undo; nothing is deleted until the Undo window ends', async ({ page }) => {
    await page.goto('/transactions');
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await page.getByRole('checkbox').filter({ hasText: 'E2E Grocery' }).click();
    await page.getByRole('checkbox').filter({ hasText: 'E2E Rent' }).click();
    await page.getByRole('toolbar', { name: 'Selected entries' }).getByRole('button', { name: /Delete/ }).click();
    await expect(page.getByText('2 entries deleted')).toBeVisible();
    await expect(page.getByTestId('txn-row').filter({ hasText: 'E2E Grocery' })).toHaveCount(0);
    expect(await categoryOf(page, 'E2E Grocery')).toBe('food');    // still stored: held for Undo
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(page.getByTestId('txn-row').filter({ hasText: 'E2E Grocery' })).toHaveCount(1);
    await expect(page.getByTestId('txn-row').filter({ hasText: 'E2E Rent' })).toHaveCount(1);
  });
});

test.describe('Finding 9 · a notification can say "fewer like this"', () => {
  const water = { id: 'water', frequency: 'monthly', active: true, autoConfirm: true, startDate: '2026-04-24', nextDueDate: '2026-05-24',
    dayOfMonth: 24, rrule: 'FREQ=MONTHLY;INTERVAL=1;BYMONTHDAY=24', reminderLeadDays: 3,
    transactionTemplate: { type: 'expense', currency: 'USD', accountId: '00000000-0000-4000-8000-0000000000a0', amount: 60, description: 'Water bill', category: 'utilities' } };
  test.use({ seed: seedWith({ recurringSchedules: [water] }), contextOptions: { reducedMotion: 'reduce' } });

  test('UXA149-E2E-006 · ⋯ on a card turns that kind off, the card goes, and Undo turns it back on', async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByRole('button', { name: /^Notifications/ }).first().click();
    const sheet = page.getByRole('dialog', { name: 'Notifications' });
    await expect(sheet.getByText(/^Water bill · /)).toBeVisible();
    await sheet.getByRole('button', { name: /^Options for Water bill/ }).click();
    const menu = page.getByRole('menu');
    await expect(menu).toBeInViewport();
    await menu.getByRole('menuitem', { name: 'Turn off “Recurring reminder”' }).click();
    await expect(sheet.getByText(/^Water bill · /)).toHaveCount(0);
    await expect(page.getByText('No more “Recurring reminder” notifications')).toBeVisible();
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    const reminderOn = await page.evaluate(() => (window as unknown as { __ff_store: { getState(): { notificationPrefs: { perType: Record<string, boolean> } } } })
      .__ff_store.getState().notificationPrefs.perType.recurring_reminder);
    expect(reminderOn).not.toBe(false);
  });
});

test.describe('Finding 7 · the month-closed card', () => {
  test.use({ seed: defaultSeed, contextOptions: { reducedMotion: 'reduce' } });

  test('UXA149-E2E-007 · on 3 June, May is summed up once, ending on June\'s budget; dismissed, it stays gone', async ({ page, advanceClock }) => {
    await advanceClock('2026-06-03T09:00:00');
    await page.goto('/dashboard');
    const card = page.getByTestId('month-closed');
    await expect(card.getByRole('heading', { name: 'May is closed' })).toBeVisible();
    await expect(card).toContainText('In');
    await expect(card).toContainText('$5,000');
    await expect(card).toContainText(/You kept \d+% of what came in\./);
    await expect(card.getByRole('button', { name: /Set June's budget|See June's budget/ }).or(card.getByRole('link', { name: /See June's budget/ }))).toBeVisible();
    await card.getByRole('button', { name: 'Dismiss the May summary' }).click();
    await expect(card).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId('month-closed')).toHaveCount(0);
  });
});

test.describe('Finding 13 · closing a sheet returns focus to what opened it (WCAG 2.4.3)', () => {
  test.use({ seed: defaultSeed, contextOptions: { reducedMotion: 'reduce' } });

  const cases: { name: string; path: string; opener: (p: Page) => ReturnType<Page['getByRole']> }[] = [
    { name: 'notifications', path: '/dashboard', opener: p => p.getByRole('button', { name: /^Notifications/ }).first() },
    { name: 'search everything', path: '/dashboard', opener: p => p.getByRole('button', { name: 'Search everything in Vyact, or ask Pip' }).first() },
    { name: 'transaction filters', path: '/transactions', opener: p => p.getByRole('button', { name: /^Filters/ }).first() },
  ];
  for (const c of cases) {
    test(`UXA149-E2E-008 · ${c.name}: Esc closes it and focus is back on its button`, async ({ page }) => {
      await page.goto(c.path);
      const opener = c.opener(page);
      await opener.focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('dialog').first()).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(opener).toBeFocused();
    });
  }
});

test.describe('Finding 13 · 200% text on a phone (WCAG 1.4.4)', () => {
  test.use({ seed: defaultSeed, viewport: { width: 390, height: 844 } });

  for (const path of ['/dashboard', '/transactions', '/transactions/new', '/budgets', '/settings']) {
    test(`UXA149-E2E-009 · ${path} reflows at 200% text with nothing pushed off the side`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      await page.waitForTimeout(300);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(1);
    });
  }
});

test.describe('Finding 6 · capture from the share sheet', () => {
  test.use({ seed: defaultSeed });

  test('UXA149-E2E-010 · a shared text fills Pip\'s box (nothing is sent), and the address is cleaned', async ({ page }) => {
    await page.goto('/chat?title=Receipt&text=Paid%20%2440%20at%20the%20bakery');
    const box = page.getByPlaceholder('Ask about your money…');
    await expect(box).toHaveValue('Receipt Paid $40 at the bakery');
    await expect(page).toHaveURL(/\/chat$/);
    await expect(page.getByText('Paid $40 at the bakery', { exact: true }).filter({ hasNot: box })).toHaveCount(0);   // not sent
  });
});
