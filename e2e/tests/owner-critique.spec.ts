import { test, expect } from '../fixtures/app';
import { defaultSeed, seedWith } from '../fixtures/seed';

// v10.149.0 — the owner's critique of 11 Dec 2026, each issue pinned through the real UI so it cannot come back.

test.describe('Owner critique #1 · a phone search always has a way back', () => {
  test.use({ seed: defaultSeed, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
    contextOptions: { reducedMotion: 'reduce' } });

  test('OC-001 · Transactions: Cancel clears the search, folds it back to the icon and returns focus there', async ({ page }) => {
    await page.goto('/transactions');
    const icon = page.getByTestId('phone-search-open');
    await icon.click();
    const field = page.getByRole('textbox', { name: 'Search transactions' });
    await field.fill('grocery');
    await expect(page.getByTestId('txn-row')).toHaveCount(1);
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(field).toBeHidden();
    await expect(icon).toBeVisible();
    await expect(icon).toBeFocused();
    expect(await page.getByTestId('txn-row').count()).toBeGreaterThan(1);
  });

  test('OC-002 · Transactions: leaving an empty search folds it away too', async ({ page }) => {
    await page.goto('/transactions');
    await page.getByTestId('phone-search-open').click();
    await page.getByRole('textbox', { name: 'Search transactions' }).blur();
    await expect(page.getByTestId('phone-search-open')).toBeVisible();
  });

  test('OC-003 · the global search sheet has a visible Cancel on a phone (no Esc key there)', async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Search everything in Vyact, or ask Pip' }).first().click();
    const field = page.getByRole('textbox', { name: 'Search everything in Vyact, or ask Pip' });
    await expect(field).toHaveAttribute('placeholder', 'Search everything…');
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(field).toHaveCount(0);
  });
});

test.describe('Owner critique #2 · Reports does what the period tab says', () => {
  test.use({ seed: defaultSeed });

  test('OC-004 · Day over a long range selects Day and narrows the range, and says so', async ({ page }) => {
    await page.goto('/reports');
    await page.getByLabel('Date range').selectOption('last-12m');
    const rail = page.getByRole('tablist', { name: 'Report period' });
    await rail.getByRole('tab', { name: 'Day' }).click();
    await expect(rail.getByRole('tab', { name: 'Day' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('chart-window')).toContainText('grouped by day');
    await expect(page.getByTestId('period-note')).toContainText(/Day shows up to 60 bars, so the range now starts /);
    // v10.150.0 — the narrowed range has a name, in the picker and above the chart.
    await expect(page.getByTestId('chart-window')).toContainText('Last 60 days');
    await expect(page.getByLabel('Date range').locator('option:checked')).toHaveText('Last 60 days');
  });

  test('OC-005 · a range too long for the chosen period says why, and offers the way back', async ({ page }) => {
    await page.goto('/reports?range=last-12m&group=day');
    const rail = page.getByRole('tablist', { name: 'Report period' });
    await expect(rail.getByRole('tab', { name: 'Week' })).toHaveAttribute('aria-selected', 'true');
    const note = page.getByTestId('period-note');
    await expect(note).toContainText('Day would need more than 60 bars for this range, so it shows weeks.');
    await note.getByRole('button', { name: 'Show days for a shorter range' }).click();
    await expect(rail.getByRole('tab', { name: 'Day' })).toHaveAttribute('aria-selected', 'true');
  });
});

test.describe('Owner critique #3 · search fields are the size of a field', () => {
  test.use({ seed: defaultSeed, viewport: { width: 390, height: 844 } });

  test('OC-006 · Help search is one field at the top of the page, not a card below the fold', async ({ page }) => {
    await page.goto('/help');
    const field = page.getByRole('searchbox', { name: 'Search Help & Guide' });
    const box = (await field.boundingBox())!;
    expect(box.height).toBeLessThanOrEqual(48);
    const nextStep = (await page.getByRole('heading', { name: 'Your next step', exact: true }).boundingBox())!;
    expect(box.y).toBeLessThan(nextStep.y);
    await expect(page.getByRole('heading', { name: 'Search Help & Guide' })).toHaveCount(0);
  });
});

test.describe('Owner critique #4 · the entry form shows its fields, without a "More details" toggle', () => {
  test.describe('one person', () => {
    test.use({ seed: seedWith({ members: [] }) });
    test('OC-007 · no toggle; no Who field when there is no one else to choose; the totals switch is in place', async ({ page, transactions, txnModal }) => {
      await transactions.goto();
      await transactions.openAdd();
      await txnModal.waitOpen();
      await expect(page.getByText('More details', { exact: true })).toHaveCount(0);
      await expect(page.getByTestId('txn-member')).toHaveCount(0);
      await expect(page.getByLabel(/Leave out of household totals/)).toBeVisible();
    });
  });

  test.describe('two people', () => {
    test.use({ seed: seedWith({ members: [
      { id: '00000000-0000-4000-8000-0000000000a1', name: 'Alex', role: 'primary' },
      { id: '00000000-0000-4000-8000-0000000000a3', name: 'Sam', role: 'partner' },
    ] }) });
    test('OC-008 · with someone to choose, Who is in the form itself', async ({ page, transactions, txnModal }) => {
      await transactions.goto();
      await transactions.openAdd();
      await txnModal.waitOpen();
      await expect(page.getByTestId('txn-member')).toBeVisible();
    });
  });
});
