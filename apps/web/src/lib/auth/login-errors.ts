/**
 * Login page error notices — maps `?error=` codes set by the auth routes
 * (api/auth/callback) to user-facing messages. Kept in a lib so both the
 * server component and tests can import it (vitest only picks up *.test.ts,
 * and a page component shouldn't export non-route symbols).
 */
export const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  not_approved: "Your account isn't approved for this workspace yet — ask your admin for an invite.",
  state_mismatch: 'Sign-in could not be verified (state mismatch). Please try again.',
  auth_failed: 'Sign-in failed. Please try again, or contact your admin if it persists.',
  no_session: 'Sign-in failed. Please try again, or contact your admin if it persists.',
  missing_code: 'Sign-in failed. Please try again, or contact your admin if it persists.',
};

/** Returns the notice for an error code, or null for unknown/absent codes. */
export function errorMessage(code: string | undefined | null): string | null {
  if (!code) return null;
  return LOGIN_ERROR_MESSAGES[code] ?? null;
}
