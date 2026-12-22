import { dueLabel } from '../domain/dates';
import { RECURRENCE, STAGE } from '../domain/stages';
import { blockingTasks } from '../domain/taskView';
import Icon from './ui/Icon';
import Person from './ui/Person';
import PriorityMark from './ui/PriorityMark';
import StageGlyph from './ui/StageGlyph';

const repeatText = (recurrence) => `Repeats ${recurrence === 'daily' ? 'daily' : 'weekly'}`;

/** One task on the docket. The stage glyph shows where it is; the button (only for its assignee) moves it one step. */
export default function TaskRow({ task, user, tasks = [], selected, busy, onOpen, onAdvance }) {
  const stage = STAGE[task.status];
  const due = dueLabel(task);
  const canAdvance = task.assigneeId === user.id && Boolean(stage.next);
  const blockers = blockingTasks(task, tasks);
  const blockedCount = tasks.length ? blockers.length : (task.blockedBy ?? []).length;
  const isBlocked = blockedCount > 0 && task.status !== 'Done';

  return (
    <li className={`row${selected ? ' row--selected' : ''}${task.status === 'Done' ? ' row--done' : ''}`} data-testid="task-row" data-task-id={task.id}>
      <span className="row__stage"><StageGlyph status={task.status} /></span>
      <button type="button" className="row__main" data-focus="open" aria-current={selected ? 'true' : undefined} onClick={() => onOpen(task.id)}>
        <span className="row__title">{task.title}</span>
        <span className="row__meta">
          <Person name={task.assigneeName} />
          <PriorityMark priority={task.priority} />
          {task.recurrence !== 'none' && (
            <span className="priority"><Icon name="repeat" size={14} /><span>{repeatText(task.recurrence)}</span></span>
          )}
          {isBlocked && (
            <span className="badge badge--blocked" title={blockers.map((item) => item.title).join(', ') || undefined}>
              <Icon name="link" size={12} />Blocked by {blockedCount}
            </span>
          )}
          <span className={`row__stagetext row__stagetext--${stage.slug}`}>{stage.label}</span>
        </span>
      </button>
      <span className={`row__due row__due--${due.tone}`}>
        <span>{due.tone === 'late' && <Icon name="alert" size={14} />}{due.text}</span>
        {due.detail && <small>{due.detail}</small>}
      </span>
      <span className="row__act">
        {canAdvance && (
          <button type="button" className="btn btn--sm" data-focus="advance" aria-disabled={busy}
            aria-label={`${stage.verb} “${task.title}”`} title={`Move to ${STAGE[stage.next].label}`}
            onClick={() => { if (!busy) onAdvance(task); }}>
            {busy ? 'Moving…' : stage.verb}
          </button>
        )}
      </span>
    </li>
  );
}
