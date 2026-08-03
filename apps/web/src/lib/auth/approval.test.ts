/**
 * Tests the pre-approved-only login gate (@/lib/auth/approval evaluateApproval,
 * used by api/auth/callback/route.ts and lib/auth/session.ts).
 * Pure function — imported directly per repo convention.
 */
import { describe, it, expect } from 'vitest';
import { evaluateApproval } from './approval';

describe('evaluateApproval', () => {
  it('allows an active user with the user role', () => {
    expect(evaluateApproval({
      user: { role: 'admin', status: 'active' },
      invitation: null,
    })).toEqual({ decision: 'allow', role: 'admin' });
  });

  it('allows an active user even when a pending invitation exists', () => {
    expect(evaluateApproval({
      user: { role: 'viewer', status: 'active' },
      invitation: { role: 'expert', status: 'pending' },
    })).toEqual({ decision: 'allow', role: 'viewer' });
  });

  it('provisions a new user with a pending invitation', () => {
    expect(evaluateApproval({
      user: null,
      invitation: { role: 'expert', status: 'pending' },
    })).toEqual({ decision: 'provision', role: 'expert' });
  });

  it('denies a suspended user even when a pending invitation exists', () => {
    expect(evaluateApproval({
      user: { role: 'author', status: 'suspended' },
      invitation: { role: 'expert', status: 'pending' },
    })).toEqual({ decision: 'deny' });
  });

  it('denies an offboarded user', () => {
    expect(evaluateApproval({
      user: { role: 'author', status: 'offboarded' },
      invitation: null,
    })).toEqual({ decision: 'deny' });
  });

  it('denies a new user whose invitation was already accepted', () => {
    expect(evaluateApproval({
      user: null,
      invitation: { role: 'expert', status: 'accepted' },
    })).toEqual({ decision: 'deny' });
  });

  it('denies a new user whose invitation was revoked', () => {
    expect(evaluateApproval({
      user: null,
      invitation: { role: 'expert', status: 'revoked' },
    })).toEqual({ decision: 'deny' });
  });

  it('denies when neither user nor invitation exists', () => {
    expect(evaluateApproval({ user: null, invitation: null })).toEqual({ decision: 'deny' });
  });
});
