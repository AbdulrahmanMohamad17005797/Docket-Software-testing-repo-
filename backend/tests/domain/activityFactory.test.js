const { createActivity } = require('../../src/domain/activityFactory');
const { ACTIVITY_TYPES } = require('../../src/domain/constants');

const now = new Date('2026-11-05T10:00:00Z');
const task = { id: 't1', projectId: 'p1', title: 'Write docs', assigneeName: 'Alice' };
const actor = { id: 'u1', name: 'Mona' };

// v2 — Activity factory (same Factory + lookup style as notificationFactory).
describe('v2 - activityFactory builds readable, self-contained history entries', () => {
  test('ASSIGNED names the actor, the task and the assignee', () => {
    expect(createActivity({ type: ACTIVITY_TYPES.ASSIGNED, task, actor, now })).toEqual({
      taskId: 't1',
      projectId: 'p1',
      actorId: 'u1',
      actorName: 'Mona',
      type: 'assigned',
      summary: 'Mona assigned "Write docs" to Alice',
      createdAt: now,
    });
  });

  test('STATUS_CHANGED names the actor and the new status', () => {
    const entry = createActivity({ type: ACTIVITY_TYPES.STATUS_CHANGED, task, actor, status: 'In Progress', now });
    expect(entry.type).toBe('statusChanged');
    expect(entry.summary).toBe('Mona moved "Write docs" to In Progress');
  });

  test('REOPENED and DEPENDENCIES_CHANGED have their own wording', () => {
    expect(createActivity({ type: ACTIVITY_TYPES.REOPENED, task, actor, now }).summary)
      .toBe('Mona reopened "Write docs"');
    expect(createActivity({ type: ACTIVITY_TYPES.DEPENDENCIES_CHANGED, task, actor, now }).summary)
      .toBe('Mona updated dependencies for "Write docs"');
  });

  test('RECURRING_CREATED is a system entry (no actor)', () => {
    const entry = createActivity({ type: ACTIVITY_TYPES.RECURRING_CREATED, task, now });
    expect(entry).toMatchObject({ actorId: null, actorName: 'System', summary: 'Recurring task "Write docs" was created' });
  });

  test('an event without an actor still produces an entry', () => {
    const entry = createActivity({ type: ACTIVITY_TYPES.ASSIGNED, task, now });
    expect(entry.actorName).toBe('System');
    expect(entry.summary).toBe('System assigned "Write docs" to Alice');
  });

  test('an unknown type fails fast', () => {
    expect(() => createActivity({ type: 'teleported', task, now })).toThrow('Unknown activity type');
  });
});
