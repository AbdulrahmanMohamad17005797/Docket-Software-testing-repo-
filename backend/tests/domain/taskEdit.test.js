const { validateTaskChanges } = require('../../src/domain/taskValidation');

const now = new Date('2026-12-09T10:00:00Z');

// US7 / FR7 — the manager edits a task. Only the fields that are sent are checked and returned.
describe('US7 / FR7 - validating the changes to a task', () => {
  test('only the fields that were sent come back, cleaned', () => {
    expect(validateTaskChanges({ title: '  New title  ' }, now)).toEqual({ title: 'New title' });
  });

  test('every editable field can be changed at once', () => {
    const changes = validateTaskChanges({
      title: 'T', description: ' D ', priority: 'high', dueDate: '2026-12-20', assigneeId: '7',
    }, now);
    expect(changes).toEqual({
      title: 'T', description: 'D', priority: 'high', dueDate: new Date('2026-12-20'), assigneeId: '7',
    });
  });

  test('fields that cannot be edited here (status, recurrence, projectId) are ignored', () => {
    expect(validateTaskChanges({ title: 'T', status: 'Done', recurrence: 'daily', projectId: 'x' }, now))
      .toEqual({ title: 'T' });
  });

  test('a due date of today is accepted (boundary)', () => {
    expect(validateTaskChanges({ dueDate: '2026-12-09' }, now).dueDate).toEqual(new Date('2026-12-09'));
  });

  test('the input object is not changed (pure function)', () => {
    const raw = Object.freeze({ title: '  x  ' });
    validateTaskChanges(raw, now);
    expect(raw.title).toBe('  x  ');
  });

  test.each([
    ['nothing to change', {}, 'Nothing to change'],
    ['only non-editable fields', { status: 'Done' }, 'Nothing to change'],
    ['empty title', { title: '' }, 'Title is required'],
    ['title of only spaces', { title: '   ' }, 'Title is required'],
    ['unreadable due date', { dueDate: 'soon' }, 'A valid due date is required'],
    ['past due date (yesterday)', { dueDate: '2026-12-08' }, 'Due date cannot be in the past'],
    ['bad priority', { priority: 'urgent' }, 'Priority must be low, medium or high'],
    ['empty assignee', { assigneeId: '' }, 'Assignee is required'],
  ])('%s is rejected with 400', (_name, input, message) => {
    expect(() => validateTaskChanges(input, now)).toThrow(message);
    expect(() => validateTaskChanges(input, now)).toThrow(expect.objectContaining({ status: 400 }));
  });
});
