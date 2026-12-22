import { completionsByDay } from '../../domain/taskView';

/** v2 — the last seven days of finished work as a small ruled column chart. */
export default function CompletionBars({ tasks, now = new Date() }) {
  const days = completionsByDay(tasks, now);
  const max = Math.max(1, ...days.map((day) => day.count));
  const total = days.reduce((sum, day) => sum + day.count, 0);
  return (
    <section className="report__section completions" aria-labelledby="completions-heading">
      <h2 id="completions-heading">Finished this week <span className="group__count">{total}</span></h2>
      <ol className="columns" aria-label="Tasks completed in the last 7 days">
        {days.map((day) => (
          <li key={day.date} className="columns__item" data-testid="completion-day" data-date={day.date}>
            <span className="columns__count">{day.count}</span>
            <span className="columns__track" aria-hidden="true">
              <span className="columns__bar" style={{ height: `${day.count ? Math.max(8, Math.round((day.count / max) * 100)) : 0}%` }} />
            </span>
            <span className="columns__label">
              <span className="sr-only">{day.date}: </span>{day.label}
            </span>
          </li>
        ))}
      </ol>
      {total === 0 && <p className="sheet__hint">No tasks finished in the last 7 days.</p>}
    </section>
  );
}
