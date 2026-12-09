const jwt = require('jsonwebtoken');
const { UnauthorizedError } = require('../domain/errors');

// Named instead of a magic value (Lab 4): how long a login stays valid.
const TOKEN_LIFETIME = '8h';

/**
 * requires: secret is a non-empty string
 * effects:  returns { sign, verify } for JSON Web Tokens that carry { id, role, name }
 * modifies: nothing
 */
function createTokenService({ secret, expiresIn = TOKEN_LIFETIME }) {
  return {
    sign: (user) => jwt.sign({ id: user.id, role: user.role, name: user.name }, secret, { expiresIn }),
    verify(token) {
      try {
        const { id, role, name } = jwt.verify(token, secret);
        return { id, role, name };
      } catch {
        throw new UnauthorizedError('Invalid or expired token');
      }
    },
  };
}

module.exports = { createTokenService };
