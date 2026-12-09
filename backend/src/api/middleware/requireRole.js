const { ForbiddenError } = require('../../domain/errors');
const { ROLES } = require('../../domain/constants');

/**
 * NFR1 role check — a CURRIED higher-order function (Lab 4):
 *   requireRole(role)                  → returns an Express middleware
 *   requireRole(role)(req, res, next)  → runs the check
 *
 * requires: req.user was set by authenticate
 * effects:  calls next() if req.user.role === role, otherwise next(ForbiddenError) → 403
 * modifies: nothing
 */
const requireRole = (role) => (req, _res, next) =>
  (req.user.role === role ? next() : next(new ForbiddenError(`Only a ${role} can do this`)));

// PARTIAL APPLICATION (Lab 4): the role is fixed once, giving a ready-made middleware for every manager route.
const requireManager = requireRole(ROLES.MANAGER);

module.exports = { requireRole, requireManager };
