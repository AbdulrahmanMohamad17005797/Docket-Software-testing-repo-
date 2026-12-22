import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { apiLogin, createTaskFor, firstProject, openTask, uiLogin, view } from './helpers';

// Automated WCAG 2.1 A/AA scan of every screen. (Automated checks find roughly a third of accessibility problems;
// keyboard and screen reader behaviour is covered by keyboard.spec.js and the component tests.)
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function expectNoViolations(page, label) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0]?.target}`);
  expect(summary, `${label} has accessibility violations`).toEqual([]);
}

test.describe('accessibility scan (axe, WCAG 2.1 A and AA)', () => {
  test('login screen', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    await expectNoViolations(page, 'login');
  });

  test('manager: docket, board, inbox, report, task sheet and delete dialog', async ({ page, request }) => {
    const manager = await apiLogin(request, 'manager');
    const task = await createTaskFor(request, manager, await firstProject(request, manager));
    await uiLogin(page, 'manager');
    await expect(page.getByTestId('task-row').first()).toBeVisible();
    await expectNoViolations(page, 'docket');

    await openTask(page, task.title);
    await expect(page.getByRole('complementary', { name: 'Task details' })).toBeVisible();
    await expectNoViolations(page, 'docket with task sheet');

    await page.getByRole('button', { name: 'Delete task' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await expectNoViolations(page, 'delete dialog');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Close task' }).click();

    await view(page, 'Board').click();
    await expect(page.getByRole('group', { name: 'Board lanes' })).toBeVisible();
    await expectNoViolations(page, 'board');

    await view(page, /Inbox/).click();
    await expect(page.getByRole('heading', { name: 'Your inbox is empty' }).or(page.getByTestId('note').first())).toBeVisible();
    await expectNoViolations(page, 'inbox');

    await view(page, 'Report').click();
    await expect(page.getByTestId('stage-total')).toBeVisible();
    await expectNoViolations(page, 'report');
  });

  test('member on a phone-sized screen', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await uiLogin(page, 'alice');
    await expect(page.getByTestId('task-row').first()).toBeVisible();
    await expectNoViolations(page, 'mobile docket');
    await page.getByRole('button', { name: 'Filters' }).click();
    await expectNoViolations(page, 'mobile docket with filters open');

    await view(page, /Inbox/).click();
    await expect(page.getByTestId('note').first()).toBeVisible(); // Alice has notifications from the seed data
    await expectNoViolations(page, 'mobile inbox with notifications');
  });

  test('v2: workload, command palette, share dialog, focus mode and the public share page', async ({ page, request }) => {
    const manager = await apiLogin(request, 'manager');
    const project = await firstProject(request, manager);
    const created = await request.post(`/api/projects/${project.id}/shares`, { headers: manager.headers });
    expect(created.status()).toBe(201);
    const link = await created.json();

    await uiLogin(page, 'manager');
    await view(page, 'Workload').click();
    await expect(page.getByRole('table', { name: 'Open work by person' })).toBeVisible();
    await expectNoViolations(page, 'workload');

    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeVisible();
    await expectNoViolations(page, 'command palette');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Share project' }).click();
    await expect(page.getByRole('dialog', { name: /Share .*Website Launch/ })).toBeVisible();
    await expectNoViolations(page, 'share dialog');
    await page.getByRole('button', { name: 'Close share dialog' }).click();

    await page.getByRole('button', { name: 'Enter focus mode' }).click();
    await expect(page.getByRole('button', { name: 'Exit focus mode' })).toBeVisible();
    await expectNoViolations(page, 'focus mode');
    await page.getByRole('button', { name: 'Exit focus mode' }).click();

    await page.goto(`/s/${link.token}`);
    await expect(page.getByRole('heading', { name: project.name })).toBeVisible();
    await expectNoViolations(page, 'shared project page');
    await request.delete(`/api/shares/${link.id}`, { headers: manager.headers });
  });
});
