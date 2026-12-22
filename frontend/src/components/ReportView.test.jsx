import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from '../api/client';
import ReportView from './ReportView';
import { bob, daysFromNow, makeProject, makeTask } from '../test/fixtures';

vi.mock('../api/client', async (importOriginal) => ({ ...(await importOriginal()), api: { report: vi.fn() } }));

const tasks = [
  makeTask({ id: 'a', title: 'Late one', dueDate: daysFromNow(-2) }),
  makeTask({ id: 'b', title: 'Fine', dueDate: daysFromNow(5), assigneeId: bob.id, assigneeName: bob.name }),
  makeTask({ id: 'c', title: 'Finished', status: 'Done' }),
];
const report = {
  projectId: 'p1', total: 3, byStatus: { 'To Do': 2, 'In Progress': 0, Done: 1 },
  overdue: [tasks[0]],
};

beforeEach(() => {
  vi.clearAllMocks();
  api.report.mockResolvedValue(report);
});

describe('US6 / FR6 - the report', () => {
  test('stage counts add up to the total shown under them', async () => {
    render(<ReportView project={makeProject()} tasks={tasks} onOpen={() => {}} />);
    expect(await screen.findByTestId('stage-count-todo')).toHaveTextContent('2');
    expect(screen.getByTestId('stage-count-doing')).toHaveTextContent('0');
    expect(screen.getByTestId('stage-count-done')).toHaveTextContent('1');
    expect(screen.getByTestId('stage-total')).toHaveTextContent('3');
    expect(api.report).toHaveBeenCalledWith('p1');
  });

  test('overdue tasks are listed with how late they are, and can be opened', async () => {
    const onOpen = vi.fn();
    render(<ReportView project={makeProject()} tasks={tasks} onOpen={onOpen} />);
    const row = await screen.findByTestId('overdue-row');
    expect(row).toHaveTextContent('Late one');
    expect(row).toHaveTextContent('2 days late');
    await userEvent.click(within(row).getByRole('button', { name: 'Late one' }));
    expect(onOpen).toHaveBeenCalledWith('a');
    expect(screen.getByTestId('overdue-count')).toHaveTextContent('1');
  });

  test('nothing late says so', async () => {
    api.report.mockResolvedValue({ ...report, overdue: [] });
    render(<ReportView project={makeProject()} tasks={tasks} onOpen={() => {}} />);
    expect(await screen.findByText('Nothing is late.')).toBeInTheDocument();
  });

  test('workload per person comes from the same tasks', async () => {
    render(<ReportView project={makeProject()} tasks={tasks} onOpen={() => {}} />);
    const table = (await screen.findByRole('table', { name: 'Workload by person' }));
    const alice = within(table).getByRole('row', { name: /Alice Member/ });
    const cells = within(alice).getAllByRole('cell').map((c) => c.textContent);
    expect(cells).toEqual(['1', '0', '1', '1']); // to do, in progress, done, late
  });

  test('a failed load can be retried', async () => {
    api.report.mockRejectedValueOnce(new Error('Cannot reach the server.')).mockResolvedValue(report);
    render(<ReportView project={makeProject()} tasks={tasks} onOpen={() => {}} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('stage-total')).toHaveTextContent('3');
  });

  test('v2 charts: stage ring and last-7-days completions are drawn beside the ledger', async () => {
    const now = new Date();
    const finishedToday = { ...tasks[2], completedAt: now.toISOString() };
    render(<ReportView project={makeProject()} tasks={[tasks[0], tasks[1], finishedToday]} onOpen={() => {}} />);
    expect(await screen.findByRole('img', { name: 'Stage split: 2 To Do, 0 In Progress, 1 Done' })).toBeInTheDocument();
    const days = screen.getAllByTestId('completion-day');
    expect(days).toHaveLength(7);
    expect(days[6]).toHaveTextContent('1');
    expect(days.slice(0, 6).every((day) => day.textContent.includes('0'))).toBe(true);
  });

  test('v2 charts: says when nothing was finished this week', async () => {
    render(<ReportView project={makeProject()} tasks={tasks} onOpen={() => {}} />);
    expect(await screen.findByText('No tasks finished in the last 7 days.')).toBeInTheDocument();
  });
});
