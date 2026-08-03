/**
 * Tests for the dev-auth helpers in @/lib/auth/dev (imported directly —
 * the module is dependency-free). isDevBypassActive/parseDevSessionEnv read
 * process.env, stubbed per test with vi.stubEnv.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { isDevBypassActive, parseDevSessionEnv, slugifyTenantId, uniqueTenantId } from './dev';

afterEach(() => { vi.unstubAllEnvs(); });

describe('isDevBypassActive', () => {
  it('true only when not production AND CRUCIBLE_DEV_SESSION is set', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('CRUCIBLE_DEV_SESSION', 'u:t:admin');
    expect(isDevBypassActive()).toBe(true);
  });

  it('false in production even when CRUCIBLE_DEV_SESSION is set', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('CRUCIBLE_DEV_SESSION', 'u:t:admin');
    expect(isDevBypassActive()).toBe(false);
  });

  it('false without CRUCIBLE_DEV_SESSION', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('CRUCIBLE_DEV_SESSION', '');
    expect(isDevBypassActive()).toBe(false);
  });
});

describe('parseDevSessionEnv', () => {
  it('parses userId:tenantId:role', () => {
    vi.stubEnv('CRUCIBLE_DEV_SESSION', 'dev-user-001:project-001:admin');
    expect(parseDevSessionEnv()).toEqual({ userId: 'dev-user-001', tenantId: 'project-001', role: 'admin' });
  });

  it('null when unset or malformed', () => {
    vi.stubEnv('CRUCIBLE_DEV_SESSION', '');
    expect(parseDevSessionEnv()).toBeNull();
    vi.stubEnv('CRUCIBLE_DEV_SESSION', 'only-two:parts');
    expect(parseDevSessionEnv()).toBeNull();
  });
});

describe('slugifyTenantId', () => {
  it('lowercases and dashes non-alphanumerics', () => {
    expect(slugifyTenantId('Acme Corp!')).toBe('acme-corp');
    expect(slugifyTenantId('  Northgate  Insurance  ')).toBe('northgate-insurance');
  });

  it('strips to empty for symbol-only names', () => {
    expect(slugifyTenantId('!!!')).toBe('');
  });

  it('caps at 40 chars without a trailing dash', () => {
    const slug = slugifyTenantId('a'.repeat(50) + ' corp');
    expect(slug.length).toBeLessThanOrEqual(40);
    expect(slug.endsWith('-')).toBe(false);
  });
});

describe('uniqueTenantId', () => {
  it('returns the slug when free', () => {
    expect(uniqueTenantId('acme', new Set(['other']))).toBe('acme');
  });

  it('suffixes -2, -3… on collision', () => {
    expect(uniqueTenantId('acme', new Set(['acme']))).toBe('acme-2');
    expect(uniqueTenantId('acme', new Set(['acme', 'acme-2']))).toBe('acme-3');
  });
});
