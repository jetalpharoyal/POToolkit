import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { globalDb, agentConfigs, agentConfigVersions } from '@crucible/db';
import type { AgentSkill, ContextSource, AgentEval } from '@crucible/db';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
): Promise<NextResponse> {
  await requireAuth();
  const { key } = await params;
  const [agent] = await globalDb
    .select()
    .from(agentConfigs)
    .where(eq(agentConfigs.key, key))
    .limit(1);

  if (!agent) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  return NextResponse.json({ agent });
}

const SkillSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  enabled: z.boolean(),
});

const EvalTestCaseSchema = z.object({
  input: z.string(),
  expected: z.string(),
  why: z.string(),
});

const EvalSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  target: z.string(),
  current: z.string().optional(),
  testCases: z.array(EvalTestCaseSchema).optional(),
});

const ContextSourceSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  required: z.boolean(),
});

const PatchSchema = z.object({
  systemPrompt: z.string().min(1).optional(),
  model: z.string().min(1).optional(),
  maxTokens: z.string().min(1).optional(),
  skills: z.array(SkillSchema).optional(),
  contextSources: z.array(ContextSourceSchema).optional(),
  memoryType: z.enum(['none', 'session', 'corpus', 'long-term']).optional(),
  memoryDescription: z.string().optional(),
  evals: z.array(EvalSchema).optional(),
  isActive: z.boolean().optional(),
  changeNote: z.string().max(500).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const { key } = await params;
  const body = await req.json() as unknown;
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'INVALID_INPUT', issues: parsed.error.issues }, { status: 400 });
  }

  const { systemPrompt, model, maxTokens, skills, contextSources, memoryType, memoryDescription, evals, isActive, changeNote } = parsed.data;

  // Load current state before patching — needed for version snapshot.
  const [current] = await globalDb
    .select()
    .from(agentConfigs)
    .where(eq(agentConfigs.key, key))
    .limit(1);

  if (!current) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  const nextVersion = current.version + 1;
  const now = new Date();

  // Snapshot the current state into version history before overwriting.
  await globalDb.insert(agentConfigVersions).values({
    id: randomUUID(),
    agentKey: current.key,
    version: current.version,
    systemPrompt: current.systemPrompt,
    model: current.model,
    maxTokens: current.maxTokens,
    skills: current.skills,
    contextSources: current.contextSources,
    memoryType: current.memoryType,
    memoryDescription: current.memoryDescription,
    evals: current.evals,
    isActive: current.isActive,
    changedBy: session.userId,
    changeNote: changeNote ?? null,
    createdAt: now,
  }).onConflictDoNothing();

  const updates: Record<string, unknown> = { updatedAt: now, version: nextVersion };
  if (systemPrompt !== undefined) updates['systemPrompt'] = systemPrompt;
  if (model !== undefined) updates['model'] = model;
  if (maxTokens !== undefined) updates['maxTokens'] = maxTokens;
  if (skills !== undefined) updates['skills'] = skills as AgentSkill[];
  if (contextSources !== undefined) updates['contextSources'] = contextSources as ContextSource[];
  if (memoryType !== undefined) updates['memoryType'] = memoryType;
  if (memoryDescription !== undefined) updates['memoryDescription'] = memoryDescription;
  if (evals !== undefined) updates['evals'] = evals as AgentEval[];
  if (isActive !== undefined) updates['isActive'] = isActive;

  const [updated] = await globalDb
    .update(agentConfigs)
    .set(updates as Partial<typeof agentConfigs.$inferInsert>)
    .where(eq(agentConfigs.key, key))
    .returning();

  if (!updated) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  return NextResponse.json({ agent: updated });
}

// Platform agents are locked — deletion is not permitted.
// Locking is enforced at the API layer regardless of isLocked flag.
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
): Promise<NextResponse> {
  await requireAuth();
  const { key } = await params;

  const [agent] = await globalDb
    .select({ key: agentConfigs.key, isLocked: agentConfigs.isLocked })
    .from(agentConfigs)
    .where(eq(agentConfigs.key, key))
    .limit(1);

  if (!agent) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  if (agent.isLocked) {
    return NextResponse.json(
      { error: 'LOCKED', message: 'This agent is locked and cannot be deleted. Deactivate it instead.' },
      { status: 409 },
    );
  }

  return NextResponse.json(
    { error: 'METHOD_NOT_ALLOWED', message: 'Agent deletion is not permitted. Use isActive: false to deactivate.' },
    { status: 405 },
  );
}
