const {
  DailyRecurrence, WeeklyRecurrence, RecurrenceStrategy, getRecurrenceStrategy, nextDueDateOnOrAfter,
} = require('../../src/domain/recurrence');

const d = (iso) => new Date(`${iso}T00:00:00Z`);

// Zeyad, Phase 2 — Strategy + recursion.
describe('US5 / FR5 - Strategy pattern for repeat rules', () => {
  test('daily moves one day forward; weekly moves seven days forward', () => {
    expect(new DailyRecurrence().nextDueDate(d('2026-11-05'))).toEqual(d('2026-11-06'));
    expect(new WeeklyRecurrence().nextDueDate(d('2026-11-05'))).toEqual(d('2026-11-12'));
  });

  test('both strategies share the same interface', () => {
    expect(getRecurrenceStrategy('daily')).toBeInstanceOf(RecurrenceStrategy);
    expect(getRecurrenceStrategy('weekly')).toBeInstanceOf(RecurrenceStrategy);
  });

  test('the base class forces every strategy to implement nextDueDate', () => {
    expect(() => new RecurrenceStrategy().nextDueDate(d('2026-11-05'))).toThrow();
  });

  test('an unknown rule fails fast', () => {
    expect(() => getRecurrenceStrategy('monthly')).toThrow('No recurrence strategy');
  });

  test('the input date is not changed (pure)', () => {
    const due = d('2026-11-05');
    new WeeklyRecurrence().nextDueDate(due);
    expect(due).toEqual(d('2026-11-05'));
  });
});

describe('US5 / FR5 - nextDueDateOnOrAfter (recursion)', () => {
  const weekly = getRecurrenceStrategy('weekly');

  test('base case: one step is enough when the job runs on the due date', () => {
    expect(nextDueDateOnOrAfter(weekly, d('2026-11-05'), d('2026-11-05'))).toEqual(d('2026-11-12'));
  });

  test('recursive case: after 16 days offline, the copy gets the first future date', () => {
    // Nov 12 (past) → Nov 19 (past) → Nov 26 (>= Nov 21) stop
    expect(nextDueDateOnOrAfter(weekly, d('2026-11-05'), d('2026-11-21'))).toEqual(d('2026-11-26'));
  });
});

describe('US5 / FR5 - assertValidRecurrence (fail fast)', () => {
  const { assertValidRecurrence } = require('../../src/domain/recurrence');
  test.each(['none', 'daily', 'weekly'])('%s is accepted', (rule) => {
    expect(() => assertValidRecurrence(rule)).not.toThrow();
  });
  test('anything else is 400', () => {
    expect(() => assertValidRecurrence('monthly')).toThrow(expect.objectContaining({ status: 400 }));
  });
});
