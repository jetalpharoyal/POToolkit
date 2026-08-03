/**
 * SOC 2 Evidence Export — for Vanta integration.
 * Admin-only. Produces evidence for Type I/II audit.
 * Phase 1: manual export. Phase 2: Vanta webhook push.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { globalDb, auditMasterLog } from '@crucible/db';
import { eq, gte, lte, and } from 'drizzle-orm';
import { z } from 'zod';

const QuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

const SOC2_CONTROL_MAP: Record<string, string> = {
  'auth.login': 'CC6.1 — Logical Access Controls',
  'auth.logout': 'CC6.1 — Logical Access Controls',
  'auth.failed': 'CC6.1 — Logical Access Controls',
  'llm.zdr_blocked': 'CC6.7 — Restriction of Transmission / Processing',
  'tenant.onboarded': 'CC6.2 — New Account Provisioning',
  'spec.published': 'CC8.1 — Change Management',
  'sign_off.approved': 'CC4.1 — COSO Principle 16 — Risk Assessment',
  'corpus.accessed': 'CC6.3 — Access Removed on Termination',
};

export async function GET(request: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN', timestamp: new Date().toISOString() }, { status: 403 });
  }

  const { searchParams } = request.nextUrl;
  const parsed = QuerySchema.safeParse({
    from: searchParams.get('from') ?? undefined,
    to: searchParams.get('to') ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() }, { status: 400 });
  }

  const conditions = [eq(auditMasterLog.tenantId, session.tenantId)];
  if (parsed.data.from) conditions.push(gte(auditMasterLog.createdAt, new Date(parsed.data.from)));
  if (parsed.data.to) conditions.push(lte(auditMasterLog.createdAt, new Date(parsed.data.to)));

  const events = await globalDb
    .select()
    .from(auditMasterLog)
    .where(and(...conditions))
    .orderBy(auditMasterLog.createdAt);

  const vantaEvents = events.map((e) => ({
    id: e.id,
    timestamp: e.createdAt,
    action: e.action,
    actorType: e.actorType,
    actorId: e.actorId,
    resourceType: e.resourceType,
    resourceId: e.resourceId,
    tenantId: e.tenantId,
    soc2Control: SOC2_CONTROL_MAP[e.action] ?? 'CC6.0 — General Logical Access',
    metadata: e.metadata,
  }));

  return NextResponse.json({
    tenantId: session.tenantId,
    exportedAt: new Date().toISOString(),
    eventCount: vantaEvents.length,
    dateRange: { from: parsed.data.from ?? 'all', to: parsed.data.to ?? 'all' },
    events: vantaEvents,
    vantaNote: 'Poll GET /api/admin/soc2-evidence?from={last_poll} with admin Bearer key for automated evidence collection.',
  });
}
