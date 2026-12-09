import { useId, useState } from 'react';
import { api } from '../api/client';
import { fieldForError } from '../domain/errors';
import { todayInputValue } from '../domain/dates';
import { PRIORITIES, RECURRENCES } from '../domain/stages';
import InlineMessage from './ui/InlineMessage';

const blank = () => ({ title: '', assigneeId: '', dueDate: todayInputValue(), priority: 'medium', description: '', recurrence: 'none' });

/** Managers add a task in one line: title, who, when. Everything else is optional and one click away. */
export default function QuickAdd({ project, titleRef, onCreated }) {
  const uid = useId();
  const ids = { title: `${uid}-title`, assigneeId: `${uid}-assignee`, dueDate: `${uid}-due`, recurrence: `${uid}-repeat`, more: `${uid}-more`, error: `${uid}-error` };
  const [form, setForm] = useState(blank);
  const [moreOpen, setMoreOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null); // { message, field }
  const [added, setAdded] = useState('');

  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
  const invalid = (field) => error?.field === field;
  const describe = (field) => (invalid(field) ? ids.error : undefined);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setAdded('');
    try {
      const task = await api.createTask({ ...form, projectId: project.id });
      setForm((current) => ({ ...blank(), assigneeId: current.assigneeId, dueDate: current.dueDate, priority: current.priority }));
      setAdded(`Added “${task.title}” for ${task.assigneeName}.`);
      onCreated(task);
      titleRef?.current?.focus();
    } catch (err) {
      const field = fieldForError(err.message);
      setError({ message: err.message, field });
      if (field === 'recurrence') setMoreOpen(true);
      requestAnimationFrame(() => document.getElementById(ids[field])?.focus());
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="quickadd" onSubmit={submit} noValidate aria-label="Add a task">
      <div className="quickadd__line">
        <div className="field">
          <label className="field__label" htmlFor={ids.title}>Task title</label>
          <input id={ids.title} ref={titleRef} className="input" value={form.title} onChange={set('title')} autoComplete="off"
            placeholder="What needs doing?" aria-invalid={invalid('title')} aria-describedby={describe('title')} />
        </div>
        <div className="field">
          <label className="field__label" htmlFor={ids.assigneeId}>Assign to</label>
          <select id={ids.assigneeId} className="select" value={form.assigneeId} onChange={set('assigneeId')}
            aria-invalid={invalid('assigneeId')} aria-describedby={describe('assigneeId')}>
            <option value="">Choose a member</option>
            {project.members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor={ids.dueDate}>Due</label>
          <input id={ids.dueDate} type="date" className="input" value={form.dueDate} onChange={set('dueDate')}
            aria-invalid={invalid('dueDate')} aria-describedby={describe('dueDate')} />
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
        <button type="submit" className="btn btn--primary" aria-disabled={busy}>{busy ? 'Adding…' : 'Add task'}</button>
      </div>

      {moreOpen && (
        <div className="quickadd__more" id={ids.more}>
          <div className="field">
            <label className="field__label" htmlFor={`${uid}-desc`}>Description</label>
            <textarea id={`${uid}-desc`} className="textarea" rows="3" value={form.description} onChange={set('description')} />
          </div>
          <div className="field">
            <label className="field__label" htmlFor={ids.recurrence}>Repeat</label>
            <select id={ids.recurrence} className="select" value={form.recurrence} onChange={set('recurrence')}
              aria-invalid={invalid('recurrence')} aria-describedby={describe('recurrence')}>
              {RECURRENCES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </div>
        </div>
      )}

      <div className="quickadd__foot">
        <button type="button" className="btn btn--quiet btn--sm" aria-expanded={moreOpen} aria-controls={ids.more} onClick={() => setMoreOpen((open) => !open)}>
          {moreOpen ? 'Fewer options' : 'Description and repeat'}
        </button>
        {added && <p className="quickadd__ok" role="status">{added}</p>}
      </div>
      <InlineMessage id={ids.error}>{error?.message}</InlineMessage>
    </form>
  );
}
