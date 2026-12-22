const { Router } = require('express');
const { asyncHandler } = require('../asyncHandler');

// v2 activity timeline routes.
module.exports = function activityRoutes({ activityService }) {
  const router = Router();
  router.get('/tasks/:id/activity', asyncHandler(async (req, res) =>
    res.json(await activityService.listForTask(req.user, req.params.id))));
  return router;
};
