import { expect, test } from '@playwright/test';
import { uiLogin } from './helpers';

test.describe('v2 - share links', () => {
  test('a manager creates a read-only link, anyone can open it, and revoking it closes the door', async ({ page, context }) => {
    await uiLogin(page, 'manager');
    await page.getByRole('button', { name: 'Share project' }).click();
    const dialog = page.getByRole('dialog', { name: /Share .*Website Launch/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Links stop working after 7 days or when revoked.')).toBeVisible();

    await dialog.getByRole('button', { name: 'Create share link' }).click();
    await expect(dialog.getByText('New read-only link')).toBeVisible();
    const url = await dialog.getByRole('textbox', { name: 'Share link' }).inputValue();
    expect(url).toMatch(/\/s\/[A-Za-z0-9_-]{20,}$/);

    const shared = await context.newPage();
    await shared.goto(url);
    await expect(shared.getByText('Read-only share')).toBeVisible();
    await expect(shared.getByRole('heading', { name: 'Website Launch' })).toBeVisible();
    await expect(shared.getByText('This is a read-only view.')).toBeVisible();
    await expect(shared.getByTestId('shared-task').filter({ hasText: 'Draft landing page copy' })).toBeVisible();
    await expect(shared.getByRole('button')).toHaveCount(0);
    await shared.close();

    const item = dialog.getByTestId('share-link').first();
    await expect(item).toContainText('Active');
    await item.getByRole('button', { name: 'Revoke' }).click();
    await expect(item).toContainText('Revoked');
    await expect(item.getByRole('button', { name: 'Revoke' })).toHaveCount(0);
    await expect(dialog.getByText('New read-only link')).toHaveCount(0);

    const revoked = await context.newPage();
    await revoked.goto(url);
    await expect(revoked.getByRole('heading', { name: 'This share link is not available' })).toBeVisible();
    await revoked.close();
  });
});
