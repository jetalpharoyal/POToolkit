import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { callLlm } from '@/lib/llm';
import { getTenantDb, corpusFiles, baselineItems } from '@crucible/db';
import { eq, inArray } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { parseBaselineExtraction } from './parse-baseline';

const MAX_FILE_CHARS = 6000;

const SYSTEM_PROMPT = `You are Crucible's baseline extractor. Given the contents of a tenant's context library files, extract current-state ("as-is") facts with stable identifiers:
- business rules (stable keys like BR-XXX-NNN)
- decisions (stable keys like ADR-NNN or DEC-NNN)
- journey steps (steps in current user/operational journeys)
- data entities (key entities in the current data model)
- metrics (current-state metrics with their current values)

Ground every item strictly in the provided file content — never invent a rule, decision, entity, or metric that is not stated in the files. If a stable identifier is not given explicitly, derive a short, deterministic one from the source (e.g. BR-<AREA>-<NNN>). Reuse the same stableKey across runs for the same fact.

Respond ONLY with a JSON array, no markdown, no prose:
[{"kind":"business_rule"|"decision"|"journey_step"|"entity"|"metric","stableKey":"string","summary":"string","detail":"string","sourceFile":"string","freshnessDate":"string","confidence":"high"|"medium"|"low"}]`;

export async function POST(): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const db = getTenantDb(session.tenantId);
  const files = await db
    .select({ fileName: corpusFiles.fileName, content: corpusFiles.content })
    .from(corpusFiles);

  if (files.length === 0) return NextResponse.json({ extracted: 0 });

  const userContent = files
    .map(f => `=== ${f.fileName} ===\n${f.content.slice(0, MAX_FILE_CHARS)}`)
    .join('\n\n');

  let rawText: string;
  try {
    const response = await callLlm(
      { model: 'claude-haiku-4-5-20251001', max_tokens: 4000, system: SYSTEM_PROMPT, messages: [{ role: 'user', content: userContent }] },
      { agentKey: 'baseline-extractor', tenantId: session.tenantId },
    );
    rawText = response.content[0]?.type === 'text' ? response.content[0].text : '[]';
  } catch {
    return NextResponse.json({ error: 'EXTRACTION_FAILED' }, { status: 502 });
  }

  const parsed = parseBaselineExtraction(rawText);

  const stableKeys = parsed.map(p => p.stableKey);
  const existing = stableKeys.length === 0 ? [] : await db
    .select({ id: baselineItems.id, stableKey: baselineItems.stableKey })
    .from(baselineItems)
    .where(inArray(baselineItems.stableKey, stableKeys));

  const existingByKey = new Map(existing.map(e => [e.stableKey, e.id]));
  let created = 0;
  let updated = 0;

  for (const item of parsed) {
    const existingId = existingByKey.get(item.stableKey);
    if (existingId) {
      await db.update(baselineItems).set({
        summary: item.summary,
        detail: item.detail,
        sourceFile: item.sourceFile,
        freshnessDate: item.freshnessDate,
        confidence: item.confidence,
        updatedAt: new Date(),
      }).where(eq(baselineItems.id, existingId));
      updated++;
    } else {
      await db.insert(baselineItems).values({
        id: randomUUID(),
        kind: item.kind,
        stableKey: item.stableKey,
        summary: item.summary,
        detail: item.detail,
        sourceFile: item.sourceFile,
        freshnessDate: item.freshnessDate,
        confidence: item.confidence,
      });
      created++;
    }
  }

  return NextResponse.json({ extracted: parsed.length, created, updated });
}
