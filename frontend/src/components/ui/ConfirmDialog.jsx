import { useEffect, useId, useRef } from 'react';
import InlineMessage from './InlineMessage';

/**
 * A modal confirmation built on the native <dialog>: focus is trapped inside, Escape cancels,
 * and focus returns to the control that opened it. The safe choice (Cancel) is focused first.
 */
export default function ConfirmDialog({ title, children, confirmLabel, busy = false, error = '', onConfirm, onCancel }) {
  const ref = useRef(null);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref} className="dialog" role="alertdialog" aria-labelledby={titleId} aria-describedby={bodyId}
      onCancel={(event) => { event.preventDefault(); if (!busy) onCancel(); }}
      onClick={(event) => { if (event.target === ref.current && !busy) onCancel(); }}
    >
      <h2 className="dialog__title" id={titleId}>{title}</h2>
      <p className="dialog__body" id={bodyId}>{children}</p>
      <InlineMessage>{error}</InlineMessage>
      <div className="dialog__actions">
        <button type="button" className="btn" onClick={onCancel} disabled={busy} autoFocus>Cancel</button>
        <button type="button" className="btn btn--danger-solid" onClick={onConfirm} disabled={busy}>
          {busy ? 'Deleting…' : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
