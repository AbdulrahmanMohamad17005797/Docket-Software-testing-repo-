import Icon from './Icon';

/**
 * v2 — a single toast with an optional Undo action. Lives above the page in the bottom-left corner;
 * errors use role="alert", everything else role="status" so screen readers hear the outcome.
 */
export default function Toast({ toast, onDismiss }) {
  if (!toast) return null;
  const isError = toast.tone === 'error';
  return (
    <div className={`toast${isError ? ' toast--error' : ''}`} role={isError ? 'alert' : 'status'}>
      <span className="toast__icon" aria-hidden="true">
        <Icon name={isError ? 'alert' : toast.undoLabel ? 'undo' : 'check'} size={18} />
      </span>
      <p className="toast__msg">{toast.message}</p>
      {toast.onUndo && (
        <button
          type="button"
          className="btn btn--sm toast__undo"
          aria-disabled={toast.busy}
          onClick={() => { if (!toast.busy) toast.onUndo(); }}
        >
          <Icon name="undo" size={14} />
          {toast.busy ? 'Undoing…' : (toast.undoLabel ?? 'Undo')}
        </button>
      )}
      <button type="button" className="btn btn--quiet btn--icon btn--sm" aria-label="Dismiss" onClick={onDismiss}>
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}
