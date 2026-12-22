import { useEffect, useId, useState } from 'react';
import { api } from '../api/client';
import InlineMessage from './ui/InlineMessage';

/**
 * v2 — managers choose which other tasks in the project must finish first.
 * The server owns validation (cycles, cross-project ids); errors are shown verbatim.
 */
export default function DependencyEditor({ task, tasks, onSaved }) {
  const uid = useId();
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState(task.blockedBy ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const candidates = tasks.filter((item) => item.id !== task.id);
  const dependencyKey = (task.blockedBy ?? []).join(',');

  useEffect(() => {
    setSelected(task.blockedBy ?? []);
  }, [task.id, dependencyKey]);

  const toggle = (id) => setSelected((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]));

  function open() {
    setSelected(task.blockedBy ?? []);
    setError('');
    setEditing(true);
  }

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    const previous = task.blockedBy ?? [];
    try {
      const updated = await api.setDependencies(task.id, selected);
      setEditing(false);
      onSaved(updated, previous);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!editing) {
    return (
      <div className="deps-editor">
        <button type="button" className="btn btn--sm" onClick={open}>Edit dependencies</button>
      </div>
    );
  }

  return (
    <form className="deps-editor" onSubmit={save} aria-label="Edit dependencies">
      <fieldset className="deps-editor__list">
        <legend className="field__label">Blocked by</legend>
        {candidates.length === 0 && <p className="sheet__hint">There are no other tasks in this project yet.</p>}
        {candidates.map((item) => (
          <label key={item.id} className="check" htmlFor={`${uid}-${item.id}`}>
            <input id={`${uid}-${item.id}`} type="checkbox" checked={selected.includes(item.id)} onChange={() => toggle(item.id)} />
            <span>
              {item.title}
              <span className={`check__status check__status--${item.status === 'Done' ? 'done' : item.status === 'In Progress' ? 'doing' : 'todo'}`}>
                {item.status}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      <InlineMessage>{error}</InlineMessage>
      <div className="editform__actions">
        <button type="submit" className="btn btn--primary btn--sm" aria-disabled={busy}>{busy ? 'Saving…' : 'Save dependencies'}</button>
        <button type="button" className="btn btn--sm" onClick={() => { setEditing(false); setError(''); }}>Cancel</button>
      </div>
    </form>
  );
}
