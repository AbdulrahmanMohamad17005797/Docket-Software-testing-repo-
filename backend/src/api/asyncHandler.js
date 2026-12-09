/**
 * HIGHER-ORDER FUNCTION (Lecture 3): takes a route handler and returns a new one
 * that sends any error to the error middleware. Without it, every route would repeat
 * the same try / catch (DRY).
 *
 * requires: handler is (req, res, next) => Promise | value
 * effects:  returns a middleware that runs handler and calls next(error) if it fails
 * modifies: nothing
 */
const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

module.exports = { asyncHandler };
