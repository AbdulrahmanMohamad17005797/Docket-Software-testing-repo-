import { projectPulse } from '../domain/taskView';

/**
 * The Project Pulse: one vertical beat per task, ordered from pressure to resolution.
 * Height and colour follow the stage (overdue rises above everything); a hollow beat is blocked.
 * An honest, deterministic strip — the numbers beside it are also in the text and accessible label.
 */
export default function ProjectPulse({ tasks = [], now }) {
  const pulse = projectPulse(tasks, now);
  if (!pulse.total) return null;
  const label = `Project pulse: ${pulse.open} open, ${pulse.late} late, ${pulse.blocked} blocked, ${pulse.done} done.`;
  return (
    <figure className="pulse">
      <div className="pulse__strip" role="img" aria-label={label} style={{ '--count': pulse.beats.length }}>
        {pulse.beats.map((beat) => (
          <span
            key={beat.id}
            className={`pulse__beat pulse__beat--${beat.tone}${beat.blocked ? ' pulse__beat--blocked' : ''}`}
          />
        ))}
      </div>
      <figcaption className="pulse__caption">
        <span className="pulse__label">Pulse</span>
        {pulse.blocked > 0 && <span className="pulse__blocked">{pulse.blocked} blocked</span>}
      </figcaption>
    </figure>
  );
}
