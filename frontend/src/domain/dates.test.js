import { describe, expect, test } from 'vitest';
import { dueLabel, formatDay, isOverdue, todayInputValue } from './dates';

const NOW = new Date('2026-11-05T10:00:00Z');
const task = (dueDate, status = 'To Do') => ({ dueDate, status });

describe('US6 / FR6 - overdue rule (must match the backend)', () => {
  test('a task due today is not overdue yet (boundary)', () => expect(isOverdue(task('2026-11-05T00:00:00.000Z'), NOW)).toBe(false));
  test('a task due yesterday and not Done is overdue (boundary)', () => expect(isOverdue(task('2026-11-04T00:00:00.000Z'), NOW)).toBe(true));
  test('a task due tomorrow is not overdue', () => expect(isOverdue(task('2026-11-06T00:00:00.000Z'), NOW)).toBe(false));
  test('a Done task is never overdue', () => expect(isOverdue(task('2020-01-01T00:00:00.000Z', 'Done'), NOW)).toBe(false));
});

describe('due label: the text carries the meaning, colour is only a hint', () => {
  test.each([
    ['2026-11-04T00:00:00.000Z', '1 day late', 'late'],
    ['2026-11-01T00:00:00.000Z', '4 days late', 'late'],
    ['2026-11-05T00:00:00.000Z', 'Today', 'today'],
    ['2026-11-06T00:00:00.000Z', 'Tomorrow', 'soon'],
  ])('%s -> %s', (due, text, tone) => {
    expect(dueLabel(task(due), NOW)).toMatchObject({ text, tone });
  });

  test('a date later this week shows the weekday and day', () => {
    expect(dueLabel(task('2026-11-09T00:00:00.000Z'), NOW)).toMatchObject({ text: 'Mon 9 Nov', tone: 'soon' });
  });

  test('a date far away is marked "later"', () => {
    expect(dueLabel(task('2026-12-20T00:00:00.000Z'), NOW).tone).toBe('later');
  });

  test('a finished task just shows its date, never "late"', () => {
    expect(dueLabel(task('2020-01-01T00:00:00.000Z', 'Done'), NOW)).toMatchObject({ text: '1 Jan 2020', tone: 'done' });
  });

  test('the year is shown only when it differs from this year', () => {
    expect(formatDay('2027-03-02T00:00:00.000Z', NOW)).toBe('2 Mar 2027');
    expect(formatDay('2026-03-02T00:00:00.000Z', NOW)).toBe('Mon 2 Mar');
  });
});

describe('date input default', () => {
  test('uses the user\'s own time zone', () => {
    const lateEveningUtc = new Date('2026-11-05T22:30:00Z');
    lateEveningUtc.getTimezoneOffset = () => -120; // UTC+2: already 00:30 on the 6th
    expect(todayInputValue(lateEveningUtc)).toBe('2026-11-06');
  });
});
