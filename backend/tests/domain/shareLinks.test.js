const { SHARE_TTL_DAYS, shareExpiresAt, isShareActive, toPublicSnapshot } = require('../../src/domain/shareLinks');

// v2 — share-link rules as pure functions.
describe('v2 - share link expiry and status', () => {
  const now = new Date('2026-11-02T09:00:00Z');

  test('a link expires exactly 7 days after it is created', () => {
    const expiresAt = shareExpiresAt(now);
    expect(SHARE_TTL_DAYS).toBe(7);
    expect(expiresAt).toEqual(new Date('2026-11-09T09:00:00Z'));
  });

  test('active until the expiry instant, then inactive', () => {
    const share = { createdAt: now, expiresAt: shareExpiresAt(now), revokedAt: null };
    expect(isShareActive(share, new Date('2026-11-09T08:59:59Z'))).toBe(true);
    expect(isShareActive(share, new Date('2026-11-09T09:00:00Z'))).toBe(false);
    expect(isShareActive(share, new Date('2026-11-10T09:00:00Z'))).toBe(false);
  });

  test('a revoked link is inactive even before it expires', () => {
    const share = { expiresAt: shareExpiresAt(now), revokedAt: new Date('2026-11-03T10:00:00Z') };
    expect(isShareActive(share, now)).toBe(false);
  });
});

describe('v2 - toPublicSnapshot', () => {
  const project = {
    id: 'p1', name: 'Website', managerId: 'm1', members: [{ id: 'a1', name: 'Alice' }],
  };
  const task = {
    id: 't1', projectId: 'p1', title: 'Write docs', description: 'Details', status: 'In Progress',
    priority: 'high', dueDate: new Date('2026-11-05T00:00:00Z'), assigneeId: 'a1', assigneeName: 'Alice',
    createdBy: 'm1', recurrence: 'weekly', nextCopyCreated: true, blockedBy: ['t0'], completedAt: null,
    createdAt: new Date('2026-11-01T00:00:00Z'),
  };

  test('exposes only the fields a public reader needs — no internal ids or flags', () => {
    const snapshot = toPublicSnapshot(project, [task]);
    expect(snapshot.project).toEqual({ name: 'Website', members: [{ id: 'a1', name: 'Alice' }] });
    expect(snapshot.tasks).toEqual([{
      id: 't1', title: 'Write docs', description: 'Details', status: 'In Progress',
      priority: 'high', dueDate: task.dueDate, assigneeName: 'Alice', completedAt: null,
    }]);
    expect(snapshot.tasks[0]).not.toHaveProperty('createdBy');
    expect(snapshot.tasks[0]).not.toHaveProperty('projectId');
    expect(snapshot.tasks[0]).not.toHaveProperty('recurrence');
    expect(snapshot.tasks[0]).not.toHaveProperty('nextCopyCreated');
    expect(snapshot.tasks[0]).not.toHaveProperty('blockedBy');
  });

  test('handles missing optional values without leaking undefined keys', () => {
    const sparse = { id: 't2', title: 'Minimal', status: 'To Do', priority: 'medium' };
    const snapshot = toPublicSnapshot({ name: 'P', members: [] }, [sparse]);
    expect(snapshot.tasks[0]).toEqual({
      id: 't2', title: 'Minimal', description: '', status: 'To Do', priority: 'medium',
      dueDate: null, assigneeName: '', completedAt: null,
    });
  });
});
