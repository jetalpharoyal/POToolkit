/**
 * Sign-off workflow API — FR-NEW-011.
 * POST: initiate sign-off workflow for a regulated spec.
 * GET: get current sign-off status.
 * Role-differentiated routing: compliance→L3/L5 (5d), legal→L1/L3 (10d), risk→L3/L4 (3d).
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, signOffWorkflows, signOffApprovals, specVersions } from '@crucible/db';
import { eq, and } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { addBusinessDays } from '@/lib/date';

const ROLE_CONFIG: Record<string, { layersToReview: string[]; slaDays: number }> = {
  compliance: { layersToReview: ['L3', 'L5'], slaDays: 5 },
  legal: { layersToReview: ['L1', 'L3'], slaDays: 10 },
  risk: { layersToReview: ['L3', 'L4'], slaDays: 3 },
  domain_sme: { layersToReview: ['L2', 'L4', 'L5'], slaDays: 3 },
};

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin' && session.role !== 'reviewer') {
    return NextResponse.json(
      { error: 'FORBIDDEN', message: 'Only admin or reviewer roles can initiate sign-off', timestamp: new Date().toISOString() },
      { status: 403 }
    );
  }

  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const [version] = await db.select().from(specVersions)
    .where(and(eq(specVersions.specId, specId), eq(specVersions.status, 'draft')))
    .limit(1);

  if (!version) {
    return NextResponse.json(
      { error: 'NOT_FOUND', message: 'No draft spec version found', timestamp: new Date().toISOString() },
      { status: 404 }
    );
  }

  const body = await request.json().catch(() => ({})) as { roles?: string[] };
  const roles = body.roles ?? ['compliance', 'legal', 'risk'];
  const invalidRoles = roles.filter((r) => !ROLE_CONFIG[r]);
  if (invalidRoles.length > 0) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: `Unknown roles: ${invalidRoles.join(', ')}`, timestamp: new Date().toISOString() },
      { status: 400 }
    );
  }

  const now = new Date();

  const [existing] = await db.select().from(signOffWorkflows)
    .where(eq(signOffWorkflows.specVersionId, version.id)).limit(1);

  if (existing) {
    // synthesize/route.ts auto-seeds a workflow with tech_lead rows at draft
    // creation — this is the normal case, not a conflict. Append rows for any
    // requested role that doesn't already have one (idempotent).
    const existingApprovals = await db.select({ reviewerRole: signOffApprovals.reviewerRole })
      .from(signOffApprovals).where(eq(signOffApprovals.workflowId, existing.id));
    const existingRoleSet = new Set(existingApprovals.map((a) => a.reviewerRole));
    const newRoles = roles.filter((r) => !existingRoleSet.has(r));

    if (newRoles.length === 0) {
      return NextResponse.json({ workflowId: existing.id, specVersionId: version.id, roles: [] });
    }

    await db.transaction(async (tx) => {
      await tx.insert(signOffApprovals).values(
        newRoles.map((role) => ({
          id: randomUUID(), workflowId: existing.id, reviewerRole: role,
          layersToReview: ROLE_CONFIG[role]!.layersToReview,
          status: 'pending' as const,
          slaDeadlineAt: addBusinessDays(now, ROLE_CONFIG[role]!.slaDays),
          createdAt: now, updatedAt: now,
        }))
      );
      const mergedRoles = Array.from(new Set([...(existing.requiredRoles as string[]), ...newRoles]));
      await tx.update(signOffWorkflows).set({ requiredRoles: mergedRoles, updatedAt: now }).where(eq(signOffWorkflows.id, existing.id));
    });

    return NextResponse.json({ workflowId: existing.id, specVersionId: version.id, roles: newRoles }, { status: 201 });
  }

  // No workflow exists yet (e.g. a draft version created before the auto-seed change) — create one.
  const workflowId = randomUUID();
  await db.transaction(async (tx) => {
    await tx.insert(signOffWorkflows).values({
      id: workflowId, specVersionId: version.id, specId,
      status: 'in_review', requiredRoles: roles, createdAt: now, updatedAt: now,
    });
    await tx.insert(signOffApprovals).values(
      roles.map((role) => ({
        id: randomUUID(), workflowId, reviewerRole: role,
        layersToReview: ROLE_CONFIG[role]!.layersToReview,
        status: 'pending' as const,
        slaDeadlineAt: addBusinessDays(now, ROLE_CONFIG[role]!.slaDays),
        createdAt: now, updatedAt: now,
      }))
    );
  });

  return NextResponse.json({ workflowId, specVersionId: version.id, roles }, { status: 201 });
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const [workflow] = await db.select().from(signOffWorkflows)
    .where(eq(signOffWorkflows.specId, specId)).limit(1);

  if (!workflow) return NextResponse.json({ workflowId: null, status: 'not_initiated', approvals: [] });

  const approvals = await db.select().from(signOffApprovals)
    .where(eq(signOffApprovals.workflowId, workflow.id));

  // Auto-migrate specs seeded before the PO/PE role split (old model had 5
  // tech_lead per-layer rows). Only runs on active workflows, inside a
  // transaction with a re-read to narrow the race window for concurrent GETs.
  const hasProductOwner = approvals.some(a => a.reviewerRole === 'product_owner');
  const hasPrincipalEngineer = approvals.some(a => a.reviewerRole === 'principal_engineer');
  if (workflow.status === 'in_review' && (!hasProductOwner || !hasPrincipalEngineer)) {
    const now = new Date();
    await db.transaction(async (tx) => {
      // Re-read inside the transaction to reduce (not eliminate) duplicate-insert race.
      const fresh = await tx.select({ reviewerRole: signOffApprovals.reviewerRole })
        .from(signOffApprovals).where(eq(signOffApprovals.workflowId, workflow.id));
      const freshRoles = new Set(fresh.map(a => a.reviewerRole));
      const toInsert = [];
      if (!freshRoles.has('product_owner')) {
        toInsert.push({
          id: randomUUID(), workflowId: workflow.id, reviewerRole: 'product_owner', layer: null,
          layersToReview: ['L1', 'L2'], status: 'pending' as const,
          slaDeadlineAt: addBusinessDays(now, 3), createdAt: now, updatedAt: now,
        });
      }
      if (!freshRoles.has('principal_engineer')) {
        toInsert.push({
          id: randomUUID(), workflowId: workflow.id, reviewerRole: 'principal_engineer', layer: null,
          layersToReview: ['L3', 'L4', 'L5'], status: 'pending' as const,
          slaDeadlineAt: addBusinessDays(now, 3), createdAt: now, updatedAt: now,
        });
      }
      if (toInsert.length > 0) {
        await tx.insert(signOffApprovals).values(toInsert);
        approvals.push(...(toInsert as typeof approvals));
      }
    });
  }

  // De-duplicate by role before returning — defence-in-depth against any duplicate
  // rows from concurrent GETs, preferring 'approved' rows over 'pending'.
  const seen = new Map<string, typeof approvals[0]>();
  for (const a of approvals) {
    const prev = seen.get(a.reviewerRole);
    if (!prev || a.status === 'approved') seen.set(a.reviewerRole, a);
  }

  return NextResponse.json({ workflowId: workflow.id, status: workflow.status, approvals: Array.from(seen.values()) });
}
