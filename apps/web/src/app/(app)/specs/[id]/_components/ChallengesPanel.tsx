'use client';
import { useState } from 'react';
import useSWR from 'swr';
import { fetcher } from '@/lib/api-client';

type Challenge = {
  id: string;
  source: 'ai_session' | 'ai_phase_gate' | 'ai_red_team' | 'author' | 'reviewer' | 'expert_pack';
  type: 'assumption' | 'design_risk' | 'security' | 'regulatory' | 'technical' | 'market';
  severity: 'critical' | 'high' | 'medium' | 'low';
  phase: string | null;
  title: string;
  description: string;
  suggestion: string | null;
  status: 'open' | 'resolved' | 'deferred' | 'wont_fix';
  isBlocking: boolean;
  dimensionIndex: number | null;
  response: string | null;
  resolutionType: 'fixed' | 'accepted' | 'deferred' | 'wont_fix' | null;
  resolvedAt: string | null;
  createdAt: string;
};

const SEVERITY_BADGE: Record<string, string> = {
  critical: 'bg-red-100 text-red-800 border-red-200',
  high: 'bg-orange-100 text-orange-800 border-orange-200',
  medium: 'bg-amber-100 text-amber-800 border-amber-200',
  low: 'bg-slate-100 text-slate-600 border-slate-200',
};

const SEVERITY_DOT: Record<string, string> = {
  critical: 'bg-red-600',
  high: 'bg-orange-500',
  medium: 'bg-amber-400',
  low: 'bg-slate-400',
};

const TYPE_LABEL: Record<string, string> = {
  assumption: 'Assumption',
  design_risk: 'Design Risk',
  security: 'Security',
  regulatory: 'Regulatory',
  technical: 'Technical',
  market: 'Market',
};

const SOURCE_LABEL: Record<string, string> = {
  ai_red_team: 'Red Team AI',
  ai_session: 'Session AI',
  ai_phase_gate: 'Phase Gate AI',
  author: 'Author',
  reviewer: 'Reviewer',
  expert_pack: 'Expert',
};

function ChallengeCard({
  challenge,
  specId,
  onResolved,
}: {
  challenge: Challenge;
  specId: string;
  onResolved: () => void;
}) {
  const [showResolve, setShowResolve] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [resolutionType, setResolutionType] = useState<'fixed' | 'accepted' | 'deferred' | 'wont_fix'>('fixed');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const isResolved = challenge.status !== 'open';
  const checkLabel = challenge.dimensionIndex ? `Check ${challenge.dimensionIndex}` : null;

  async function resolve() {
    if (note.trim().length < 5) return;
    setSaving(true);
    await fetch(`/api/challenges/${challenge.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        status: resolutionType === 'wont_fix' ? 'wont_fix' : resolutionType === 'deferred' ? 'deferred' : 'resolved',
        resolutionType,
        response: note,
      }),
    });
    setSaving(false);
    setShowResolve(false);
    onResolved();
  }

  return (
    <div className={`border rounded-xl p-4 ${isResolved ? 'opacity-60 bg-slate-50' : 'bg-white'}`}>
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`w-2 h-2 rounded-full flex-shrink-0 mt-0.5 ${SEVERITY_DOT[challenge.severity] ?? 'bg-slate-400'}`} />
          <span className={`text-xs font-bold px-2 py-0.5 rounded border ${SEVERITY_BADGE[challenge.severity] ?? 'bg-slate-100 text-slate-600 border-slate-200'}`}>
            {challenge.severity}
          </span>
          <span className="text-xs text-slate-400">{TYPE_LABEL[challenge.type] ?? challenge.type}</span>
          <span className="text-xs text-slate-300">·</span>
          <span className="text-xs text-slate-400">{SOURCE_LABEL[challenge.source] ?? challenge.source}</span>
          {checkLabel && <span className="text-xs text-slate-400">{checkLabel}</span>}
          {challenge.isBlocking && !isResolved && (
            <span className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded px-1.5 py-0.5">Blocking</span>
          )}
          {isResolved && (
            <span className="text-xs font-semibold text-green-700 bg-green-50 border border-green-200 rounded px-1.5 py-0.5">
              ✓ {challenge.resolutionType?.replace('_', ' ') ?? challenge.status}
            </span>
          )}
        </div>
        {!isResolved && (
          <button
            onClick={() => { setShowResolve(v => !v); setShowAdd(false); }}
            className="text-xs text-blue-600 hover:text-blue-800 font-semibold flex-shrink-0"
          >
            Resolve
          </button>
        )}
      </div>

      <p className="font-semibold text-slate-900 text-sm mb-1">{challenge.title}</p>
      <p className="text-sm text-slate-600 mb-2">{challenge.description}</p>

      {challenge.suggestion && (
        <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 text-xs text-blue-800">
          <span className="font-semibold">Suggestion: </span>{challenge.suggestion}
        </div>
      )}

      {isResolved && challenge.response && (
        <div className="mt-2 bg-green-50 border border-green-100 rounded-lg p-2 text-xs text-green-800">
          <span className="font-semibold">Note: </span>{challenge.response}
        </div>
      )}

      {showResolve && !isResolved && (
        <div className="mt-3 border-t border-slate-100 pt-3 space-y-2">
          <div className="grid grid-cols-2 gap-1.5">
            {([
              { value: 'fixed',    label: 'Fix it',        desc: 'Spec updated to address this' },
              { value: 'accepted', label: 'Accept it',     desc: 'Risk acknowledged, spec unchanged' },
              { value: 'deferred', label: 'Defer it',      desc: 'Handle in a later phase' },
              { value: 'wont_fix', label: "Won't fix it",  desc: 'Not applicable to this spec' },
            ] as const).map(({ value, label, desc }) => (
              <button
                key={value}
                onClick={() => setResolutionType(value)}
                className={`flex flex-col items-start text-left px-2.5 py-2 rounded border transition-colors ${resolutionType === value ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'}`}
              >
                <span className="text-xs font-semibold">{label}</span>
                <span className={`text-[10px] leading-tight ${resolutionType === value ? 'opacity-70' : 'text-slate-400'}`}>{desc}</span>
              </button>
            ))}
          </div>
          <textarea
            value={note}
            onChange={e => setNote(e.target.value)}
            rows={2}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-400 focus:outline-none resize-none"
            placeholder="Resolution note (required, min 5 chars)…"
          />
          <div className="flex gap-2">
            <button
              onClick={resolve}
              disabled={saving || note.trim().length < 5}
              className="text-xs bg-slate-800 text-white px-3 py-1.5 rounded-lg disabled:opacity-40 hover:bg-slate-700"
            >
              {saving ? 'Saving…' : 'Save resolution'}
            </button>
            <button onClick={() => setShowResolve(false)} className="text-xs text-slate-400 hover:text-slate-600">Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}

type NewChallengeForm = {
  type: Challenge['type'];
  severity: Challenge['severity'];
  title: string;
  description: string;
  suggestion: string;
  isBlocking: boolean;
};

const EMPTY_FORM: NewChallengeForm = {
  type: 'design_risk',
  severity: 'medium',
  title: '',
  description: '',
  suggestion: '',
  isBlocking: false,
};

function AddChallengeForm({ specId, onCreated }: { specId: string; onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<NewChallengeForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (!form.title.trim() || !form.description.trim()) return;
    setSaving(true);
    setError('');
    const res = await fetch(`/api/specs/${specId}/challenges`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        type: form.type,
        severity: form.severity,
        title: form.title.trim(),
        description: form.description.trim(),
        suggestion: form.suggestion.trim() || undefined,
        isBlocking: form.isBlocking,
      }),
    });
    setSaving(false);
    if (!res.ok) { setError('Failed to create challenge'); return; }
    setForm(EMPTY_FORM);
    setOpen(false);
    onCreated();
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="text-xs text-amber-600 hover:text-amber-800 font-semibold border border-amber-200 rounded-lg px-3 py-1.5 hover:bg-amber-50 transition-colors"
      >
        + Raise challenge
      </button>
    );
  }

  return (
    <div className="border border-amber-200 rounded-xl bg-amber-50/40 p-4 space-y-3">
      <p className="text-xs font-bold text-slate-700">New challenge</p>
      <div className="flex gap-2">
        <select
          value={form.type}
          onChange={e => setForm(f => ({ ...f, type: e.target.value as Challenge['type'] }))}
          className="text-xs border border-slate-200 rounded px-2 py-1 bg-white"
        >
          {Object.entries(TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select
          value={form.severity}
          onChange={e => setForm(f => ({ ...f, severity: e.target.value as Challenge['severity'] }))}
          className="text-xs border border-slate-200 rounded px-2 py-1 bg-white"
        >
          {['critical', 'high', 'medium', 'low'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <label className="flex items-center gap-1 text-xs text-slate-600 cursor-pointer ml-auto">
          <input type="checkbox" checked={form.isBlocking} onChange={e => setForm(f => ({ ...f, isBlocking: e.target.checked }))} />
          Blocking
        </label>
      </div>
      <input
        value={form.title}
        onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
        placeholder="Challenge title…"
        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-400 focus:outline-none"
      />
      <textarea
        value={form.description}
        onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
        rows={3}
        placeholder="Describe the challenge in detail…"
        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-400 focus:outline-none resize-none"
      />
      <textarea
        value={form.suggestion}
        onChange={e => setForm(f => ({ ...f, suggestion: e.target.value }))}
        rows={2}
        placeholder="Suggested resolution (optional)…"
        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-400 focus:outline-none resize-none"
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button
          onClick={submit}
          disabled={saving || !form.title.trim() || form.description.trim().length < 10}
          className="text-xs bg-amber-500 text-white px-3 py-1.5 rounded-lg disabled:opacity-40 hover:bg-amber-600"
        >
          {saving ? 'Saving…' : 'Raise challenge'}
        </button>
        <button onClick={() => setOpen(false)} className="text-xs text-slate-400 hover:text-slate-600">Cancel</button>
      </div>
    </div>
  );
}

type Filter = 'all' | 'open' | 'resolved';
type SourceFilter = 'all' | 'ai' | 'author';

export default function ChallengesPanel({ specId }: { specId: string }) {
  const { data, mutate } = useSWR<{ challenges: Challenge[] }>(
    `/api/specs/${specId}/challenges`,
    fetcher,
  );
  const [filter, setFilter] = useState<Filter>('open');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');

  const all = data?.challenges ?? [];
  const open = all.filter(c => c.status === 'open');
  const blocking = open.filter(c => c.isBlocking);

  const visible = all.filter(c => {
    const statusMatch = filter === 'all' || (filter === 'open' ? c.status === 'open' : c.status !== 'open');
    const sourceMatch = sourceFilter === 'all'
      || (sourceFilter === 'ai' ? c.source.startsWith('ai_') : c.source === 'author');
    return statusMatch && sourceMatch;
  });

  return (
    <div className="bg-white rounded-xl border border-slate-100 p-5">
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-slate-900">Challenges</h2>
          {open.length > 0 && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-semibold">
              {open.length} open
            </span>
          )}
          {blocking.length > 0 && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-bold">
              {blocking.length} blocking
            </span>
          )}
        </div>
        <AddChallengeForm specId={specId} onCreated={() => mutate()} />
      </div>

      {/* Filters */}
      <div className="flex gap-2 mb-4 flex-wrap">
        <div className="flex gap-1">
          {(['open', 'all', 'resolved'] as Filter[]).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`text-xs px-2.5 py-1 rounded-lg border transition-colors ${filter === f ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-400'}`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        <div className="flex gap-1 ml-2 border-l border-slate-200 pl-2">
          {(['all', 'ai', 'author'] as SourceFilter[]).map(s => (
            <button
              key={s}
              onClick={() => setSourceFilter(s)}
              className={`text-xs px-2.5 py-1 rounded-lg border transition-colors ${sourceFilter === s ? 'bg-slate-600 text-white border-slate-600' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-400'}`}
            >
              {s === 'ai' ? 'AI' : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="text-center py-8 text-slate-400 text-sm">
          {all.length === 0 ? 'No challenges yet — raise one or run the red-team check.' : 'No challenges match this filter.'}
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map(c => (
            <ChallengeCard
              key={c.id}
              challenge={c}
              specId={specId}
              onResolved={() => mutate()}
            />
          ))}
        </div>
      )}
    </div>
  );
}
