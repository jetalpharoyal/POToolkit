'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

interface Agent {
  key: string;
  displayName: string;
  description: string;
  role: string;
  triggeredBy: string;
  outputsTo: string;
  model: string;
  maxTokens: string;
  skills: Array<{ id: string; name: string; description: string; enabled: boolean }>;
  isActive: boolean;
  isLocked: boolean;
  version: number;
}

const MODEL_LABELS: Record<string, string> = {
  'claude-haiku-4-5-20251001': 'Haiku 4.5',
  'claude-sonnet-4-6': 'Sonnet 4.6',
  'claude-opus-4-8': 'Opus 4.8',
};

// Primary pipeline order (shown in the orchestration diagram)
const PIPELINE_ORDER = [
  'idea-surfacer',
  'foundation-assessor',
  'foundation-chat',
  'challenge-engine',
  'grounded-assist',
  'spec-synthesizer',
  'ac-linter',
  'red-team',
];

// Support agents shown in the all-agents list but not the main pipeline diagram
const SUPPORT_AGENTS = [
  'domain-alignment-check',
  'sme-question-gen',
  'sme-answer-merge',
];

const AGENT_META: Record<string, { icon: string; color: string; pill: string }> = {
  'idea-surfacer':           { icon: '◉', color: 'bg-cyan-50 border-cyan-200 text-cyan-700',     pill: 'bg-cyan-100 text-cyan-700' },
  'foundation-assessor':     { icon: '◈', color: 'bg-blue-50 border-blue-200 text-blue-700',     pill: 'bg-blue-100 text-blue-700' },
  'foundation-chat':         { icon: '◌', color: 'bg-sky-50 border-sky-200 text-sky-700',        pill: 'bg-sky-100 text-sky-700' },
  'challenge-engine':        { icon: '⚡', color: 'bg-amber-50 border-amber-200 text-amber-700', pill: 'bg-amber-100 text-amber-700' },
  'grounded-assist':         { icon: '◎', color: 'bg-emerald-50 border-emerald-200 text-emerald-700', pill: 'bg-emerald-100 text-emerald-700' },
  'spec-synthesizer':        { icon: '⧖', color: 'bg-violet-50 border-violet-200 text-violet-700', pill: 'bg-violet-100 text-violet-700' },
  'ac-linter':               { icon: '✓', color: 'bg-rose-50 border-rose-200 text-rose-700',    pill: 'bg-rose-100 text-rose-700' },
  'red-team':                { icon: '⚑', color: 'bg-red-50 border-red-200 text-red-700',       pill: 'bg-red-100 text-red-700' },
  'domain-alignment-check':  { icon: '◆', color: 'bg-teal-50 border-teal-200 text-teal-700',    pill: 'bg-teal-100 text-teal-700' },
  'sme-question-gen':        { icon: '◇', color: 'bg-indigo-50 border-indigo-200 text-indigo-700', pill: 'bg-indigo-100 text-indigo-700' },
  'sme-answer-merge':        { icon: '⊕', color: 'bg-purple-50 border-purple-200 text-purple-700', pill: 'bg-purple-100 text-purple-700' },
};

export default function AgentsPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState('');

  useEffect(() => {
    fetch('/api/agents')
      .then(r => r.json())
      .then((d: { agents?: Agent[] }) => { setAgents(d.agents ?? []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const handleSeed = async () => {
    setSeeding(true);
    setSeedMsg('');
    try {
      const res = await fetch('/api/agents/seed', { method: 'POST' });
      const d = await res.json() as { seeded?: number; error?: string };
      if (d.seeded) {
        setSeedMsg(`✓ ${d.seeded} agents seeded`);
        const r = await fetch('/api/agents');
        const data = await r.json() as { agents?: Agent[] };
        setAgents(data.agents ?? []);
      } else {
        setSeedMsg(d.error ?? 'Failed');
      }
    } finally {
      setSeeding(false);
    }
  };

  const ordered = PIPELINE_ORDER.map(k => agents.find(a => a.key === k)).filter(Boolean) as Agent[];
  const support = SUPPORT_AGENTS.map(k => agents.find(a => a.key === k)).filter(Boolean) as Agent[];
  const allOrdered = [...ordered, ...support];

  if (loading) {
    return <div className="flex items-center justify-center h-64 text-slate-400 text-sm">Loading agents…</div>;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Agent Studio</h1>
          <p className="text-slate-500 mt-1 text-sm">
            Configure the AI agents that power Crucible — inspect prompts, tune skills, review evals.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {seedMsg && <span className="text-xs text-emerald-600 font-medium">{seedMsg}</span>}
          {agents.length === 0 && (
            <button
              onClick={handleSeed}
              disabled={seeding}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold disabled:opacity-50 transition-colors"
            >
              {seeding ? 'Seeding…' : 'Seed Platform Agents'}
            </button>
          )}
        </div>
      </div>

      {/* Orchestration diagram */}
      {ordered.length > 0 && (
        <section>
          <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-3">Workflow Orchestration</h2>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex items-center flex-wrap gap-1">
              {ordered.map((agent, i) => {
                const meta = AGENT_META[agent.key] ?? { icon: '◆', color: 'bg-slate-50 border-slate-200 text-slate-700', pill: 'bg-slate-100 text-slate-600' };
                const isAsync = agent.key === 'grounded-assist';
                return (
                  <div key={agent.key} className="flex items-center">
                    <Link href={`/agents/${agent.key}`} className="group relative">
                      {isAsync && (
                        <span className="absolute -top-2 -right-1 text-[9px] bg-slate-200 text-slate-500 rounded px-1 font-mono">async</span>
                      )}
                      <div className={`border rounded-xl p-3 text-center w-28 transition-all hover:shadow-md group-hover:scale-105 ${meta.color}`}>
                        <div className="text-lg mb-1">{meta.icon}</div>
                        <div className="text-xs font-semibold leading-tight">{agent.displayName}</div>
                        <div className={`text-[10px] mt-1.5 rounded-full px-1.5 py-0.5 font-medium ${meta.pill}`}>
                          {MODEL_LABELS[agent.model]?.split(' ')[0] ?? '?'}
                        </div>
                      </div>
                    </Link>
                    {i < ordered.length - 1 && (
                      <span className="text-slate-300 text-lg mx-0.5">→</span>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
              <span className="font-medium text-slate-700">Pipeline:</span>{' '}
              <span className="text-cyan-600 font-medium">Idea Surfacer</span> grounds intent →{' '}
              <span className="text-blue-600 font-medium">Foundation Assessor</span> classifies gaps →{' '}
              <span className="text-sky-600 font-medium">Foundation Coach</span> refines dimensions (on-demand) →{' '}
              <span className="text-amber-600 font-medium">Challenge Engine</span> fires phase challenges (with{' '}
              <span className="text-emerald-600 font-medium">Grounded Assist</span> on-demand) →{' '}
              <span className="text-violet-600 font-medium">Spec Synthesizer</span> builds L1–L5 →{' '}
              <span className="text-rose-600 font-medium">AC Linter</span> validates →{' '}
              <span className="text-red-600 font-medium">Red-Team</span> (8 checks) → Sign-off
            </p>
          </div>
        </section>
      )}

      {/* Agent list */}
      {ordered.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center">
          <div className="text-slate-500 text-sm mb-4">No agents configured yet.</div>
          <button
            onClick={handleSeed}
            disabled={seeding}
            className="px-6 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold disabled:opacity-50 transition-colors"
          >
            {seeding ? 'Seeding…' : 'Seed Platform Agents'}
          </button>
        </div>
      ) : (
        <section>
          <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-3">
            All Agents ({agents.length}) — {PIPELINE_ORDER.length} pipeline · {SUPPORT_AGENTS.length} support
          </h2>
          <div className="space-y-2">
            {allOrdered.map(agent => {
              const meta = AGENT_META[agent.key] ?? { icon: '◆', color: '', pill: '' };
              const enabledSkills = agent.skills.filter(s => s.enabled).length;
              const modelLabel = MODEL_LABELS[agent.model] ?? agent.model;
              const isHaiku = agent.model.includes('haiku');
              const isSupport = SUPPORT_AGENTS.includes(agent.key);
              return (
                <Link
                  key={agent.key}
                  href={`/agents/${agent.key}`}
                  className="flex items-start gap-4 bg-white rounded-xl border border-slate-200 p-4 hover:border-slate-300 hover:shadow-sm transition-all group"
                >
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-lg flex-shrink-0 border ${meta.color}`}>
                    {meta.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-0.5">
                      <span className="font-semibold text-slate-900">{agent.displayName}</span>
                      <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${isHaiku ? 'bg-slate-100 text-slate-600' : 'bg-purple-100 text-purple-700'}`}>
                        {modelLabel}
                      </span>
                      <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${agent.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                        {agent.isActive ? 'Active' : 'Inactive'}
                      </span>
                      {agent.isLocked && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-slate-100 text-slate-500">
                          Locked
                        </span>
                      )}
                      {isSupport && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-teal-50 text-teal-600 border border-teal-200">
                          Support
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400 font-mono">v{agent.version}</span>
                    </div>
                    <p className="text-sm text-slate-500 leading-snug">{agent.description.slice(0, 120)}{agent.description.length > 120 ? '…' : ''}</p>
                    <div className="mt-1.5 flex gap-4 text-xs text-slate-400">
                      <span>{enabledSkills}/{agent.skills.length} skills active</span>
                      <span>max {agent.maxTokens} tokens</span>
                    </div>
                  </div>
                  <span className="text-slate-300 group-hover:text-slate-500 transition-colors mt-1 text-lg">›</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
