import { expect, test } from '@playwright/test';
import { row, uiLogin } from './helpers';

test.describe('error handling in the UI', () => {
  test('a wrong password shows the server message and keeps the user on the login screen', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Email').fill('manager@example.com');
    await page.getByLabel('Password').fill('wrong-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toContainText('Wrong email or password');
    await expect(page.getByLabel('Password')).toHaveAttribute('aria-invalid', 'true');
  });

  test('an expired or invalid session sends the user back to login with an explanation', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem('tms.token', 'not-a-real-token');
      localStorage.setItem('tms.user', JSON.stringify({ id: '1', name: 'Ghost', role: 'member' }));
    });
    await page.reload();
    await expect(page.getByRole('status').filter({ hasText: 'session expired' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  });

  test('an unreachable server shows a clear message, and Try again recovers', async ({ page }) => {
    await uiLogin(page, 'alice');
    await page.route('**/api/projects/*/tasks', (route) => route.abort());
    await page.reload();
    await expect(page.getByRole('alert')).toContainText('Cannot reach the server');

    await page.unroute('**/api/projects/*/tasks');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByTestId('task-row').first()).toBeVisible();
  });
});
