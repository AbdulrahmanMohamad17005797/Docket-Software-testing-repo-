const { STATUS } = require('../../src/domain/constants');
const { wouldCreateCycle, blockingTasks } = require('../../src/domain/dependencies');

// v2 — dependency rules as pure functions (no repository, no service).
describe('v2 - wouldCreateCycle (pure DFS over the blockedBy graph)', () => {
  const task = (id, blockedBy = []) => ({ id, blockedBy });

  test('adding an unrelated blocker does not create a cycle', () => {
    expect(wouldCreateCycle([task('a'), task('b')], 'a', ['b'])).toBe(false);
  });

  test('a task cannot be blocked by itself', () => {
    expect(wouldCreateCycle([task('a')], 'a', ['a'])).toBe(true);
  });

  test('a direct two-task cycle is detected: b waits for a, so a cannot wait for b', () => {
    const tasks = [task('a'), task('b', ['a'])];
    expect(wouldCreateCycle(tasks, 'a', ['b'])).toBe(true);
  });

  test('an indirect cycle is detected: c waits for a, b waits for c, so a cannot wait for b', () => {
    const tasks = [task('a'), task('b', ['c']), task('c', ['a'])];
    expect(wouldCreateCycle(tasks, 'a', ['b'])).toBe(true);
  });

  test('a diamond-shaped graph (shared blocker) is valid', () => {
    const tasks = [task('a'), task('b', ['d']), task('c', ['d']), task('d')];
    expect(wouldCreateCycle(tasks, 'a', ['b', 'c'])).toBe(false);
  });

  test('the proposed list replaces the old blockers of the task', () => {
    // a currently waits for b; moving a to wait only for c (which waits for nothing) is fine.
    const tasks = [task('a', ['b']), task('b'), task('c')];
    expect(wouldCreateCycle(tasks, 'a', ['c'])).toBe(false);
  });

  test('a cycle elsewhere in the project does not loop forever, and reports false for this task', () => {
    const tasks = [task('a'), task('b', ['c']), task('c', ['b'])];
    expect(wouldCreateCycle(tasks, 'a', ['b'])).toBe(false);
  });

  test('a blocker with no entry in the task list is ignored safely', () => {
    expect(wouldCreateCycle([task('a')], 'a', ['missing'])).toBe(false);
  });

  test('a task with no blockedBy field is treated as having no blockers', () => {
    expect(wouldCreateCycle([{ id: 'a' }], 'b', ['a'])).toBe(false);
  });
});

describe('v2 - blockingTasks', () => {
  const byId = (...tasks) => tasks;
  const task = (id, status, blockedBy) => ({ id, status, blockedBy });

  test('returns the blockers that are not Done yet', () => {
    const b = task('b', STATUS.TODO);
    const c = task('c', STATUS.DONE);
    const a = task('a', STATUS.TODO, ['b', 'c']);
    expect(blockingTasks(a, byId(a, b, c)).map((item) => item.id)).toEqual(['b']);
  });

  test('a task with no blockers or only finished blockers is not blocked', () => {
    const c = task('c', STATUS.DONE);
    const a = task('a', STATUS.TODO, ['c']);
    expect(blockingTasks(task('x', STATUS.TODO, []), byId(c, a))).toEqual([]);
    expect(blockingTasks(a, byId(c, a))).toEqual([]);
  });

  test('missing blocker ids are ignored (defensive for old data)', () => {
    const a = task('a', STATUS.TODO, ['gone']);
    expect(blockingTasks(a, byId(a))).toEqual([]);
  });

  test('a task with no blockedBy field is not blocked', () => {
    const a = { id: 'a', status: STATUS.TODO };
    expect(blockingTasks(a, byId(a))).toEqual([]);
  });
});
