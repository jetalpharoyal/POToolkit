import { describe, it, expect } from 'vitest';
import { findRelevantExcerpts, type CorpusEntry } from './corpusReader.js';

const makeEntry = (fileName: string, content: string): CorpusEntry => ({
  fileName,
  section: 'full',
  content,
  freshnessDate: '2026-07-10T00:00:00Z',
  confidenceLabel: 'medium',
});

describe('findRelevantExcerpts', () => {
  const corpus: CorpusEntry[] = [
    makeEntry('business-rules.md', 'FNOL acknowledgement must arrive within 30 seconds per FCA ICOBS 8.1.1'),
    makeEntry('data-model.md', 'The FNOL entity has status field with values: DRAFT, SUBMITTED, ACKNOWLEDGED'),
    makeEntry('system-overview.md', 'Assessment queue has a 200-item capacity threshold'),
    makeEntry('irrelevant.md', 'This content has nothing related to the query at all'),
  ];

  it('returns most relevant entries first', () => {
    const results = findRelevantExcerpts(corpus, 'FNOL acknowledgement SLA', 2);
    expect(results[0]?.fileName).toBe('business-rules.md');
  });

  it('returns at most maxEntries results', () => {
    const results = findRelevantExcerpts(corpus, 'FNOL', 2);
    expect(results.length).toBeLessThanOrEqual(2);
  });

  it('returns empty array when no keywords match', () => {
    const results = findRelevantExcerpts(corpus, 'completely unrelated topic xyz', 3);
    expect(results).toHaveLength(0);
  });

  it('filters out short keywords (≤3 chars)', () => {
    const results = findRelevantExcerpts(corpus, 'the of a', 3);
    expect(results).toHaveLength(0);
  });

  it('handles empty corpus gracefully', () => {
    expect(findRelevantExcerpts([], 'any query', 3)).toHaveLength(0);
  });
});

describe('BR-008 — thin-context detection', () => {
  it('returns empty excerpts when corpus is empty (triggers thin-context fallback)', () => {
    const results = findRelevantExcerpts([], 'current FNOL journey', 3);
    expect(results).toHaveLength(0);
  });
});
