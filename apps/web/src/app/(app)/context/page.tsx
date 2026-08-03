'use client';
import { useRef, useState } from 'react';
import useSWR from 'swr';
import { fetcher } from '@/lib/api-client';
import BaselinePanel from './_components/BaselinePanel';

type CorpusFile = {
  id: string;
  fileName: string;
  tier: 'enterprise' | 'application' | 'product';
  content: string;
  fileSize: number;
  uploadedBy: string | null;
  createdAt: string;
  updatedAt: string;
};

const TIER_META: Record<string, { label: string; color: string; description: string }> = {
  enterprise: {
    label: 'Enterprise',
    color: 'text-purple-700 bg-purple-50 border-purple-200',
    description: 'Strategy, objectives, data governance, tech landscape',
  },
  application: {
    label: 'Application',
    color: 'text-blue-700 bg-blue-50 border-blue-200',
    description: 'System overview, business rules, data model, prior specs',
  },
  product: {
    label: 'Product',
    color: 'text-amber-700 bg-amber-50 border-amber-200',
    description: 'Product roadmaps, feature history, user research',
  },
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function FileCard({
  file,
  onDelete,
}: {
  file: CorpusFile;
  onDelete: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const tier = TIER_META[file.tier];

  async function handleDelete() {
    if (!confirm(`Delete "${file.fileName}"? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      await fetch(`/api/context/files/${file.id}`, { method: 'DELETE' });
      onDelete(file.id);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-slate-100 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <span className="text-2xl flex-shrink-0">📄</span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">{file.fileName}</p>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${tier?.color ?? ''}`}>
                {tier?.label ?? file.tier}
              </span>
              <span className="text-[10px] text-slate-400">{formatBytes(file.fileSize)}</span>
              <span className="text-[10px] text-slate-300">·</span>
              <span className="text-[10px] text-slate-400">Updated {formatDate(file.updatedAt)}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => setExpanded(v => !v)}
            className="text-xs text-slate-400 hover:text-slate-600 font-medium transition-colors"
          >
            {expanded ? 'Hide' : 'Preview'}
          </button>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="text-xs text-red-400 hover:text-red-600 disabled:opacity-50 font-medium transition-colors"
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 bg-slate-50 rounded-lg p-3 border border-slate-100">
          <pre className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed font-mono overflow-x-auto max-h-64 overflow-y-auto">
            {file.content}
          </pre>
        </div>
      )}
    </div>
  );
}

function UploadForm({ onUploaded }: { onUploaded: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [tier, setTier] = useState<'enterprise' | 'application' | 'product'>('application');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  async function upload(file: File) {
    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('tier', tier);
      const res = await fetch('/api/context/files', { method: 'POST', body: fd });
      if (!res.ok) {
        const data = await res.json() as { error?: string };
        throw new Error(data.error ?? 'Upload failed');
      }
      setSelectedFile(null);
      if (fileRef.current) fileRef.current.value = '';
      onUploaded();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) setSelectedFile(f);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) setSelectedFile(f);
  }

  return (
    <div className="bg-white rounded-xl border border-slate-100 p-5">
      <h2 className="text-sm font-bold text-slate-900 mb-4">Upload a file</h2>

      {/* Tier picker */}
      <div className="flex gap-2 mb-4">
        {(['enterprise', 'application', 'product'] as const).map(t => {
          const m = TIER_META[t];
          return (
            <button
              key={t}
              onClick={() => setTier(t)}
              className={`flex-1 rounded-lg border px-3 py-2 text-left transition-all ${
                tier === t
                  ? `${m?.color ?? ''} border-current`
                  : 'bg-slate-50 border-slate-200 text-slate-500 hover:border-slate-300'
              }`}
            >
              <p className="text-xs font-bold">{m?.label}</p>
              <p className="text-[10px] leading-tight mt-0.5 opacity-70">{m?.description}</p>
            </button>
          );
        })}
      </div>

      {/* Drop zone */}
      <div
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
          dragOver ? 'border-amber-400 bg-amber-50' : 'border-slate-200 hover:border-amber-300 hover:bg-slate-50'
        }`}
      >
        <input
          ref={fileRef}
          type="file"
          accept=".md,.txt"
          className="hidden"
          onChange={handleFileChange}
        />
        {selectedFile ? (
          <div>
            <p className="text-sm font-semibold text-slate-700">📄 {selectedFile.name}</p>
            <p className="text-xs text-slate-400 mt-0.5">{formatBytes(selectedFile.size)}</p>
          </div>
        ) : (
          <div>
            <p className="text-sm text-slate-500 font-medium">Drop a .md or .txt file here</p>
            <p className="text-xs text-slate-400 mt-0.5">or click to browse — max 500 KB</p>
          </div>
        )}
      </div>

      {error && <p className="text-xs text-red-500 mt-2">{error}</p>}

      <button
        onClick={() => selectedFile && upload(selectedFile)}
        disabled={!selectedFile || uploading}
        className="mt-3 w-full bg-amber-500 hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold text-sm py-2.5 rounded-xl transition-colors"
      >
        {uploading ? 'Uploading…' : 'Upload to context library'}
      </button>
    </div>
  );
}

export default function ContextPage() {
  const { data, mutate } = useSWR<{ files: CorpusFile[] }>('/api/context/files', fetcher);

  const byTier = (tier: string) => (data?.files ?? []).filter(f => f.tier === tier);

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Context Library</h1>
        <p className="text-slate-500 text-sm mt-0.5">
          Documents Crucible reads when generating challenges. Keep these up to date for grounded, relevant AI analysis.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* File list */}
        <div className="col-span-2 space-y-6">
          {!data && (
            <div className="space-y-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="bg-white rounded-xl border border-slate-100 p-5 h-20 animate-pulse" />
              ))}
            </div>
          )}

          {data && data.files.length === 0 && (
            <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-10 text-center">
              <p className="text-slate-500 font-medium text-sm mb-1">No context files yet</p>
              <p className="text-slate-400 text-xs">Upload .md or .txt files to help Crucible generate grounded challenges.</p>
            </div>
          )}

          {(['enterprise', 'application', 'product'] as const).map(tier => {
            const files = byTier(tier);
            if (files.length === 0) return null;
            const m = TIER_META[tier];
            return (
              <div key={tier}>
                <div className="flex items-center gap-2 mb-3">
                  <span className={`text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${m?.color ?? ''}`}>
                    {m?.label}
                  </span>
                  <span className="text-xs text-slate-400">{m?.description}</span>
                </div>
                <div className="space-y-3">
                  {files.map(f => (
                    <FileCard
                      key={f.id}
                      file={f}
                      onDelete={() => mutate(
                        prev => prev ? { files: prev.files.filter(x => x.id !== f.id) } : prev,
                        { revalidate: false }
                      )}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          <UploadForm onUploaded={() => void mutate()} />

          <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-xs text-blue-800 space-y-2">
            <p className="font-semibold">How context files are used</p>
            <p>During challenge generation, Crucible searches your context library for relevant excerpts and includes them in the AI prompt — grounding challenges in your actual architecture, rules, and history.</p>
            <p>Files are matched by keyword relevance to the spec name, idea, and session phase.</p>
          </div>

          <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 text-xs text-amber-800">
            <p className="font-semibold mb-1">Keep files fresh</p>
            <p>Outdated files produce outdated challenges. If something generated looks wrong, update the relevant context file and regenerate.</p>
          </div>
        </div>
      </div>

      <BaselinePanel />
    </div>
  );
}
