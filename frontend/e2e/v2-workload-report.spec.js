import { expect, test } from '@playwright/test';
import { apiLogin, firstProject, uiLogin, view } from './helpers';

test.describe('v2 - workload view and report charts', () => {
  test('the manager sees the stage ring, completion columns and the workload ledger', async ({ page }) => {
    await uiLogin(page, 'manager');
    await view(page, 'Report').click();

    await expect(page.getByRole('img', { name: /Stage split:/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Finished this week/ })).toBeVisible();
    await expect(page.getByTestId('completion-day')).toHaveCount(7);
    const finished = Number(await page.locator('.completions .group__count').innerText());
    expect(finished, 'the seed data has completions in the last 7 days').toBeGreaterThan(0);

    await view(page, 'Workload').click();
    await expect(page.getByRole('heading', { name: 'Team load' })).toBeVisible();
    await expect(page.locator('.workload__lede')).toContainText('Heaviest load:');
    const table = page.getByRole('table', { name: 'Open work by person' });
    await expect(table).toBeVisible();
    await expect(table.getByTestId('workload-row')).toHaveCount(2);
    await expect(table).toContainText('Alice Member');
    await expect(table).toContainText('Bob Member');
    await expect(table.getByRole('img', { name: /Alice Member: .* to do, .* in progress, .* done/ })).toBeVisible();
    await expect(table.locator('tfoot')).toContainText('Total');
  });

  test('a member is not offered Workload or Report, and the workload API answers 403', async ({ page, request }) => {
    const manager = await apiLogin(request, 'manager');
    const alice = await apiLogin(request, 'alice');
    const project = await firstProject(request, manager);
    const denied = await request.get(`/api/projects/${project.id}/workload`, { headers: alice.headers });
    expect(denied.status()).toBe(403);

    await uiLogin(page, 'alice');
    await expect(view(page, /Inbox/)).toBeVisible();
    await expect(view(page, 'Workload')).toHaveCount(0);
    await expect(view(page, 'Report')).toHaveCount(0);
  });
});
