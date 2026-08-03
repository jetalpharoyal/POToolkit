import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, baselineItems } from '@crucible/db';
import { and, eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

const BASELINE_KINDS = ['business_rule', 'decision', 'journey_step', 'entity', 'metric'] as const;

const PostSchema = z.object({
  kind: z.enum(BASELINE_KINDS),
  stableKey: z.string().min(2),
  summary: z.string().min(5),
  detail: z.string().optional(),
  sourceFile: z.string().optional(),
  freshnessDate: z.string().optional(),
  confidence: z.enum(['high', 'medium', 'low']).default('medium'),
  domainNodeId: z.string().optional(),
});

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();
  const domainId = req.nextUrl.searchParams.get('domainId');
  const kind = req.nextUrl.searchParams.get('kind');

  if (kind && !(BASELINE_KINDS as readonly string[]).includes(kind)) {
    return NextResponse.json({ error: 'INVALID_KIND' }, { status: 400 });
  }

  const db = getTenantDb(session.tenantId);
  const items = await db
    .select()
    .from(baselineItems)
    .where(and(
      domainId ? eq(baselineItems.domainNodeId, domainId) : undefined,
      kind ? eq(baselineItems.kind, kind as (typeof BASELINE_KINDS)[number]) : undefined,
    ))
    .orderBy(baselineItems.kind, baselineItems.stableKey);

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = PostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const db = getTenantDb(session.tenantId);
  const [existing] = await db
    .select({ id: baselineItems.id })
    .from(baselineItems)
    .where(eq(baselineItems.stableKey, parsed.data.stableKey))
    .limit(1);

  if (existing) {
    return NextResponse.json({ error: 'STABLE_KEY_EXISTS' }, { status: 409 });
  }

  const [inserted] = await db.insert(baselineItems).values({
    id: randomUUID(),
    kind: parsed.data.kind,
    stableKey: parsed.data.stableKey,
    summary: parsed.data.summary,
    detail: parsed.data.detail ?? null,
    sourceFile: parsed.data.sourceFile ?? null,
    freshnessDate: parsed.data.freshnessDate ?? null,
    confidence: parsed.data.confidence,
    domainNodeId: parsed.data.domainNodeId ?? null,
  }).returning();

  return NextResponse.json({ item: inserted }, { status: 201 });
}
