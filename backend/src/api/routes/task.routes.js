const { Router } = require('express');
const { asyncHandler } = require('../asyncHandler');
const { requireManager } = require('../middleware/requireRole');

/*
 * Task routes (API layer, Figure 1). Routes only translate HTTP ↔ service calls;
 * every rule lives in TaskService (separation of concerns).
 */
module.exports = function taskRoutes({ taskService }) {
  const router = Router();

  // Omar, Phase 1
  router.get('/projects', asyncHandler(async (req, res) => res.json(await taskService.listProjects(req.user))));
  router.get('/projects/:id/tasks', asyncHandler(async (req, res) =>
    res.json(await taskService.listByProject(req.user, req.params.id))));

  // Abdulrahman, Phase 2 (FR1 + NFR1)
  router.post('/tasks', requireManager, asyncHandler(async (req, res) =>
    res.status(201).json(await taskService.create(req.user, req.body ?? {}))));
  router.delete('/tasks/:id', requireManager, asyncHandler(async (req, res) => {
    await taskService.remove(req.user, req.params.id);
    res.status(204).end();
  }));

  // Milestone 3 (FR7 + NFR1): edit or reassign
  router.patch('/tasks/:id', requireManager, asyncHandler(async (req, res) =>
    res.json(await taskService.update(req.user, req.params.id, req.body ?? {}))));

  // Hassan, Phase 2 (FR2)
  router.patch('/tasks/:id/status', asyncHandler(async (req, res) =>
    res.json(await taskService.changeStatus(req.user, req.params.id, req.body?.status))));

  // v2: reopen a finished task (assignee or manager)
  router.post('/tasks/:id/reopen', asyncHandler(async (req, res) =>
    res.json(await taskService.reopen(req.user, req.params.id))));

  // v2: dependencies (manager sets which tasks block this one)
  router.put('/tasks/:id/dependencies', requireManager, asyncHandler(async (req, res) =>
    res.json(await taskService.setDependencies(req.user, req.params.id, req.body?.blockedBy))));

  // Zeyad, Phase 2 (FR5)
  router.patch('/tasks/:id/recurrence', requireManager, asyncHandler(async (req, res) =>
    res.json(await taskService.setRecurrence(req.user, req.params.id, req.body?.recurrence))));

  return router;
};
