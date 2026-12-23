import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import { dueLabel, formatDateTime } from '../domain/dates';
import { STAGES } from '../domain/stages';
import BrandMark from '../components/ui/BrandMark';
import Icon from '../components/ui/Icon';
import InlineMessage from '../components/ui/InlineMessage';
import Person from '../components/ui/Person';
import PriorityMark from '../components/ui/PriorityMark';
import StageGlyph from '../components/ui/StageGlyph';
import ProjectPulse from '../components/ProjectPulse';

/**
 * v2 — the public read-only page behind /s/:token. No login, no controls: just the project's
 * shared state and when the link expires. Unknown/revoked/expired links get one friendly message.
 */
export default function SharedProjectPage({ token }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.sharedProject(token));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  if (loading && !data) {
    return (
      <main className="shared shared--center">
        <BrandMark />
        <p className="shared__status" role="status">Loading shared project…</p>
      </main>
    );
  }

  if (error && !data) {
    const notFound = error.status === 404;
    return (
      <main className="shared shared--center">
        <BrandMark />
        <section className="shared__card" aria-labelledby="shared-error-title">
          <h1 className="shared__error-title" id="shared-error-title">
            {notFound ? 'This share link is not available' : 'The shared project could not be loaded'}
          </h1>
          <p className="shared__lede">
            {notFound
              ? 'It may have expired, been revoked by the project manager, or never existed.'
              : error.message}
          </p>
          {!notFound && <InlineMessage onRetry={load}>{error.message}</InlineMessage>}
        </section>
      </main>
    );
  }

  const { project, tasks, expiresAt } = data;
  const open = tasks.filter((task) => task.status !== 'Done').length;
  const done = tasks.filter((task) => task.status === 'Done').length;

  return (
    <main className="shared">
      <header className="shared__masthead">
        <BrandMark />
        <span className="badge"><Icon name="link" size={12} />Read-only share</span>
      </header>

      <div className="shared__body">
        <div className="shared__head">
          <div>
            <p className="eyebrow">Shared project</p>
            <h1 className="shared__title">{project.name}</h1>
            <p className="shared__members">
              {project.members.map((member) => member.name).join(' · ') || 'No members listed'}
            </p>
          </div>
          <div className="shared__signals">
            <ProjectPulse tasks={tasks} />
            <p className="summary shared__summary">
              <span><strong>{open}</strong> open</span>
              <span><strong>{done}</strong> done</span>
              <span><strong>{project.members.length}</strong> {project.members.length === 1 ? 'member' : 'members'}</span>
            </p>
          </div>
        </div>

        {tasks.length === 0 ? (
          <p className="shared__empty">There are no tasks in this project yet.</p>
        ) : (
          <div className="shared__stages">
            {STAGES.map((stage) => {
              const lane = tasks.filter((task) => task.status === stage.status);
              if (!lane.length) return null;
              return (
                <section key={stage.status} className="shared__stage" aria-labelledby={`shared-${stage.slug}`}>
                  <h2 className="group__head" id={`shared-${stage.slug}`}>
                    <StageGlyph status={stage.status} />
                    <span className="group__title">{stage.label}</span>
                    <span className="group__count">{lane.length}</span>
                  </h2>
                  <ul>
                    {lane.map((task) => {
                      const due = dueLabel(task);
                      return (
                        <li key={task.id} className={`shared__task${task.status === 'Done' ? ' shared__task--done' : ''}`} data-testid="shared-task">
                          <div className="shared__task-main">
                            <h3 className="shared__task-title">{task.title}</h3>
                            {task.description && <p className="shared__task-desc">{task.description}</p>}
                          </div>
                          <div className="shared__task-meta">
                            {task.assigneeName && <Person name={task.assigneeName} />}
                            <PriorityMark priority={task.priority} />
                            <span className={`row__due row__due--${due.tone}`}>
                              {due.tone === 'late' && <Icon name="alert" size={14} />}
                              {due.text}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        )}

        <footer className="shared__foot">
          <p>This is a read-only view. Changes are made in Docket by the project team.</p>
          <p>Link expires {formatDateTime(expiresAt)}.</p>
        </footer>
      </div>
    </main>
  );
}
