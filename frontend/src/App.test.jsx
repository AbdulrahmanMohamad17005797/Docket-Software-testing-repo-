import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from './api/client';
import App from './App';
import { AuthProvider } from './context/AuthContext';

vi.mock('./api/client', async (importOriginal) => ({
  ...(await importOriginal()),
  api: {
    me: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn(), listProjects: vi.fn(), listTasks: vi.fn(),
    listNotifications: vi.fn(), sharedProject: vi.fn(),
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  window.history.pushState({}, '', '/');
  api.listProjects.mockResolvedValue([]);
  api.listNotifications.mockResolvedValue([]);
  api.me.mockRejectedValue(new Error('No session'));
});

afterEach(() => {
  window.history.pushState({}, '', '/');
});

describe('v2 - public share route', () => {
  test('/s/:token renders the shared page without a session or the login form', async () => {
    window.history.pushState({}, '', '/s/tok123');
    api.sharedProject.mockResolvedValue({
      project: { name: 'Website Launch', members: [], managerName: 'Mona Manager' },
      tasks: [],
      expiresAt: '2026-11-12T09:00:00.000Z',
    });
    render(<AuthProvider><App /></AuthProvider>);
    expect(await screen.findByRole('heading', { name: 'Website Launch' })).toBeInTheDocument();
    expect(api.sharedProject).toHaveBeenCalledWith('tok123');
    expect(api.me).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Sign in/ })).not.toBeInTheDocument();
  });
});
