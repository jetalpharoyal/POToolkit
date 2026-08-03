import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { readdir, readFile, stat, writeFile, mkdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';

const BUCKET = process.env['S3_BUCKET_CORPUS'] ?? 'crucible-corpus-dev';

function isS3Configured(): boolean {
  return !!(process.env['AWS_ACCESS_KEY_ID']?.trim());
}

function makeS3Client(): S3Client {
  return new S3Client({
    region: process.env['AWS_REGION'] ?? 'eu-west-1',
    credentials: {
      accessKeyId: process.env['AWS_ACCESS_KEY_ID'] ?? '',
      secretAccessKey: process.env['AWS_SECRET_ACCESS_KEY'] ?? '',
    },
  });
}

function localDir(tenantId: string): string {
  return join(process.cwd(), 'corpus', tenantId);
}

export interface CorpusEntry {
  fileName: string;
  section: string;
  content: string;
  freshnessDate: string;
  confidenceLabel: 'high' | 'medium' | 'low';
}

export interface CorpusFileMeta {
  name: string;
  sizeBytes: number;
  updatedAt: string;
}

// ── Filesystem helpers ────────────────────────────────────────────────────────

async function fsListFiles(tenantId: string): Promise<CorpusFileMeta[]> {
  const dir = localDir(tenantId);
  try {
    const files = await readdir(dir);
    const metas = await Promise.all(
      files.filter(f => f.endsWith('.md')).map(async (f) => {
        const s = await stat(join(dir, f));
        return { name: f, sizeBytes: s.size, updatedAt: s.mtime.toISOString() };
      }),
    );
    return metas;
  } catch {
    return [];
  }
}

async function fsLoadCorpus(tenantId: string): Promise<CorpusEntry[]> {
  const dir = localDir(tenantId);
  try {
    const files = await readdir(dir);
    const entries: CorpusEntry[] = [];
    for (const f of files) {
      if (!f.endsWith('.md')) continue;
      const [content, s] = await Promise.all([readFile(join(dir, f), 'utf8'), stat(join(dir, f))]);
      entries.push({ fileName: f, section: 'full', content: content.substring(0, 3000), freshnessDate: s.mtime.toISOString(), confidenceLabel: 'medium' });
    }
    return entries;
  } catch {
    return [];
  }
}

async function fsSaveFile(tenantId: string, name: string, content: string): Promise<void> {
  const dir = localDir(tenantId);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, name), content, 'utf8');
}

async function fsDeleteFile(tenantId: string, name: string): Promise<void> {
  await unlink(join(localDir(tenantId), name));
}

// ── S3 helpers ────────────────────────────────────────────────────────────────

async function s3ListFiles(tenantId: string): Promise<CorpusFileMeta[]> {
  const { ListObjectsV2Command } = await import('@aws-sdk/client-s3');
  const s3 = makeS3Client();
  const list = await s3.send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: `corpus/${tenantId}/` }));
  return (list.Contents ?? [])
    .filter(o => o.Key?.endsWith('.md'))
    .map(o => ({
      name: o.Key!.split('/').pop()!,
      sizeBytes: o.Size ?? 0,
      updatedAt: (o.LastModified ?? new Date()).toISOString(),
    }));
}

async function s3LoadCorpus(tenantId: string): Promise<CorpusEntry[]> {
  const { ListObjectsV2Command } = await import('@aws-sdk/client-s3');
  const s3 = makeS3Client();
  const list = await s3.send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: `corpus/${tenantId}/` }));
  const entries: CorpusEntry[] = [];
  for (const obj of list.Contents ?? []) {
    if (!obj.Key?.endsWith('.md')) continue;
    const get = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: obj.Key }));
    const content = await get.Body?.transformToString() ?? '';
    entries.push({ fileName: obj.Key.split('/').pop() ?? obj.Key, section: 'full', content: content.substring(0, 3000), freshnessDate: (obj.LastModified ?? new Date()).toISOString(), confidenceLabel: 'medium' });
  }
  return entries;
}

async function s3SaveFile(tenantId: string, name: string, content: string): Promise<void> {
  const { PutObjectCommand } = await import('@aws-sdk/client-s3');
  const s3 = makeS3Client();
  await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: `corpus/${tenantId}/${name}`, Body: content, ContentType: 'text/markdown' }));
}

async function s3DeleteFile(tenantId: string, name: string): Promise<void> {
  const { DeleteObjectCommand } = await import('@aws-sdk/client-s3');
  const s3 = makeS3Client();
  await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: `corpus/${tenantId}/${name}` }));
}

// ── Public API ────────────────────────────────────────────────────────────────

/** List all corpus files for a tenant. Returns [] on any failure. */
export async function listTenantFiles(tenantId: string): Promise<CorpusFileMeta[]> {
  try {
    return isS3Configured() ? await s3ListFiles(tenantId) : await fsListFiles(tenantId);
  } catch {
    return [];
  }
}

/**
 * loadTenantCorpus — loads MD files for a tenant from S3 or local filesystem.
 * Returns empty array on any failure — caller uses thin-context fallback (BR-008).
 */
export async function loadTenantCorpus(tenantId: string): Promise<CorpusEntry[]> {
  try {
    return isS3Configured() ? await s3LoadCorpus(tenantId) : await fsLoadCorpus(tenantId);
  } catch {
    return [];
  }
}

/** Save a markdown file to the tenant corpus. */
export async function saveCorpusFile(tenantId: string, name: string, content: string): Promise<void> {
  return isS3Configured() ? s3SaveFile(tenantId, name, content) : fsSaveFile(tenantId, name, content);
}

/** Delete a corpus file by name. */
export async function deleteCorpusFile(tenantId: string, name: string): Promise<void> {
  return isS3Configured() ? s3DeleteFile(tenantId, name) : fsDeleteFile(tenantId, name);
}

/**
 * findRelevantExcerpts — keyword matching for Phase 1.
 * Phase 2: replaced by pgvector semantic search.
 */
export function findRelevantExcerpts(
  corpus: CorpusEntry[],
  query: string,
  maxEntries = 3,
): CorpusEntry[] {
  const keywords = query.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
  if (keywords.length === 0) return [];

  return corpus
    .map((entry) => ({
      entry,
      score: keywords.filter((kw) => entry.content.toLowerCase().includes(kw)).length,
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxEntries)
    .map(({ entry }) => entry);
}
