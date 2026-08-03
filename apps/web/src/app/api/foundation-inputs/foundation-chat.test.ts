/**
 * Foundation chat — body validation, template selection, context construction,
 * finalize override, LLM response parsing, and dimension word-count/PATCH schema.
 *
 * TC-F-024 to TC-F-034: ChatBodySchema validation
 * TC-F-035 to TC-F-038: dimension template selection
 * TC-F-039 to TC-F-045: context block construction
 * TC-F-046 to TC-F-049: finalize user-content override
 * TC-F-050 to TC-F-057: LLM response parsing
 * TC-F-058 to TC-F-062: dimension word-count computation (PATCH route)
 * TC-F-063 to TC-F-067: PatchSchema validation
 */
import { describe, it, expect } from 'vitest';
import { z } from 'zod';

// ─── Schemas (mirrored from chat/route.ts and dimensions/route.ts) ────────────

const MessageSchema = z.object({ role: z.enum(['user', 'assistant']), content: z.string() });
const DimContextSchema = z.object({ index: z.number(), label: z.string(), content: z.string() });

const ChatBodySchema = z.object({
  dimensionIndex: z.number().int().min(0).max(8),
  dimensionLabel: z.string(),
  dimensionPillar: z.string(),
  dimensionPlaceholder: z.string(),
  currentContent: z.string(),
  allDimensions: z.array(DimContextSchema).max(9),
  history: z.array(MessageSchema).max(40),
  userMessage: z.string().min(1).max(4000),
  finalize: z.boolean().optional().default(false),
});

const PatchSchema = z.object({
  dimensionIndex: z.number().int().min(0).max(8),
  content: z.string(),
  confidencePct: z.number().int().min(0).max(100),
});

// ─── Template selection (mirrored from chat/route.ts) ─────────────────────────

const DIMENSION_LABELS = [
  'Outcome / Purpose',
  'Friction / Problem',
  'Why Now',
  'Alternatives Considered',
  'Business Case',
  'Rollout Scope',
  'Solution Scope',
  'Strategic Alignment',
  'Regulatory Obligations',
] as const;

type DimensionLabel = (typeof DIMENSION_LABELS)[number];

const DIMENSION_TEMPLATES: Record<DimensionLabel, string> = {
  'Outcome / Purpose':
    'One sentence: What result, for whom, by when? Then one measurable target (metric + baseline + goal).',
  'Friction / Problem':
    'Three parts: (1) What is broken or missing today — be specific. (2) Quantified impact. (3) Who feels this most.',
  'Why Now':
    'Two sentences max: (1) The specific trigger event or signal. (2) The cost of delay.',
  'Alternatives Considered':
    'Table-style list — for each alternative: name, reason considered, reason rejected. Minimum 2 alternatives.',
  'Business Case':
    'Three numbers: (1) Quantified value. (2) Investment required. (3) Payback period or ROI.',
  'Rollout Scope':
    'Phased rollout: Phase 1 — who, what criteria, what excluded. Phase 2+ — next cohort + timing.',
  'Solution Scope':
    'Two sections: IN SCOPE — at least 3 specific capabilities. OUT OF SCOPE — at least 3 explicit non-goals.',
  'Strategic Alignment':
    'Two links: (1) Which strategic objective. (2) Which OKR or KR it directly advances.',
  'Regulatory Obligations':
    'List each regulation: name, instrument reference, obligation, deadline. If none apply, state it explicitly.',
};

function selectTemplate(label: string, placeholder: string): string {
  return (DIMENSION_TEMPLATES as Record<string, string>)[label]
    ?? `Write clear, specific prose that answers: ${placeholder}`;
}

// ─── Context block construction (mirrored from chat/route.ts) ─────────────────

type DimContext = { label: string; content: string };

function buildContextBlock(allDimensions: DimContext[], currentLabel: string): string {
  const otherDims = allDimensions.filter(d => d.label !== currentLabel && d.content.trim());
  if (otherDims.length === 0) return 'FOUNDATION CONTEXT: Other dimensions are not yet filled in.';
  return [
    'FULL FOUNDATION CONTEXT (all other dimensions — use these to ensure consistency and spot connections):',
    otherDims.map(d => `## ${d.label}\n${d.content}`).join('\n\n'),
  ].join('\n');
}

// ─── Finalize user-content override (mirrored from chat/route.ts) ─────────────

function buildUserContent(finalize: boolean, userMessage: string, dimensionLabel: string): string {
  if (!finalize) return userMessage;
  return `Please finalize the structured output for the ${dimensionLabel} dimension. Use the template above, incorporate everything we've discussed, and ensure it's consistent with the other dimensions shown in context.`;
}

// ─── LLM response parsing (mirrored from chat/route.ts) ──────────────────────

type ParsedLlmResponse = { reply: string; suggestion: string | null; readyToFinalize: boolean };

function parseLlmResponse(raw: string, finalize = false): ParsedLlmResponse {
  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(jsonMatch?.[0] ?? '{}') as {
      reply?: string;
      suggestion?: string | null;
      readyToFinalize?: boolean;
    };
    return {
      reply: parsed.reply ?? raw,
      suggestion: parsed.suggestion ?? null,
      // When caller explicitly finalizes, always signal ready regardless of LLM output.
      readyToFinalize: finalize ? true : (parsed.readyToFinalize ?? false),
    };
  } catch {
    return { reply: raw, suggestion: null, readyToFinalize: finalize };
  }
}

// ─── Word count (mirrored from dimensions/route.ts PATCH handler) ─────────────

function computeWordCount(content: string): number {
  return content.trim().split(/\s+/).filter(Boolean).length;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

const VALID_CHAT_BODY = {
  dimensionIndex: 0,
  dimensionLabel: 'Outcome / Purpose',
  dimensionPillar: 'Why',
  dimensionPlaceholder: 'What result, for whom, by when?',
  currentContent: 'Some existing content here for context.',
  allDimensions: [{ index: 1, label: 'Friction / Problem', content: 'The problem is X.' }],
  history: [],
  userMessage: 'Help me improve this.',
};

describe('TC-F-024–027: ChatBodySchema — dimensionIndex bounds', () => {
  it('TC-F-024: valid minimal body passes', () => {
    expect(ChatBodySchema.safeParse(VALID_CHAT_BODY).success).toBe(true);
  });

  it('TC-F-025: dimensionIndex -1 is rejected', () => {
    const result = ChatBodySchema.safeParse({ ...VALID_CHAT_BODY, dimensionIndex: -1 });
    expect(result.success).toBe(false);
  });

  it('TC-F-026: dimensionIndex 9 is rejected', () => {
    const result = ChatBodySchema.safeParse({ ...VALID_CHAT_BODY, dimensionIndex: 9 });
    expect(result.success).toBe(false);
  });

  it('TC-F-027: dimensionIndex 0 and 8 (boundaries) are both valid', () => {
    expect(ChatBodySchema.safeParse({ ...VALID_CHAT_BODY, dimensionIndex: 0 }).success).toBe(true);
    expect(ChatBodySchema.safeParse({ ...VALID_CHAT_BODY, dimensionIndex: 8 }).success).toBe(true);
  });
});

describe('TC-F-028–030: ChatBodySchema — userMessage bounds', () => {
  it('TC-F-028: empty userMessage is rejected', () => {
    const result = ChatBodySchema.safeParse({ ...VALID_CHAT_BODY, userMessage: '' });
    expect(result.success).toBe(false);
  });

  it('TC-F-029: userMessage of 4001 characters is rejected', () => {
    const result = ChatBodySchema.safeParse({ ...VALID_CHAT_BODY, userMessage: 'a'.repeat(4001) });
    expect(result.success).toBe(false);
  });

  it('TC-F-030: userMessage of exactly 4000 characters is accepted', () => {
    const result = ChatBodySchema.safeParse({ ...VALID_CHAT_BODY, userMessage: 'a'.repeat(4000) });
    expect(result.success).toBe(true);
  });
});

describe('TC-F-031–034: ChatBodySchema — array limits and defaults', () => {
  it('TC-F-031: history with 41 items is rejected', () => {
    const msgs = Array(41).fill({ role: 'user', content: 'msg' });
    const result = ChatBodySchema.safeParse({ ...VALID_CHAT_BODY, history: msgs });
    expect(result.success).toBe(false);
  });

  it('TC-F-032: allDimensions with 10 items is rejected (max is 9)', () => {
    const dims = Array(10).fill({ index: 0, label: 'X', content: 'y' });
    const result = ChatBodySchema.safeParse({ ...VALID_CHAT_BODY, allDimensions: dims });
    expect(result.success).toBe(false);
  });

  it('TC-F-033: invalid message role is rejected', () => {
    const result = ChatBodySchema.safeParse({
      ...VALID_CHAT_BODY,
      history: [{ role: 'system', content: 'hello' }],
    });
    expect(result.success).toBe(false);
  });

  it('TC-F-034: finalize defaults to false when absent', () => {
    const result = ChatBodySchema.safeParse(VALID_CHAT_BODY);
    expect(result.success).toBe(true);
    expect(result.data?.finalize).toBe(false);
  });
});

describe('TC-F-035–038: template selection', () => {
  it('TC-F-035: "Outcome / Purpose" returns template starting with "One sentence"', () => {
    const t = selectTemplate('Outcome / Purpose', 'placeholder');
    expect(t).toMatch(/One sentence/i);
  });

  it('TC-F-036: all 9 known dimension labels return non-empty templates', () => {
    for (const label of DIMENSION_LABELS) {
      const t = selectTemplate(label, 'placeholder');
      expect(t.trim().length, `Template for "${label}" is empty`).toBeGreaterThan(0);
    }
  });

  it('TC-F-037: unknown label falls back to placeholder-based template', () => {
    const t = selectTemplate('Unknown Dimension', 'What is the context?');
    expect(t).toContain('What is the context?');
  });

  it('TC-F-038: fallback template contains the exact placeholder text', () => {
    const placeholder = 'Describe the regulatory environment in detail.';
    const t = selectTemplate('Made-Up Label', placeholder);
    expect(t).toContain(placeholder);
  });
});

describe('TC-F-039–045: context block construction', () => {
  it('TC-F-039: current dimension label is excluded from context', () => {
    const dims: DimContext[] = [
      { label: 'Outcome / Purpose', content: 'This is current.' },
      { label: 'Why Now', content: 'This is another dimension.' },
    ];
    const block = buildContextBlock(dims, 'Outcome / Purpose');
    expect(block).not.toContain('This is current.');
    expect(block).toContain('This is another dimension.');
  });

  it('TC-F-040: dimension with empty content is excluded', () => {
    const dims: DimContext[] = [
      { label: 'Why Now', content: '' },
      { label: 'Business Case', content: 'Strong ROI.' },
    ];
    const block = buildContextBlock(dims, 'Outcome / Purpose');
    expect(block).not.toContain('Why Now');
    expect(block).toContain('Strong ROI.');
  });

  it('TC-F-041: dimension with whitespace-only content is excluded', () => {
    const dims: DimContext[] = [
      { label: 'Rollout Scope', content: '   \n\t  ' },
      { label: 'Solution Scope', content: 'Phase 1 targets premium users.' },
    ];
    const block = buildContextBlock(dims, 'Outcome / Purpose');
    expect(block).not.toContain('Rollout Scope');
    expect(block).toContain('Phase 1 targets premium users.');
  });

  it('TC-F-042: multiple filled dims (excluding current) all appear in context', () => {
    const dims: DimContext[] = [
      { label: 'Outcome / Purpose', content: 'current content' },
      { label: 'Why Now', content: 'trigger event text' },
      { label: 'Business Case', content: 'roi calculation' },
    ];
    const block = buildContextBlock(dims, 'Outcome / Purpose');
    expect(block).toContain('trigger event text');
    expect(block).toContain('roi calculation');
  });

  it('TC-F-043: no filled other dims → fallback message returned', () => {
    const dims: DimContext[] = [
      { label: 'Outcome / Purpose', content: 'current' },
      { label: 'Why Now', content: '' },
    ];
    const block = buildContextBlock(dims, 'Outcome / Purpose');
    expect(block).toContain('not yet filled in');
  });

  it('TC-F-044: context block uses "## label" header format for each dimension', () => {
    const dims: DimContext[] = [{ label: 'Why Now', content: 'PSR deadline.' }];
    const block = buildContextBlock(dims, 'Outcome / Purpose');
    expect(block).toContain('## Why Now');
  });

  it('TC-F-045: all-empty allDimensions array → fallback context message', () => {
    const block = buildContextBlock([], 'Outcome / Purpose');
    expect(block).toContain('not yet filled in');
  });
});

describe('TC-F-046–049: finalize user-content override', () => {
  it('TC-F-046: finalize=false returns the original userMessage unchanged', () => {
    const msg = 'What should I improve here?';
    expect(buildUserContent(false, msg, 'Outcome / Purpose')).toBe(msg);
  });

  it('TC-F-047: finalize=true returns override prompt, not the userMessage', () => {
    const msg = 'This message should be ignored.';
    const result = buildUserContent(true, msg, 'Outcome / Purpose');
    expect(result).not.toContain(msg);
  });

  it('TC-F-048: finalize override prompt contains the dimension label', () => {
    const result = buildUserContent(true, 'ignored', 'Regulatory Obligations');
    expect(result).toContain('Regulatory Obligations');
  });

  it('TC-F-049: finalize=true produces same override regardless of userMessage content', () => {
    const a = buildUserContent(true, 'message A', 'Business Case');
    const b = buildUserContent(true, 'message B', 'Business Case');
    expect(a).toBe(b);
  });
});

describe('TC-F-050–053: LLM response parsing — valid JSON', () => {
  it('TC-F-050: clean JSON response parsed correctly', () => {
    const raw = JSON.stringify({ reply: 'Good work.', suggestion: 'Revised text.', readyToFinalize: true });
    const parsed = parseLlmResponse(raw);
    expect(parsed.reply).toBe('Good work.');
    expect(parsed.suggestion).toBe('Revised text.');
    expect(parsed.readyToFinalize).toBe(true);
  });

  it('TC-F-051: JSON embedded in surrounding prose is extracted', () => {
    const raw = `Here is my response:\n${JSON.stringify({ reply: 'Hi', suggestion: null, readyToFinalize: false })}\nEnd.`;
    const parsed = parseLlmResponse(raw);
    expect(parsed.reply).toBe('Hi');
    expect(parsed.suggestion).toBeNull();
  });

  it('TC-F-052: missing reply field falls back to the entire raw string', () => {
    const raw = JSON.stringify({ suggestion: null, readyToFinalize: false });
    const parsed = parseLlmResponse(raw);
    expect(parsed.reply).toBe(raw);
  });

  it('TC-F-053: null suggestion is preserved as null', () => {
    const raw = JSON.stringify({ reply: 'Think about this.', suggestion: null, readyToFinalize: false });
    expect(parseLlmResponse(raw).suggestion).toBeNull();
  });
});

describe('TC-F-054–057: LLM response parsing — edge cases', () => {
  it('TC-F-054: string suggestion is preserved correctly', () => {
    const raw = JSON.stringify({ reply: 'Done.', suggestion: 'Final structured output here.', readyToFinalize: true });
    expect(parseLlmResponse(raw).suggestion).toBe('Final structured output here.');
  });

  it('TC-F-055: readyToFinalize defaults to false when key is absent from JSON', () => {
    const raw = JSON.stringify({ reply: 'Not done yet.', suggestion: null });
    expect(parseLlmResponse(raw).readyToFinalize).toBe(false);
  });

  it('TC-F-056: readyToFinalize=true from JSON propagates correctly', () => {
    const raw = JSON.stringify({ reply: 'Ready.', suggestion: 'text', readyToFinalize: true });
    expect(parseLlmResponse(raw).readyToFinalize).toBe(true);
  });

  it('TC-F-057: non-JSON raw text → reply=raw, suggestion=null, readyToFinalize=false', () => {
    const raw = 'This is plain text with no JSON at all.';
    const parsed = parseLlmResponse(raw);
    expect(parsed.reply).toBe(raw);
    expect(parsed.suggestion).toBeNull();
    expect(parsed.readyToFinalize).toBe(false);
  });

  it('TC-F-057b: finalize=true forces readyToFinalize=true even when LLM omits it from JSON', () => {
    const raw = JSON.stringify({ reply: 'Done.', suggestion: 'structured output', readyToFinalize: false });
    expect(parseLlmResponse(raw, true).readyToFinalize).toBe(true);
  });

  it('TC-F-057c: finalize=true forces readyToFinalize=true even on parse failure', () => {
    expect(parseLlmResponse('not json at all', true).readyToFinalize).toBe(true);
  });
});

describe('TC-F-058–062: dimension word-count computation', () => {
  it('TC-F-058: empty string → 0', () => {
    expect(computeWordCount('')).toBe(0);
  });

  it('TC-F-059: leading and trailing whitespace is trimmed before counting', () => {
    expect(computeWordCount('  hello world  ')).toBe(2);
  });

  it('TC-F-060: multiple spaces between words count as one separator', () => {
    expect(computeWordCount('one   two   three')).toBe(3);
  });

  it('TC-F-061: newlines and tabs count as word separators', () => {
    expect(computeWordCount('alpha\nbeta\tgamma\ndelta')).toBe(4);
  });

  it('TC-F-062: single word → 1', () => {
    expect(computeWordCount('hello')).toBe(1);
  });
});

describe('TC-F-063–067: PatchSchema validation', () => {
  const VALID_PATCH = { dimensionIndex: 3, content: 'Updated content.', confidencePct: 75 };

  it('TC-F-063: valid PATCH body passes', () => {
    expect(PatchSchema.safeParse(VALID_PATCH).success).toBe(true);
  });

  it('TC-F-064: confidencePct -1 is rejected', () => {
    expect(PatchSchema.safeParse({ ...VALID_PATCH, confidencePct: -1 }).success).toBe(false);
  });

  it('TC-F-065: confidencePct 101 is rejected', () => {
    expect(PatchSchema.safeParse({ ...VALID_PATCH, confidencePct: 101 }).success).toBe(false);
  });

  it('TC-F-066: confidencePct 0 and 100 (boundaries) are both valid', () => {
    expect(PatchSchema.safeParse({ ...VALID_PATCH, confidencePct: 0 }).success).toBe(true);
    expect(PatchSchema.safeParse({ ...VALID_PATCH, confidencePct: 100 }).success).toBe(true);
  });

  it('TC-F-067: dimensionIndex outside 0–8 is rejected', () => {
    expect(PatchSchema.safeParse({ ...VALID_PATCH, dimensionIndex: -1 }).success).toBe(false);
    expect(PatchSchema.safeParse({ ...VALID_PATCH, dimensionIndex: 9 }).success).toBe(false);
  });
});
