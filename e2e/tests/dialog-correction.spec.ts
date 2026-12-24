import { test, expect } from '../fixtures/app';

// v10.28.0 — Add Budget is a routed page, not a dialog. The contract carries
// over: its title sits inside it at both sizes, and closing it (Escape) goes
// back to Budgets with focus on the button that opened it.
test('CON-E2E-043 - budget form page keeps its title in bounds and returns focus to its opener', async ({ page }) => {
  await page.goto('/budgets');
  const opener = page.getByRole('button', { name: 'Add budget', exact: true });
  for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await opener.click();
    const dialog = page.getByRole('main', { name: 'Add budget', exact: true });
    await expect(dialog).toBeVisible();
    const title = await dialog.getByRole('heading', { name: 'Add budget' }).boundingBox();
    const panel = await dialog.boundingBox();
    expect(title).not.toBeNull();
    expect(panel).not.toBeNull();
    expect(title!.y).toBeGreaterThanOrEqual(panel!.y);
    expect(title!.y + title!.height).toBeLessThanOrEqual(panel!.y + panel!.height);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  }
});