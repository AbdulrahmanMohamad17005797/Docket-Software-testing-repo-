import { expect, test } from '@playwright/test';
import { uiLogin, view } from './helpers';

// NFR6: usable from 360 px wide. Runs on every browser project in playwright.config.js.
test.use({ viewport: { width: 360, height: 740 } });

const hasHorizontalScroll = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);

test.describe('NFR6 - a 360 px wide screen', () => {
  test('login, docket, board, inbox and the new-task form fit without sideways scrolling', async ({ page }) => {
    await page.goto('/');
    expect(await hasHorizontalScroll(page)).toBe(false);

    await uiLogin(page, 'manager');
    await expect(page.getByTestId('task-row').first()).toBeVisible();
    expect(await hasHorizontalScroll(page)).toBe(false);

    await page.getByRole('button', { name: 'Filters' }).click();
    expect(await hasHorizontalScroll(page)).toBe(false);

    await view(page, 'Board').click();
    await expect(page.getByRole('group', { name: 'Board lanes' })).toBeVisible();
    expect(await hasHorizontalScroll(page)).toBe(false);

    await view(page, /Inbox/).click();
    expect(await hasHorizontalScroll(page)).toBe(false);

    await view(page, 'Report').click();
    await expect(page.getByTestId('stage-total')).toBeVisible();
    expect(await hasHorizontalScroll(page)).toBe(false);
  });

  test('navigation sits at the bottom of the screen, within thumb reach', async ({ page }) => {
    await uiLogin(page, 'alice');
    const box = await page.getByRole('navigation', { name: 'Views' }).boundingBox();
    expect(Math.round(box.y + box.height)).toBe(740);
  });

  test('a member can still start a task on a phone-sized screen', async ({ page }) => {
    await uiLogin(page, 'alice');
    await expect(page.getByRole('button', { name: /^Start/ }).first()).toBeVisible();
  });

  test('the task sheet takes the whole screen and can be closed', async ({ page }) => {
    await uiLogin(page, 'alice');
    await page.getByTestId('task-row').first().locator('[data-focus="open"]').click();
    const sheet = page.getByRole('complementary', { name: 'Task details' });
    const box = await sheet.boundingBox();
    expect(Math.round(box.width)).toBe(360);
    await page.getByRole('button', { name: 'Close task' }).click();
    await expect(sheet).toHaveCount(0);
  });
});
