import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, corpusFiles } from '@crucible/db';
import { eq, desc } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';

export async function GET(): Promise<NextResponse> {
  const session = await requireAuth();
  const db = getTenantDb(session.tenantId);
  const files = await db.select().from(corpusFiles).orderBy(desc(corpusFiles.createdAt));
  return NextResponse.json({ files });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();
  if (session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const formData = await req.formData();
  const file = formData.get('file') as File | null;
  const tier = (formData.get('tier') as string | null) ?? 'application';

  if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 });
  if (!file.name.endsWith('.md') && !file.name.endsWith('.txt')) {
    return NextResponse.json({ error: 'Only .md and .txt files are supported' }, { status: 400 });
  }
  if (file.size > 500_000) {
    return NextResponse.json({ error: 'File too large (max 500KB)' }, { status: 400 });
  }

  const content = await file.text();
  const db = getTenantDb(session.tenantId);

  const [existing] = await db.select({ id: corpusFiles.id }).from(corpusFiles)
    .where(eq(corpusFiles.fileName, file.name)).limit(1);

  if (existing) {
    const [updated] = await db.update(corpusFiles)
      .set({ content, fileSize: file.size, updatedAt: new Date() })
      .where(eq(corpusFiles.id, existing.id))
      .returning();
    return NextResponse.json({ file: updated });
  }

  const [inserted] = await db.insert(corpusFiles).values({
    id: randomUUID(),
    fileName: file.name,
    tier: tier as 'enterprise' | 'application' | 'product',
    content,
    fileSize: file.size,
    uploadedBy: session.userId,
  }).returning();

  return NextResponse.json({ file: inserted }, { status: 201 });
}
