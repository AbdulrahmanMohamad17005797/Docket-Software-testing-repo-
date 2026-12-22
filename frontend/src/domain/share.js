/** v2 — share-link URL helpers (pure, testable without a browser). */

/** Extract the raw token from a public path like `/s/<token>` (also tolerates a trailing slash/query/hash). */
export function shareTokenFromPath(pathname = '') {
  const match = /^\/s\/([^/?#]+)\/?$/.exec(pathname);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

/** Absolute public URL for a raw token. The origin comes from the browser unless supplied (tests). */
export function shareUrl(token, origin = typeof window !== 'undefined' ? window.location.origin : '') {
  return `${origin}/s/${token}`;
}
