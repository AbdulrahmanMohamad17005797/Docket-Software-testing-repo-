import { describe, expect, test } from 'vitest';
import { shareTokenFromPath, shareUrl } from './share';

describe('v2 - share link paths', () => {
  test('extracts the token from /s/<token>, with optional trailing slash', () => {
    expect(shareTokenFromPath('/s/abc_DEF-123')).toBe('abc_DEF-123');
    expect(shareTokenFromPath('/s/abc_DEF-123/')).toBe('abc_DEF-123');
    expect(shareTokenFromPath('/s/tok%2Fen')).toBe('tok/en');
  });

  test('returns null for non-share paths', () => {
    expect(shareTokenFromPath('/')).toBeNull();
    expect(shareTokenFromPath('/s/')).toBeNull();
    expect(shareTokenFromPath('/share/abc')).toBeNull();
    expect(shareTokenFromPath('/s/abc/extra')).toBeNull();
  });

  test('builds the absolute public URL from a token and origin', () => {
    expect(shareUrl('tok', 'https://docket.example')).toBe('https://docket.example/s/tok');
  });
});
