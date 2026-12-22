import Icon from './ui/Icon';
import EmptyState from './ui/EmptyState';
import InlineMessage from './ui/InlineMessage';
import Skeleton from './ui/Skeleton';
import TaskRow from './TaskRow';

/** The default view: tasks grouped by urgency, so "what is late and what is next" is answered before anything else. */
export default function Docket({
  groups, tasks = [], loading, error, onRetry, totalCount, shownCount, user, isManager,
  selectedId, busyId, doneOpen, onToggleDone, onOpen, onAdvance, onClearFilters, onAddFirst,
}) {
  if (error && totalCount === 0) return <InlineMessage onRetry={onRetry}>{error}</InlineMessage>;
  if (loading && totalCount === 0) return <Skeleton label="Loading tasks" />;

  if (totalCount === 0) {
    return (
      <EmptyState
        title="Nothing on the docket yet"
        action={isManager && <button type="button" className="btn btn--primary" onClick={onAddFirst}>Add the first task</button>}
      >
        {isManager
          ? 'Add a task and assign it to a member of this project. They are notified the moment it is assigned.'
          : 'When a manager assigns you a task it appears here, and you are notified.'}
      </EmptyState>
    );
  }

  if (shownCount === 0) {
    return (
      <EmptyState title="No tasks match these filters" action={<button type="button" className="btn" onClick={onClearFilters}>Clear filters</button>}>
        Try a different search, or clear the filters to see everything.
      </EmptyState>
    );
  }

  return (
    <div>
      {groups.map((group) => {
        const collapsible = group.key === 'done' && groups.length > 1;
        const open = !collapsible || doneOpen;
        const headingId = `group-${group.key}`;
        return (
          <section key={group.key} className="group" aria-labelledby={headingId}>
            <h2 id={headingId} className={`group__head${group.key === 'overdue' ? ' group__head--late' : ''}`}>
              {collapsible ? (
                <button type="button" className="group__toggle" aria-expanded={open} onClick={onToggleDone}>
                  <Icon name="chevron" />
                  <span className="group__title">{group.label}</span>
                  <span className="group__count">{group.tasks.length}</span>
                </button>
              ) : (
                <>
                  <span className="group__title">{group.label}</span>
                  <span className="group__count">{group.tasks.length}</span>
                </>
              )}
            </h2>
            {open && (
              <ul className="rows">
                {group.tasks.map((task) => (
                  <TaskRow key={task.id} task={task} tasks={tasks} user={user} selected={task.id === selectedId} busy={busyId === task.id} onOpen={onOpen} onAdvance={onAdvance} />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
