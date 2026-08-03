/**
 * MCP API key hashing — real crypto logic imported from mcpKey.ts (also used by
 * resolveApiKey() in routes/mcp.ts), not re-derived here.
 * TC-U-048 through TC-U-052
 */
import { describe, it, expect } from 'vitest';
import { hashTokenToBuffer, compareTokenHashes } from './mcpKey.js';

describe('hashTokenToBuffer', () => {
  it('TC-U-048: same raw token produces the same hash buffer', () => {
    const token = 'crbl_live_test_token_abc123';
    expect(hashTokenToBuffer(token).equals(hashTokenToBuffer(token))).toBe(true);
  });

  it('TC-U-049: different tokens produce different hash buffers', () => {
    const hashA = hashTokenToBuffer('token-A');
    const hashB = hashTokenToBuffer('token-B');
    expect(hashA.equals(hashB)).toBe(false);
  });

  it('produces a 64-byte buffer (SHA-256 hex digest represented as UTF-8 bytes)', () => {
    // 32-byte digest -> 64 hex characters -> 64 UTF-8 bytes. This is the exact
    // encoding mcp_api_keys.key_hash is expected to be stored/compared in.
    expect(hashTokenToBuffer('crbl_live_test_token_abc123').length).toBe(64);
  });
});

describe('compareTokenHashes', () => {
  it('TC-U-050: returns true for identical hashes', () => {
    const hash = hashTokenToBuffer('crbl_live_test_token_abc123');
    expect(compareTokenHashes(hash, hash)).toBe(true);
  });

  it('TC-U-051: returns false for different hashes', () => {
    const hashA = hashTokenToBuffer('token-A');
    const hashB = hashTokenToBuffer('token-B');
    expect(compareTokenHashes(hashA, hashB)).toBe(false);
  });

  it('TC-U-052: length mismatch returns false without throwing', () => {
    const short = Buffer.from('short');
    const long = hashTokenToBuffer('a-much-longer-token-value-here');
    expect(() => compareTokenHashes(short, long)).not.toThrow();
    expect(compareTokenHashes(short, long)).toBe(false);
  });
});
