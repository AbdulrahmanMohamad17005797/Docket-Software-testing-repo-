import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import Masthead from './Masthead';
import { alice, manager } from '../test/fixtures';

const setup = (user, props = {}) => {
  const handlers = { onView: vi.fn(), onLogout: vi.fn() };
  const { unmount } = render(<Masthead user={user} view="docket" unread={0} {...handlers} {...props} />);
  return { ...handlers, unmount };
};

describe('NFR1 in the UI - navigation by role', () => {
  test('a manager is offered Docket, Board, Inbox and Report', () => {
    setup(manager);
    expect(screen.getAllByRole('button', { name: /Docket|Board|Inbox|Report/ }).map((b) => b.textContent)).toEqual(['Docket', 'Board', 'Inbox', 'Report']);
  });

  test('a member is not offered Report at all', () => {
    setup(alice);
    expect(screen.queryByRole('button', { name: 'Report' })).not.toBeInTheDocument();
  });
});

describe('navigation', () => {
  test('marks the current view for assistive technology and changes view on click', async () => {
    const { onView } = setup(manager);
    expect(screen.getByRole('button', { name: 'Docket' })).toHaveAttribute('aria-current', 'page');
    await userEvent.click(screen.getByRole('button', { name: 'Board' }));
    expect(onView).toHaveBeenCalledWith('board');
  });

  test('unread notifications are shown as a number and announced in words', () => {
    setup(alice, { unread: 3 });
    expect(screen.getByRole('button', { name: /Inbox.*3 unread/ })).toBeInTheDocument();
  });

  test('shows who is signed in and can log out', async () => {
    const { onLogout } = setup(alice);
    expect(screen.getByText('Alice Member')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(onLogout).toHaveBeenCalled();
  });

  test('v2: the manager can open the share dialog; a member is not offered it', async () => {
    const onShare = vi.fn();
    const { unmount } = setup(manager, { onShare });
    await userEvent.click(screen.getByRole('button', { name: 'Share project' }));
    expect(onShare).toHaveBeenCalled();
    unmount();
    setup(alice, { onShare });
    expect(screen.queryByRole('button', { name: 'Share project' })).not.toBeInTheDocument();
  });

  test('v2: offers the command palette and focus mode to everyone', async () => {
    const onPalette = vi.fn();
    const onToggleFocus = vi.fn();
    setup(alice, { onPalette, onToggleFocus });
    await userEvent.click(screen.getByRole('button', { name: 'Open command palette' }));
    await userEvent.click(screen.getByRole('button', { name: 'Enter focus mode' }));
    expect(onPalette).toHaveBeenCalled();
    expect(onToggleFocus).toHaveBeenCalled();
  });

  test('v2: in focus mode the masthead is a quiet strip with the project and an exit control', async () => {
    const onToggleFocus = vi.fn();
    setup(manager, { focusMode: true, onToggleFocus, projectName: 'Website Launch' });
    expect(screen.queryByRole('navigation', { name: 'Views' })).not.toBeInTheDocument();
    expect(screen.getByText('Focus mode')).toBeInTheDocument();
    expect(screen.getByText('Website Launch')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Exit focus mode' }));
    expect(onToggleFocus).toHaveBeenCalled();
  });
});
