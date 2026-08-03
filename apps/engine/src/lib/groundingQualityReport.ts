/**
 * Grounding Quality Report — sent to champion on onboarding.
 * Shows what Crucible can answer from corpus vs what will fall back to thin-context.
 * Runs after corpus is uploaded; helps the champion understand coverage before pilot begins.
 */
import { loadTenantCorpus, findRelevantExcerpts } from './corpusReader.js';

const STANDARD_PROBE_QUESTIONS: Array<{ topic: string; query: string; criticalFor: string }> = [
  { topic: 'Current state journey', query: 'what is the current customer journey for this process', criticalFor: 'L2 journey elicitation' },
  { topic: 'Business rules', query: 'what are the business rules and constraints that apply', criticalFor: 'L3 process elicitation' },
  { topic: 'Data model', query: 'what entities and data structures are involved in this domain', criticalFor: 'L4 data elicitation' },
  { topic: 'System architecture', query: 'what systems and integrations are involved in this process', criticalFor: 'L3 and L4 feasibility challenges' },
  { topic: 'Regulatory obligations', query: 'what regulatory requirements and compliance obligations apply', criticalFor: 'Regulatory elicitation (FR-NEW-001)' },
  { topic: 'Prior spec decisions', query: 'what decisions were made in prior specifications in this domain', criticalFor: 'Context continuity and avoiding contradictions' },
  { topic: 'Performance SLAs', query: 'what are the performance and availability requirements for this system', criticalFor: 'NFR elicitation (FR-NEW-004)' },
  { topic: 'Stakeholder landscape', query: 'who are the key stakeholders and SMEs involved in this process', criticalFor: 'SME pack routing' },
];

export interface GroundingQualityResult {
  topic: string;
  query: string;
  criticalFor: string;
  covered: boolean;
  sourceCount: number;
  sources: string[];
  recommendation?: string;
}

export interface GroundingQualityReport {
  tenantId: string;
  generatedAt: string;
  corpusEntryCount: number;
  coverageScore: number;
  results: GroundingQualityResult[];
  topGaps: string[];
  recommendations: string[];
  readyForPilot: boolean;
}

export async function generateGroundingQualityReport(
  tenantId: string
): Promise<GroundingQualityReport> {
  const corpus = await loadTenantCorpus(tenantId);
  const results: GroundingQualityResult[] = [];

  for (const probe of STANDARD_PROBE_QUESTIONS) {
    const excerpts = findRelevantExcerpts(corpus, probe.query, 3);
    const covered = excerpts.length > 0;
    results.push({
      topic: probe.topic,
      query: probe.query,
      criticalFor: probe.criticalFor,
      covered,
      sourceCount: excerpts.length,
      sources: excerpts.map((e) => e.fileName),
      ...(!covered && {
        recommendation: `Add documentation covering "${probe.topic}" to the context library. Without this, Crucible will use industry patterns rather than your actual systems.`,
      }),
    });
  }

  const coveredCount = results.filter((r) => r.covered).length;
  const coverageScore = Math.round((coveredCount / results.length) * 100);
  const topGaps = results
    .filter((r) => !r.covered)
    .slice(0, 3)
    .map((r) => `${r.topic} — needed for ${r.criticalFor}`);

  const recommendations: string[] = [];
  if (coverageScore < 60) {
    recommendations.push('Coverage is below 60% — pilot sessions will rely heavily on industry patterns. Add domain-specific documentation before enablement.');
  } else if (coverageScore < 80) {
    recommendations.push('Coverage is adequate for pilot. Priority gaps listed above should be addressed in the first 2 weeks.');
  } else {
    recommendations.push('Coverage is strong. Crucible will provide grounded assists from your corpus for most spec questions.');
  }
  if (corpus.some((e) => e.confidenceLabel === 'low')) {
    recommendations.push('Some corpus entries have low confidence. Update stale documentation — stale docs produce unreliable grounded assists.');
  }

  return {
    tenantId,
    generatedAt: new Date().toISOString(),
    corpusEntryCount: corpus.length,
    coverageScore,
    results,
    topGaps,
    recommendations,
    readyForPilot: coverageScore >= 60,
  };
}
