const { Router } = require('express');
const { asyncHandler } = require('../asyncHandler');

// POST /api/auth/login — the only public route besides /api/health.
module.exports = function authRoutes({ authService }) {
  const router = Router();
  router.post('/login', asyncHandler(async (req, res) => res.json(await authService.login(req.body ?? {}))));
  return router;
};
