/**
 * GET /api/specs/[id]/progress
 * Returns per-phase completion status and gate requirements for the spec stepper.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import {
  getTenantDb, specs, specVersions, challenges,
  foundationInputs, foundationDimensions,
  signOffWorkflows, signOffApprovals, assumptions,
} from '@crucible/db';
import { eq, desc, and, inArray, lt } from 'drizzle-orm';
import { getPlaybookPhases, PLAYBOOK_DIM_MIN, PHASE_LABELS, type SpecPhase } from '@/lib/phases';

const PHASE_HREFS: Record<string, string> = {
  idea_capture:     'idea',
  foundation_input: 'foundation',
  red_team:         'red-team',
  synthesis:        'publish',
  published:        'view',
};

function phaseHref(specId: string, phase: string, status?: 'complete' | 'current' | 'upcoming'): string {
  const seg = PHASE_HREFS[phase] ?? 'session';
  const base = `/specs/${specId}/${seg}`;
  // Completed session phases get ?phase= so the session page shows historical challenges
  if (status === 'complete' && !(phase in PHASE_HREFS)) {
    return `${base}?phase=${phase}`;
  }
  return base;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const [spec] = await db
    .select({ id: specs.id, phase: specs.phase, playbook: specs.playbook, ideaDescription: specs.ideaDescription, authorId: specs.authorId })
    .from(specs).where(eq(specs.id, specId)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  const access = await resolveSpecAccess(db, spec, session);
  if (!hasCapability(access, 'read')) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const [latestVersion, allChallenges, filledDimensionRows, signOffData, expiredAssumptionCount] = await Promise.all([
    db.select({ id: specVersions.id, redTeamPassed: specVersions.redTeamPassed, status: specVersions.status })
      .from(specVersions)
      .where(eq(specVersions.specId, specId))
      .orderBy(desc(specVersions.versionNumber))
      .limit(1)
      .then(rows => rows[0] ?? null),

    db.select({ phase: challenges.phase, status: challenges.status, isBlocking: challenges.isBlocking })
      .from(challenges)
      .where(eq(challenges.specId, specId)),

    db.select({ wordCount: foundationDimensions.wordCount })
      .from(foundationDimensions)
      .innerJoin(foundationInputs, eq(foundationDimensions.foundationInputId, foundationInputs.id))
      .where(eq(foundationInputs.specId, specId)),

    db.select({ reviewerRole: signOffApprovals.reviewerRole, status: signOffApprovals.status })
      .from(signOffWorkflows)
      .innerJoin(signOffApprovals, eq(signOffApprovals.workflowId, signOffWorkflows.id))
      .where(and(
        eq(signOffWorkflows.specId, specId),
        inArray(signOffApprovals.reviewerRole, ['product_owner', 'principal_engineer']),
      ))
      .then(rows => ({
        poApproved: rows.some(r => r.reviewerRole === 'product_owner' && r.status === 'approved'),
        peApproved: rows.some(r => r.reviewerRole === 'principal_engineer' && r.status === 'approved'),
      })),

    db.select({ id: assumptions.id })
      .from(assumptions)
      .where(and(eq(assumptions.specId, specId), eq(assumptions.status, 'open'), lt(assumptions.expiresAt, new Date())))
      .then(rows => rows.length),
  ]);

  const filledDimensions = filledDimensionRows.filter(d => d.wordCount > 0).length;

  const dimMin = PLAYBOOK_DIM_MIN[spec.playbook] ?? 5;

  // Group challenges by phase
  const challengesByPhase: Record<string, { open: number; total: number; blockingOpen: number }> = {};
  for (const c of allChallenges) {
    const p = c.phase ?? 'unknown';
    if (!challengesByPhase[p]) challengesByPhase[p] = { open: 0, total: 0, blockingOpen: 0 };
    challengesByPhase[p].total++;
    if (c.status === 'open') {
      challengesByPhase[p].open++;
      if (c.isBlocking) challengesByPhase[p].blockingOpen++;
    }
  }

  const playbookPhases = getPlaybookPhases(spec.playbook);
  const currentIdx = playbookPhases.indexOf(spec.phase as SpecPhase);

  const result = playbookPhases.map((phase, idx) => {
    const label = PHASE_LABELS[phase] ?? phase;
    const phaseChallenges = challengesByPhase[phase];
    const openCount = phaseChallenges?.open ?? 0;
    const totalCount = phaseChallenges?.total ?? 0;

    // Completed phases
    if (idx < currentIdx) {
      const href = phaseHref(specId, phase, 'complete');
      return { phase, label, index: idx, status: 'complete' as const, canAdvance: true, missing: [], href, openChallenges: openCount, totalChallenges: totalCount };
    }

    // Future phases
    if (idx > currentIdx) {
      const href = phaseHref(specId, phase, 'upcoming');
      return { phase, label, index: idx, status: 'upcoming' as const, canAdvance: false, missing: [], href, openChallenges: openCount, totalChallenges: totalCount };
    }

    const href = phaseHref(specId, phase, 'current');

    // Current phase — compute gates
    const missing: string[] = [];

    if (phase === 'idea_capture') {
      if (!spec.ideaDescription?.trim()) missing.push('Write the idea description');
    } else if (phase === 'foundation_input') {
      const needed = Math.max(0, dimMin - filledDimensions);
      if (needed > 0) {
        missing.push(`Fill in ${needed} more dimension${needed > 1 ? 's' : ''} (${filledDimensions}/${dimMin} minimum)`);
      }
    } else if (phase === 'red_team') {
      if (!latestVersion?.redTeamPassed) {
        missing.push('Complete red team — run the analysis and mark it passed');
      }
      if (openCount > 0) {
        missing.push(`Resolve ${openCount} open red-team challenge${openCount > 1 ? 's' : ''}`);
      }
    } else if (phase === 'synthesis') {
      const blockingOpen = Object.values(challengesByPhase).reduce((sum, c) => sum + c.blockingOpen, 0);
      const totalOpen = Object.values(challengesByPhase).reduce((sum, c) => sum + c.open, 0);
      if (blockingOpen > 0) missing.push(`Resolve ${blockingOpen} blocking challenge${blockingOpen > 1 ? 's' : ''} before publishing`);
      else if (totalOpen > 0) missing.push(`${totalOpen} open challenge${totalOpen > 1 ? 's' : ''} remaining (non-blocking)`);
      if (!latestVersion?.redTeamPassed) missing.push('Run red-team review and resolve any blocking findings');
      if (expiredAssumptionCount > 0) missing.push(`${expiredAssumptionCount} expired assumption${expiredAssumptionCount > 1 ? 's' : ''} must be resolved or renewed`);
      if (!signOffData?.poApproved) missing.push('Product Owner must sign off (L1 + L2)');
      if (!signOffData?.peApproved) missing.push('Principal Engineer must sign off (L3 + L4 + L5)');
      if (latestVersion?.status !== 'published') missing.push('Publish the spec to complete this phase');
    } else if (phase === 'published') {
      // already done
    } else {
      // Session phases: framing, journey, process, data, edge_cases, nfr, regulatory
      if (totalCount === 0) {
        missing.push(`Run the ${label} session to generate challenges`);
      } else if (openCount > 0) {
        missing.push(`Resolve ${openCount} open challenge${openCount > 1 ? 's' : ''}`);
      }
    }

    const canAdvance = missing.length === 0;
    return { phase, label, index: idx, status: 'current' as const, canAdvance, missing, href, openChallenges: openCount, totalChallenges: totalCount };
  });

  return NextResponse.json({
    currentPhase: spec.phase,
    redTeamPassed: latestVersion?.redTeamPassed ?? false,
    versionStatus: latestVersion?.status ?? null,
    expiredAssumptionCount,
    phases: result,
  });
}
