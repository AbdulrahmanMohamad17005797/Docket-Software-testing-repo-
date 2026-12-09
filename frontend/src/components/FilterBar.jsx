import { useId, useState } from 'react';
import { PRIORITIES, STAGES } from '../domain/stages';
import Icon from './ui/Icon';

const toggle = (list, value) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

export default function FilterBar({ filters, onChange, user, members, total, shown, activeCount, onClear, searchRef, showGroup }) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const patch = (changes) => onChange({ ...filters, ...changes });
  const isManager = user.role === 'manager';

  return (
    <section className="toolbar" aria-label="Find and filter tasks">
      <div className="toolbar__line">
        <div className="search">
          <Icon name="search" className="search__icon" />
          <label className="sr-only" htmlFor={`${uid}-search`}>Search tasks</label>
          <input id={`${uid}-search`} ref={searchRef} type="search" className="input" placeholder="Search title, description or person"
            value={filters.query} onChange={(event) => patch({ query: event.target.value })} />
          {!filters.query && <kbd className="search__key" aria-hidden="true">/</kbd>}
        </div>
        <button type="button" className="btn toolbar__toggle" aria-expanded={open} aria-controls={`${uid}-panel`} onClick={() => setOpen((v) => !v)}>
          <Icon name="filter" /> Filters{activeCount > 0 ? ` (${activeCount})` : ''}
        </button>
      </div>

      <div className="toolbar__panel" id={`${uid}-panel`} data-open={open}>
        {isManager ? (
          <div className="toolbar__group">
            <label className="toolbar__label" htmlFor={`${uid}-person`}>Person</label>
            <select id={`${uid}-person`} className="select select--inline" value={filters.assigneeId} onChange={(event) => patch({ assigneeId: event.target.value })}>
              <option value="">Everyone</option>
              {members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
            </select>
          </div>
        ) : (
          <fieldset className="toolbar__group">
            <legend className="toolbar__label">Show</legend>
            <div className="seg">
              {[['mine', 'Mine'], ['everyone', 'Everyone']].map(([value, label]) => (
                <label key={value} className="seg__opt">
                  <input type="radio" name={`${uid}-scope`} value={value} checked={filters.scope === value} onChange={() => patch({ scope: value })} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div className="toolbar__group" role="group" aria-label="Stage">
          <span className="toolbar__label" aria-hidden="true">Stage</span>
          {STAGES.map((stage) => (
            <button key={stage.status} type="button" className="chip" aria-pressed={filters.statuses.includes(stage.status)}
              onClick={() => patch({ statuses: toggle(filters.statuses, stage.status) })}>{stage.label}</button>
          ))}
        </div>

        <div className="toolbar__group" role="group" aria-label="Priority">
          <span className="toolbar__label" aria-hidden="true">Priority</span>
          {PRIORITIES.map((priority) => (
            <button key={priority.value} type="button" className="chip" aria-pressed={filters.priorities.includes(priority.value)}
              onClick={() => patch({ priorities: toggle(filters.priorities, priority.value) })}>{priority.label}</button>
          ))}
        </div>

        {showGroup && (
          <div className="toolbar__group">
            <label className="toolbar__label" htmlFor={`${uid}-group`}>Group by</label>
            <select id={`${uid}-group`} className="select select--inline" value={filters.groupBy} onChange={(event) => patch({ groupBy: event.target.value })}>
              <option value="due">Due date</option>
              <option value="stage">Stage</option>
              <option value="person">Person</option>
            </select>
          </div>
        )}
      </div>

      <p className="toolbar__status" role="status">
        {activeCount > 0 && (
          <>
            <span>Showing <strong>{shown}</strong> of {total} {total === 1 ? 'task' : 'tasks'}</span>
            <button type="button" className="btn btn--quiet btn--sm" onClick={onClear}>Clear filters</button>
          </>
        )}
      </p>
    </section>
  );
}
