'use client';
import { useState } from 'react';
import useSWR from 'swr';
import { fetcher, postJson, deleteJson } from '@/lib/api-client';

type Collaborator = {
  userId: string;
  name: string;
  email: string;
  role: 'editor' | 'commenter';
  createdAt: string;
};

type CollaboratorsData = {
  author: { userId: string; name: string; email: string } | null;
  collaborators: Collaborator[];
};

type Member = { id: string; name: string; email: string; status: string };

const ROLE_BADGE: Record<Collaborator['role'], string> = {
  editor:    'bg-blue-50 text-blue-700',
  commenter: 'bg-slate-100 text-slate-600',
};

// Throws on non-2xx so a 403 (no read access) surfaces as an SWR error and the
// panel renders nothing — only people on the spec ever see Share.
const collabFetcher = (url: string): Promise<CollaboratorsData> =>
  fetch(url).then(async r => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json() as Promise<CollaboratorsData>;
  });

export function SharePanel({ specId }: { specId: string }) {
  const [open, setOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [role, setRole] = useState<'editor' | 'commenter'>('editor');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { data, error: loadError, mutate } = useSWR<CollaboratorsData>(
    `/api/specs/${specId}/collaborators`,
    collabFetcher,
  );
  const { data: settings } = useSWR<{ members: Member[] }>('/api/settings', fetcher);

  if (loadError || !data) return null;

  const collaboratorIds = new Set(data.collaborators.map(c => c.userId));
  const candidates = (settings?.members ?? []).filter(m =>
    m.status === 'active' && m.id !== data.author?.userId && !collaboratorIds.has(m.id)
  );

  async function addCollaborator() {
    if (!selectedUserId) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await postJson(`/api/specs/${specId}/collaborators`, { userId: selectedUserId, role });
      setSelectedUserId('');
      setNotice('Collaborator added');
      await mutate();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add collaborator');
    } finally {
      setBusy(false);
    }
  }

  async function removeCollaborator(userId: string, name: string) {
    if (!window.confirm(`Remove ${name} from this spec?`)) return;
    setError(null);
    setNotice(null);
    try {
      await deleteJson(`/api/specs/${specId}/collaborators/${userId}`);
      setNotice('Collaborator removed');
      await mutate();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove collaborator');
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        className="flex-shrink-0 text-xs font-semibold text-slate-500 hover:text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-lg px-3 py-1.5 transition-colors whitespace-nowrap"
      >
        Share{data.collaborators.length > 0 ? ` (${data.collaborators.length})` : ''}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-xl border border-slate-100 shadow-lg p-4 z-30">
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">People on this spec</p>

          <div className="space-y-2 mb-4">
            {data.author && (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{data.author.name}</p>
                  <p className="text-xs text-slate-400 truncate">{data.author.email}</p>
                </div>
                <span className="flex-shrink-0 px-2 py-0.5 text-xs rounded-full font-semibold bg-amber-50 text-amber-700">
                  Author
                </span>
              </div>
            )}
            {data.collaborators.map(c => (
              <div key={c.userId} className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{c.name}</p>
                  <p className="text-xs text-slate-400 truncate">{c.email}</p>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <span className={`px-2 py-0.5 text-xs rounded-full font-semibold ${ROLE_BADGE[c.role]}`}>
                    {c.role === 'editor' ? 'Editor' : 'Commenter'}
                  </span>
                  <button
                    onClick={() => removeCollaborator(c.userId, c.name)}
                    title={`Remove ${c.name}`}
                    className="text-slate-300 hover:text-red-500 transition-colors text-sm font-bold px-1"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>

          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Add collaborator</p>
          {candidates.length === 0 ? (
            <p className="text-xs text-slate-400">No workspace members available to add.</p>
          ) : (
            <div className="space-y-2">
              <select
                value={selectedUserId}
                onChange={e => setSelectedUserId(e.target.value)}
                className="w-full text-sm border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 focus:outline-none focus:border-amber-400"
              >
                <option value="">Select a member…</option>
                {candidates.map(m => (
                  <option key={m.id} value={m.id}>{m.name} ({m.email})</option>
                ))}
              </select>
              <div className="flex items-center gap-2">
                <select
                  value={role}
                  onChange={e => setRole(e.target.value as 'editor' | 'commenter')}
                  className="flex-1 text-sm border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 focus:outline-none focus:border-amber-400"
                >
                  <option value="editor">Editor — can edit & comment</option>
                  <option value="commenter">Commenter — can comment</option>
                </select>
                <button
                  onClick={addCollaborator}
                  disabled={!selectedUserId || busy}
                  className="flex-shrink-0 bg-amber-500 hover:bg-amber-600 disabled:bg-slate-200 disabled:text-slate-400 text-white font-semibold px-3 py-1.5 rounded-lg text-xs transition-colors"
                >
                  Add
                </button>
              </div>
            </div>
          )}

          {error && <p className="text-xs text-red-600 mt-2">{error}</p>}
          {notice && <p className="text-xs text-green-600 mt-2">{notice}</p>}
        </div>
      )}
    </div>
  );
}
