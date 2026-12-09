import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import { usePolling } from './usePolling';

const REFRESH_MS = 15000;

/** The user's projects (read-only: the API has no project creation). */
export function useProjects() {
  const [state, setState] = useState({ projects: [], loading: true, error: '' });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      setState({ projects: await api.listProjects(), loading: false, error: '' });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: err.message }));
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}

/** Tasks of one project. Refreshes quietly in the background so other people's changes appear without a reload. */
export function useProjectTasks(projectId) {
  const [state, setState] = useState({ tasks: [], loading: Boolean(projectId), error: '' });

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!projectId) {
      setState({ tasks: [], loading: false, error: '' });
      return;
    }
    if (!silent) setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      setState({ tasks: await api.listTasks(projectId), loading: false, error: '' });
    } catch (err) {
      if (!silent) setState((s) => ({ ...s, loading: false, error: err.message }));
    }
  }, [projectId]);

  useEffect(() => {
    setState({ tasks: [], loading: Boolean(projectId), error: '' });
    load();
  }, [load, projectId]);

  usePolling(() => load({ silent: true }), REFRESH_MS);
  return { ...state, reload: load };
}

/** The user's notifications (the unread count feeds the Inbox tab). */
export function useNotifications() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async ({ silent = false } = {}) => {
    try {
      setItems(await api.listNotifications());
      setError('');
    } catch (err) {
      if (!silent) setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  usePolling(() => load({ silent: true }), REFRESH_MS);

  const markRead = useCallback(async (id) => {
    await api.markNotificationRead(id);
    await load({ silent: true });
  }, [load]);

  return { items, loading, error, unread: items.filter((n) => !n.isRead).length, reload: load, markRead };
}
