import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import Toast from './Toast';

describe('v2 - undo toast', () => {
  test('renders nothing without a toast', () => {
    render(<Toast toast={null} onDismiss={vi.fn()} />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('shows the message with an Undo button and dismiss control', async () => {
    const onUndo = vi.fn();
    const onDismiss = vi.fn();
    render(<Toast toast={{ message: '“Write docs” moved to Done', undoLabel: 'Undo', onUndo }} onDismiss={onDismiss} />);
    expect(screen.getByRole('status')).toHaveTextContent('“Write docs” moved to Done');
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onUndo).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('a message without undo has no Undo button; busy disables it', () => {
    const { rerender } = render(<Toast toast={{ message: 'Copied' }} onDismiss={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
    rerender(<Toast toast={{ message: 'Working', onUndo: vi.fn(), busy: true }} onDismiss={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Undoing…' })).toHaveAttribute('aria-disabled', 'true');
  });

  test('an error toast uses the alert role', () => {
    render(<Toast toast={{ message: 'Could not undo', tone: 'error' }} onDismiss={vi.fn()} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not undo');
  });
});
