export const DAY_MS = 86_400_000;
const MS_PER_MINUTE = 60_000;

// Due dates are stored as UTC midnight, so they are always read in UTC (no "previous day" surprises).
const DAY_FORMAT = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const DAY_YEAR_FORMAT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const TIME_FORMAT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export const startOfDayUTC = (date) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

/** Whole days from today to the due day: negative = late, 0 = today. */
export const daysUntilDue = (task, now = new Date()) =>
  Math.round((startOfDayUTC(new Date(task.dueDate)) - startOfDayUTC(now)) / DAY_MS);

// Same rule as the backend (FR6): overdue = not Done and the due DAY is before today.
export const isOverdue = (task, now = new Date()) => task.status !== 'Done' && daysUntilDue(task, now) < 0;

export function formatDay(value, now = new Date()) {
  const date = new Date(value);
  const sameYear = date.getUTCFullYear() === now.getUTCFullYear();
  return (sameYear ? DAY_FORMAT : DAY_YEAR_FORMAT).format(date).replace(',', '');
}

export const formatDateTime = (value) => TIME_FORMAT.format(new Date(value));

/**
 * What to print in the "due" column. `tone` drives the styling; the text always carries the meaning,
 * so lateness is never conveyed by colour alone.
 */
export function dueLabel(task, now = new Date()) {
  const day = formatDay(task.dueDate, now);
  if (task.status === 'Done') return { text: day, tone: 'done' };

  const days = daysUntilDue(task, now);
  if (days < 0) return { text: days === -1 ? '1 day late' : `${-days} days late`, detail: day, tone: 'late' };
  if (days === 0) return { text: 'Today', detail: day, tone: 'today' };
  if (days === 1) return { text: 'Tomorrow', detail: day, tone: 'soon' };
  return { text: day, tone: days <= 7 ? 'soon' : 'later' };
}

// Today in the user's own time zone as YYYY-MM-DD (the format <input type="date"> uses).
export const todayInputValue = (now = new Date()) =>
  new Date(now.getTime() - now.getTimezoneOffset() * MS_PER_MINUTE).toISOString().slice(0, 10);
