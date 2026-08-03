import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, corpusFiles } from '@crucible/db';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await requireAuth();
  const q = req.nextUrl.searchParams.get('q') ?? '';
  const limit = Math.min(parseInt(req.nextUrl.searchParams.get('limit') ?? '3', 10), 6);

  const db = getTenantDb(session.tenantId);
  const all = await db.select({
    id: corpusFiles.id,
    fileName: corpusFiles.fileName,
    tier: corpusFiles.tier,
    content: corpusFiles.content,
  }).from(corpusFiles);

  if (all.length === 0) return NextResponse.json({ excerpts: [] });

  const keywords = q.toLowerCase().split(/\s+/).filter(w => w.length > 3);

  const scored = all.map(f => {
    const lower = f.content.toLowerCase();
    const score = keywords.length === 0 ? 1 : keywords.filter(kw => lower.includes(kw)).length;
    // Find a relevant snippet around the first keyword hit
    let snippet = f.content.slice(0, 300);
    if (keywords.length > 0) {
      const idx = lower.indexOf(keywords[0] ?? '');
      if (idx > 0) {
        const start = Math.max(0, idx - 80);
        snippet = (start > 0 ? '…' : '') + f.content.slice(start, start + 300) + (start + 300 < f.content.length ? '…' : '');
      }
    }
    return { ...f, score, snippet };
  });

  const results = scored
    .filter(f => f.score > 0 || keywords.length === 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ id, fileName, tier, snippet, score }) => ({ id, fileName, tier, snippet, score }));

  return NextResponse.json({ excerpts: results });
}
