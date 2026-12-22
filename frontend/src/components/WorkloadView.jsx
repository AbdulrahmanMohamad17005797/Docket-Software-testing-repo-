import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import EmptyState from './ui/EmptyState';
import InlineMessage from './ui/InlineMessage';
import Skeleton from './ui/Skeleton';
import StackedBar from './ui/StackedBar';

/**
 * v2 — team workload from GET /api/projects/:id/workload (manager only).
 * A ledger, not dashboard cards: one row per member with stage counts and a proportional stage bar.
 */
export default function WorkloadView({ project, tasks = [] }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const signature = tasks.map((task) => `${task.id}:${task.status}:${task.assigneeId}:${task.dueDate}:${task.completedAt ?? ''}`).join('|');
  const load = useCallback(async () => {
    try {
      setData(await api.workload(project.id));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, [project.id]);
  // Reload quietly when the project's tasks change (like the report).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load, signature]);

  if (error && !data) return <InlineMessage onRetry={load}>{error}</InlineMessage>;
  if (!data) return <Skeleton label="Loading workload" rows={4} />;

  const members = data.members ?? [];
  const totals = data.totals ?? { open: 0, late: 0, done: 0, dueSoon: 0 };
  const busiest = members.find((member) => member.open > 0);
  const sum = (field) => members.reduce((total, member) => total + (member[field] ?? 0), 0);

  return (
    <div className="workload">
      <section className="report__section" aria-labelledby="workload-heading">
        <h2 id="workload-heading">Team load</h2>
        <p className="workload__lede">
          {busiest
            ? <>Heaviest load: <strong>{busiest.name}</strong> with {busiest.open} open {busiest.open === 1 ? 'task' : 'tasks'}{busiest.late ? `, ${busiest.late} late` : ''}.</>
            : 'Nothing open right now.'}
        </p>
        <dl className="workload__summary">
          <div><dt>Open</dt><dd>{totals.open}</dd></div>
          <div><dt>Late</dt><dd className={totals.late ? 'late' : undefined}>{totals.late}</dd></div>
          <div><dt>Due soon</dt><dd>{totals.dueSoon}</dd></div>
          <div><dt>Done</dt><dd>{totals.done}</dd></div>
        </dl>
      </section>

      {members.length === 0 ? (
        <EmptyState title="No one to show yet">Add members to this project to see who is carrying what.</EmptyState>
      ) : (
        <div className="table-scroll">
          <table className="ledger workload__table">
            <caption>Open work by person</caption>
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col" className="barcell"><span className="sr-only">Share of their tasks by stage</span></th>
                <th scope="col" className="num">Open</th>
                <th scope="col" className="num">To Do</th>
                <th scope="col" className="num">In progress</th>
                <th scope="col" className="num">Done</th>
                <th scope="col" className="num">Late</th>
                <th scope="col" className="num">Due soon</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.assigneeId} data-testid="workload-row">
                  <th scope="row">{member.name}</th>
                  <td className="barcell">
                    <StackedBar
                      todo={member.todo} doing={member.doing} done={member.done}
                      label={`${member.name}: ${member.todo} to do, ${member.doing} in progress, ${member.done} done`}
                    />
                  </td>
                  <td className="num" data-testid={`workload-open-${member.assigneeId}`}>{member.open}</td>
                  <td className="num">{member.todo}</td>
                  <td className="num">{member.doing}</td>
                  <td className="num">{member.done}</td>
                  <td className={`num${member.late ? ' late' : ''}`}>{member.late}</td>
                  <td className="num">{member.dueSoon}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                <td className="barcell" />
                <td className="num">{totals.open}</td>
                <td className="num">{sum('todo')}</td>
                <td className="num">{sum('doing')}</td>
                <td className="num">{totals.done}</td>
                <td className="num">{totals.late}</td>
                <td className="num">{totals.dueSoon}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
