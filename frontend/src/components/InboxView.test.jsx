import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import InboxView from './InboxView';
import { makeNotification } from '../test/fixtures';

const items = [
  makeNotification(),
  makeNotification({ id: 'n2', taskId: 't2', type: 'statusChanged', message: 'Alice Member moved "Old" to Done', isRead: true }),
];

describe('US4 / FR4 - the inbox', () => {
  test('unread items say NEW in words; read ones do not', () => {
    render(<InboxView items={items} loading={false} error="" onRetry={() => {}} onOpen={() => {}} />);
    const rows = screen.getAllByTestId('note');
    expect(rows[0]).toHaveTextContent('New');
    expect(rows[1]).not.toHaveTextContent('New');
    expect(rows[0]).toHaveTextContent('Assigned to you');
    expect(rows[1]).toHaveTextContent('Status change');
  });

  test('Open task hands the notification to the page', async () => {
    const onOpen = vi.fn();
    render(<InboxView items={items} loading={false} error="" onRetry={() => {}} onOpen={onOpen} />);
    await userEvent.click(screen.getAllByRole('button', { name: 'Open task' })[0]);
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 'n1' }));
  });

  test('an empty inbox explains what will appear', () => {
    render(<InboxView items={[]} loading={false} error="" onRetry={() => {}} onOpen={() => {}} />);
    expect(screen.getByRole('heading', { name: 'Your inbox is empty' })).toBeInTheDocument();
  });

  test('a failed load can be retried', async () => {
    const onRetry = vi.fn();
    render(<InboxView items={[]} loading={false} error="Cannot reach the server." onRetry={onRetry} onOpen={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });

  test('loading shows a skeleton', () => {
    render(<InboxView items={[]} loading error="" onRetry={() => {}} onOpen={() => {}} />);
    expect(screen.getByRole('status', { name: 'Loading inbox' })).toBeInTheDocument();
  });
});
