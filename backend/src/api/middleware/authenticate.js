const { UnauthorizedError } = require('../../domain/errors');

/**
 * Builds the middleware that protects every private route.
 *
 * requires: tokenService has verify(token)
 * effects:  returns a middleware that reads "Authorization: Bearer <token>",
 *           puts { id, role, name } on req.user and calls next();
 *           a missing or bad token → next(UnauthorizedError) → 401
 * modifies: req.user
 */
function createAuthenticate(tokenService) {
  return (req, _res, next) => {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !token) return next(new UnauthorizedError());
    try {
      req.user = tokenService.verify(token);
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = { createAuthenticate };
