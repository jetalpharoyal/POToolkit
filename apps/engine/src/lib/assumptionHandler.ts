import { randomUUID } from 'node:crypto';
import type { ChallengeResponsePayload } from '@crucible/types';
import { getTenantDb, assumptions, challengeLedger } from '@crucible/db';
import { eq } from 'drizzle-orm';

export interface DeferralValidationResult {
  valid: boolean;
  error?: string;
}

/** BR-006 enforcement: owner and date are mandatory for deferral. */
export function validateDeferral(payload: ChallengeResponsePayload): DeferralValidationResult {
  if (payload.resolutionType !== 'defer') {
    return { valid: true };
  }
  if (!payload.deferOwner || payload.deferOwner.trim().length === 0) {
    return { valid: false, error: 'Deferral requires a named owner (BR-006). Who is responsible for resolving this?' };
  }
  if (!payload.deferDueDate) {
    return { valid: false, error: 'Deferral requires a due date (BR-006). By when must this be resolved?' };
  }
  const dueDate = new Date(payload.deferDueDate);
  if (isNaN(dueDate.getTime()) || dueDate <= new Date()) {
    return { valid: false, error: 'Due date must be a valid future date.' };
  }
  return { valid: true };
}

export async function handleDeferral(opts: {
  tenantId: string;
  specId: string;
  challengeId: string;
  challengeText: string;
  payload: ChallengeResponsePayload;
}): Promise<{ assumptionId: string }> {
  const { tenantId, specId, challengeId, challengeText, payload } = opts;

  const validation = validateDeferral(payload);
  if (!validation.valid) throw new Error(validation.error);

  const assumptionId = randomUUID();
  const db = getTenantDb(tenantId);

  await db.transaction(async (tx) => {
    await tx.insert(assumptions).values({
      id: assumptionId,
      specId,
      text: `[Deferred challenge] ${challengeText} — ${payload.responseText}`,
      owner: payload.deferOwner!,
      confidencePct: 50,
      expiresAt: new Date(payload.deferDueDate!),
      status: 'open',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await tx
      .update(challengeLedger)
      .set({
        response: payload.responseText,
        resolutionType: 'defer',
      })
      .where(eq(challengeLedger.id, challengeId));
  });

  return { assumptionId };
}
