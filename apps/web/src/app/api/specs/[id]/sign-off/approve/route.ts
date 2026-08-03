/**
 * Record a sign-off approval. When all approvers approve, generates an immutable
 * ApprovalCertificate embedded in the SpecVersion (SOC 2 evidence artifact).
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { isAuthorizedTechLead } from '@/lib/auth/isAuthorizedTechLead';
import { getTenantDb, signOffWorkflows, signOffApprovals, approvalCertificates, specVersions } from '@crucible/db';
import { eq, and, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';

const ApproveSchema = z.object({
  reviewerRole: z.enum(['compliance', 'legal', 'risk', 'domain_sme', 'tech_lead', 'product_owner', 'principal_engineer']),
  layer: z.enum(['L1', 'L2', 'L3', 'L4', 'L5']).optional(),
  notes: z.string().max(2000).optional(),
}).refine((d) => d.reviewerRole !== 'tech_lead' || d.layer !== undefined, {
  message: 'layer is required when reviewerRole is tech_lead',
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const body = await request.json().catch(() => null);
  const parsed = ApproveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'Invalid input', detail: parsed.error.flatten(), timestamp: new Date().toISOString() },
      { status: 400 }
    );
  }

  if (parsed.data.reviewerRole === 'tech_lead' && !(await isAuthorizedTechLead(session, specId))) {
    return NextResponse.json(
      { error: 'FORBIDDEN', message: 'Only an admin or the owning team\'s lead may approve as Tech Lead', timestamp: new Date().toISOString() },
      { status: 403 }
    );
  }

  const engineeringGateRoles = ['product_owner', 'principal_engineer'] as const;
  if (engineeringGateRoles.includes(parsed.data.reviewerRole as typeof engineeringGateRoles[number])) {
    if (session.role !== 'admin' && session.role !== 'reviewer') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only an admin or reviewer may approve as Product Owner or Principal Engineer', timestamp: new Date().toISOString() },
        { status: 403 }
      );
    }
  }

  const db = getTenantDb(session.tenantId);
  const [workflow] = await db.select().from(signOffWorkflows)
    .where(eq(signOffWorkflows.specId, specId)).limit(1);

  if (!workflow || workflow.status !== 'in_review') {
    return NextResponse.json(
      { error: 'NOT_FOUND', message: 'No active sign-off workflow', timestamp: new Date().toISOString() },
      { status: 404 }
    );
  }

  const approvalMatch = parsed.data.layer !== undefined
    ? and(eq(signOffApprovals.workflowId, workflow.id), eq(signOffApprovals.reviewerRole, parsed.data.reviewerRole), eq(signOffApprovals.layer, parsed.data.layer))
    : and(eq(signOffApprovals.workflowId, workflow.id), eq(signOffApprovals.reviewerRole, parsed.data.reviewerRole), isNull(signOffApprovals.layer));

  const [approval] = await db.select().from(signOffApprovals).where(approvalMatch).limit(1);

  if (!approval || approval.status !== 'pending') {
    return NextResponse.json(
      { error: 'CONFLICT', message: 'Approval not pending for this role', timestamp: new Date().toISOString() },
      { status: 409 }
    );
  }

  const now = new Date();
  await db.update(signOffApprovals)
    .set({ status: 'approved', reviewerId: session.userId, approvedAt: now, notes: parsed.data.notes ?? null, updatedAt: now })
    .where(eq(signOffApprovals.id, approval.id));

  // Engineering-gate roles (tech_lead, product_owner, principal_engineer) are
  // checked directly by the publish route. They are independent of the SOC 2
  // approval certificate and never count toward or trigger certificate generation.
  const ENGINEERING_ROLES = ['tech_lead', 'product_owner', 'principal_engineer'];
  if (ENGINEERING_ROLES.includes(parsed.data.reviewerRole)) {
    const sameRoleApprovals = await db.select().from(signOffApprovals)
      .where(and(eq(signOffApprovals.workflowId, workflow.id), eq(signOffApprovals.reviewerRole, parsed.data.reviewerRole)));
    const remaining = sameRoleApprovals.filter((a) => a.id !== approval.id && a.status === 'pending').length;
    return NextResponse.json({ approved: true, layer: parsed.data.layer ?? null, remaining, allApproved: remaining === 0 });
  }

  const allApprovals = (await db.select().from(signOffApprovals)
    .where(eq(signOffApprovals.workflowId, workflow.id)))
    .filter((a) => !ENGINEERING_ROLES.includes(a.reviewerRole));
  const allApproved = allApprovals.every((a) => a.id === approval.id ? true : a.status === 'approved');

  if (allApproved) {
    const certificateId = randomUUID();
    const snapshot = allApprovals.map((a) => ({
      role: a.reviewerRole,
      reviewerId: a.id === approval.id ? session.userId : a.reviewerId,
      approvedAt: a.id === approval.id ? now.toISOString() : a.approvedAt?.toISOString(),
    }));

    await db.transaction(async (tx) => {
      // Append-only: never updated after creation (SOC 2 evidence)
      await tx.insert(approvalCertificates).values({
        id: certificateId, workflowId: workflow.id,
        specVersionId: workflow.specVersionId,
        approversSnapshot: snapshot, generatedAt: now,
      });
      await tx.update(signOffWorkflows)
        .set({ status: 'approved', completedAt: now, updatedAt: now })
        .where(eq(signOffWorkflows.id, workflow.id));
      await tx.update(specVersions)
        .set({ approvalCertificateId: certificateId, updatedAt: now })
        .where(eq(specVersions.id, workflow.specVersionId));
    });

    return NextResponse.json({ approved: true, certificateId, allApproved: true });
  }

  const remaining = allApprovals.filter((a) => a.id !== approval.id && a.status === 'pending').length;
  return NextResponse.json({ approved: false, remaining, allApproved: false });
}
