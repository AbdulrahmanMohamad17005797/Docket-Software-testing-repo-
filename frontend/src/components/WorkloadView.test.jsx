import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from '../api/client';
import WorkloadView from './WorkloadView';
import { alice, bob, makeProject } from '../test/fixtures';

vi.mock('../api/client', async (importOriginal) => ({ ...(await importOriginal()), api: { workload: vi.fn() } }));

const workload = {
  projectId: 'p1',
  members: [
    { assigneeId: alice.id, name: alice.name, todo: 2, doing: 1, done: 1, open: 3, late: 1, dueSoon: 2, completedLast7Days: 1 },
    { assigneeId: bob.id, name: bob.name, todo: 1, doing: 0, done: 0, open: 1, late: 0, dueSoon: 0, completedLast7Days: 0 },
  ],
  totals: { open: 4, late: 1, done: 1, dueSoon: 2 },
};

beforeEach(() => {
  vi.clearAllMocks();
  api.workload.mockResolvedValue(workload);
});

describe('v2 - workload view', () => {
  test('shows one ledger row per member with stage counts and a stage bar', async () => {
    render(<WorkloadView project={makeProject()} tasks={[]} />);
    const table = await screen.findByRole('table', { name: 'Open work by person' });
    expect(api.workload).toHaveBeenCalledWith('p1');

    const aliceRow = within(table).getByRole('row', { name: /Alice Member/ });
    const cells = within(aliceRow).getAllByRole('cell').map((cell) => cell.textContent);
    expect(cells.slice(1)).toEqual(['3', '2', '1', '1', '1', '2']);
    expect(within(aliceRow).getByRole('img', { name: 'Alice Member: 2 to do, 1 in progress, 1 done' })).toBeInTheDocument();

    const totalRow = within(table).getByRole('row', { name: /Total/ });
    expect(within(totalRow).getAllByRole('cell').map((cell) => cell.textContent).slice(1)).toEqual(['4', '3', '1', '1', '1', '2']);
  });

  test('names the heaviest load and summarises the team totals', async () => {
    render(<WorkloadView project={makeProject()} tasks={[]} />);
    expect(await screen.findByText(/Heaviest load:/)).toHaveTextContent('Heaviest load: Alice Member with 3 open tasks, 1 late.');
    const summary = document.querySelector('.workload__summary');
    expect(summary).toHaveTextContent('Open4');
    expect(summary).toHaveTextContent('Late1');
    expect(summary).toHaveTextContent('Due soon2');
    expect(summary).toHaveTextContent('Done1');
  });

  test('when nothing is open it says so', async () => {
    api.workload.mockResolvedValue({
      ...workload,
      members: [{ ...workload.members[0], todo: 0, doing: 0, open: 0, late: 0 }],
      totals: { open: 0, late: 0, done: 1, dueSoon: 0 },
    });
    render(<WorkloadView project={makeProject()} tasks={[]} />);
    expect(await screen.findByText('Nothing open right now.')).toBeInTheDocument();
  });

  test('a failed load can be retried', async () => {
    api.workload.mockRejectedValueOnce(new Error('Cannot reach the server.')).mockResolvedValue(workload);
    render(<WorkloadView project={makeProject()} tasks={[]} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId(`workload-open-${alice.id}`)).toHaveTextContent('3');
  });
});
