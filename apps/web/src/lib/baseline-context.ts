/**
 * Shared as-is baseline context for AI prompts.
 * Loads active baseline_items (structured current-state facts with stable IDs,
 * source, freshness and confidence), keyword-matches them against a query, and
 * formats them with provenance so agents can cite stableKeys. Used by
 * generate-challenges, session/assist and the foundation chat so every
 * challenge-tier agent refers to the current state by default.
 */
import { getTenantDb, baselineItems } from '@crucible/db';
import { and, eq, isNull, or } from 'drizzle-orm';

export type BaselineContextItem = {
  stableKey: string;
  kind: string;
  summary: string;
  sourceFile: string | null;
  freshnessDate: string | null;
  confidence: string;
};

const KIND_LABELS: Record<string, string> = {
  business_rule: 'business rule',
  decision: 'decision',
  journey_step: 'journey step',
  entity: 'entity',
  metric: 'metric',
};

/** Pure: keyword-match items against a query (>3-char words, hit count), top `limit` with score > 0. */
export function scoreBaselineItems(
  query: string,
  items: BaselineContextItem[],
  limit = 6,
): BaselineContextItem[] {
  const keywords = query.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  return items
    .map(item => ({
      item,
      score: keywords.filter(kw => `${item.stableKey} ${item.summary}`.toLowerCase().includes(kw)).length,
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ item }) => item);
}

/** Pure: one line per item with provenance — stableKey, kind, source, freshness, confidence. */
export function formatBaselineContext(items: BaselineContextItem[]): string {
  return items
    .map(item => {
      const kind = KIND_LABELS[item.kind] ?? item.kind;
      const provenance = [kind, item.sourceFile, item.freshnessDate, `${item.confidence} confidence`]
        .filter(Boolean)
        .join(' · ');
      return `- [${item.stableKey}] (${provenance}) ${item.summary}`;
    })
    .join('\n');
}

/**
 * Loads active baseline items for a domain (plus tenant-wide items with null
 * domainNodeId), keyword-matches against `query`, returns a formatted block.
 * Returns '' on any failure or when nothing matches — callers use thin-context
 * fallback (section omitted from the prompt).
 */
export async function loadBaselineContext(
  db: ReturnType<typeof getTenantDb>,
  query: string,
  domainNodeId?: string | null,
  limit = 6,
): Promise<string> {
  try {
    const domainFilter = domainNodeId
      ? or(eq(baselineItems.domainNodeId, domainNodeId), isNull(baselineItems.domainNodeId))
      : undefined;
    const rows = await db
      .select({
        stableKey: baselineItems.stableKey,
        kind: baselineItems.kind,
        summary: baselineItems.summary,
        sourceFile: baselineItems.sourceFile,
        freshnessDate: baselineItems.freshnessDate,
        confidence: baselineItems.confidence,
      })
      .from(baselineItems)
      .where(domainFilter ? and(eq(baselineItems.status, 'active'), domainFilter) : eq(baselineItems.status, 'active'));

    const matched = scoreBaselineItems(query, rows, limit);
    return matched.length > 0 ? formatBaselineContext(matched) : '';
  } catch {
    return '';
  }
}
