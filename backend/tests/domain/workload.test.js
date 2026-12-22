const { buildWorkload } = require('../../src/domain/workload');

// v2 — per-member workload as a pure function. Same members + tasks + now → same numbers.
describe('v2 - buildWorkload', () => {
  const now = new Date('2026-11-02T09:00:00Z');
  const members = [
    { id: 'a1', name: 'Alice' },
    { id: 'b1', name: 'Bob' },
    { id: 'c1', name: 'Carol' },
  ];
  const day = (iso) => new Date(`${iso}T00:00:00Z`);
  const task = (overrides) => ({
    id: Math.random().toString(36), projectId: 'p1', status: 'To Do', priority: 'medium',
    dueDate: day('2026-11-05'), assigneeId: 'a1', assigneeName: 'Alice', completedAt: null, ...overrides,
  });

  test('counts each stage per member and adds open = todo + doing', () => {
    const tasks = [
      task({ assigneeId: 'a1' }),
      task({ assigneeId: 'a1', status: 'In Progress' }),
      task({ assigneeId: 'a1', status: 'Done', completedAt: new Date('2026-11-01T12:00:00Z') }),
      task({ assigneeId: 'b1', status: 'In Progress' }),
    ];
    const result = buildWorkload('p1', members, tasks, now);
    expect(result.projectId).toBe('p1');
    expect(result.members.map((m) => m.assigneeId)).toEqual(['a1', 'b1', 'c1']);
    expect(result.members[0]).toMatchObject({ assigneeId: 'a1', name: 'Alice', todo: 1, doing: 1, done: 1, open: 2, late: 0, dueSoon: 2, completedLast7Days: 1 });
    expect(result.members[1]).toMatchObject({ assigneeId: 'b1', name: 'Bob', todo: 0, doing: 1, done: 0, open: 1, late: 0, dueSoon: 1 });
    expect(result.members[2]).toMatchObject({ assigneeId: 'c1', name: 'Carol', todo: 0, doing: 0, done: 0, open: 0, late: 0, dueSoon: 0, completedLast7Days: 0 });
  });

  test('late = not Done and due before today; done tasks are never late or due soon', () => {
    const tasks = [
      task({ assigneeId: 'a1', dueDate: day('2026-11-01'), status: 'To Do' }),
      task({ assigneeId: 'a1', dueDate: day('2026-11-01'), status: 'Done', completedAt: new Date('2026-11-01T10:00:00Z') }),
      task({ assigneeId: 'a1', dueDate: day('2026-11-02'), status: 'In Progress' }),
    ];
    const [alice] = buildWorkload('p1', members, tasks, now).members;
    expect(alice.late).toBe(1);
    expect(alice.dueSoon).toBe(1);
  });

  test('dueSoon covers today through the next 7 days inclusive and excludes later dates', () => {
    const tasks = [
      task({ dueDate: day('2026-11-02') }),
      task({ dueDate: day('2026-11-09') }),
      task({ dueDate: day('2026-11-10') }),
    ];
    const [alice] = buildWorkload('p1', members, tasks, now).members;
    expect(alice.dueSoon).toBe(2);
  });

  test('completedLast7Days only counts Done tasks finished within the last 7 days', () => {
    const tasks = [
      task({ status: 'Done', completedAt: new Date('2026-10-26T09:00:00Z') }), // exactly 7 days ago: included
      task({ status: 'Done', completedAt: new Date('2026-10-26T08:59:59Z') }), // just over 7 days: excluded
      task({ status: 'Done', completedAt: null }), // older documents without completedAt
      task({ status: 'In Progress', completedAt: new Date('2026-11-01T09:00:00Z') }), // not Done
    ];
    const [alice] = buildWorkload('p1', members, tasks, now).members;
    expect(alice.completedLast7Days).toBe(1);
    expect(alice.done).toBe(3);
  });

  test('totals sum the members; tasks of a former member are kept under their own row', () => {
    const tasks = [
      task({ assigneeId: 'a1', dueDate: day('2026-11-01') }),
      task({ assigneeId: 'ghost', assigneeName: 'Ghost Writer', status: 'In Progress', dueDate: day('2026-11-03') }),
    ];
    const result = buildWorkload('p1', members, tasks, now);
    expect(result.members.map((m) => m.name)).toContain('Ghost Writer');
    expect(result.totals).toEqual({ open: 2, late: 1, done: 0, dueSoon: 1 });
  });

  test('orders the most loaded members first, then by name; does not mutate inputs', () => {
    const frozen = Object.freeze(members.map((m) => Object.freeze(m)));
    const tasks = [
      task({ assigneeId: 'b1' }),
      task({ assigneeId: 'a1' }),
      task({ assigneeId: 'a1' }),
      task({ assigneeId: 'c1', status: 'Done' }),
    ];
    const copy = [...tasks];
    const result = buildWorkload('p1', frozen, tasks, now);
    expect(result.members.map((m) => m.assigneeId)).toEqual(['a1', 'b1', 'c1']);
    expect(tasks).toEqual(copy);
    expect(result).not.toHaveProperty('members.0.extra');
  });
});
