const { createNotification } = require('../../src/domain/notificationFactory');
const { NOTIFICATION_TYPES } = require('../../src/domain/constants');

const now = new Date('2026-11-05T10:00:00Z');
const task = { id: 't1', title: 'Write docs' };

// Kirolous, Phase 2 — Factory + pattern matching.
describe('US4 / FR4 - Factory + pattern matching for notifications', () => {
  test('ASSIGNED builds an unread notification for the recipient', () => {
    expect(createNotification({ type: NOTIFICATION_TYPES.ASSIGNED, recipientId: 'u1', task, now })).toEqual({
      userId: 'u1', taskId: 't1', type: 'assigned', message: 'You were assigned "Write docs"',
      isRead: false, createdAt: now,
    });
  });

  test('STATUS_CHANGED says who moved the task and to which status', () => {
    const n = createNotification({
      type: NOTIFICATION_TYPES.STATUS_CHANGED, recipientId: 'm1', task, actor: { name: 'Alice' }, status: 'Done', now,
    });
    expect(n.message).toBe('Alice moved "Write docs" to Done');
  });

  test('RECURRING_CREATED has its own message', () => {
    expect(createNotification({ type: NOTIFICATION_TYPES.RECURRING_CREATED, recipientId: 'u1', task, now }).message)
      .toBe('Recurring task "Write docs" was created');
  });

  test('an unknown type fails fast', () => {
    expect(() => createNotification({ type: 'birthday', recipientId: 'u1', task, now }))
      .toThrow('Unknown notification type');
  });
});
