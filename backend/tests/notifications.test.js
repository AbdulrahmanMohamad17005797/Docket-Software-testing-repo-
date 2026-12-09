const request = require('supertest');
const { createScenario } = require('./helpers');
const { TASK_EVENTS } = require('../src/services/TaskEventBus');

// Kirolous, Phase 2 — FR4 notifications (the observer) + NFR4.
describe('US4 / FR4 - NotificationService reacts to task events', () => {
  test('"assigned" → exactly one unread notification for the assignee', async () => {
    const s = await createScenario();
    const task = await s.addTask({ title: 'Plan' });
    await s.eventBus.publish(TASK_EVENTS.ASSIGNED, { task });
    const inbox = await s.services.notificationService.listFor(s.alice);
    expect(inbox).toHaveLength(1);
    expect(inbox[0]).toMatchObject({ message: 'You were assigned "Plan"', isRead: false, taskId: task.id });
  });

  test('"statusChanged" → the manager who created the task is notified', async () => {
    const s = await createScenario();
    const task = await s.addTask({ title: 'Plan' });
    await s.eventBus.publish(TASK_EVENTS.STATUS_CHANGED, { task, actor: s.alice, status: 'In Progress' });
    const [notification] = await s.services.notificationService.listFor(s.manager);
    expect(notification.message).toBe('Alice moved "Plan" to In Progress');
  });

  test('"recurringCreated" → the assignee is notified about the copy', async () => {
    const s = await createScenario();
    const task = await s.addTask({ title: 'Weekly' });
    await s.eventBus.publish(TASK_EVENTS.RECURRING_CREATED, { task });
    const [notification] = await s.services.notificationService.listFor(s.alice);
    expect(notification.message).toBe('Recurring task "Weekly" was created');
  });

  test('the owner can mark a notification as read; anyone else gets 403; unknown id gives 404', async () => {
    const s = await createScenario();
    await s.eventBus.publish(TASK_EVENTS.ASSIGNED, { task: await s.addTask() });
    const [notification] = await s.services.notificationService.listFor(s.alice);
    const { notificationService } = s.services;
    await expect(notificationService.markRead(s.bob, notification.id)).rejects.toMatchObject({ status: 403 });
    await expect(notificationService.markRead(s.alice, 'nope')).rejects.toMatchObject({ status: 404 });
    expect((await notificationService.markRead(s.alice, notification.id)).isRead).toBe(true);
  });

  test('GET /api/notifications and PATCH /api/notifications/:id/read work over HTTP', async () => {
    const s = await createScenario();
    await s.eventBus.publish(TASK_EVENTS.ASSIGNED, { task: await s.addTask() });
    const list = await request(s.app).get('/api/notifications').set(s.authFor(s.alice));
    expect(list.status).toBe(200);
    const read = await request(s.app).patch(`/api/notifications/${list.body[0].id}/read`).set(s.authFor(s.alice));
    expect(read.body.isRead).toBe(true);
  });
});

describe('NFR4 Reliability - a notification is stored within 1 minute of its event', () => {
  test('Given an event, When it is published, Then the notification is already saved, within 1 minute', async () => {
    // Given
    const s = await createScenario();
    const task = await s.addTask();
    const eventTime = s.clock.now();
    // When
    await s.eventBus.publish(TASK_EVENTS.ASSIGNED, { task });
    // Then — no waiting: it is already saved, and its time is within 1 minute of the event
    const [notification] = await s.services.notificationService.listFor(s.alice);
    expect(notification.createdAt - eventTime).toBeGreaterThanOrEqual(0);
    expect(notification.createdAt - eventTime).toBeLessThan(60 * 1000);
  });
});
