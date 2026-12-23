import { describe, expect, test } from 'vitest';
import { activeFilterCount, applyFilters, blockingTasks, byUrgency, completionsByDay, groupTasks, initialFilters, isBlocked, projectPulse, stageBreakdown, summarize, workloadByPerson } from './taskView';
import { alice, bob, daysFromNow, makeTask, manager } from '../test/fixtures';

const tasks = [
  makeTask({ id: 'late', title: 'Late one', dueDate: daysFromNow(-2), priority: 'high' }),
  makeTask({ id: 'today', title: 'Due today', dueDate: daysFromNow(0) }),
  makeTask({ id: 'soon', title: 'Soon', dueDate: daysFromNow(4), assigneeId: bob.id, assigneeName: bob.name, description: 'ship the banner' }),
  makeTask({ id: 'far', title: 'Far away', dueDate: daysFromNow(30), priority: 'low' }),
  makeTask({ id: 'done', title: 'Finished', status: 'Done', dueDate: daysFromNow(-9) }),
  makeTask({ id: 'doing', title: 'In flight', status: 'In Progress', dueDate: daysFromNow(2), assigneeId: bob.id, assigneeName: bob.name }),
];
const ids = (list) => list.map((t) => t.id);

describe('starting filters', () => {
  test('a member starts on their own work, a manager on everyone', () => {
    expect(initialFilters(alice).scope).toBe('mine');
    expect(initialFilters(manager).scope).toBe('everyone');
  });
});

describe('applyFilters (the API has no search or filter endpoints, so this runs on the loaded tasks)', () => {
  test('"mine" keeps only the member\'s own tasks', () => {
    const result = applyFilters(tasks, { ...initialFilters(alice) }, alice);
    expect(ids(result)).toEqual(['late', 'today', 'far', 'done']);
  });
  test('"everyone" keeps all tasks', () => {
    expect(applyFilters(tasks, { ...initialFilters(alice), scope: 'everyone' }, alice)).toHaveLength(6);
  });
  test('a manager can narrow to one person', () => {
    expect(ids(applyFilters(tasks, { ...initialFilters(manager), assigneeId: bob.id }, manager))).toEqual(['soon', 'doing']);
  });
  test('stage and priority filters combine', () => {
    const filters = { ...initialFilters(manager), statuses: ['To Do'], priorities: ['high'] };
    expect(ids(applyFilters(tasks, filters, manager))).toEqual(['late']);
  });
  test('search looks at title, description and person, ignoring case', () => {
    const find = (query) => ids(applyFilters(tasks, { ...initialFilters(manager), query }, manager));
    expect(find('FAR AWAY')).toEqual(['far']);
    expect(find('banner')).toEqual(['soon']);
    expect(find('bob')).toEqual(['soon', 'doing']);
    expect(find('zzz')).toEqual([]);
  });
});

describe('activeFilterCount', () => {
  test('the starting state has no active filters, even for members (whose start is "mine")', () => {
    expect(activeFilterCount(initialFilters(alice), alice)).toBe(0);
    expect(activeFilterCount(initialFilters(manager), manager)).toBe(0);
  });
  test('counts each kind of filter once', () => {
    const filters = { ...initialFilters(alice), scope: 'everyone', query: 'x', statuses: ['Done', 'To Do'], priorities: ['low'] };
    expect(activeFilterCount(filters, alice)).toBe(4);
  });
});

describe('grouping by due date answers "what is late and what is next"', () => {
  test('buckets, in urgency order, leaving empty ones out', () => {
    const groups = groupTasks(tasks, 'due');
    expect(groups.map((g) => g.label)).toEqual(['Overdue', 'Today', 'Next 7 days', 'Later', 'Done']);
    expect(ids(groups[0].tasks)).toEqual(['late']);
    expect(ids(groups[2].tasks)).toEqual(['doing', 'soon']); // soonest first
  });
  test('a Done task is never in "Overdue", however old', () => {
    expect(ids(groupTasks(tasks, 'due').find((g) => g.key === 'overdue').tasks)).not.toContain('done');
  });
  test('groups by stage and by person', () => {
    expect(groupTasks(tasks, 'stage').map((g) => g.label)).toEqual(['To Do', 'In progress', 'Done']);
    expect(groupTasks(tasks, 'person').map((g) => g.label)).toEqual(['Alice Member', 'Bob Member']);
  });
});

describe('ordering', () => {
  test('soonest due first, then higher priority, then title', () => {
    const a = makeTask({ id: 'a', title: 'B', dueDate: daysFromNow(1), priority: 'low' });
    const b = makeTask({ id: 'b', title: 'A', dueDate: daysFromNow(1), priority: 'high' });
    const c = makeTask({ id: 'c', title: 'A', dueDate: daysFromNow(0), priority: 'low' });
    expect(ids([a, b, c].sort(byUrgency))).toEqual(['c', 'b', 'a']);
  });
});

describe('summaries', () => {
  test('open and late counts', () => expect(summarize(tasks)).toEqual({ open: 5, late: 1 }));

  test('workload per person adds up to the same tasks', () => {
    const rows = workloadByPerson(tasks);
    const bobRow = rows.find((r) => r.assigneeId === bob.id);
    expect(bobRow).toMatchObject({ todo: 1, doing: 1, done: 0, open: 2, late: 0 });
    expect(rows.find((r) => r.assigneeId === alice.id)).toMatchObject({ todo: 3, done: 1, late: 1 });
    expect(rows.reduce((sum, r) => sum + r.todo + r.doing + r.done, 0)).toBe(tasks.length);
  });
});

describe('v2 - dependencies on the client', () => {
  const blocker = { id: 'b1', title: 'Before', status: 'In Progress' };
  const finished = { id: 'b2', title: 'Already done', status: 'Done' };

  test('blockingTasks only lists existing, unfinished blockers', () => {
    const task = { id: 't1', blockedBy: ['b1', 'b2', 'missing'] };
    expect(blockingTasks(task, [task, blocker, finished]).map((t) => t.id)).toEqual(['b1']);
    expect(blockingTasks({ id: 't1', blockedBy: [] }, [])).toEqual([]);
    expect(blockingTasks({ id: 't1' }, [])).toEqual([]);
  });

  test('isBlocked is true only while an unfinished blocker remains', () => {
    expect(isBlocked({ id: 't1', blockedBy: ['b1'] }, [blocker])).toBe(true);
    expect(isBlocked({ id: 't1', blockedBy: ['b2'] }, [finished])).toBe(false);
    expect(isBlocked({ id: 't1', blockedBy: ['missing'] }, [])).toBe(false);
  });
});

describe('v2 - report chart helpers', () => {
  test('completionsByDay counts Done tasks with completedAt in the last 7 UTC days, oldest first', () => {
    const now = new Date('2026-11-02T09:00:00Z');
    const done = (completedAt) => makeTask({ status: 'Done', completedAt });
    const result = completionsByDay([
      done('2026-11-02T01:00:00Z'),
      done('2026-11-02T23:59:00Z'),
      done('2026-10-27T00:00:00Z'), // exactly 6 days ago: first bar
      done('2026-11-01T12:00:00Z'),
      done('2026-10-26T23:59:00Z'), // 7 days ago: outside the window
      done(null),
      makeTask({ status: 'In Progress', completedAt: '2026-11-01T12:00:00Z' }),
    ], now);
    expect(result).toHaveLength(7);
    expect(result.map((d) => d.date)).toEqual(['2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02']);
    expect(result.map((d) => d.count)).toEqual([1, 0, 0, 0, 0, 1, 2]);
    expect(result[6]).toMatchObject({ date: '2026-11-02', label: expect.any(String), count: 2 });
  });

  test('stageBreakdown turns byStatus into shares that add up to the total', () => {
    const { total, stages } = stageBreakdown({ 'To Do': 2, 'In Progress': 1, Done: 1 });
    expect(total).toBe(4);
    expect(stages).toEqual([
      { status: 'To Do', slug: 'todo', count: 2, share: 50 },
      { status: 'In Progress', slug: 'doing', count: 1, share: 25 },
      { status: 'Done', slug: 'done', count: 1, share: 25 },
    ]);
    expect(stageBreakdown().stages.map((s) => s.share)).toEqual([0, 0, 0]);
  });
});

describe('v3 - projectPulse', () => {
  const now = new Date('2026-11-10T09:00:00Z');

  test('an empty project has no beats and zero counts', () => {
    expect(projectPulse([], now)).toEqual({ beats: [], open: 0, late: 0, blocked: 0, done: 0, total: 0 });
  });

  test('one beat per task, ordered from pressure to resolution, with honest counts', () => {
    const list = [
      makeTask({ id: 'done-old', title: 'Done old', status: 'Done', dueDate: '2026-11-01T00:00:00Z' }),
      makeTask({ id: 'todo', title: 'Todo', status: 'To Do', dueDate: '2026-11-20T00:00:00Z' }),
      makeTask({ id: 'blocker', title: 'Blocker', status: 'In Progress', dueDate: '2026-11-12T00:00:00Z' }),
      makeTask({ id: 'blocked', title: 'Blocked', status: 'To Do', dueDate: '2026-11-15T00:00:00Z', blockedBy: ['blocker', 'done-old', 'missing'] }),
      makeTask({ id: 'overdue', title: 'Overdue', status: 'To Do', dueDate: '2026-11-08T00:00:00Z' }),
      makeTask({ id: 'done-due', title: 'Done due', status: 'Done', dueDate: '2026-11-05T00:00:00Z' }),
    ];
    const before = ids(list);
    const pulse = projectPulse(list, now);
    expect(pulse.total).toBe(6);
    expect(pulse).toMatchObject({ open: 4, late: 1, blocked: 1, done: 2 });
    expect(pulse.beats.map((b) => b.id)).toEqual(['overdue', 'blocked', 'blocker', 'todo', 'done-old', 'done-due']);
    expect(pulse.beats[0]).toEqual({ id: 'overdue', tone: 'late', blocked: false });
    expect(pulse.beats[1]).toEqual({ id: 'blocked', tone: 'todo', blocked: true });
    expect(pulse.beats[2]).toEqual({ id: 'blocker', tone: 'doing', blocked: false });
    expect(pulse.beats[3]).toEqual({ id: 'todo', tone: 'todo', blocked: false });
    expect(pulse.beats.slice(4).map((b) => b.tone)).toEqual(['done', 'done']);
    expect(ids(list)).toEqual(before); // input untouched
  });

  test('Done tasks are never late or blocked, and equal ranks fall back to due date then title', () => {
    const done = makeTask({ id: 'done', title: 'Done', status: 'Done', dueDate: '2026-11-01T00:00:00Z', blockedBy: ['open'] });
    const open = makeTask({ id: 'open', title: 'Open', status: 'To Do', dueDate: '2026-11-20T00:00:00Z' });
    const lateDone = makeTask({ id: 'late-done', title: 'Late done', status: 'Done', dueDate: '2026-11-01T00:00:00Z' });
    const b = makeTask({ id: 'b', title: 'Beta', status: 'To Do', dueDate: '2026-11-20T00:00:00Z' });
    const a = makeTask({ id: 'a', title: 'Alpha', status: 'To Do', dueDate: '2026-11-20T00:00:00Z' });
    const early = makeTask({ id: 'early', title: 'Early', status: 'To Do', dueDate: '2026-11-19T00:00:00Z' });
    const pulse = projectPulse([done, open, lateDone, b, a, early], now);
    expect(pulse.late).toBe(0);
    expect(pulse.blocked).toBe(0);
    expect(pulse.beats.find((beat) => beat.id === 'done')).toEqual({ id: 'done', tone: 'done', blocked: false });
    // open tasks ordered by due date, then title; done tasks follow.
    expect(pulse.beats.map((beat) => beat.id)).toEqual(['early', 'a', 'b', 'open', 'done', 'late-done']);
    expect(pulse.beats.find((beat) => beat.id === 'open').blocked).toBe(false); // its only blocker is itself/Done? open is referenced by done only, so not blocked
  });
});
