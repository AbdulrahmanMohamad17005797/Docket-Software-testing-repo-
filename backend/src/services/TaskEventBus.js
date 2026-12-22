/*
 * OBSERVER pattern (Lecture 5, behavioral) — "task events → notifications" from Milestone 1.
 *
 * TaskService and RecurrenceService are the SUBJECTS: they publish what happened to a task.
 * NotificationService is an OBSERVER: it subscribes and reacts.
 * The publishers do not know that notifications exist, so a new reaction
 * (for example an activity log) is a new subscriber, with no change to TaskService.
 */

const TASK_EVENTS = Object.freeze({
  ASSIGNED: 'task.assigned',
  RECURRING_CREATED: 'task.recurringCreated',
  STATUS_CHANGED: 'task.statusChanged',
  REOPENED: 'task.reopened',
  DEPENDENCIES_CHANGED: 'task.dependenciesChanged',
});

class TaskEventBus {
  #listeners = new Map();

  /**
   * requires: eventName is one of TASK_EVENTS; listener is a function (payload) => void | Promise
   * effects:  the listener is called on every later publish of that event;
   *           returns a function that unsubscribes it again
   * modifies: this bus's listener list
   */
  subscribe(eventName, listener) {
    const current = this.#listeners.get(eventName) ?? [];
    this.#listeners.set(eventName, [...current, listener]);
    return () => this.unsubscribe(eventName, listener);
  }

  /**
   * requires: nothing
   * effects:  the listener is no longer called for that event
   * modifies: this bus's listener list
   */
  unsubscribe(eventName, listener) {
    const current = this.#listeners.get(eventName) ?? [];
    this.#listeners.set(eventName, current.filter((registered) => registered !== listener));
  }

  /**
   * Waits for every listener, so a notification is stored in the same request as its event (NFR4).
   *
   * requires: payload is the event data
   * effects:  calls each subscribed listener once with the payload, in subscription order
   * modifies: whatever the listeners modify (e.g. the notifications collection)
   */
  async publish(eventName, payload) {
    const listeners = this.#listeners.get(eventName) ?? [];
    for (const listener of listeners) {
      await listener(payload);
    }
  }
}

module.exports = { TaskEventBus, TASK_EVENTS };
