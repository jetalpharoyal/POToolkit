/**
 * sessionCheckpoint — TASK-018
 * Flushes active Redis session state to Postgres.
 * Non-blocking: logs errors but never throws (must not crash WebSocket).
 */
import type { RedisSessionState } from '@crucible/types';
import { getTenantDb, elicitationSessions } from '@crucible/db';
import { eq } from 'drizzle-orm';

export async function flushSessionToDb(
  tenantId: string,
  sessionId: string,
  state: RedisSessionState,
): Promise<void> {
  try {
    const db = getTenantDb(tenantId);
    await db
      .update(elicitationSessions)
      .set({
        currentChallengeId: state.currentChallengeId,
        sessionData: state as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      })
      .where(eq(elicitationSessions.id, sessionId));
  } catch (err) {
    console.error('[sessionCheckpoint] flush failed', { tenantId, sessionId, err: String(err) });
  }
}
