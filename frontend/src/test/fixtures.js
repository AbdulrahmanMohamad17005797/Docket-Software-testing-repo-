export const manager = { id: 'u-mona', name: 'Mona Manager', role: 'manager' };
export const alice = { id: 'u-alice', name: 'Alice Member', role: 'member' };
export const bob = { id: 'u-bob', name: 'Bob Member', role: 'member' };

/** An ISO date at UTC midnight, n days from today (negative = in the past). */
export const daysFromNow = (n) => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + n)).toISOString();
};

export const makeTask = (overrides = {}) => ({
  id: 't1',
  title: 'Write docs',
  description: '',
  status: 'To Do',
  priority: 'medium',
  recurrence: 'none',
  dueDate: daysFromNow(3),
  assigneeId: alice.id,
  assigneeName: alice.name,
  projectId: 'p1',
  createdBy: manager.id,
  completedAt: null,
  blockedBy: [],
  ...overrides,
});

export const makeProject = (overrides = {}) => ({
  id: 'p1',
  name: 'Website Launch',
  managerId: manager.id,
  members: [{ id: alice.id, name: alice.name }, { id: bob.id, name: bob.name }],
  ...overrides,
});

export const makeNotification = (overrides = {}) => ({
  id: 'n1', taskId: 't1', type: 'assigned', message: 'You were assigned "Write docs"', isRead: false,
  createdAt: '2026-11-05T10:00:00.000Z', ...overrides,
});
