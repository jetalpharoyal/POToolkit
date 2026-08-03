/**
 * Publish gate API — REQ-015, REQ-016.
 * Gates: (1) red-team no blocking findings, (2) no expired unresolved
 *         assumptions + all linked KRs have sourced baselines,
 *         (3) Tech Lead sign-off on all 5 layers (L1-L5).
 * On pass: SpecVersion → published; Spec.phase → published.
 * On fail: 422 with gate failure details.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, specVersions, specs, assumptions, challenges, signOffWorkflows, signOffApprovals, keyResults } from '@crucible/db';
import { eq, and, lt, inArray, or, isNull } from 'drizzle-orm';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  // Only the spec author (or an admin) may publish — publication is irreversible.
  // Within-tenant team isolation: a reviewer or author from a different team
  // must not be able to promote another team's spec to published/API-accessible.
  const [spec] = await db.select({ authorId: specs.authorId, linkedKrIds: specs.linkedKrIds })
    .from(specs).where(eq(specs.id, specId)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (spec.authorId !== session.userId && session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const [version] = await db.select().from(specVersions)
    .where(and(eq(specVersions.specId, specId), eq(specVersions.status, 'draft')))
    .orderBy(specVersions.versionNumber).limit(1);

  if (!version) {
    return NextResponse.json(
      { error: 'NOT_FOUND', message: 'No draft spec version found. Generate the spec artifact first.' },
      { status: 404 }
    );
  }

  const gateFailures: string[] = [];

  // Gate 1a: Red-team must have been run
  const redTeamRan = version.redTeamPassed !== null && version.redTeamPassed !== undefined;
  if (!redTeamRan) {
    gateFailures.push('Red-team review has not been run. Complete the red-team adversarial pass first.');
  }

  // Gates 1b + 2 are independent — run in parallel
  const [blockingChallenges, expiredAssumptions] = await Promise.all([
    redTeamRan
      ? db.select({ id: challenges.id })
          .from(challenges)
          .where(and(
            eq(challenges.specId, specId),
            eq(challenges.source, 'ai_red_team'),
            eq(challenges.isBlocking, true),
            eq(challenges.status, 'open'),
          ))
      : Promise.resolve([] as Array<{ id: string }>),
    db.select({ id: assumptions.id })
      .from(assumptions)
      .where(and(
        eq(assumptions.specId, specId),
        eq(assumptions.status, 'open'),
        lt(assumptions.expiresAt, new Date()),
      )),
  ]);

  if (blockingChallenges.length > 0) {
    gateFailures.push(`Red-team review: ${blockingChallenges.length} blocking challenge(s) must be resolved`);
  }
  if (expiredAssumptions.length > 0) {
    gateFailures.push(`${expiredAssumptions.length} assumption(s) have expired and must be resolved or renewed`);
  }

  // Gate 2b: every linked key result must have a sourced, dated baseline
  const linkedKrIds: string[] = Array.isArray(spec.linkedKrIds) ? spec.linkedKrIds : [];
  const unsourcedKrs = linkedKrIds.length > 0
    ? await db.select({ name: keyResults.name })
        .from(keyResults)
        .where(and(
          inArray(keyResults.id, linkedKrIds),
          or(isNull(keyResults.baselineSource), eq(keyResults.baselineSource, '')),
        ))
    : [];
  if (unsourcedKrs.length > 0) {
    gateFailures.push(`Every target metric needs a sourced, dated baseline. Unsourced: ${unsourcedKrs.map(kr => kr.name).join(', ')}. Add baseline evidence or log a tracked assumption.`);
  }

  // Gate 3: Product Owner (L1+L2) and Principal Engineer (L3-L5) must both
  // approve before the spec can be sent downstream. Auto-seeded at synthesis.
  const [workflow] = await db.select({ id: signOffWorkflows.id })
    .from(signOffWorkflows).where(eq(signOffWorkflows.specVersionId, version.id)).limit(1);

  const engineeringApprovals = workflow
    ? await db.select({ reviewerRole: signOffApprovals.reviewerRole, status: signOffApprovals.status })
        .from(signOffApprovals)
        .where(and(
          eq(signOffApprovals.workflowId, workflow.id),
          // isInArray not needed — just filter in JS since it's at most 2 rows
        ))
    : [];

  const poApproved = engineeringApprovals.some(a => a.reviewerRole === 'product_owner' && a.status === 'approved');
  const peApproved = engineeringApprovals.some(a => a.reviewerRole === 'principal_engineer' && a.status === 'approved');

  if (!poApproved) gateFailures.push('Product Owner sign-off pending (L1 Strategic Intent + L2 Customer Journey)');
  if (!peApproved) gateFailures.push('Principal Engineer sign-off pending (L3 Business Rules + L4 Data Model + L5 Executable Spec)');

  if (gateFailures.length > 0) {
    return NextResponse.json(
      {
        error: 'PUBLISH_GATE_FAILED',
        message: 'The spec cannot be published until all gates pass',
        failures: gateFailures,
        timestamp: new Date().toISOString(),
      },
      { status: 422 }
    );
  }

  const now = new Date();
  await db.transaction(async (tx) => {
    await tx.update(specVersions)
      .set({ status: 'published', publishedAt: now, publishedBy: session.userId, updatedAt: now })
      .where(eq(specVersions.id, version.id));

    await tx.update(specs)
      .set({ phase: 'published', status: 'published', updatedAt: now })
      .where(eq(specs.id, specId));
  });

  return NextResponse.json({
    specId,
    specVersionId: version.id,
    versionNumber: version.versionNumber,
    publishedAt: now.toISOString(),
    message: 'Spec published. Accessible via MCP server.',
  });
}
