/**
 * Auth guard tests:
 * 1. Middleware dev-bypass predicate — mirror-of-implementation style per repo
 *    convention (middleware.ts can't be imported under the node environment).
 *    MUST stay in sync with the predicate in apps/web/src/middleware.ts:
 *    the bypass is honored iff NODE_ENV !== 'production' AND CRUCIBLE_DEV_SESSION is set.
 * 2. Login page error-code mapping — imported directly from
 *    @/lib/auth/login-errors (used by app/login/page.tsx).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { errorMessage, LOGIN_ERROR_MESSAGES } from './login-errors';

// Mirror of the predicate in apps/web/src/middleware.ts — keep in sync.
function devBypassHonored(): boolean {
  return Boolean(process.env['NODE_ENV'] !== 'production' && process.env['CRUCIBLE_DEV_SESSION']);
}

describe('middleware dev-bypass predicate', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('honors the bypass outside production when CRUCIBLE_DEV_SESSION is set', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('CRUCIBLE_DEV_SESSION', 'dev-user-001:local-tenant-001:admin');
    expect(devBypassHonored()).toBe(true);
  });

  it('ignores the bypass in production even when CRUCIBLE_DEV_SESSION is set', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('CRUCIBLE_DEV_SESSION', 'dev-user-001:local-tenant-001:admin');
    expect(devBypassHonored()).toBe(false);
  });

  it('does nothing outside production when CRUCIBLE_DEV_SESSION is unset', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('CRUCIBLE_DEV_SESSION', '');
    expect(devBypassHonored()).toBe(false);
  });
});

describe('login error mapping', () => {
  it('maps not_approved to the approval notice', () => {
    expect(errorMessage('not_approved'))
      .toBe("Your account isn't approved for this workspace yet — ask your admin for an invite.");
  });

  it('maps state_mismatch to the verification notice', () => {
    expect(errorMessage('state_mismatch'))
      .toBe('Sign-in could not be verified (state mismatch). Please try again.');
  });

  it.each(['auth_failed', 'no_session', 'missing_code'])('maps %s to the generic failure notice', (code) => {
    expect(errorMessage(code))
      .toBe('Sign-in failed. Please try again, or contact your admin if it persists.');
  });

  it('returns null for unknown codes', () => {
    expect(errorMessage('something_else')).toBeNull();
  });

  it('returns null for absent/empty codes', () => {
    expect(errorMessage(undefined)).toBeNull();
    expect(errorMessage(null)).toBeNull();
    expect(errorMessage('')).toBeNull();
  });

  it('never leaks a raw error code as the message', () => {
    for (const message of Object.values(LOGIN_ERROR_MESSAGES)) {
      expect(message).not.toMatch(/error=/);
    }
  });
});
