import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { api } from '../api/client';
import { dueLabel, formatDateTime } from '../domain/dates';
import { RECURRENCE, RECURRENCES, STAGE } from '../domain/stages';
import { blockingTasks } from '../domain/taskView';
import ActivityTimeline from './ActivityTimeline';
import ConfirmDialog from './ui/ConfirmDialog';
import DependencyEditor from './DependencyEditor';
import Icon from './ui/Icon';
import InlineMessage from './ui/InlineMessage';
import Person from './ui/Person';
import PriorityMark from './ui/PriorityMark';
import StageGlyph from './ui/StageGlyph';
import TaskEditForm from './TaskEditForm';

/**
 * Everything about one task, beside the list so the user keeps their place.
 * Only what the API supports is editable: the stage (by the assignee); the details, assignee, repeat setting and
 * deletion (by managers); and comments (by everyone in the project).
 */
export default function TaskSheet({ task, project, user, isManager, busy, tasks = [], onClose, onAdvance, onChanged, onDeleted, onAnnounce, onToast }) {
  const uid = useId();
  const headingRef = useRef(null);
  const stage = STAGE[task.status];
  const due = dueLabel(task);
  const canAdvance = task.assigneeId === user.id && Boolean(stage.next);
  const canReopen = task.status === 'Done' && (isManager || task.assigneeId === user.id);
  const blockerIds = task.blockedBy ?? [];
  const unfinishedBlockers = blockingTasks(task, tasks);

  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(true);
  const [commentsError, setCommentsError] = useState('');
  const [text, setText] = useState('');
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState('');
  const [repeat, setRepeat] = useState(task.recurrence);
  const [actionError, setActionError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [editing, setEditing] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [dependencyTick, setDependencyTick] = useState(0);
  const canEdit = isManager && task.status !== 'Done' && Boolean(project);
  const activityVersion = [task.status, task.assigneeId, task.title, blockerIds.join(','), dependencyTick].join('|');

  // Move focus to the task title when a task opens, so keyboard and screen reader users land on it.
  useEffect(() => { headingRef.current?.focus(); }, [task.id]);
  useEffect(() => { setRepeat(task.recurrence); }, [task.recurrence]);

  const loadComments = useCallback(async () => {
    try {
      setComments(await api.listComments(task.id));
      setCommentsError('');
    } catch (err) {
      setCommentsError(err.message);
    } finally {
      setLoadingComments(false);
    }
  }, [task.id]);
  useEffect(() => { setLoadingComments(true); loadComments(); }, [loadComments]);

  async function postComment(event) {
    event.preventDefault();
    if (posting) return;
    setPosting(true);
    setPostError('');
    try {
      await api.addComment(task.id, text);
      setText('');
      await loadComments();
    } catch (err) {
      setPostError(err.message);
    } finally {
      setPosting(false);
    }
  }

  async function changeRepeat(event) {
    const value = event.target.value;
    const previous = task.recurrence;
    setRepeat(value);
    setActionError('');
    try {
      await api.setRecurrence(task.id, value);
      onAnnounce(`Repeat set to “${RECURRENCE[value].label}”`);
      onChanged();
      onToast?.({
        message: `Repeat set to “${RECURRENCE[value].label}”`,
        undoLabel: 'Undo',
        onUndo: async () => {
          await api.setRecurrence(task.id, previous);
          setRepeat(previous);
          onChanged();
          onAnnounce(`Repeat restored to “${RECURRENCE[previous].label}”`);
        },
      });
    } catch (err) {
      setRepeat(task.recurrence);
      setActionError(err.message);
    }
  }

  function saved(updated) {
    setEditing(false);
    onAnnounce(`Saved changes to “${updated.title}”`);
    onChanged();
    headingRef.current?.focus();
  }

  async function reopenTask() {
    if (reopening) return;
    setReopening(true);
    setActionError('');
    try {
      const updated = await api.reopenTask(task.id);
      onAnnounce(`Reopened “${updated.title}”`);
      onChanged();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setReopening(false);
    }
  }

  function dependenciesSaved(updated, previous) {
    setDependencyTick((n) => n + 1);
    onChanged();
    onAnnounce(`Dependencies updated for “${updated.title}”`);
    onToast?.({
      message: `Dependencies updated for “${updated.title}”`,
      undoLabel: 'Undo',
      onUndo: async () => {
        await api.setDependencies(task.id, previous);
        setDependencyTick((n) => n + 1);
        onChanged();
        onAnnounce(`Dependencies restored for “${updated.title}”`);
      },
    });
  }

  async function confirmDelete() {
    setDeleting(true);
    setDeleteError('');
    try {
      await api.deleteTask(task.id);
      setConfirming(false);
      onDeleted(task);
    } catch (err) {
      setDeleteError(err.message);
      setDeleting(false);
    }
  }

  return (
    <aside className={`sheet sheet--${stage.slug}`} aria-label="Task details">
      <header className="sheet__head">
        <div>
          <p className="sheet__stage"><StageGlyph status={task.status} size={16} /><span>{stage.label}</span></p>
          <h2 className="sheet__title" ref={headingRef} tabIndex={-1}>{task.title}</h2>
        </div>
        <button type="button" className="btn btn--quiet btn--icon" onClick={onClose} aria-label="Close task"><Icon name="close" /></button>
      </header>

      <section className="sheet__section" aria-label="Stage">
        {canAdvance ? (
          <div className="sheet__advance">
            <button type="button" className="btn btn--primary" data-focus="advance" aria-disabled={busy} onClick={() => { if (!busy) onAdvance(task); }}>
              {busy ? 'Moving…' : `${stage.verb} this task`}
            </button>
            <p className="sheet__hint">Moves it to {STAGE[stage.next].label}. Only you can do this.</p>
            {unfinishedBlockers.length > 0 && (
              <p className="sheet__hint sheet__blocked">
                Blocked by unfinished work: {unfinishedBlockers.map((item) => item.title).join(', ')}.
              </p>
            )}
          </div>
        ) : (
          <>
            <p className="sheet__hint">
              {stage.next ? `Only ${task.assigneeName} can move this task.` : 'This task is finished.'}
            </p>
            {canReopen && (
              <div className="sheet__advance">
                <button type="button" className="btn" aria-disabled={reopening} onClick={reopenTask}>
                  {reopening ? 'Reopening…' : 'Reopen task'}
                </button>
                <p className="sheet__hint">Moves it back to In progress.</p>
              </div>
            )}
          </>
        )}
        <InlineMessage>{actionError}</InlineMessage>
      </section>

      <section className="sheet__section" aria-label="Details">
        {editing ? (
          <TaskEditForm task={task} project={project} onSaved={saved} onCancel={() => setEditing(false)} />
        ) : (
          <>
            <dl className="facts">
              <dt>Assignee</dt><dd><Person name={task.assigneeName} /></dd>
              <dt>Due</dt><dd>{due.detail ? `${due.text} · ${due.detail}` : due.text}</dd>
              <dt>Priority</dt><dd><PriorityMark priority={task.priority} /></dd>
              <dt>Blocked by</dt>
              <dd>
                {blockerIds.length === 0 ? <span className="muted">Nothing</span> : (
                  <ul className="facts__list">
                    {blockerIds.map((id) => {
                      const blocker = tasks.find((item) => item.id === id);
                      return (
                        <li key={id}>
                          {blocker ? blocker.title : 'Another task'}
                          {blocker && <span className="muted"> · {blocker.status}</span>}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </dd>
              <dt>Repeat</dt>
              <dd>
                {isManager ? (
                  <>
                    <label className="sr-only" htmlFor={`${uid}-repeat`}>Repeat</label>
                    <select id={`${uid}-repeat`} className="select select--inline" value={repeat} onChange={changeRepeat}>
                      {RECURRENCES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </>
                ) : RECURRENCE[task.recurrence]?.label}
              </dd>
            </dl>
            {task.description ? <p className="sheet__desc">{task.description}</p> : <p className="sheet__hint">No description.</p>}
            {canEdit && (
              <div className="sheet__edit">
                <button type="button" className="btn btn--sm" onClick={() => setEditing(true)}>Edit details</button>
              </div>
            )}
            {isManager && task.status === 'Done' && <p className="sheet__hint">Finished tasks cannot be edited.</p>}
          </>
        )}
      </section>

      <section className="sheet__section" aria-label="Dependencies">
        <h3 className="sheet__h">Dependencies</h3>
        {blockerIds.length > 0 && (
          <p className="sheet__hint">
            {unfinishedBlockers.length
              ? `Blocked by ${unfinishedBlockers.map((item) => item.title).join(', ')}.`
              : 'All blockers are done.'}
          </p>
        )}
        {isManager ? (
          <DependencyEditor task={task} tasks={tasks} onSaved={dependenciesSaved} />
        ) : (
          <p className="sheet__hint">{blockerIds.length === 0 ? 'No blockers set.' : 'Only the project manager can change blockers.'}</p>
        )}
      </section>

      <ActivityTimeline taskId={task.id} version={activityVersion} />

      <section className="sheet__section" aria-labelledby={`${uid}-comments`}>
        <h3 className="sheet__h" id={`${uid}-comments`}>Comments{comments.length ? ` (${comments.length})` : ''}</h3>
        {loadingComments && <p className="sheet__hint" role="status">Loading comments…</p>}
        {commentsError && <InlineMessage onRetry={loadComments}>{commentsError}</InlineMessage>}
        {!loadingComments && !commentsError && comments.length === 0 && <p className="sheet__hint">No comments yet. Start the conversation below.</p>}
        {comments.length > 0 && (
          <ol className="comments" aria-label="Comments">
            {comments.map((comment) => (
              <li key={comment.id}>
                <div className="comment__head">
                  <span className="comment__who">{comment.authorName}</span>
                  <time className="comment__time" dateTime={comment.createdAt}>{formatDateTime(comment.createdAt)}</time>
                </div>
                <p className="comment__text">{comment.text}</p>
              </li>
            ))}
          </ol>
        )}
        <form className="composer" onSubmit={postComment} noValidate>
          <div className="field">
            <label className="field__label" htmlFor={`${uid}-comment`}>Add a comment</label>
            <textarea id={`${uid}-comment`} className="textarea" rows="2" value={text} onChange={(event) => setText(event.target.value)}
              aria-invalid={Boolean(postError)} aria-describedby={postError ? `${uid}-comment-error` : undefined} />
          </div>
          <InlineMessage id={`${uid}-comment-error`}>{postError}</InlineMessage>
          <div><button type="submit" className="btn" aria-disabled={posting}>{posting ? 'Posting…' : 'Post comment'}</button></div>
        </form>
      </section>

      {isManager && (
        <section className="sheet__section" aria-label="Manage task">
          <button type="button" className="btn btn--danger" onClick={() => { setDeleteError(''); setConfirming(true); }}>
            <Icon name="trash" /> Delete task
          </button>
        </section>
      )}

      {confirming && (
        <ConfirmDialog title="Delete this task?" confirmLabel="Delete task" busy={deleting} error={deleteError}
          onConfirm={confirmDelete} onCancel={() => setConfirming(false)}>
          “{task.title}” will be removed for everyone. This cannot be undone.
        </ConfirmDialog>
      )}
    </aside>
  );
}
