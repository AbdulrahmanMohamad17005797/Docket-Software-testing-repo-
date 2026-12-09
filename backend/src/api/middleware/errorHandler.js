const { AppError, NotFoundError } = require('../../domain/errors');

/**
 * requires: nothing
 * effects:  passes a NotFoundError (404) to the error handler for any route that does not exist
 * modifies: nothing
 */
const notFound = (_req, _res, next) => next(new NotFoundError('Route not found'));

/**
 * The only place that turns errors into HTTP responses.
 *
 * requires: error is any thrown value
 * effects:  AppError → its own status with { error: message };
 *           broken JSON body → 400; anything else → 500 (and the real error is logged)
 * modifies: the HTTP response
 */
// Express needs all 4 parameters (even the unused _next) to know this is an error handler.
function errorHandler(error, _req, res, _next) {
  if (error instanceof AppError) return res.status(error.status).json({ error: error.message });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
  console.error(error);
  return res.status(500).json({ error: 'Internal server error' });
}

module.exports = { notFound, errorHandler };
