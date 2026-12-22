const { Router } = require('express');
const { asyncHandler } = require('../asyncHandler');
const { requireManager } = require('../middleware/requireRole');

// v2 — per-member workload (manager only, consistent with the report's NFR1 rule).
module.exports = function workloadRoutes({ workloadService }) {
  const router = Router();
  router.get('/projects/:id/workload', requireManager, asyncHandler(async (req, res) =>
    res.json(await workloadService.forProject(req.user, req.params.id))));
  return router;
};
