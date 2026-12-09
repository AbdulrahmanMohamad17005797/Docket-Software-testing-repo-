const { normalizeTaskInput, validateNewTask } = require('../../src/domain/taskValidation');

const now = new Date('2026-11-05T10:00:00Z');

// Abdulrahman, Phase 2 — FR1 input checks.
describe('US1 / FR1 - cleaning pipeline (function composition)', () => {
  test('trims text and fills defaults without changing the original input', () => {
    const raw = Object.freeze({ title: '  Plan  ', dueDate: '2026-11-06' });
    expect(normalizeTaskInput(raw)).toMatchObject({
      title: 'Plan', description: '', priority: 'medium', recurrence: 'none', dueDate: new Date('2026-11-06'),
    });
    expect(raw.title).toBe('  Plan  ');
  });
});

describe('US1 / FR1 - fail-fast validation', () => {
  test('a task due today is accepted', () => {
    expect(validateNewTask({ title: 'Today', dueDate: '2026-11-05' }, now).title).toBe('Today');
  });

  test.each([
    ['missing title', { dueDate: '2026-11-06' }, 'Title is required'],
    ['title of only spaces', { title: '   ', dueDate: '2026-11-06' }, 'Title is required'],
    ['missing due date', { title: 'x' }, 'A valid due date is required'],
    ['past due date', { title: 'x', dueDate: '2026-11-04' }, 'Due date cannot be in the past'],
    ['bad priority', { title: 'x', dueDate: '2026-11-06', priority: 'urgent' }, 'Priority must be'],
    ['bad recurrence', { title: 'x', dueDate: '2026-11-06', recurrence: 'monthly' }, 'Recurrence must be'],
  ])('%s is rejected with 400', (_name, input, message) => {
    expect(() => validateNewTask(input, now)).toThrow(message);
    expect(() => validateNewTask(input, now)).toThrow(expect.objectContaining({ status: 400 }));
  });
});
