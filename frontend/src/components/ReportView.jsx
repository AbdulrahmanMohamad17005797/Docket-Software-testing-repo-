import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import { dueLabel, formatDay } from '../domain/dates';
import { STAGES } from '../domain/stages';
import { stageBreakdown, workloadByPerson } from '../domain/taskView';
import CompletionBars from './ui/CompletionBars';
import Icon from './ui/Icon';
import InlineMessage from './ui/InlineMessage';
import Skeleton from './ui/Skeleton';
import StageGlyph from './ui/StageGlyph';

const RING_COLOURS = { todo: 'var(--todo)', doing: 'var(--doing)', done: 'var(--done)' };

/** Stage split as a single conic-gradient ring; the ledger beside it carries the same numbers accessibly. */
function StageRing({ report }) {
  const { total, stages } = stageBreakdown(report.byStatus);
  let cursor = 0;
  const stops = stages.map((stage) => {
    const start = cursor;
    cursor += total ? (stage.count / total) * 100 : 0;
    return `${RING_COLOURS[stage.slug]} ${start}% ${cursor}%`;
  });
  const label = `Stage split: ${stages.map((stage) => `${stage.count} ${stage.status}`).join(', ')}`;
  return (
    <figure className="ring-figure">
      <div
        className="ring"
        role="img"
        aria-label={label}
        style={{ background: total ? `conic-gradient(${stops.join(', ')})` : 'var(--sunk)' }}
      >
        <span className="ring__hole" aria-hidden="true">
          <strong>{total}</strong>
          <span>{total === 1 ? 'task' : 'tasks'}</span>
        </span>
      </div>
    </figure>
  );
}

/**
 * FR6 as a ledger: stage counts (from the API's report) summed to a total, the overdue list, and workload per person
 * (derived from the same loaded tasks, so it always agrees with the board).
 */
export default function ReportView({ project, tasks, onOpen }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  // Re-read the report when any task's stage changes, not on every background refresh.
  const signature = tasks.map((task) => `${task.id}:${task.status}`).join('|');
  const load = useCallback(async () => {
    try {
      setReport(await api.report(project.id));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, [project.id]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load, signature]);

  if (error && !report) return <InlineMessage onRetry={load}>{error}</InlineMessage>;
  if (!report) return <Skeleton label="Loading report" rows={4} />;

  const people = workloadByPerson(tasks);
  return (
    <div className="report">
      <div className="report__top">
        <StageRing report={report} />
        <table className="ledger">
          <caption>Tasks by stage</caption>
          <thead>
            <tr>
              <th scope="col">Stage</th>
              <th scope="col" className="barcell"><span className="sr-only">Share of all tasks</span></th>
              <th scope="col" className="num">Tasks</th>
            </tr>
          </thead>
          <tbody>
            {STAGES.map((stage) => {
              const count = report.byStatus[stage.status] ?? 0;
              const share = report.total ? Math.round((count / report.total) * 100) : 0;
              return (
                <tr key={stage.status} data-testid={`stage-${stage.slug}`}>
                  <th scope="row"><span className="ledger__stage"><StageGlyph status={stage.status} />{stage.label}</span></th>
                  <td className="barcell"><span className="bar" aria-hidden="true"><span className={`bar__fill bar__fill--${stage.slug}`} style={{ width: `${share}%` }} /></span></td>
                  <td className="num" data-testid={`stage-count-${stage.slug}`}>{count}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td className="barcell" />
              <td className="num" data-testid="stage-total">{report.total}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <CompletionBars tasks={tasks} />

      <section className="report__section" aria-labelledby="overdue-heading">
        <h2 id="overdue-heading">Overdue <span className="group__count" data-testid="overdue-count">{report.overdue.length}</span></h2>
        {report.overdue.length === 0 ? (
          <p className="sheet__hint" style={{ padding: 'var(--s-4) 0' }}>Nothing is late.</p>
        ) : (
          <ul>
            {report.overdue.map((task) => (
              <li key={task.id} className="overdue-row" data-testid="overdue-row">
                <div>
                  <button type="button" className="overdue-row__title" onClick={() => onOpen(task.id)}>{task.title}</button>
                  <p className="overdue-row__meta">{task.assigneeName} · due {formatDay(task.dueDate)} · {task.status}</p>
                </div>
                <span className="overdue-row__late"><Icon name="alert" size={14} />{dueLabel(task).text}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {people.length > 0 && (
        <table className="ledger">
          <caption>Workload by person</caption>
          <thead>
            <tr>
              <th scope="col">Person</th>
              <th scope="col" className="num">To Do</th>
              <th scope="col" className="num">In progress</th>
              <th scope="col" className="num">Done</th>
              <th scope="col" className="num">Late</th>
            </tr>
          </thead>
          <tbody>
            {people.map((person) => (
              <tr key={person.assigneeId}>
                <th scope="row">{person.name}</th>
                <td className="num">{person.todo}</td>
                <td className="num">{person.doing}</td>
                <td className="num">{person.done}</td>
                <td className={`num${person.late ? ' late' : ''}`}>{person.late}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
