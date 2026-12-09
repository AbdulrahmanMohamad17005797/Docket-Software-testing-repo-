import { useEffect, useId, useRef, useState } from 'react';
import { api } from '../api/client';
import { fieldForError } from '../domain/errors';
import { PRIORITIES } from '../domain/stages';
import InlineMessage from './ui/InlineMessage';

const EDITABLE = ['title', 'description', 'assigneeId', 'dueDate', 'priority'];

/** The task's editable values in the shape the form inputs use (date inputs want YYYY-MM-DD). */
const toForm = (task) => ({
  title: task.title,
  description: task.description ?? '',
  assigneeId: task.assigneeId,
  dueDate: String(task.dueDate).slice(0, 10),
  priority: task.priority,
});

/** Only the fields the manager actually changed, so an untouched (even overdue) due date is never re-checked. */
export const changedFields = (before, after) =>
  Object.fromEntries(EDITABLE.filter((field) => after[field] !== before[field]).map((field) => [field, after[field]]));

/** US7 / FR7 — the manager edits a task's details or reassigns it. The backend owns every rule. */
export default function TaskEditForm({ task, project, onSaved, onCancel }) {
  const uid = useId();
  const ids = { title: `${uid}-title`, description: `${uid}-desc`, assigneeId: `${uid}-assignee`, dueDate: `${uid}-due`, error: `${uid}-error` };
  const original = useRef(toForm(task)).current;
  const [form, setForm] = useState(original);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null); // { message, field }

  useEffect(() => { document.getElementById(ids.title)?.focus(); }, [ids.title]);
  useEffect(() => { if (error?.field) document.getElementById(ids[error.field])?.focus(); }, [error]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
  const invalid = (field) => error?.field === field;
  const describe = (field) => (invalid(field) ? ids.error : undefined);

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const changes = changedFields(original, form);
    if (Object.keys(changes).length === 0) {
      onCancel();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onSaved(await api.updateTask(task.id, changes));
    } catch (err) {
      setError({ message: err.message, field: fieldForError(err.message) });
      setBusy(false);
    }
  }

  return (
    <form className="editform" onSubmit={save} noValidate aria-label="Edit task">
      <div className="field">
        <label className="field__label" htmlFor={ids.title}>Title</label>
        <input id={ids.title} className="input" value={form.title} onChange={set('title')} autoComplete="off"
          aria-invalid={invalid('title')} aria-describedby={describe('title')} />
      </div>
      <div className="field">
        <label className="field__label" htmlFor={ids.description}>Description</label>
        <textarea id={ids.description} className="textarea" rows="3" value={form.description} onChange={set('description')} />
      </div>
      <div className="editform__row">
        <div className="field">
          <label className="field__label" htmlFor={ids.assigneeId}>Assignee</label>
          <select id={ids.assigneeId} className="select" value={form.assigneeId} onChange={set('assigneeId')}
            aria-invalid={invalid('assigneeId')} aria-describedby={describe('assigneeId')}>
            {project.members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor={ids.dueDate}>Due date</label>
          <input id={ids.dueDate} type="date" className="input" value={form.dueDate} onChange={set('dueDate')}
            aria-invalid={invalid('dueDate')} aria-describedby={describe('dueDate')} />
        </div>
      </div>
      <fieldset className="priority-input">
        <legend className="field__label">Priority</legend>
        <div className="seg">
          {PRIORITIES.map((priority) => (
            <label key={priority.value} className="seg__opt">
              <input type="radio" name={`${uid}-priority`} value={priority.value} checked={form.priority === priority.value} onChange={set('priority')} />
              <span>{priority.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <InlineMessage id={ids.error}>{error?.message}</InlineMessage>
      <div className="editform__actions">
        <button type="submit" className="btn btn--primary" aria-disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        <button type="button" className="btn btn--quiet" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
