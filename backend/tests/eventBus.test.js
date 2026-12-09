const { TaskEventBus, TASK_EVENTS } = require('../src/services/TaskEventBus');

// Kirolous, Phase 1 — Observer pattern.
describe('Observer pattern — TaskEventBus', () => {
  test('every subscriber is called with the payload, in order', async () => {
    const bus = new TaskEventBus();
    const calls = [];
    bus.subscribe(TASK_EVENTS.ASSIGNED, (p) => calls.push(['first', p.id]));
    bus.subscribe(TASK_EVENTS.ASSIGNED, (p) => calls.push(['second', p.id]));
    await bus.publish(TASK_EVENTS.ASSIGNED, { id: 7 });
    expect(calls).toEqual([['first', 7], ['second', 7]]);
  });

  test('publish waits for slow (async) listeners before it finishes', async () => {
    const bus = new TaskEventBus();
    let saved = false;
    bus.subscribe(TASK_EVENTS.ASSIGNED, async () => { await new Promise((r) => setTimeout(r, 10)); saved = true; });
    await bus.publish(TASK_EVENTS.ASSIGNED, {});
    expect(saved).toBe(true);
  });

  test('unsubscribed listeners and other events are not called', async () => {
    const bus = new TaskEventBus();
    const listener = jest.fn();
    const unsubscribe = bus.subscribe(TASK_EVENTS.STATUS_CHANGED, listener);
    unsubscribe();
    await bus.publish(TASK_EVENTS.STATUS_CHANGED, {});
    await bus.publish(TASK_EVENTS.ASSIGNED, {});
    expect(listener).not.toHaveBeenCalled();
  });

  test('publishing an event nobody listens to is fine', async () => {
    await expect(new TaskEventBus().publish(TASK_EVENTS.RECURRING_CREATED, {})).resolves.toBeUndefined();
  });
});
