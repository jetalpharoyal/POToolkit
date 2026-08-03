/**
 * Grounding quality report API — called after corpus upload during onboarding.
 * Champions use this to understand coverage before enabling the pilot cohort.
 * Admin role required.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';

export async function GET(_request: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin') {
    return NextResponse.json(
      { error: 'FORBIDDEN', message: 'Admin role required', timestamp: new Date().toISOString() },
      { status: 403 }
    );
  }

  const engineSecret = process.env['ENGINE_INTERNAL_SECRET'];
  if (!engineSecret) {
    return NextResponse.json({ error: 'MISCONFIGURED', message: 'ENGINE_INTERNAL_SECRET is not set' }, { status: 500 });
  }

  try {
    // Engine call — in Phase 2 this becomes an internal RPC to the Fastify engine
    const engineUrl = process.env['ENGINE_URL'] ?? 'http://localhost:3001';
    const res = await fetch(`${engineUrl}/admin/grounding-report`, {
      signal: AbortSignal.timeout(10_000),
      headers: { 'X-Tenant-Id': session.tenantId, 'X-Internal-Auth': engineSecret },
    });
    if (!res.ok) throw new Error(`Engine responded ${res.status}`);
    const report = await res.json() as unknown;
    return NextResponse.json(report);
  } catch {
    return NextResponse.json({
      tenantId: session.tenantId,
      generatedAt: new Date().toISOString(),
      corpusEntryCount: 0,
      coverageScore: 0,
      results: [],
      topGaps: ['No corpus documents uploaded yet'],
      recommendations: [
        'Upload your context library documents to S3 before generating this report.',
        'See the design-partner onboarding runbook for step-by-step instructions.',
      ],
      readyForPilot: false,
      note: 'Engine not reachable. Ensure apps/engine is running and ENGINE_URL is configured.',
    });
  }
}
