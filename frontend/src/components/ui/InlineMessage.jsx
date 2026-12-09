import Icon from './Icon';

/** An error or notice that explains what happened and, where possible, lets the user recover. */
export default function InlineMessage({ children, tone = 'error', onRetry, onDismiss, id }) {
  if (!children) return null;
  return (
    <div className={`msg ${tone === 'notice' ? 'msg--notice' : ''}`} role={tone === 'notice' ? 'status' : 'alert'} id={id}>
      <Icon name="alert" size={16} />
      <span className="msg__text">{children}</span>
      {onRetry && <button type="button" className="btn btn--sm" onClick={onRetry}>Try again</button>}
      {onDismiss && (
        <button type="button" className="btn btn--sm btn--quiet btn--icon" onClick={onDismiss} aria-label="Dismiss message">
          <Icon name="close" size={14} />
        </button>
      )}
    </div>
  );
}
