import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import { formatDateTime } from '../domain/dates';
import InlineMessage from './ui/InlineMessage';

/**
 * v2 — the task's history as a ruled timeline, oldest first (the order the API returns).
 * Reloads whenever the task changes (version) so it stays in step with the sheet.
 */
export default function ActivityTimeline({ taskId, version = '' }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setItems(await api.listActivity(taskId));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load, version]);

  return (
    <section className="sheet__section" aria-labelledby={`history-${taskId}`}>
      <h3 className="sheet__h" id={`history-${taskId}`}>History{items.length ? ` (${items.length})` : ''}</h3>
      {loading && <p className="sheet__hint" role="status">Loading history…</p>}
      {error && <InlineMessage onRetry={load}>{error}</InlineMessage>}
      {!loading && !error && items.length === 0 && <p className="sheet__hint">No history yet.</p>}
      {items.length > 0 && (
        <ol className="timeline" aria-label="Task history">
          {items.map((item) => (
            <li key={item.id} className={`timeline__item timeline__item--${item.type}`} data-testid="activity-item">
              <span className="timeline__dot" aria-hidden="true" />
              <div className="timeline__body">
                <p className="timeline__summary">{item.summary}</p>
                <p className="timeline__meta">
                  <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
