const { Router } = require('express');
const { asyncHandler } = require('../asyncHandler');
const { requireManager } = require('../middleware/requireRole');

// v2 — public read-only view (mounted before the login check).
function publicShareRoutes({ shareService }) {
  const router = Router();
  router.get('/share/:token', asyncHandler(async (req, res) =>
    res.json(await shareService.view(req.params.token))));
  return router;
}

// v2 — manager share-link management (mounted behind authenticate + requireManager).
function shareRoutes({ shareService }) {
  const router = Router();
  router.post('/projects/:id/shares', requireManager, asyncHandler(async (req, res) =>
    res.status(201).json(await shareService.create(req.user, req.params.id))));
  router.get('/projects/:id/shares', requireManager, asyncHandler(async (req, res) =>
    res.json(await shareService.list(req.user, req.params.id))));
  router.delete('/shares/:id', requireManager, asyncHandler(async (req, res) =>
    res.json(await shareService.revoke(req.user, req.params.id))));
  return router;
}

module.exports = { publicShareRoutes, shareRoutes };
