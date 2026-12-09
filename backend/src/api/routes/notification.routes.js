const { Router } = require('express');
const { asyncHandler } = require('../asyncHandler');

// FR4 notification routes (Kirolous).
module.exports = function notificationRoutes({ notificationService }) {
  const router = Router();
  router.get('/notifications', asyncHandler(async (req, res) => res.json(await notificationService.listFor(req.user))));
  router.patch('/notifications/:id/read', asyncHandler(async (req, res) =>
    res.json(await notificationService.markRead(req.user, req.params.id))));
  return router;
};
