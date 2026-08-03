/**
 * MCP API key hashing — the exact algorithm used by resolveApiKey() in routes/mcp.ts.
 * Extracted so the hashing/comparison logic has real, importable unit coverage
 * instead of being re-derived (and potentially drifting) inside a test file.
 */
import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * Hashes a raw MCP API token to the Buffer representation stored/compared as
 * mcp_api_keys.key_hash: a SHA-256 hex digest, then that hex STRING's UTF-8
 * bytes — not the raw 32-byte binary digest. This two-step encoding must match
 * whatever generates key_hash at key-creation time.
 */
export function hashTokenToBuffer(rawToken: string): Buffer {
  const hex = createHash('sha256').update(rawToken, 'utf8').digest('hex');
  return Buffer.from(hex, 'utf8');
}

/** Constant-time comparison of two token-hash buffers. False (not a throw) on length mismatch. */
export function compareTokenHashes(a: Buffer, b: Buffer): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
