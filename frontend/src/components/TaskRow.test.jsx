import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import TaskRow from './TaskRow';
import { alice, bob, daysFromNow, makeTask } from '../test/fixtures';

const setup = (props = {}) => {
  const handlers = { onAdvance: vi.fn(), onOpen: vi.fn() };
  render(<ul><TaskRow task={makeTask()} user={alice} {...handlers} {...props} /></ul>);
  return handlers;
};

describe('US2 / FR2 + NFR2 - moving a task', () => {
  test('ONE click on Start moves the task to the next stage', async () => {
    const { onAdvance } = setup();
    await userEvent.click(screen.getByRole('button', { name: /^Start/ }));
    expect(onAdvance).toHaveBeenCalledTimes(1);
    expect(onAdvance).toHaveBeenCalledWith(expect.objectContaining({ id: 't1' }));
  });

  test('the button names its task, so a screen reader can tell the rows apart', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Start “Write docs”' })).toBeInTheDocument();
  });

  test('an In progress task offers Finish', () => {
    setup({ task: makeTask({ status: 'In Progress' }) });
    expect(screen.getByRole('button', { name: /^Finish/ })).toBeInTheDocument();
  });

  test('someone who is not the assignee gets no button', () => {
    setup({ user: bob });
    expect(screen.queryByRole('button', { name: /^(Start|Finish)/ })).not.toBeInTheDocument();
  });

  test('a Done task has nowhere to go', () => {
    setup({ task: makeTask({ status: 'Done' }) });
    expect(screen.queryByRole('button', { name: /^(Start|Finish)/ })).not.toBeInTheDocument();
  });

  test('while a move is running the button ignores further clicks (and keeps keyboard focus)', async () => {
    const { onAdvance } = setup({ busy: true });
    const button = screen.getByRole('button', { name: /^Start/ });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(button);
    expect(onAdvance).not.toHaveBeenCalled();
  });
});

describe('what a row tells you', () => {
  test('shows assignee, priority, stage word and a repeat note', () => {
    setup({ task: makeTask({ recurrence: 'weekly', priority: 'high' }) });
    expect(screen.getByText('Alice Member')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getByText('To Do')).toBeInTheDocument();
    expect(screen.getByText('Repeats weekly')).toBeInTheDocument();
  });

  test('US6: a past-due task says how late it is, in words', () => {
    setup({ task: makeTask({ dueDate: daysFromNow(-3) }) });
    expect(screen.getByText('3 days late')).toBeInTheDocument();
  });

  test('a task due today says "Today"; a future task is not flagged late', () => {
    setup({ task: makeTask({ dueDate: daysFromNow(0) }) });
    expect(screen.getByText('Today')).toBeInTheDocument();
    expect(screen.queryByText(/late/)).not.toBeInTheDocument();
  });

  test('clicking the title opens the task', async () => {
    const { onOpen } = setup();
    await userEvent.click(screen.getByText('Write docs'));
    expect(onOpen).toHaveBeenCalledWith('t1');
  });

  test('the open row is marked for assistive technology', () => {
    setup({ selected: true });
    expect(screen.getByText('Write docs').closest('button')).toHaveAttribute('aria-current', 'true');
  });
});
