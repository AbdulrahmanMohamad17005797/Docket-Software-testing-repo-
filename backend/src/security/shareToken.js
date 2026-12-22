const crypto = require('crypto');

/*
 * v2 — share link tokens.
 * 32 random bytes give 256 bits of entropy; base64url keeps the token safe in a URL path.
 * Only the SHA-256 hash is stored, so a database leak does not reveal usable link tokens.
 */
const generateShareToken = () => crypto.randomBytes(32).toString('base64url');
const hashShareToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

module.exports = { generateShareToken, hashShareToken };
