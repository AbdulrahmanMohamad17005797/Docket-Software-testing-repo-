import { dueLabel } from '../domain/dates';
import { STAGE, STAGES } from '../domain/stages';
import { blockingTasks, byUrgency } from '../domain/taskView';
import EmptyState from './ui/EmptyState';
import Icon from './ui/Icon';
import InlineMessage from './ui/InlineMessage';
import Person from './ui/Person';
import PriorityMark from './ui/PriorityMark';
import Skeleton from './ui/Skeleton';
import StageGlyph from './ui/StageGlyph';

const EMPTY_LANE = { 'To Do': 'Nothing waiting to start.', 'In Progress': 'Nothing in progress.', Done: 'Nothing finished yet.' };

function BoardCard({ task, tasks, user, selected, busy, onOpen, onAdvance }) {
  const stage = STAGE[task.status];
  const due = dueLabel(task);
  const canAdvance = task.assigneeId === user.id && Boolean(stage.next);
  const blockers = blockingTasks(task, tasks);
  const blockedCount = tasks.length ? blockers.length : (task.blockedBy ?? []).length;
  return (
    <li className={`card${selected ? ' card--selected' : ''}`} data-testid="task-row" data-task-id={task.id}>
      <button type="button" className="card__title" data-focus="open" onClick={() => onOpen(task.id)}>{task.title}</button>
      <div className="row__meta">
        <Person name={task.assigneeName} />
        <PriorityMark priority={task.priority} />
        {blockedCount > 0 && task.status !== 'Done' && (
          <span className="badge badge--blocked" title={blockers.map((item) => item.title).join(', ') || undefined}>
            <Icon name="link" size={12} />Blocked by {blockedCount}
          </span>
        )}
      </div>
      <div className="card__foot">
        <span className={`row__due row__due--${due.tone}`}><span>{due.tone === 'late' && <Icon name="alert" size={14} />}{due.text}</span></span>
        {canAdvance && (
          <button type="button" className="btn btn--sm" data-focus="advance" aria-disabled={busy} aria-label={`${stage.verb} “${task.title}”`}
            onClick={() => { if (!busy) onAdvance(task); }}>{busy ? 'Moving…' : stage.verb}</button>
        )}
      </div>
    </li>
  );
}

/** The same tasks as three lanes, one per stage. Cards only move forward, one step, by their assignee. */
export default function BoardView({ tasks, loading, error, onRetry, totalCount, user, selectedId, busyId, onOpen, onAdvance }) {
  if (error && totalCount === 0) return <InlineMessage onRetry={onRetry}>{error}</InlineMessage>;
  if (loading && totalCount === 0) return <Skeleton label="Loading board" rows={4} />;
  if (totalCount === 0) return <EmptyState title="The board is empty">Tasks appear in their stage as soon as they are added.</EmptyState>;

  return (
    <div className="board" role="group" aria-label="Board lanes" tabIndex={0}>
      {STAGES.map((stage) => {
        const lane = tasks.filter((task) => task.status === stage.status).sort(byUrgency);
        return (
          <section key={stage.status} className="lane" aria-label={stage.label}>
            <div className="lane__head">
              <StageGlyph status={stage.status} />
              <h2 className="lane__title">{stage.label}</h2>
              <span className="lane__count">{lane.length}</span>
            </div>
            {lane.length === 0 && <p className="lane__empty">{EMPTY_LANE[stage.status]}</p>}
            <ul>
              {lane.map((task) => (
                <BoardCard key={task.id} task={task} tasks={tasks} user={user} selected={task.id === selectedId} busy={busyId === task.id} onOpen={onOpen} onAdvance={onAdvance} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
