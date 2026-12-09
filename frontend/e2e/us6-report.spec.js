import { expect, test } from '@playwright/test';
import { uiLogin, view } from './helpers';

test.describe('US6 / FR6 - the manager sees a progress report', () => {
  test('counts per stage add up to the total and overdue tasks are listed', async ({ page }) => {
    await uiLogin(page, 'manager');
    await view(page, 'Report').click();

    const read = async (id) => Number(await page.getByTestId(id).innerText());
    const parts = [await read('stage-count-todo'), await read('stage-count-doing'), await read('stage-count-done')];
    expect(parts.reduce((a, b) => a + b, 0)).toBe(await read('stage-total'));

    // The seed data contains back-dated tasks, so the list is not empty on a freshly seeded system.
    const overdue = await read('overdue-count');
    expect(overdue).toBeGreaterThanOrEqual(1);
    await expect(page.getByTestId('overdue-row')).toHaveCount(overdue);
    await expect(page.getByRole('table', { name: 'Workload by person' })).toBeVisible();
  });

  test('an overdue task can be opened from the report', async ({ page }) => {
    await uiLogin(page, 'manager');
    await view(page, 'Report').click();
    const first = page.getByTestId('overdue-row').first();
    const title = await first.getByRole('button').first().innerText();
    await first.getByRole('button').first().click();
    await expect(page.getByRole('complementary', { name: 'Task details' })).toContainText(title);
  });
});
