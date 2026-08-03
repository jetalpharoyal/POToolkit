/**
 * GET /api/specs/[id]/export
 * Downloads the spec as a structured Markdown file, suitable for AI agent input or
 * documentation upload. Includes all five layers (L1–L5) rendered as clean Markdown.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { resolveSpecAccess, hasCapability } from '@/lib/auth/specAccess';
import { getTenantDb, specs, specVersions, specLayers, keyResults, challenges } from '@crucible/db';
import { eq, desc, inArray } from 'drizzle-orm';
import {
  buildDecisionsLog, buildRiskRegister, summarizeScopeAssessment,
  decisionsToMd, riskRegisterToMd, scopeAssessmentToMd, impactMapToMd,
} from '@/lib/handoff-context';

// ── Layer → Markdown converters ───────────────────────────────────────────────

// Baseline evidence for a linked key result, keyed by krId (Feature: sourced baselines on L1)
type KrBaseline = {
  baselineSource: string | null;
  baselineMeasuredAt: Date | null;
  baselineConfidence: string | null;
  current: number | null;
  unit: string | null;
};

function formatBaseline(b: KrBaseline): string {
  if (!b.baselineSource) return '⚠ unsourced baseline';
  const parts = [
    `baseline ${b.current ?? '?'}${b.unit ? ` ${b.unit}` : ''}`,
    b.baselineSource,
    b.baselineMeasuredAt ? new Date(b.baselineMeasuredAt).toLocaleDateString() : null,
    b.baselineConfidence ? `${b.baselineConfidence} confidence` : null,
  ].filter(Boolean);
  return parts.join(' · ');
}

function l1ToMd(data: Record<string, unknown>, krBaselines?: Record<string, KrBaseline>): string {
  const d = data as {
    outcomeStatement?: string; summary?: string;
    keyResultLinks?: Array<{ krId: string; krName: string; contribution: string }>;
    inScope?: string[]; outOfScope?: string[];
  };
  const out: string[] = [];
  if (d.outcomeStatement) out.push(`> ${d.outcomeStatement}\n`);
  if (d.summary) out.push(`### Summary\n\n${d.summary}\n`);
  if (d.keyResultLinks?.length) {
    out.push('### Key Result Links\n');
    for (const kr of d.keyResultLinks) {
      out.push(`- **${kr.contribution}**: ${kr.krName}`);
      const b = krBaselines?.[kr.krId];
      if (b) out.push(`  - ${formatBaseline(b)}`);
    }
    out.push('');
  }
  if (d.inScope?.length) {
    out.push('### In Scope\n');
    for (const item of d.inScope) out.push(`- ${item}`);
    out.push('');
  }
  if (d.outOfScope?.length) {
    out.push('### Out of Scope\n');
    for (const item of d.outOfScope) out.push(`- ~~${item}~~`);
    out.push('');
  }
  return out.join('\n');
}

function l2ToMd(data: Record<string, unknown>): string {
  const d = data as {
    journeys?: Array<{ id: string; name: string; actor: string; steps: string[]; successMetric?: string; deltaType?: string; wasNote?: string }>;
    authRoles?: Array<{ persona: string; permissionRole: string }>;
    screenBriefs?: Array<{ screen: string; components: string[]; notes?: string }>;
  };
  const out: string[] = [];
  for (const j of d.journeys ?? []) {
    out.push(`### Journey: ${j.name}\n\n**Actor:** ${j.actor}\n`);
    if (j.deltaType) out.push(`**Delta:** ${j.deltaType}${j.wasNote ? ` — was: ${j.wasNote}` : ''}\n`);
    j.steps.forEach((step, i) => out.push(`${i + 1}. ${step}`));
    if (j.successMetric) out.push(`\n**Success:** ${j.successMetric}`);
    out.push('');
  }
  if (d.authRoles?.length) {
    out.push('### Personas & Roles\n');
    for (const r of d.authRoles) out.push(`- **${r.persona}** → \`${r.permissionRole}\``);
    out.push('');
  }
  if (d.screenBriefs?.length) {
    out.push('### Screen Briefs\n');
    for (const s of d.screenBriefs) {
      out.push(`#### ${s.screen}\n`);
      out.push(`Components: ${s.components.map(c => `\`${c}\``).join(', ')}`);
      if (s.notes) out.push(`\n${s.notes}`);
      out.push('');
    }
  }
  return out.join('\n');
}

function l3ToMd(data: Record<string, unknown>): string {
  const d = data as {
    rules?: Array<{ id: string; rule: string; category: string; deltaType?: string; currentState?: string }>;
    systemBehaviors?: Array<{ id: string; trigger: string; action: string; errorBehavior?: string }>;
    regulatoryConstraints?: string[];
    technicalNotes?: string;
  };
  const out: string[] = [];
  const byCategory: Record<string, Array<{ id: string; rule: string; deltaType?: string; currentState?: string }>> = {};
  for (const r of d.rules ?? []) (byCategory[r.category] ??= []).push(r);
  for (const [cat, rules] of Object.entries(byCategory)) {
    out.push(`### ${cat}\n`);
    for (const r of rules) {
      out.push(`**\`${r.id}\`** ${r.rule}\n`);
      if (r.deltaType) out.push(`**Delta:** ${r.deltaType}\n`);
      if (r.currentState) out.push(`**Today:** ${r.currentState}\n`);
    }
  }
  if (d.systemBehaviors?.length) {
    out.push('### System Behaviors\n');
    for (const sb of d.systemBehaviors) {
      out.push(`#### \`${sb.id}\`\n\n- **Trigger:** ${sb.trigger}\n- **Action:** ${sb.action}`);
      if (sb.errorBehavior) out.push(`- **On failure:** ${sb.errorBehavior}`);
      out.push('');
    }
  }
  if (d.regulatoryConstraints?.length) {
    out.push('### Regulatory Constraints\n');
    for (const c of d.regulatoryConstraints) out.push(`- ⚖ ${c}`);
    out.push('');
  }
  if (d.technicalNotes) out.push(`### Technical Solution\n\n${d.technicalNotes}\n`);
  return out.join('\n');
}

function l4ToMd(data: Record<string, unknown>): string {
  const d = data as {
    entities?: Array<{ name: string; description: string; fields: Array<{ name: string; type: string; notes: string }> }>;
    dataFlows?: string[];
    retentionRules?: string[];
  };
  const out: string[] = [];
  for (const e of d.entities ?? []) {
    out.push(`### \`${e.name}\`\n\n${e.description}\n`);
    if (e.fields.length) {
      out.push('| Field | Type | Notes |');
      out.push('|-------|------|-------|');
      for (const f of e.fields) out.push(`| \`${f.name}\` | ${f.type} | ${f.notes} |`);
      out.push('');
    }
  }
  if (d.dataFlows?.length) {
    out.push('### Data Flows\n');
    for (const f of d.dataFlows) out.push(`- ${f}`);
    out.push('');
  }
  if (d.retentionRules?.length) {
    out.push('### Retention Rules\n');
    for (const r of d.retentionRules) out.push(`- ${r}`);
    out.push('');
  }
  return out.join('\n');
}

function l5ToMd(data: Record<string, unknown>): string {
  const d = data as {
    criteria?: Array<{ id: string; given: string; when: string; then: string; priority: string }>;
    nfrs?: Array<{ id: string; category: string; given: string; when: string; then: string }>;
  };
  const out: string[] = [];
  if (d.criteria?.length) {
    out.push('### Acceptance Criteria\n');
    for (const ac of d.criteria) {
      out.push(`**\`${ac.id}\`** _(${ac.priority})_\n\n- **Given** ${ac.given}\n- **When** ${ac.when}\n- **Then** ${ac.then}\n`);
    }
  }
  if (d.nfrs?.length) {
    out.push('### Non-Functional Requirements\n');
    for (const nfr of d.nfrs) {
      out.push(`**\`${nfr.id}\`** _(${nfr.category})_\n\n- **Given** ${nfr.given}\n- **When** ${nfr.when}\n- **Then** ${nfr.then}\n`);
    }
  }
  return out.join('\n');
}

const LAYER_CONVERTERS: Record<string, (d: Record<string, unknown>, krBaselines?: Record<string, KrBaseline>) => string> = {
  L1: l1ToMd, L2: l2ToMd, L3: l3ToMd, L4: l4ToMd, L5: l5ToMd,
};

const LAYER_TITLES: Record<string, string> = {
  L1: 'L1 — Strategic Intent',
  L2: 'L2 — User Journeys',
  L3: 'L3 — Business Rules',
  L4: 'L4 — Data Model',
  L5: 'L5 — Acceptance Criteria',
};

// ── Route handler ─────────────────────────────────────────────────────────────

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await requireAuth();
  const { id: specId } = await params;
  const db = getTenantDb(session.tenantId);

  const [spec] = await db.select({ id: specs.id, name: specs.name, phase: specs.phase, playbook: specs.playbook, authorId: specs.authorId, linkedKrIds: specs.linkedKrIds, impactMap: specs.impactMap, scopeAssessment: specs.scopeAssessment })
    .from(specs).where(eq(specs.id, specId)).limit(1);
  if (!spec) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (spec.phase !== 'published') {
    const access = await resolveSpecAccess(db, spec, session);
    if (!hasCapability(access, 'read')) {
      return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
    }
  }

  // Baseline evidence for linked KRs — rendered under each L1 key result link
  const linkedIds: string[] = Array.isArray(spec.linkedKrIds) ? spec.linkedKrIds : [];
  const [krRows, challengeRows] = await Promise.all([
    linkedIds.length > 0
      ? db.select({
          id: keyResults.id,
          current: keyResults.current,
          unit: keyResults.unit,
          baselineSource: keyResults.baselineSource,
          baselineMeasuredAt: keyResults.baselineMeasuredAt,
          baselineConfidence: keyResults.baselineConfidence,
        }).from(keyResults).where(inArray(keyResults.id, linkedIds))
      : Promise.resolve([]),
    // Challenge ledger rows powering the decisions log and risk register sections
    db.select({
      phase: challenges.phase,
      title: challenges.title,
      source: challenges.source,
      severity: challenges.severity,
      resolutionType: challenges.resolutionType,
      response: challenges.response,
      status: challenges.status,
      createdAt: challenges.createdAt,
    }).from(challenges).where(eq(challenges.specId, specId)),
  ]);
  const krBaselines = Object.fromEntries(krRows.map(kr => [kr.id, {
    baselineSource: kr.baselineSource,
    baselineMeasuredAt: kr.baselineMeasuredAt,
    baselineConfidence: kr.baselineConfidence,
    current: kr.current,
    unit: kr.unit,
  }]));

  const [version] = await db.select({ id: specVersions.id, versionNumber: specVersions.versionNumber, status: specVersions.status, publishedAt: specVersions.publishedAt })
    .from(specVersions).where(eq(specVersions.specId, specId)).orderBy(desc(specVersions.versionNumber)).limit(1);
  if (!version) return NextResponse.json({ error: 'NO_VERSION' }, { status: 404 });

  const layerRows = await db.select({ layer: specLayers.layer, content: specLayers.content })
    .from(specLayers).where(eq(specLayers.specVersionId, version.id));
  const layerMap = Object.fromEntries(layerRows.map(l => [l.layer, l.content as Record<string, unknown>]));

  const slug = spec.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const exportDate = new Date().toISOString().split('T')[0];

  const sections: string[] = [
    `# ${spec.name}`,
    '',
    `**Version:** v${version.versionNumber} · ${version.status}  `,
    `**Playbook:** ${spec.playbook}  `,
    `**Exported:** ${exportDate}  `,
    version.publishedAt ? `**Published:** ${new Date(version.publishedAt).toLocaleDateString()}` : '',
    '',
    '---',
    '',
  ];

  for (const layer of ['L1', 'L2', 'L3', 'L4', 'L5']) {
    const content = layerMap[layer];
    if (!content) continue;
    const converter = LAYER_CONVERTERS[layer];
    const body = converter ? converter(content, krBaselines) : JSON.stringify(content, null, 2);
    sections.push(`## ${LAYER_TITLES[layer]}`, '', body.trim(), '', '---', '');
  }

  // Handoff context — same derivation rules as the MCP payload; sections omitted when empty
  const handoffSections: Array<[string, string]> = [
    ['Decisions Log', decisionsToMd(buildDecisionsLog(challengeRows))],
    ['Accepted & Deferred Risks', riskRegisterToMd(buildRiskRegister(challengeRows))],
    ['Scope Assessment', scopeAssessmentToMd(summarizeScopeAssessment(spec.scopeAssessment))],
    ['Impact Map', impactMapToMd(spec.impactMap)],
  ];
  for (const [title, body] of handoffSections) {
    if (!body) continue;
    sections.push(`## ${title}`, '', body.trim(), '', '---', '');
  }

  const markdown = sections.join('\n');

  return new NextResponse(markdown, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="${slug}-v${version.versionNumber}.md"`,
    },
  });
}
