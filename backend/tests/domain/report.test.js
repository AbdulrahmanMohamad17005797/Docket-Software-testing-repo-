const { buildReport, countByStatus, listOverdue, isOverdueAt, hasStatus } = require('../../src/domain/report');

const now = new Date('2026-11-05T08:00:00Z'); // 10:00 in Cairo
const tasks = Object.freeze([
  Object.freeze({ title: 'A', status: 'To Do', dueDate: new Date('2026-11-03') }),
  Object.freeze({ title: 'B', status: 'In Progress', dueDate: new Date('2026-11-01') }),
  Object.freeze({ title: 'C', status: 'Done', dueDate: new Date('2026-10-01') }),
  Object.freeze({ title: 'D', status: 'To Do', dueDate: new Date('2026-11-05') }),
]);

// Omar, Phase 2 — FR6 report as pure functions.
describe('US6 / FR6 - overdue rule, isOverdueAt(now)(task) (curried)', () => {
  const isOverdue = isOverdueAt(now);
  test('a task due TODAY is not overdue', () => expect(isOverdue(tasks[3])).toBe(false));
  test('a task due before today and not Done is overdue', () => expect(isOverdue(tasks[0])).toBe(true));
  test('a Done task is never overdue', () => expect(isOverdue(tasks[2])).toBe(false));
  test('hasStatus(status)(task) is curried too', () => expect(tasks.filter(hasStatus('To Do'))).toHaveLength(2));
});

describe('US6 / FR6 - report (pure functions)', () => {
  test('counts per status add up to the total', () => {
    const report = buildReport('p1', tasks, now);
    expect(report.byStatus).toEqual({ 'To Do': 2, 'In Progress': 1, Done: 1 });
    expect(Object.values(report.byStatus).reduce((sum, n) => sum + n, 0)).toBe(report.total);
  });

  test('overdue tasks are listed oldest due date first', () => {
    expect(listOverdue(tasks, now).map((t) => t.title)).toEqual(['B', 'A']);
  });

  test('same input gives the same output', () => {
    expect(buildReport('p1', tasks, now)).toEqual(buildReport('p1', tasks, now));
  });

  test('the input is never changed (it is frozen, so a change would throw)', () => {
    expect(() => buildReport('p1', tasks, now)).not.toThrow();
    expect(tasks.map((t) => t.title)).toEqual(['A', 'B', 'C', 'D']);
  });

  test('an empty project gives zero counts', () => {
    expect(countByStatus([])).toEqual({ 'To Do': 0, 'In Progress': 0, Done: 0 });
  });
});
