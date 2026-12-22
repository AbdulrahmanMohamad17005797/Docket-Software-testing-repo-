import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import CommandPalette from './CommandPalette';

const makeItems = () => [
  { id: 'view-board', label: 'Go to Board', group: 'Views', hint: 'Switch view', run: vi.fn() },
  { id: 'task-1', label: 'Write docs', group: 'Tasks', hint: 'Alice Member · To Do', keywords: ['handbook'], run: vi.fn() },
  { id: 'task-2', label: 'Design banner', group: 'Tasks', hint: 'Bob Member · In progress', run: vi.fn() },
  { id: 'action-focus', label: 'Enter focus mode', group: 'Actions', run: vi.fn() },
];

const setup = (props = {}) => {
  const items = makeItems();
  const onClose = vi.fn();
  render(<CommandPalette open items={items} onClose={onClose} {...props} />);
  return { items, onClose };
};

describe('v2 - command palette', () => {
  test('opens as a labelled dialog with a focused search box and lists every command and task', () => {
    setup();
    expect(screen.getByRole('dialog', { name: 'Command palette' })).toBeInTheDocument();
    const input = screen.getByRole('combobox', { name: 'Search commands and tasks' });
    expect(input).toHaveFocus();
    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(4);
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(input).toHaveAttribute('aria-activedescendant', 'palette-option-view-board');
  });

  test('typing filters the list and resets the active option', async () => {
    setup();
    const input = screen.getByRole('combobox', { name: 'Search commands and tasks' });
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true');
    await userEvent.type(input, 'docs');
    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(1);
    expect(options[0]).toHaveTextContent('Write docs');
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(input).toHaveAttribute('aria-expanded', 'true');
  });

  test('arrow keys move through the list and wrap; Enter runs the active item and closes', async () => {
    const { items, onClose } = setup();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}');
    expect(screen.getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Enter}');
    expect(items[1].run).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalled();
  });

  test('wrapping from the first item up reaches the last, and End/Home jump', async () => {
    const { items } = setup();
    await userEvent.keyboard('{ArrowUp}');
    expect(screen.getAllByRole('option')[3]).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Home}');
    expect(screen.getAllByRole('option')[0]).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{End}{Enter}');
    expect(items[3].run).toHaveBeenCalled();
  });

  test('clicking an option runs it; hovering marks it active', async () => {
    const { items, onClose } = setup();
    const option = screen.getByRole('option', { name: /Design banner/ });
    await userEvent.hover(option);
    expect(option).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(option);
    expect(items[2].run).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  test('a query with no matches says so and Enter does nothing', async () => {
    const { items, onClose } = setup();
    await userEvent.keyboard('zzzz');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByText('No matching tasks or commands.')).toBeInTheDocument();
    await userEvent.keyboard('{Enter}');
    expect(items.every((item) => item.run.mock.calls.length === 0)).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });

  test('Escape closes the palette', async () => {
    const { onClose } = setup();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
});
