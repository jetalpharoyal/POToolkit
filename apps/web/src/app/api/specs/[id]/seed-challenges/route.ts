/**
 * POST /api/specs/[id]/seed-challenges
 * Seeds open questions from grounding as foundation_input challenges, plus any
 * ⚠ OPEN impact-map rows as blocking high-severity challenges.
 * Called when the user advances past idea_capture — ensures grounding unknowns
 * surface as actionable challenge cards in the first session.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { getTenantDb, specs, challenges } from '@crucible/db';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

const Body = z.object({
  questions: z.array(z.string().min(5)).min(1).max(20),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const [spec] = await db
    .select({ id: specs.id, authorId: specs.authorId, impactMap: specs.impactMap })
    .from(specs).where(eq(specs.id, specId)).limit(1);

  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  const access = await resolveSpecAccess(db, spec, session);
  if (!hasCapability(access, 'edit')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'INVALID' }, { status: 400 });

  const now = new Date();
  const rows = body.data.questions.map(q => ({
    id: randomUUID(),
    specId,
    source: 'ai_phase_gate' as const,
    type: 'assumption' as const,
    severity: 'medium' as const,
    phase: 'foundation_input',
    title: q.length > 80 ? q.slice(0, 77) + '…' : q,
    description: q,
    suggestion: 'Address this in your Foundation Input dimensions before starting the challenge session.',
    status: 'open' as const,
    isBlocking: false,
    createdAt: now,
    updatedAt: now,
  }));

  await db.insert(challenges).values(rows);

  // ⚠ OPEN impact-map rows become blocking challenges — unresolved current-state
  // conflicts must be addressed before publish.
  const openImpactRows = (spec.impactMap ?? []).filter(r => r.deltaType === 'OPEN');
  const impactRows = openImpactRows.map(r => {
    const title = `Resolve current-state conflict: ${r.stableKey}`;
    return {
      id: randomUUID(),
      specId,
      source: 'ai_phase_gate' as const,
      type: 'assumption' as const,
      severity: 'high' as const,
      phase: 'foundation_input',
      title: title.length > 80 ? title.slice(0, 77) + '…' : title,
      description: `${r.note} (from impact map)`,
      suggestion: 'Resolve how your idea relates to this current-state element before publish.',
      status: 'open' as const,
      isBlocking: true,
      createdAt: now,
      updatedAt: now,
    };
  });

  if (impactRows.length > 0) {
    await db.insert(challenges).values(impactRows);
  }

  return NextResponse.json({ seeded: rows.length, impactSeeded: impactRows.length });
}
