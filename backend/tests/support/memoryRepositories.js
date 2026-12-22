/*
 * In-memory versions of the repositories, used ONLY by the automated tests.
 * They have exactly the same methods as the MongoDB repositories, so the services
 * run unchanged on either one (Repository pattern + dependency inversion).
 */
function createStore() {
  const items = new Map();
  let sequence = 0;
  const copy = (value) => (value === null || value === undefined ? null : structuredClone(value));

  return {
    insert(data) {
      sequence += 1;
      const entity = { ...data, id: String(sequence) };
      items.set(entity.id, entity);
      return copy(entity);
    },
    get: (id) => copy(items.get(String(id))),
    patch(id, changes) {
      const current = items.get(String(id));
      if (!current) return null;
      const updated = { ...current, ...changes };
      items.set(current.id, updated);
      return copy(updated);
    },
    remove: (id) => items.delete(String(id)),
    where: (predicate) => [...items.values()].filter(predicate).map(copy),
  };
}

const oldestFirst = (a, b) => a.createdAt - b.createdAt;
const newestFirst = (a, b) => b.createdAt - a.createdAt;

function createMemoryRepositories() {
  const users = createStore();
  const projects = createStore();
  const tasks = createStore();
  const comments = createStore();
  const notifications = createStore();
  const activities = createStore();
  const shares = createStore();

  return {
    userRepository: {
      create: async (user) => users.insert(user),
      findById: async (id) => users.get(id),
      findByEmail: async (email) => users.where((user) => user.email === email)[0] || null,
    },
    projectRepository: {
      create: async (project) => projects.insert(project),
      findById: async (id) => projects.get(id),
      findByManager: async (managerId) => projects.where((p) => p.managerId === managerId),
      findByMember: async (userId) => projects.where((p) => p.members.some((m) => m.id === userId)),
    },
    taskRepository: {
      create: async (task) => tasks.insert({ completedAt: null, blockedBy: [], ...task }),
      findById: async (id) => tasks.get(id),
      findByProject: async (projectId) => tasks.where((t) => t.projectId === projectId).sort(oldestFirst),
      update: async (id, changes) => tasks.patch(id, changes),
      delete: async (id) => { tasks.remove(id); },
      findDueRecurring: async (now) =>
        tasks.where((t) => t.recurrence !== 'none' && !t.nextCopyCreated && t.dueDate <= now),
    },
    commentRepository: {
      create: async (comment) => comments.insert(comment),
      findByTask: async (taskId) => comments.where((c) => c.taskId === taskId).sort(oldestFirst),
    },
    notificationRepository: {
      create: async (notification) => notifications.insert(notification),
      findById: async (id) => notifications.get(id),
      findByUser: async (userId) => notifications.where((n) => n.userId === userId).sort(newestFirst),
      markRead: async (id) => notifications.patch(id, { isRead: true }),
    },
    activityRepository: {
      create: async (activity) => activities.insert(activity),
      findByTask: async (taskId) => activities.where((a) => a.taskId === taskId).sort(oldestFirst),
    },
    shareRepository: {
      create: async (share) => shares.insert({ revokedAt: null, ...share }),
      findById: async (id) => shares.get(id),
      findByTokenHash: async (tokenHash) => shares.where((s) => s.tokenHash === tokenHash)[0] || null,
      findByProject: async (projectId) => shares.where((s) => s.projectId === projectId).sort(newestFirst),
      revoke: async (id, at) => shares.patch(id, { revokedAt: at }),
    },
  };
}

module.exports = { createMemoryRepositories };
