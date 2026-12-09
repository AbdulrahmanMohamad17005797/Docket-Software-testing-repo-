import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import Docket from './Docket';
import { groupTasks } from '../domain/taskView';
import { alice, daysFromNow, makeTask, manager } from '../test/fixtures';

const tasks = [
  makeTask({ id: 'a', title: 'Late task', dueDate: daysFromNow(-1) }),
  makeTask({ id: 'b', title: 'Soon task', dueDate: daysFromNow(2) }),
  makeTask({ id: 'c', title: 'Finished task', status: 'Done' }),
];

const setup = (props = {}) => {
  const handlers = { onRetry: vi.fn(), onToggleDone: vi.fn(), onOpen: vi.fn(), onAdvance: vi.fn(), onClearFilters: vi.fn(), onAddFirst: vi.fn() };
  render(
    <Docket
      groups={groupTasks(tasks, 'due')} loading={false} error="" totalCount={tasks.length} shownCount={tasks.length}
      user={alice} isManager={false} selectedId={null} busyId={null} doneOpen={false} {...handlers} {...props}
    />,
  );
  return handlers;
};

describe('the docket groups work by urgency', () => {
  test('late work comes first, each group shows its count', () => {
    setup();
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(['Overdue1', 'Next 7 days1', 'Done1']);
  });

  test('Done is collapsed by default: its tasks are not listed, the toggle says so', () => {
    setup();
    expect(screen.queryByText('Finished task')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Done/ })).toHaveAttribute('aria-expanded', 'false');
  });

  test('the Done toggle asks the parent to expand it', async () => {
    const { onToggleDone } = setup();
    await userEvent.click(screen.getByRole('button', { name: /Done/ }));
    expect(onToggleDone).toHaveBeenCalled();
  });

  test('an expanded Done group lists its tasks', () => {
    setup({ doneOpen: true });
    expect(screen.getByText('Finished task')).toBeInTheDocument();
  });

  test('only the signed-in assignee sees Start on their rows', () => {
    setup();
    const row = screen.getByText('Late task').closest('li');
    expect(within(row).getByRole('button', { name: /^Start/ })).toBeInTheDocument();
  });
});

describe('every state has an answer', () => {
  test('loading shows a skeleton, not an empty list', () => {
    setup({ groups: [], totalCount: 0, shownCount: 0, loading: true });
    expect(screen.getByRole('status', { name: 'Loading tasks' })).toBeInTheDocument();
  });

  test('a failed load explains what happened and offers Try again', async () => {
    const { onRetry } = setup({ groups: [], totalCount: 0, shownCount: 0, error: 'Cannot reach the server.' });
    expect(screen.getByRole('alert')).toHaveTextContent('Cannot reach the server.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });

  test('a manager with no tasks is invited to add the first one', async () => {
    const { onAddFirst } = setup({ groups: [], totalCount: 0, shownCount: 0, isManager: true, user: manager });
    await userEvent.click(screen.getByRole('button', { name: 'Add the first task' }));
    expect(onAddFirst).toHaveBeenCalled();
  });

  test('a member with no tasks is told how work reaches them', () => {
    setup({ groups: [], totalCount: 0, shownCount: 0 });
    expect(screen.getByText(/appears here, and you are notified/)).toBeInTheDocument();
  });

  test('filters that match nothing say so and offer to clear them', async () => {
    const { onClearFilters } = setup({ groups: [], shownCount: 0 });
    expect(screen.getByRole('heading', { name: 'No tasks match these filters' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(onClearFilters).toHaveBeenCalled();
  });
});
