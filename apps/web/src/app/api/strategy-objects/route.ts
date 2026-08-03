import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, portfolioNodes, keyResults, guardrails } from '@crucible/db';
import { eq, and } from 'drizzle-orm';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import type { PortfolioLevel } from '@crucible/types';

// ownerId is NOT accepted from the client — it is always derived from session.userId (server-side).
// This prevents a caller from assigning ownership to an arbitrary user ID they do not control.
const CreateSchema = z.object({
  name: z.string().max(100).optional(),
  objectiveText: z.string().min(10).max(500),
  level: z.enum(['enterprise', 'portfolio', 'product', 'domain']),
  parentNodeId: z.string().min(1).optional(),
  metrics: z.array(z.object({
    name: z.string().min(1).max(100),
    target: z.number().positive(),
    unit: z.string().min(1).max(50),
    inverse: z.boolean().default(false),
  })).min(1).max(5),
  guardrailTexts: z.array(z.string().max(200)).max(5).optional(),
  validUntil: z.string().datetime(),
});

export async function GET(request: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();
  const db = getTenantDb(session.tenantId);

  const level = request.nextUrl.searchParams.get('level') as PortfolioLevel | null;
  const conditions = [eq(portfolioNodes.status, 'active')];
  if (level) conditions.push(eq(portfolioNodes.level, level));

  const nodes = await db
    .select()
    .from(portfolioNodes)
    .where(and(...conditions));

  return NextResponse.json(nodes);
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();

  const body = await request.json().catch(() => null);
  const parsed = CreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'VALIDATION_ERROR',
        message: 'Invalid input',
        details: parsed.error.flatten().fieldErrors,
        timestamp: new Date().toISOString(),
      },
      { status: 400 }
    );
  }

  // Enforce role constraint: spec authors can only create domain-level objects
  if (session.role === 'author' && parsed.data.level !== 'domain') {
    return NextResponse.json(
      {
        error: 'FORBIDDEN',
        message: 'Authors may only create domain-level strategy objects',
        timestamp: new Date().toISOString(),
      },
      { status: 403 }
    );
  }

  const db = getTenantDb(session.tenantId);

  // Validate parentNodeId exists and that the submitted level is a valid child of the parent.
  const VALID_CHILD: Record<string, string> = {
    portfolio: 'enterprise',
    product: 'portfolio',
    domain: 'product',
  };
  if (parsed.data.parentNodeId) {
    const [parent] = await db
      .select({ id: portfolioNodes.id, level: portfolioNodes.level })
      .from(portfolioNodes)
      .where(and(eq(portfolioNodes.id, parsed.data.parentNodeId), eq(portfolioNodes.status, 'active')))
      .limit(1);

    if (!parent) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'parentNodeId does not reference an active node in this tenant' },
        { status: 400 }
      );
    }

    const expectedParentLevel = VALID_CHILD[parsed.data.level];
    if (expectedParentLevel && parent.level !== expectedParentLevel) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: `A ${parsed.data.level} node must be a child of a ${expectedParentLevel} node (parent is ${parent.level})` },
        { status: 400 }
      );
    }
  } else if (parsed.data.level !== 'enterprise') {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'parentNodeId is required for non-enterprise nodes' },
      { status: 400 }
    );
  }

  const nodeId = randomUUID();
  const now = new Date();

  // ownerId is always the authenticated user — never derived from client input
  const ownerId = session.userId;

  await db.transaction(async (tx) => {
    await tx.insert(portfolioNodes).values({
      id: nodeId,
      name: parsed.data.name ?? '',
      objectiveText: parsed.data.objectiveText,
      level: parsed.data.level,
      parentNodeId: parsed.data.parentNodeId ?? null,
      ownerId,
      validUntil: new Date(parsed.data.validUntil),
      status: 'active',
      activePlaybook: 'generic_saas',
      createdAt: now,
      updatedAt: now,
    });

    if (parsed.data.metrics.length > 0) {
      await tx.insert(keyResults).values(
        parsed.data.metrics.map((m) => ({
          id: randomUUID(),
          nodeId,
          name: m.name,
          target: m.target,
          current: 0,
          unit: m.unit,
          inverse: m.inverse,
          contributionWeightPct: 0,
          createdAt: now,
          updatedAt: now,
        }))
      );
    }

    if (parsed.data.guardrailTexts && parsed.data.guardrailTexts.length > 0) {
      await tx.insert(guardrails).values(
        parsed.data.guardrailTexts.map((text) => ({
          id: randomUUID(),
          nodeId,
          text,
          createdAt: now,
        }))
      );
    }
  });

  return NextResponse.json({ id: nodeId }, { status: 201 });
}
