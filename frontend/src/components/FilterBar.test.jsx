import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import FilterBar from './FilterBar';
import { initialFilters } from '../domain/taskView';
import { alice, makeProject, manager } from '../test/fixtures';

const setup = (user = alice, props = {}) => {
  const onChange = vi.fn();
  const onClear = vi.fn();
  render(
    <FilterBar filters={initialFilters(user)} onChange={onChange} user={user} members={makeProject().members}
      total={8} shown={3} activeCount={0} onClear={onClear} showGroup {...props} />,
  );
  return { onChange, onClear };
};

describe('finding tasks', () => {
  test('typing in the search box updates the query', async () => {
    const { onChange } = setup();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search tasks' }), 'x');
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ query: 'x' }));
  });

  test('stage chips are toggle buttons that report their state', async () => {
    const { onChange } = setup(alice, { filters: { ...initialFilters(alice), statuses: ['Done'] } });
    expect(screen.getByRole('button', { name: 'Done' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'To Do' })).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(screen.getByRole('button', { name: 'To Do' }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ statuses: ['Done', 'To Do'] }));
  });

  test('a member chooses between Mine and Everyone', async () => {
    const { onChange } = setup(alice);
    expect(screen.getByRole('radio', { name: 'Mine' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Everyone' }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ scope: 'everyone' }));
  });

  test('a manager chooses a person instead', async () => {
    const { onChange } = setup(manager);
    expect(screen.queryByRole('radio', { name: 'Mine' })).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Person' }), 'u-bob');
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ assigneeId: 'u-bob' }));
  });

  test('the user can group by stage', async () => {
    const { onChange } = setup();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Group by' }), 'stage');
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ groupBy: 'stage' }));
  });
});

describe('active filters are visible and reversible', () => {
  test('with no active filters the result line is empty', () => {
    setup();
    expect(screen.queryByText(/Showing/)).not.toBeInTheDocument();
  });

  test('with active filters it says how many tasks match and offers to clear', async () => {
    const { onClear } = setup(alice, { activeCount: 2 });
    expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 3 of 8 tasks');
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(onClear).toHaveBeenCalled();
  });

  test('on a phone the filters sit behind a button that shows how many are active', () => {
    setup(alice, { activeCount: 2 });
    expect(screen.getByRole('button', { name: /Filters \(2\)/ })).toHaveAttribute('aria-expanded', 'false');
  });
});
