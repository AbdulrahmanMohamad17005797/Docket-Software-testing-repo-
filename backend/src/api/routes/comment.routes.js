const { Router } = require('express');
const { asyncHandler } = require('../asyncHandler');

// FR3 comment routes (Mahmoud).
module.exports = function commentRoutes({ commentService }) {
  const router = Router();
  router.get('/tasks/:id/comments', asyncHandler(async (req, res) =>
    res.json(await commentService.list(req.user, req.params.id))));
  router.post('/tasks/:id/comments', asyncHandler(async (req, res) =>
    res.status(201).json(await commentService.add(req.user, req.params.id, req.body?.text))));
  return router;
};
