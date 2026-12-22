const SHARE_TTL_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * v2 — when a newly created share link stops working (exactly 7 days later).
 * requires: now is a Date
 * modifies: nothing (pure)
 */
const shareExpiresAt = (now) => new Date(now.getTime() + SHARE_TTL_DAYS * DAY_MS);

/**
 * v2 — a share link is active while it is not revoked and its expiry instant is in the future.
 * requires: share has expiresAt and revokedAt; now is a Date
 * modifies: nothing (pure)
 */
const isShareActive = (share, now) => !share.revokedAt && share.expiresAt > now;

/**
 * v2 — read-only public view of a project: only the fields a visitor needs.
 * Internal ids, creator, recurrence flags and dependencies stay private.
 * requires: project has name and members; tasks is an array
 * modifies: nothing (pure)
 */
const toPublicSnapshot = (project, tasks) => ({
  project: {
    name: project.name,
    members: project.members.map(({ id, name }) => ({ id, name })),
  },
  tasks: tasks.map((task) => ({
    id: task.id,
    title: task.title,
    description: task.description ?? '',
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate ?? null,
    assigneeName: task.assigneeName ?? '',
    completedAt: task.completedAt ?? null,
  })),
});

module.exports = { SHARE_TTL_DAYS, shareExpiresAt, isShareActive, toPublicSnapshot };
