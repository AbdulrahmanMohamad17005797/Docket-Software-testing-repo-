const { Router } = require('express');
const { asyncHandler } = require('../asyncHandler');
const { requireManager } = require('../middleware/requireRole');

// FR6 report route (Omar). Manager only (NFR1).
module.exports = function reportRoutes({ reportService }) {
  const router = Router();
  router.get('/projects/:id/report', requireManager, asyncHandler(async (req, res) =>
    res.json(await reportService.forProject(req.user, req.params.id))));
  return router;
};
