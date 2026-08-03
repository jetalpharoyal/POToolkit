'use client';
import { useEffect, useState, useRef, use } from 'react';
import Link from 'next/link';

interface AgentSkill {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
}

interface ContextSource {
  id: string;
  name: string;
  description: string;
  required: boolean;
}

interface EvalTestCase {
  input: string;
  expected: string;
  why: string;
}

interface AgentEval {
  id: string;
  name: string;
  description: string;
  target: string;
  current?: string;
  testCases?: EvalTestCase[];
}

interface Agent {
  key: string;
  displayName: string;
  description: string;
  role: string;
  triggeredBy: string;
  outputsTo: string;
  model: string;
  maxTokens: string;
  systemPrompt: string;
  defaultSystemPrompt: string;
  skills: AgentSkill[];
  contextSources: ContextSource[];
  memoryType: string;
  memoryDescription: string;
  evals: AgentEval[];
  isActive: boolean;
  isLocked: boolean;
  version: number;
}

interface AgentVersion {
  id: string;
  agentKey: string;
  version: number;
  systemPrompt: string;
  model: string;
  maxTokens: string;
  skills: AgentSkill[];
  contextSources: ContextSource[];
  memoryType: string;
  memoryDescription: string;
  evals: AgentEval[];
  isActive: boolean;
  changedBy: string | null;
  changeNote: string | null;
  createdAt: string;
}

const TABS = ['Overview', 'System Prompt', 'Skills', 'Context', 'Memory', 'Evals', 'History'] as const;
type Tab = typeof TABS[number];

const MODEL_OPTIONS = [
  { value: 'claude-haiku-4-5-20251001', label: 'Haiku 4.5 — fast, low-cost' },
  { value: 'claude-sonnet-4-6', label: 'Sonnet 4.6 — balanced quality/speed' },
  { value: 'claude-opus-4-8', label: 'Opus 4.8 — highest quality, slowest' },
];

const MEMORY_OPTIONS = [
  { value: 'none', label: 'None', description: 'Stateless — each call is fully independent.' },
  { value: 'session', label: 'Session', description: 'Prior turns passed back within an active spec session.' },
  { value: 'corpus', label: 'Corpus', description: 'Retrieval from tenant S3 corpus on every call.' },
  { value: 'long-term', label: 'Long-term', description: 'Persistent facts stored across sessions (future capability).' },
];

// ── Inline edit ───────────────────────────────────────────────────────────────
// Renders as plain text; click → editable input/textarea; blur or Enter commits.
function InlineEdit({
  value,
  onChange,
  multiline = false,
  placeholder = 'Click to edit…',
  className = '',
}: {
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);

  const commit = () => { onChange(draft); setEditing(false); };
  const cancel = () => { setDraft(value); setEditing(false); };

  useEffect(() => { if (editing) ref.current?.focus(); }, [editing]);
  useEffect(() => { if (!editing) setDraft(value); }, [value, editing]);

  const baseInput = 'w-full border border-amber-400 rounded px-2 py-1 text-sm bg-amber-50 focus:outline-none focus:ring-2 focus:ring-amber-300';

  if (editing) {
    if (multiline) {
      return (
        <textarea
          ref={ref as React.RefObject<HTMLTextAreaElement>}
          value={draft}
          rows={3}
          onChange={e => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={e => { if (e.key === 'Escape') cancel(); }}
          className={`${baseInput} resize-none ${className}`}
        />
      );
    }
    return (
      <input
        ref={ref as React.RefObject<HTMLInputElement>}
        value={draft}
        onChange={e => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={e => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') cancel(); }}
        className={`${baseInput} ${className}`}
      />
    );
  }

  return (
    <span
      onClick={() => setEditing(true)}
      title="Click to edit"
      className={`cursor-text hover:bg-amber-50 hover:outline hover:outline-1 hover:outline-amber-300 rounded px-0.5 -mx-0.5 transition-colors ${!value ? 'text-slate-400 italic' : ''} ${className}`}
    >
      {value || placeholder}
    </span>
  );
}

// ── Shared helpers ────────────────────────────────────────────────────────────
function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-4 text-sm py-3 border-b border-slate-100 last:border-0">
      <span className="text-slate-500 w-40 flex-shrink-0">{label}</span>
      <span className="text-slate-800">{value}</span>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-2">{children}</p>;
}

function DeleteBtn({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="text-slate-300 hover:text-red-500 transition-colors text-lg leading-none flex-shrink-0 mt-0.5" aria-label="Remove">
      ×
    </button>
  );
}

function slug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// ── Add forms ─────────────────────────────────────────────────────────────────
function AddSkillForm({ onAdd }: { onAdd: (s: AgentSkill) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [enabled, setEnabled] = useState(true);
  const submit = () => {
    if (!name.trim()) return;
    onAdd({ id: `sk-${slug(name)}-${Date.now()}`, name: name.trim(), description: desc.trim(), enabled });
    setName(''); setDesc(''); setEnabled(true); setOpen(false);
  };
  if (!open) return (
    <button onClick={() => setOpen(true)} className="mt-3 w-full rounded-xl border border-dashed border-slate-300 py-2.5 text-sm text-slate-400 hover:border-amber-400 hover:text-amber-600 transition-colors">
      + Add skill
    </button>
  );
  return (
    <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3">
      <p className="text-xs font-semibold text-amber-700">New skill</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Name <span className="text-red-400">*</span></label>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Contradiction Detector" className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-400 bg-white" />
        </div>
        <div className="flex items-end mb-2">
          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} className="accent-amber-500" />
            Enabled by default
          </label>
        </div>
      </div>
      <div>
        <label className="block text-xs text-slate-500 mb-1">Description</label>
        <input value={desc} onChange={e => setDesc(e.target.value)} placeholder="What does this skill do?" className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-400 bg-white" />
      </div>
      <div className="flex gap-2">
        <button onClick={submit} disabled={!name.trim()} className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold disabled:opacity-40 transition-colors">Add skill</button>
        <button onClick={() => setOpen(false)} className="px-4 py-1.5 rounded-lg border border-slate-200 text-sm text-slate-600 hover:bg-slate-50 transition-colors">Cancel</button>
      </div>
    </div>
  );
}

function AddContextForm({ onAdd }: { onAdd: (s: ContextSource) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [required, setRequired] = useState(false);
  const submit = () => {
    if (!name.trim()) return;
    onAdd({ id: `ctx-${slug(name)}-${Date.now()}`, name: name.trim(), description: desc.trim(), required });
    setName(''); setDesc(''); setRequired(false); setOpen(false);
  };
  if (!open) return (
    <button onClick={() => setOpen(true)} className="mt-3 w-full rounded-xl border border-dashed border-slate-300 py-2.5 text-sm text-slate-400 hover:border-amber-400 hover:text-amber-600 transition-colors">
      + Add context source
    </button>
  );
  return (
    <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3">
      <p className="text-xs font-semibold text-amber-700">New context source</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Name <span className="text-red-400">*</span></label>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Prior Challenge History" className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-400 bg-white" />
        </div>
        <div className="flex items-end mb-2">
          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input type="checkbox" checked={required} onChange={e => setRequired(e.target.checked)} className="accent-red-500" />
            Required (errors if missing)
          </label>
        </div>
      </div>
      <div>
        <label className="block text-xs text-slate-500 mb-1">Description</label>
        <input value={desc} onChange={e => setDesc(e.target.value)} placeholder="Where this data comes from and what it contains" className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-400 bg-white" />
      </div>
      <div className="flex gap-2">
        <button onClick={submit} disabled={!name.trim()} className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold disabled:opacity-40 transition-colors">Add source</button>
        <button onClick={() => setOpen(false)} className="px-4 py-1.5 rounded-lg border border-slate-200 text-sm text-slate-600 hover:bg-slate-50 transition-colors">Cancel</button>
      </div>
    </div>
  );
}

function AddEvalForm({ onAdd }: { onAdd: (e: AgentEval) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [target, setTarget] = useState('');
  const submit = () => {
    if (!name.trim() || !target.trim()) return;
    onAdd({ id: `eval-${slug(name)}-${Date.now()}`, name: name.trim(), description: desc.trim(), target: target.trim(), testCases: [] });
    setName(''); setDesc(''); setTarget(''); setOpen(false);
  };
  if (!open) return (
    <button onClick={() => setOpen(true)} className="mt-3 w-full rounded-xl border border-dashed border-slate-300 py-2.5 text-sm text-slate-400 hover:border-amber-400 hover:text-amber-600 transition-colors">
      + Add eval metric
    </button>
  );
  return (
    <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3">
      <p className="text-xs font-semibold text-amber-700">New eval metric</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Metric name <span className="text-red-400">*</span></label>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Hallucination Rate" className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-400 bg-white" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Target <span className="text-red-400">*</span></label>
          <input value={target} onChange={e => setTarget(e.target.value)} placeholder="e.g. < 2%" className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-400 bg-white" />
        </div>
      </div>
      <div>
        <label className="block text-xs text-slate-500 mb-1">Description</label>
        <input value={desc} onChange={e => setDesc(e.target.value)} placeholder="What does this measure and how is it calculated?" className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-400 bg-white" />
      </div>
      <div className="flex gap-2">
        <button onClick={submit} disabled={!name.trim() || !target.trim()} className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold disabled:opacity-40 transition-colors">Add metric</button>
        <button onClick={() => setOpen(false)} className="px-4 py-1.5 rounded-lg border border-slate-200 text-sm text-slate-600 hover:bg-slate-50 transition-colors">Cancel</button>
      </div>
    </div>
  );
}

function AddTestCaseForm({ onAdd }: { onAdd: (tc: EvalTestCase) => void }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [expected, setExpected] = useState('');
  const [why, setWhy] = useState('');
  const submit = () => {
    if (!input.trim() || !expected.trim()) return;
    onAdd({ input: input.trim(), expected: expected.trim(), why: why.trim() });
    setInput(''); setExpected(''); setWhy(''); setOpen(false);
  };
  if (!open) return (
    <button onClick={() => setOpen(true)} className="mt-2 text-xs text-amber-600 hover:underline">+ Add test case</button>
  );
  return (
    <div className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-2">
      <p className="text-xs font-semibold text-amber-700">New test case</p>
      <div>
        <label className="block text-[10px] text-slate-500 mb-1">Input <span className="text-red-400">*</span></label>
        <textarea value={input} onChange={e => setInput(e.target.value)} rows={2} placeholder="The input given to the agent…" className="w-full border border-slate-200 rounded px-2 py-1.5 text-xs font-mono focus:outline-none focus:border-amber-400 bg-white resize-none" />
      </div>
      <div>
        <label className="block text-[10px] text-slate-500 mb-1">Expected output <span className="text-red-400">*</span></label>
        <textarea value={expected} onChange={e => setExpected(e.target.value)} rows={2} placeholder="What the agent should return…" className="w-full border border-slate-200 rounded px-2 py-1.5 text-xs font-mono focus:outline-none focus:border-amber-400 bg-white resize-none" />
      </div>
      <div>
        <label className="block text-[10px] text-slate-500 mb-1">Why this matters</label>
        <input value={why} onChange={e => setWhy(e.target.value)} placeholder="What failure mode does this catch?" className="w-full border border-slate-200 rounded px-2 py-1.5 text-xs focus:outline-none focus:border-amber-400 bg-white" />
      </div>
      <div className="flex gap-2">
        <button onClick={submit} disabled={!input.trim() || !expected.trim()} className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold disabled:opacity-40 transition-colors">Add</button>
        <button onClick={() => setOpen(false)} className="px-3 py-1 rounded border border-slate-200 text-xs text-slate-600 hover:bg-slate-50 transition-colors">Cancel</button>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function AgentDetailPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = use(params);
  const [agent, setAgent] = useState<Agent | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>('Overview');

  const [prompt, setPrompt] = useState('');
  const [model, setModel] = useState('');
  const [maxTokens, setMaxTokens] = useState('');
  const [skills, setSkills] = useState<AgentSkill[]>([]);
  const [contextSources, setContextSources] = useState<ContextSource[]>([]);
  const [memoryType, setMemoryType] = useState('');
  const [memoryDesc, setMemoryDesc] = useState('');
  const [evals, setEvals] = useState<AgentEval[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [versions, setVersions] = useState<AgentVersion[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);

  useEffect(() => {
    fetch(`/api/agents/${key}`)
      .then(r => r.json())
      .then((d: { agent?: Agent }) => {
        if (d.agent) {
          setAgent(d.agent);
          setPrompt(d.agent.systemPrompt);
          setModel(d.agent.model);
          setMaxTokens(d.agent.maxTokens);
          setSkills(d.agent.skills);
          setContextSources(d.agent.contextSources);
          setMemoryType(d.agent.memoryType);
          setMemoryDesc(d.agent.memoryDescription);
          setEvals(d.agent.evals);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [key]);

  useEffect(() => {
    if (activeTab !== 'History') return;
    setVersionsLoading(true);
    fetch(`/api/agents/${key}/versions`)
      .then(r => r.json())
      .then((d: { versions?: AgentVersion[] }) => { setVersions(d.versions ?? []); })
      .catch(() => {})
      .finally(() => setVersionsLoading(false));
  }, [activeTab, key]);

  const save = async (patch: Record<string, unknown>) => {
    setSaving(true);
    setSaveMsg('');
    try {
      const res = await fetch(`/api/agents/${key}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const d = await res.json() as { agent?: Agent; error?: string };
      if (d.agent) {
        setAgent(d.agent);
        setSaveMsg('Saved');
        // Refresh version history if it was open
        if (activeTab === 'History') {
          fetch(`/api/agents/${key}/versions`)
            .then(r => r.json())
            .then((hd: { versions?: AgentVersion[] }) => setVersions(hd.versions ?? []))
            .catch(() => {});
        }
      } else {
        setSaveMsg(d.error ?? 'Save failed');
      }
    } finally {
      setSaving(false);
      setTimeout(() => setSaveMsg(''), 3000);
    }
  };

  const SaveBar = ({ patch }: { patch: Record<string, unknown> }) => (
    <div className="pt-4 border-t border-slate-100 flex items-center gap-3 mt-4">
      <button onClick={() => save(patch)} disabled={saving} className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold disabled:opacity-50 transition-colors">
        {saving ? 'Saving…' : 'Save changes'}
      </button>
      {saveMsg && <span className={`text-xs font-medium ${saveMsg === 'Saved' ? 'text-emerald-600' : 'text-red-500'}`}>{saveMsg === 'Saved' ? '✓ Saved' : saveMsg}</span>}
    </div>
  );

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-400 text-sm">Loading…</div>;
  if (!agent) return (
    <div className="max-w-3xl mx-auto py-16 text-center text-slate-500 text-sm">
      Agent <code className="text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">{key}</code> not found.{' '}
      <Link href="/agents" className="text-amber-600 hover:underline">Back to agents</Link>
    </div>
  );

  const isModified = prompt !== agent.defaultSystemPrompt;

  // ── skill updater helpers ──
  const updateSkill = (id: string, patch: Partial<AgentSkill>) =>
    setSkills(prev => prev.map(s => s.id === id ? { ...s, ...patch } : s));

  // ── context updater helpers ──
  const updateCtx = (id: string, patch: Partial<ContextSource>) =>
    setContextSources(prev => prev.map(s => s.id === id ? { ...s, ...patch } : s));

  // ── eval updater helpers ──
  const updateEval = (idx: number, patch: Partial<AgentEval>) =>
    setEvals(prev => prev.map((e, i) => i === idx ? { ...e, ...patch } : e));

  const updateTestCase = (evalIdx: number, tcIdx: number, patch: Partial<EvalTestCase>) =>
    setEvals(prev => prev.map((e, i) => i !== evalIdx ? e : {
      ...e,
      testCases: (e.testCases ?? []).map((tc, j) => j === tcIdx ? { ...tc, ...patch } : tc),
    }));

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <Link href="/agents" className="hover:text-slate-700 transition-colors">Agent Studio</Link>
        <span>/</span>
        <span className="text-slate-700 font-medium">{agent.displayName}</span>
      </div>

      {/* Header card */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex items-start gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h1 className="text-xl font-bold text-slate-900">{agent.displayName}</h1>
              <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${agent.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                {agent.isActive ? 'Active' : 'Inactive'}
              </span>
              {agent.isLocked && (
                <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-slate-100 text-slate-600" title="Platform agent — cannot be deleted">
                  Locked
                </span>
              )}
              <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-slate-50 text-slate-500 border border-slate-200">
                v{agent.version}
              </span>
              {isModified && <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-amber-100 text-amber-700">Prompt customised</span>}
            </div>
            <p className="text-sm text-slate-500 leading-relaxed">{agent.description}</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-0 border-b border-slate-200">
        {TABS.map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${activeTab === tab ? 'border-amber-500 text-amber-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
            {tab}
          </button>
        ))}
      </div>

      <div className="pb-12">

        {/* ── Overview ── */}
        {activeTab === 'Overview' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <SectionLabel>What this agent does</SectionLabel>
              <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 rounded-lg p-4 border border-slate-100">{agent.role}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <SectionLabel>Pipeline position</SectionLabel>
              <InfoRow label="Triggered by" value={agent.triggeredBy} />
              <InfoRow label="Outputs to" value={agent.outputsTo} />
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <SectionLabel>Runtime configuration</SectionLabel>
              <InfoRow label="Model" value={MODEL_OPTIONS.find(m => m.value === agent.model)?.label ?? agent.model} />
              <InfoRow label="Max tokens" value={agent.maxTokens} />
              <InfoRow label="Memory type" value={agent.memoryType} />
              <InfoRow label="Skills active" value={`${agent.skills.filter(s => s.enabled).length} / ${agent.skills.length}`} />
              <InfoRow label="Context sources" value={`${agent.contextSources.length} (${agent.contextSources.filter(c => c.required).length} required)`} />
              <InfoRow label="Eval metrics" value={`${agent.evals.length}`} />
            </div>
          </div>
        )}

        {/* ── System Prompt ── */}
        {activeTab === 'System Prompt' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex gap-4">
              <div className="flex-1">
                <SectionLabel>Model</SectionLabel>
                <select value={model} onChange={e => setModel(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-amber-400 bg-white">
                  {MODEL_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <div className="w-36">
                <SectionLabel>Max tokens</SectionLabel>
                <input type="text" value={maxTokens} onChange={e => setMaxTokens(e.target.value)} placeholder="e.g. 900" className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-amber-400" />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <SectionLabel>System prompt</SectionLabel>
                {isModified && <button onClick={() => setPrompt(agent.defaultSystemPrompt)} className="text-xs text-slate-400 hover:text-slate-700 underline underline-offset-2">Reset to default</button>}
              </div>
              <textarea value={prompt} onChange={e => setPrompt(e.target.value)} rows={18} spellCheck={false}
                className="w-full border border-slate-200 rounded-lg px-4 py-3 text-sm text-slate-800 font-mono leading-relaxed focus:outline-none focus:border-amber-400 resize-y bg-slate-50" />
            </div>
            {isModified && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-700">
                ⚠ Customised from platform default. Changes take effect immediately on save.
              </div>
            )}
            <SaveBar patch={{ systemPrompt: prompt, model, maxTokens }} />
          </div>
        )}

        {/* ── Skills ── */}
        {activeTab === 'Skills' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <p className="text-sm text-slate-500 mb-1">Click any name or description to edit it inline. Toggle the switch to enable/disable.</p>
            <p className="text-xs text-slate-400 mb-4">Changes are local until you hit Save.</p>

            {skills.length === 0 && <p className="text-sm text-slate-400 italic py-4 text-center">No skills configured yet.</p>}

            <div className="space-y-2">
              {skills.map(skill => (
                <div key={skill.id} className={`flex items-start gap-3 rounded-xl border p-4 transition-all ${skill.enabled ? 'border-slate-200 bg-slate-50' : 'border-slate-100 opacity-60'}`}>
                  {/* Toggle */}
                  <button
                    onClick={() => updateSkill(skill.id, { enabled: !skill.enabled })}
                    aria-label={`Toggle ${skill.name}`}
                    className={`mt-1 w-10 h-5 rounded-full flex-shrink-0 relative transition-colors ${skill.enabled ? 'bg-amber-500' : 'bg-slate-200'}`}
                  >
                    <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${skill.enabled ? 'left-5' : 'left-0.5'}`} />
                  </button>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="text-sm font-semibold text-slate-800">
                      <InlineEdit value={skill.name} onChange={v => updateSkill(skill.id, { name: v })} placeholder="Skill name" />
                    </div>
                    <div className="text-xs text-slate-500">
                      <InlineEdit value={skill.description} onChange={v => updateSkill(skill.id, { description: v })} multiline placeholder="Describe what this skill does…" />
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">{skill.id}</div>
                  </div>

                  <DeleteBtn onClick={() => setSkills(prev => prev.filter(s => s.id !== skill.id))} />
                </div>
              ))}
            </div>

            <AddSkillForm onAdd={s => setSkills(prev => [...prev, s])} />
            <SaveBar patch={{ skills }} />
          </div>
        )}

        {/* ── Context ── */}
        {activeTab === 'Context' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <p className="text-sm text-slate-500 mb-1">Click any name or description to edit it inline. Click the Required/Optional badge to flip it.</p>
            <p className="text-xs text-slate-400 mb-4">Changes are local until you hit Save.</p>

            {contextSources.length === 0 && <p className="text-sm text-slate-400 italic py-4 text-center">No context sources defined.</p>}

            <div className="space-y-2">
              {contextSources.map(src => (
                <div key={src.id} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-800">
                        <InlineEdit value={src.name} onChange={v => updateCtx(src.id, { name: v })} placeholder="Source name" />
                      </span>
                      <span
                        onClick={() => updateCtx(src.id, { required: !src.required })}
                        title="Click to toggle"
                        className={`text-[10px] px-2 py-0.5 rounded-full font-semibold cursor-pointer select-none transition-colors ${src.required ? 'bg-red-100 text-red-700 hover:bg-red-200' : 'bg-slate-200 text-slate-600 hover:bg-slate-300'}`}
                      >
                        {src.required ? 'Required' : 'Optional'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      <InlineEdit value={src.description} onChange={v => updateCtx(src.id, { description: v })} multiline placeholder="Where this data comes from…" />
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">{src.id}</div>
                  </div>
                  <DeleteBtn onClick={() => setContextSources(prev => prev.filter(s => s.id !== src.id))} />
                </div>
              ))}
            </div>

            <AddContextForm onAdd={s => setContextSources(prev => [...prev, s])} />
            <SaveBar patch={{ contextSources }} />
          </div>
        )}

        {/* ── Memory ── */}
        {activeTab === 'Memory' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <p className="text-sm text-slate-500">Controls how much state this agent carries between calls.</p>
            <div>
              <SectionLabel>Memory type</SectionLabel>
              <div className="space-y-2">
                {MEMORY_OPTIONS.map(opt => (
                  <label key={opt.value} className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-all ${memoryType === opt.value ? 'border-amber-400 bg-amber-50' : 'border-slate-200 hover:border-slate-300'}`}>
                    <input type="radio" name="memory" value={opt.value} checked={memoryType === opt.value} onChange={() => setMemoryType(opt.value)} className="mt-1 accent-amber-500" />
                    <div>
                      <div className="text-sm font-semibold text-slate-800">{opt.label}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{opt.description}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <SectionLabel>Behaviour notes</SectionLabel>
              <textarea value={memoryDesc} onChange={e => setMemoryDesc(e.target.value)} rows={3} className="w-full border border-slate-200 rounded-lg px-4 py-3 text-sm text-slate-800 focus:outline-none focus:border-amber-400 resize-none bg-slate-50" placeholder="What is persisted, when cleared, any size limits…" />
            </div>
            <SaveBar patch={{ memoryType, memoryDescription: memoryDesc }} />
          </div>
        )}

        {/* ── Evals ── */}
        {activeTab === 'Evals' && (
          <div className="space-y-4">
            <p className="text-sm text-slate-500">Click any name, description, or target to edit inline. Add test cases to make targets concrete and auditable.</p>

            {evals.map((ev, evalIdx) => (
              <div key={ev.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                {/* Metric header */}
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="text-sm font-semibold text-slate-800">
                          <InlineEdit value={ev.name} onChange={v => updateEval(evalIdx, { name: v })} placeholder="Metric name" />
                        </div>
                        <div className="text-xs text-slate-500">
                          <InlineEdit value={ev.description} onChange={v => updateEval(evalIdx, { description: v })} multiline placeholder="What does this metric measure?" />
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0 min-w-[90px]">
                        <div className="text-[10px] text-slate-400 uppercase tracking-widest">Target</div>
                        <div className="text-sm font-mono font-bold text-emerald-600">
                          <InlineEdit value={ev.target} onChange={v => updateEval(evalIdx, { target: v })} placeholder="e.g. ≥ 90%" className="text-emerald-600 font-bold font-mono" />
                        </div>
                        {ev.current && ev.current !== '—' ? (
                          <div className="text-xs font-mono text-slate-500">{ev.current} now</div>
                        ) : (
                          <div className="text-[10px] text-slate-400 italic">no data yet</div>
                        )}
                      </div>
                    </div>
                  </div>
                  <DeleteBtn onClick={() => setEvals(prev => prev.filter((_, i) => i !== evalIdx))} />
                </div>

                {/* Test cases */}
                {(ev.testCases ?? []).length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-2">Test cases</p>
                    <div className="space-y-2">
                      {(ev.testCases ?? []).map((tc, tcIdx) => (
                        <div key={tcIdx} className="rounded-lg bg-slate-50 border border-slate-100 p-3 space-y-2 group relative">
                          <button
                            onClick={() => setEvals(prev => prev.map((e, i) => i !== evalIdx ? e : { ...e, testCases: (e.testCases ?? []).filter((_, j) => j !== tcIdx) }))}
                            className="absolute top-2 right-2 text-slate-300 hover:text-red-500 text-base opacity-0 group-hover:opacity-100 transition-all"
                          >×</button>
                          <div>
                            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">Input</span>
                            <div className="text-xs text-slate-700 font-mono mt-0.5">
                              <InlineEdit value={tc.input} onChange={v => updateTestCase(evalIdx, tcIdx, { input: v })} multiline placeholder="Input…" className="font-mono" />
                            </div>
                          </div>
                          <div>
                            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">Expected</span>
                            <div className="text-xs text-emerald-700 font-mono mt-0.5">
                              <InlineEdit value={tc.expected} onChange={v => updateTestCase(evalIdx, tcIdx, { expected: v })} multiline placeholder="Expected output…" className="font-mono text-emerald-700" />
                            </div>
                          </div>
                          <div className="text-xs text-slate-400 italic">
                            <InlineEdit value={tc.why} onChange={v => updateTestCase(evalIdx, tcIdx, { why: v })} placeholder="Why this matters…" className="italic" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <AddTestCaseForm onAdd={tc => updateEval(evalIdx, { testCases: [...(ev.testCases ?? []), tc] })} />
              </div>
            ))}

            <AddEvalForm onAdd={e => setEvals(prev => [...prev, e])} />
            <SaveBar patch={{ evals }} />
          </div>
        )}

        {/* ── History ── */}
        {activeTab === 'History' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div>
              <p className="text-sm text-slate-500 mb-1">
                Every configuration change creates an immutable snapshot. Current version: <span className="font-semibold text-slate-800">v{agent.version}</span>
              </p>
              <p className="text-xs text-slate-400">Versions are append-only and cannot be deleted.</p>
            </div>

            {versionsLoading && <div className="text-sm text-slate-400 py-4 text-center">Loading history…</div>}

            {!versionsLoading && versions.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-400">
                No version history yet. History is recorded starting from the first edit.
              </div>
            )}

            {!versionsLoading && versions.length > 0 && (
              <div className="space-y-3">
                {versions.map(v => {
                  const date = new Date(v.createdAt);
                  const label = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
                  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
                  return (
                    <div key={v.id} className="rounded-xl border border-slate-200 p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-semibold text-slate-700 bg-slate-100 rounded px-1.5 py-0.5">v{v.version}</span>
                          <span className="text-xs text-slate-500">{label} at {time}</span>
                          {v.changedBy && <span className="text-xs text-slate-400">by <span className="font-medium text-slate-600">{v.changedBy}</span></span>}
                        </div>
                        <div className="flex items-center gap-2 text-[10px]">
                          <span className={`px-2 py-0.5 rounded-full font-medium ${v.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                            {v.isActive ? 'Active' : 'Inactive'}
                          </span>
                          <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-mono">
                            {MODEL_OPTIONS.find(m => m.value === v.model)?.label.split('—')[0]?.trim() ?? v.model}
                          </span>
                          <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                            {v.maxTokens} tokens
                          </span>
                        </div>
                      </div>
                      {v.changeNote && (
                        <p className="text-xs text-slate-600 bg-slate-50 rounded px-3 py-2 border border-slate-100 italic">{v.changeNote}</p>
                      )}
                      <details className="text-xs text-slate-500">
                        <summary className="cursor-pointer hover:text-slate-700 select-none">View prompt snapshot</summary>
                        <pre className="mt-2 bg-slate-50 border border-slate-100 rounded p-3 text-[11px] font-mono whitespace-pre-wrap overflow-x-auto max-h-48 text-slate-600">
                          {v.systemPrompt}
                        </pre>
                      </details>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
