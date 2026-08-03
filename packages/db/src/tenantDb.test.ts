import { describe, it, expect, beforeAll } from 'vitest';
import { getTenantDb } from './tenantDb.js';

beforeAll(() => {
  process.env['DATABASE_URL'] = 'postgresql://test:test@localhost/test';
});

describe('getTenantDb injection guard', () => {
  it('throws on SQL injection attempt', () => {
    expect(() => getTenantDb("'; DROP SCHEMA tenant_x; --")).toThrow('Invalid tenantId');
  });

  it('throws on path traversal', () => {
    expect(() => getTenantDb('../secret')).toThrow('Invalid tenantId');
  });

  it('accepts valid ULID format', () => {
    expect(() => getTenantDb('01ARZ3NDEKTSV4RRFFQ69G5FAV')).not.toThrow();
  });

  it('returns same instance for same tenantId (cache test)', () => {
    const db1 = getTenantDb('01ARZ3NDEKTSV4RRFFQ69G5FAV');
    const db2 = getTenantDb('01ARZ3NDEKTSV4RRFFQ69G5FAV');
    expect(db1).toBe(db2);
  });

  it('rejects tenantId with special characters', () => {
    expect(() => getTenantDb('tenant<script>')).toThrow('Invalid tenantId');
  });
});
