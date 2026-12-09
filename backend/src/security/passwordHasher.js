const bcrypt = require('bcryptjs');

// Named instead of a magic number (Lab 4): how hard bcrypt works to hash a password.
const SALT_ROUNDS = 10;

/**
 * requires: nothing
 * effects:  returns { hash, compare } backed by bcrypt — passwords are never stored as plain text
 * modifies: nothing
 */
function createPasswordHasher(rounds = SALT_ROUNDS) {
  return {
    hash: (plain) => bcrypt.hash(plain, rounds),
    compare: (plain, hash) => bcrypt.compare(plain, hash),
  };
}

module.exports = { createPasswordHasher };
