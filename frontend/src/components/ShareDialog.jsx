import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { api } from '../api/client';
import { formatDateTime } from '../domain/dates';
import { shareUrl } from '../domain/share';
import Icon from './ui/Icon';
import InlineMessage from './ui/InlineMessage';

const linkStatus = (link) => {
  if (link.revokedAt) return { key: 'revoked', label: 'Revoked' };
  if (!link.active) return { key: 'expired', label: 'Expired' };
  return { key: 'active', label: 'Active' };
};

/**
 * v2 — manager-only share links: create a 7-day read-only link, copy it once, revoke any link.
 * The raw token is only known in the response to creation; the list only ever returns safe metadata.
 */
export default function ShareDialog({ project, onClose, onAnnounce }) {
  const uid = useId();
  const dialogRef = useRef(null);
  const urlRef = useRef(null);
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [created, setCreated] = useState(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const [revokingId, setRevokingId] = useState(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      setLinks(await api.listShares(project.id));
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, [project.id]);

  useEffect(() => { load(); }, [load]);

  const url = created ? shareUrl(created.token, window.location.origin) : '';

  async function createLink() {
    if (creating) return;
    setCreating(true);
    setCreateError('');
    setCopied(false);
    setCopyError('');
    try {
      const link = await api.createShare(project.id);
      setCreated(link);
      setLinks((list) => [link, ...list.filter((item) => item.id !== link.id)]);
      onAnnounce?.(`Share link created for “${project.name}”`);
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function copyLink() {
    setCopyError('');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        urlRef.current?.select();
        document.execCommand?.('copy');
      }
      setCopied(true);
      onAnnounce?.('Share link copied');
    } catch {
      setCopyError('Could not copy automatically. Select the link and copy it instead.');
    }
  }

  async function revoke(link) {
    if (revokingId) return;
    setRevokingId(link.id);
    setActionError('');
    try {
      const updated = await api.revokeShare(link.id);
      setLinks((list) => list.map((item) => (item.id === link.id ? { ...item, ...updated } : item)));
      if (created?.id === link.id) setCreated(null);
      onAnnounce?.(`Share link revoked for “${project.name}”`);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="dialog dialog--share"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${uid}-title`}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === dialogRef.current) onClose(); }}
    >
      <div className="share__head">
        <div>
          <h2 className="dialog__title" id={`${uid}-title`}>Share “{project.name}”</h2>
          <p className="dialog__body share__intro">
            A read-only link lets anyone view this project without signing in. Links stop working after 7 days or when revoked.
          </p>
        </div>
        <button type="button" className="btn btn--quiet btn--icon" onClick={onClose} aria-label="Close share dialog">
          <Icon name="close" />
        </button>
      </div>

      <button type="button" className="btn btn--primary" aria-disabled={creating} onClick={createLink}>
        <Icon name="link" />{creating ? 'Creating…' : 'Create share link'}
      </button>
      <InlineMessage>{createError}</InlineMessage>

      {created && (
        <div className="share__new" role="status" aria-live="polite">
          <p className="share__new-title">New read-only link</p>
          <div className="share__copy-row">
            <label className="sr-only" htmlFor={`${uid}-url`}>Share link</label>
            <input id={`${uid}-url`} ref={urlRef} className="input share__url" readOnly value={url} onFocus={(event) => event.target.select()} />
            <button type="button" className="btn btn--sm" onClick={copyLink}>
              <Icon name={copied ? 'check' : 'copy'} />{copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
          {copyError && <InlineMessage>{copyError}</InlineMessage>}
          <p className="sheet__hint">Copy it now — only a hash is stored, so this full link will not be shown again.</p>
        </div>
      )}

      <section className="share__links" aria-labelledby={`${uid}-links`}>
        <h3 className="sheet__h" id={`${uid}-links`}>Existing links</h3>
        {loading && <p className="sheet__hint" role="status">Loading links…</p>}
        {loadError && <InlineMessage onRetry={load}>{loadError}</InlineMessage>}
        {actionError && <InlineMessage>{actionError}</InlineMessage>}
        {!loading && !loadError && links.length === 0 && <p className="sheet__hint">No share links yet.</p>}
        {links.length > 0 && (
          <ul className="share__list" aria-label="Share links">
            {links.map((link) => {
              const status = linkStatus(link);
              return (
                <li key={link.id} className="share__item" data-testid="share-link">
                  <div>
                    <span className={`badge badge--${status.key === 'active' ? 'done' : status.key === 'expired' ? 'doing' : 'late'}`}>{status.label}</span>
                    <p className="share__meta">
                      {link.revokedAt
                        ? `Revoked ${formatDateTime(link.revokedAt)}`
                        : `Created ${formatDateTime(link.createdAt)} · expires ${formatDateTime(link.expiresAt)}`}
                    </p>
                  </div>
                  {status.key === 'active' && (
                    <button type="button" className="btn btn--sm btn--danger" aria-disabled={revokingId === link.id} onClick={() => revoke(link)}>
                      {revokingId === link.id ? 'Revoking…' : 'Revoke'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </dialog>
  );
}
