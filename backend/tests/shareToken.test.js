const crypto = require('crypto');
const { generateShareToken, hashShareToken } = require('../src/security/shareToken');

// v2 — share link tokens: 256 bits of randomness, URL-safe, only the hash is ever stored.
describe('v2 - share tokens', () => {
  test('a token is a long URL-safe random string', () => {
    const token = generateShareToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(generateShareToken()).not.toBe(token);
  });

  test('hashing is deterministic SHA-256 hex and never equals the raw token', () => {
    const token = 'example-token-value';
    const expected = crypto.createHash('sha256').update(token).digest('hex');
    expect(hashShareToken(token)).toBe(expected);
    expect(hashShareToken(token)).toBe(hashShareToken(token));
    expect(hashShareToken(token)).not.toBe(token);
    expect(hashShareToken(token)).toMatch(/^[0-9a-f]{64}$/);
  });
});
