const { STATUS } = require('./constants');

/*
 * v2 — dependency rules as PURE functions: no repository, no service, easy to test.
 * A task's `blockedBy` lists the tasks that must reach Done before it can start.
 */

/**
 * requires: tasks = array of { id, blockedBy? }; taskId = the task being changed;
 *           blockedBy = the proposed new blocker ids for taskId
 * effects:  returns true when replacing taskId's blockers with `blockedBy` would create a cycle,
 *           i.e. following "waits for" edges from a blocker of taskId eventually returns to taskId.
 *           Iterative depth-first search with a visited set (also safe if the data already has a cycle
 *           somewhere else). A blocker id with no task entry is ignored.
 * modifies: nothing (pure)
 */
function wouldCreateCycle(tasks, taskId, blockedBy) {
  const graph = new Map(tasks.map((task) => [task.id, task.blockedBy ?? []]));
  graph.set(taskId, blockedBy);

  const visited = new Set();
  const stack = [...blockedBy];
  while (stack.length) {
    const id = stack.pop();
    if (id === taskId) return true;
    if (visited.has(id)) continue;
    visited.add(id);
    for (const next of graph.get(id) ?? []) stack.push(next);
  }
  return false;
}

/**
 * requires: task = { blockedBy? }; tasks = all tasks of the same project
 * effects:  returns the blockers of `task` that are not Done yet (missing ids are ignored)
 * modifies: nothing (pure)
 */
function blockingTasks(task, tasks) {
  const byId = new Map(tasks.map((item) => [item.id, item]));
  return (task.blockedBy ?? [])
    .map((id) => byId.get(id))
    .filter((blocker) => blocker && blocker.status !== STATUS.DONE);
}

module.exports = { wouldCreateCycle, blockingTasks };
