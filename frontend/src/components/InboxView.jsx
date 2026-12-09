import { formatDateTime } from '../domain/dates';
import { NOTIFICATION_LABEL } from '../domain/stages';
import EmptyState from './ui/EmptyState';
import InlineMessage from './ui/InlineMessage';
import Skeleton from './ui/Skeleton';

/** Everything the system told this user, newest first. Opening an item marks it read and opens its task. */
export default function InboxView({ items, loading, error, onRetry, onOpen }) {
  if (error && items.length === 0) return <InlineMessage onRetry={onRetry}>{error}</InlineMessage>;
  if (loading && items.length === 0) return <Skeleton label="Loading inbox" rows={4} />;
  if (items.length === 0) {
    return <EmptyState title="Your inbox is empty">You are told here when a task is assigned to you or when someone moves one of your tasks.</EmptyState>;
  }

  return (
    <ul className="inbox" aria-label="Notifications">
      {items.map((item) => (
        <li key={item.id} className={`note${item.isRead ? ' note--read' : ''}`} data-testid="note">
          <span className="note__dot" aria-hidden="true" />
          <div>
            <p className="note__msg">{item.message}</p>
            <p className="note__meta">
              {!item.isRead && <span className="note__new">New</span>}
              <span>{NOTIFICATION_LABEL[item.type] ?? 'Update'}</span>
              <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
            </p>
          </div>
          <button type="button" className="btn btn--sm" onClick={() => onOpen(item)}>Open task</button>
        </li>
      ))}
    </ul>
  );
}
