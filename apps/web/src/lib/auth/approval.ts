/**
 * Pre-approved-only login gate.
 * Pure decision function shared by the OAuth callback (deny before issuing a
 * session cookie) and getSession (deny on every request). Keep it free of I/O
 * so both call sites and tests can use it directly.
 */

export type ApprovalInput = {
  user: { role: string; status: string } | null;
  invitation: { role: string; status: string } | null;
};

export type ApprovalResult = { decision: 'allow' | 'provision' | 'deny'; role?: string };

/**
 * Rules (exact):
 * - user with status 'active'                      → allow (user's role)
 * - no user AND invitation with status 'pending'   → provision (invitation's role)
 * - everything else                                → deny
 *   (a suspended/offboarded user wins over a pending invitation;
 *    accepted/revoked invitations and unknown users are denied)
 */
export function evaluateApproval({ user, invitation }: ApprovalInput): ApprovalResult {
  if (user?.status === 'active') {
    return { decision: 'allow', role: user.role };
  }
  if (!user && invitation?.status === 'pending') {
    return { decision: 'provision', role: invitation.role };
  }
  return { decision: 'deny' };
}
