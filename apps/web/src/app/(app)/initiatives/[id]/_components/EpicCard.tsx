'use client';
import { useState } from 'react';
import Link from 'next/link';
import { patchJson, postJson, deleteJson } from '@/lib/api-client';
import { continueHref } from '@/lib/phases';
import type { InitiativeEpic } from './types';

type Props = {
  initiativeId: string;
  epic: InitiativeEpic;
  allEpics: InitiativeEpic[];
  /** True while any requirement is uncovered — spec creation is blocked plan-wide. */
  createDisabled: boolean;
  onChanged: () => Promise<unknown> | void;
};

export default function EpicCard({ initiativeId, epic, allEpics, createDisabled, onChanged }: Props) {
  const epicUrl = `/api/initiatives/${initiativeId}/epics/${epic.id}`;
  const locked = epic.specId !== null;

  const [name,      setName]      = useState(epic.name);
  const [scope,     setScope]     = useState(epic.scope);
  const [rationale, setRationale] = useState(epic.rationale);
  const [saving,    setSaving]    = useState(false);
  const [deleting,  setDeleting]  = useState(false);
  const [creating,  setCreating]  = useState(false);
  const [error,     setError]     = useState('');

  const dirty =
    name.trim() !== epic.name ||
    scope.trim() !== epic.scope ||
    rationale.trim() !== epic.rationale;
  const canSave = dirty && name.trim().length >= 3 && scope.trim().length > 0 && !saving;

  const epicName = (id: string) => allEpics.find(e => e.id === id)?.name ?? 'Unknown epic';
  const addableDeps = allEpics.filter(e => e.id !== epic.id && !epic.dependsOn.includes(e.id));

  async function save() {
    const patch: Record<string, string> = {};
    if (name.trim() !== epic.name) patch.name = name.trim();
    if (scope.trim() !== epic.scope) patch.scope = scope.trim();
    if (rationale.trim() !== epic.rationale) patch.rationale = rationale.trim();
    if (Object.keys(patch).length === 0) return;
    setSaving(true); setError('');
    try {
      await patchJson(epicUrl, patch);
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save epic');
    } finally {
      setSaving(false);
    }
  }

  async function setDeps(next: string[]) {
    setError('');
    try {
      await patchJson(epicUrl, { dependsOn: next });
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update dependencies');
    }
  }

  async function remove() {
    if (!window.confirm(`Delete epic "${epic.name}"?`)) return;
    setDeleting(true); setError('');
    try {
      await deleteJson(epicUrl);
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete epic');
      setDeleting(false);
    }
  }

  async function createSpec() {
    setCreating(true); setError('');
    try {
      await postJson(`${epicUrl}/create-spec`, {});
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create spec');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-slate-100 p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Epic {epic.position + 1}
        </span>
        <div className="flex items-center gap-2">
          {locked && (
            <span className="px-2 py-0.5 text-xs rounded-full font-semibold bg-green-100 text-green-800">
              Spec created
            </span>
          )}
          {!locked && (
            <button
              onClick={remove}
              disabled={deleting}
              className="text-xs font-semibold text-red-500 hover:text-red-600 disabled:opacity-40 transition-colors"
            >
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          )}
        </div>
      </div>

      <input
        type="text"
        value={name}
        onChange={e => setName(e.target.value)}
        maxLength={200}
        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-amber-400 focus:outline-none mb-2"
        placeholder="Epic name"
      />
      <textarea
        value={scope}
        onChange={e => setScope(e.target.value)}
        rows={3}
        maxLength={4000}
        className="w-full border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none resize-none mb-2"
        placeholder="Scope — what's in and out for this epic"
      />
      <textarea
        value={rationale}
        onChange={e => setRationale(e.target.value)}
        rows={2}
        maxLength={2000}
        className="w-full border border-slate-200 rounded-lg p-3 text-sm text-slate-500 focus:ring-2 focus:ring-amber-400 focus:outline-none resize-none mb-3"
        placeholder="Rationale (optional)"
      />

      {/* ── Dependencies ──────────────────────────────────────────────── */}
      <div className="flex items-center gap-1.5 flex-wrap mb-3">
        <span className="text-xs text-slate-400">Depends on:</span>
        {epic.dependsOn.length === 0 && <span className="text-xs text-slate-300 italic">nothing</span>}
        {epic.dependsOn.map(depId => (
          <button
            key={depId}
            onClick={() => setDeps(epic.dependsOn.filter(d => d !== depId))}
            title="Remove dependency"
            className="px-2 py-0.5 text-xs rounded-full font-semibold bg-slate-100 text-slate-600 hover:bg-red-50 hover:text-red-600 transition-colors"
          >
            {epicName(depId)} ×
          </button>
        ))}
        {addableDeps.length > 0 && (
          <select
            value=""
            onChange={e => {
              if (e.target.value) setDeps([...epic.dependsOn, e.target.value]);
            }}
            className="text-xs border border-slate-200 rounded-lg px-2 py-1 text-slate-500 focus:ring-2 focus:ring-amber-400 focus:outline-none bg-white"
          >
            <option value="">+ Add dependency…</option>
            {addableDeps.map(e => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-2.5 text-xs text-red-700 mb-3">{error}</div>
      )}

      <div className="flex items-center justify-between gap-2">
        {dirty ? (
          <button
            onClick={save}
            disabled={!canSave}
            className="bg-amber-500 hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold px-4 py-1.5 rounded-lg text-xs transition-colors"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        ) : <span />}
        {locked && epic.spec ? (
          <Link
            href={continueHref({ id: epic.spec.specId, phase: epic.spec.phase })}
            className="text-xs font-semibold text-amber-600 hover:text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg px-3 py-1.5 transition-colors"
          >
            Open spec →
          </Link>
        ) : (
          <button
            onClick={createSpec}
            disabled={creating || createDisabled}
            title={createDisabled ? 'Cover all requirements before creating specs' : undefined}
            className="text-xs font-semibold text-amber-600 hover:text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg px-3 py-1.5 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {creating ? 'Creating spec…' : 'Create spec →'}
          </button>
        )}
      </div>
    </div>
  );
}
