'use client';
import { useState, use } from 'react';
import useSWR from 'swr';
import Link from 'next/link';

import { fetcher } from '@/lib/api-client';

type LayersData = {
  spec: { id: string; name: string; phase: string; playbook: string };
  version: { id: string; versionNumber: number; status: string; publishedAt: string | null };
  layers: Record<string, unknown>;
};

// Baseline evidence for a linked key result, keyed by krId (Feature: sourced baselines on L1)
type KrBaseline = {
  baselineSource: string | null;
  baselineMeasuredAt: string | null;
  baselineConfidence: string | null;
  current: number | null;
  unit: string | null;
};

type LinkedKrsData = {
  keyResults: Array<KrBaseline & { id: string; name: string }>;
};

const DELTA_BADGE_COLORS: Record<string, string> = {
  MODIFIED: 'bg-amber-100 text-amber-700',
  NEW: 'bg-emerald-100 text-emerald-700',
  UNCHANGED: 'bg-slate-100 text-slate-500',
};

function DeltaBadge({ deltaType }: { deltaType: string }) {
  const color = DELTA_BADGE_COLORS[deltaType];
  if (!color) return null;
  return <span className={`flex-shrink-0 text-xs font-bold px-1.5 py-0.5 rounded ${color}`}>{deltaType}</span>;
}

function BaselineLine({ baseline }: { baseline: KrBaseline }) {
  if (!baseline.baselineSource) {
    return <span className="inline-block mt-1 text-xs font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-700">⚠ unsourced baseline</span>;
  }
  const d = baseline.baselineMeasuredAt ? new Date(baseline.baselineMeasuredAt) : null;
  const dateStr = d && !isNaN(d.getTime()) ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : null;
  const parts = [
    `baseline ${baseline.current ?? '?'}${baseline.unit ? ` ${baseline.unit}` : ''}`,
    baseline.baselineSource,
    dateStr,
    baseline.baselineConfidence ? `${baseline.baselineConfidence} confidence` : null,
  ].filter(Boolean);
  return <p className="text-xs text-slate-400 mt-1">{parts.join(' · ')}</p>;
}

const LAYER_LABELS: Record<'L1' | 'L2' | 'L3' | 'L4' | 'L5', { short: string; description: string; color: string }> = {
  L1: { short: 'L1', description: 'Strategic Intent',           color: 'bg-blue-700' },
  L2: { short: 'L2', description: 'User Journeys',              color: 'bg-purple-700' },
  L3: { short: 'L3', description: 'Business Rules',             color: 'bg-amber-600' },
  L4: { short: 'L4', description: 'Data Model',                 color: 'bg-orange-600' },
  L5: { short: 'L5', description: 'Acceptance Criteria',        color: 'bg-green-700' },
};

function L1View({ data, krBaselines }: { data: Record<string, unknown>; krBaselines?: Record<string, KrBaseline> }) {
  type KRLink = { krId: string; krName: string; contribution: string };
  const d = data as {
    summary?: string;
    keyResultLinks?: KRLink[];
    outcomeStatement?: string;
    inScope?: string[];
    outOfScope?: string[];
  };
  return (
    <div className="space-y-6">
      {d.outcomeStatement && (
        <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-blue-600 mb-1.5">Outcome</div>
          <p className="text-blue-900 text-sm leading-relaxed font-medium">{d.outcomeStatement}</p>
        </div>
      )}
      {d.summary && (
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Summary</div>
          <p className="text-slate-700 text-sm leading-relaxed">{d.summary}</p>
        </div>
      )}
      {d.keyResultLinks && d.keyResultLinks.length > 0 && (
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Key Result Links</div>
          <div className="space-y-2">
            {d.keyResultLinks.map(kr => {
              const baseline = krBaselines?.[kr.krId];
              const row = (
                <>
                  <span className={`flex-shrink-0 text-xs font-bold px-1.5 py-0.5 rounded ${kr.contribution === 'Primary' ? 'bg-blue-100 text-blue-700' : kr.contribution === 'Secondary' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-500'}`}>
                    {kr.contribution}
                  </span>
                  <span className="text-slate-800">{kr.krName}</span>
                </>
              );
              if (!baseline) {
                return (
                  <div key={kr.krId} className="flex items-start gap-3 bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm">
                    {row}
                  </div>
                );
              }
              return (
                <div key={kr.krId} className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm">
                  <div className="flex items-start gap-3">{row}</div>
                  <BaselineLine baseline={baseline} />
                </div>
              );
            })}
          </div>
        </div>
      )}
      {(d.inScope || d.outOfScope) && (
        <div className="grid grid-cols-2 gap-4">
          {d.inScope && d.inScope.length > 0 && (
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">In Scope</div>
              <ul className="space-y-1.5">
                {d.inScope.map((item, i) => (
                  <li key={i} className="flex gap-2 text-xs text-slate-700">
                    <span className="text-green-500 flex-shrink-0 mt-0.5">✓</span>{item}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {d.outOfScope && d.outOfScope.length > 0 && (
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Out of Scope</div>
              <ul className="space-y-1.5">
                {d.outOfScope.map((item, i) => (
                  <li key={i} className="flex gap-2 text-xs text-slate-500">
                    <span className="text-red-400 flex-shrink-0 mt-0.5">✕</span>{item}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function L2View({ data }: { data: Record<string, unknown> }) {
  type Journey = { id: string; name: string; actor: string; steps: string[]; successMetric?: string; currentSteps?: string[]; deltaType?: string; wasNote?: string };
  type AuthRole = { persona: string; permissionRole: string };
  type ScreenBrief = { screen: string; components: string[]; notes?: string };
  const d = data as { journeys?: Journey[]; authRoles?: AuthRole[]; screenBriefs?: ScreenBrief[] };
  const [openJourney, setOpenJourney] = useState<string | null>(d.journeys?.[0]?.id ?? null);
  const hasJourneys = d.journeys && d.journeys.length > 0;
  const active = hasJourneys ? d.journeys!.find(j => j.id === openJourney) : undefined;
  return (
    <div className="space-y-6">
      {!hasJourneys && <div className="text-slate-400 text-sm text-center py-8">No journeys defined.</div>}
      {hasJourneys && (
        <div className="flex gap-4">
          <div className="w-48 flex-shrink-0 space-y-1">
            {d.journeys!.map(j => (
              <button
                key={j.id}
                onClick={() => setOpenJourney(j.id)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${openJourney === j.id ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
              >
                {j.deltaType ? (
                  <span className="flex items-center justify-between gap-2">
                    <span>{j.name}</span>
                    <DeltaBadge deltaType={j.deltaType} />
                  </span>
                ) : j.name}
              </button>
            ))}
          </div>
          {active && (
            <div className="flex-1 min-w-0">
              <div className="text-xs text-slate-500 mb-3">Actor: <span className="font-semibold text-slate-700">{active.actor}</span></div>
              {active.currentSteps && active.currentSteps.length > 0 && (
                <div className="mb-4">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Current</div>
                  <ol className="space-y-1.5">
                    {active.currentSteps.map((step, i) => (
                      <li key={i} className="flex gap-3 text-xs">
                        <span className="flex-shrink-0 w-4 h-4 rounded-full bg-slate-100 text-slate-400 text-[10px] flex items-center justify-center font-bold mt-0.5">{i + 1}</span>
                        <span className="text-slate-500 leading-relaxed">{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              {active.wasNote && (
                <p className="text-xs text-slate-500 italic mb-3">Was: {active.wasNote}</p>
              )}
              <ol className="space-y-2 mb-4">
                {active.steps.map((step, i) => (
                  <li key={i} className="flex gap-3 text-sm">
                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-purple-100 text-purple-700 text-xs flex items-center justify-center font-bold mt-0.5">{i + 1}</span>
                    <span className="text-slate-700 leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
              {active.successMetric && (
                <div className="bg-green-50 border border-green-100 rounded-lg px-3 py-2 text-xs text-green-800">
                  <span className="font-bold">Success: </span>{active.successMetric}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {d.authRoles && d.authRoles.length > 0 && (
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Personas &amp; Permission Roles</div>
          <div className="space-y-1.5">
            {d.authRoles.map((r, i) => (
              <div key={i} className="flex items-center gap-3 bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm">
                <span className="font-semibold text-slate-800">{r.persona}</span>
                <span className="text-slate-300">→</span>
                <span className="font-mono text-xs text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded">{r.permissionRole}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {d.screenBriefs && d.screenBriefs.length > 0 && (
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">UX &amp; Prototype Brief</div>
          <div className="space-y-2">
            {d.screenBriefs.map((s, i) => (
              <div key={i} className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-sm font-semibold text-slate-800 mb-1.5">{s.screen}</div>
                <div className="flex flex-wrap gap-1.5 mb-1.5">
                  {s.components.map((c, j) => (
                    <span key={j} className="text-xs font-mono bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">{c}</span>
                  ))}
                </div>
                {s.notes && <p className="text-xs text-slate-500 leading-relaxed">{s.notes}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function L3View({ data }: { data: Record<string, unknown> }) {
  type Rule = { id: string; rule: string; category: string; deltaType?: string; currentState?: string };
  type SystemBehavior = { id: string; trigger: string; action: string; errorBehavior?: string };
  const d = data as { rules?: Rule[]; systemBehaviors?: SystemBehavior[]; regulatoryConstraints?: string[]; technicalNotes?: string };
  const byCategory: Record<string, Rule[]> = {};
  for (const r of d.rules ?? []) {
    (byCategory[r.category] ??= []).push(r);
  }
  return (
    <div className="space-y-6">
      {Object.entries(byCategory).map(([cat, rules]) => (
        <div key={cat}>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">{cat}</div>
          <div className="space-y-2">
            {rules.map(r => (
              <div key={r.id} className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="mb-1.5">
                  <span className="font-mono text-xs font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">{r.id}</span>
                  {r.deltaType && <span className="ml-2 inline-block align-middle"><DeltaBadge deltaType={r.deltaType} /></span>}
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{r.rule}</p>
                {r.currentState && (
                  <div className={`mt-2 rounded-lg px-3 py-2 text-xs ${r.deltaType === 'MODIFIED' ? 'bg-amber-50 border border-amber-100 text-amber-800' : r.deltaType === 'NEW' ? 'bg-emerald-50 border border-emerald-100 text-emerald-800' : 'text-slate-500'}`}>
                    <span className="font-bold">Today: </span>{r.currentState}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
      {d.systemBehaviors && d.systemBehaviors.length > 0 && (
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">System Behaviors</div>
          <div className="space-y-3">
            {d.systemBehaviors.map(sb => (
              <div key={sb.id} className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">{sb.id}</span>
                </div>
                <div className="space-y-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">Trigger</div>
                    <p className="text-sm text-slate-700 leading-relaxed">{sb.trigger}</p>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">System action</div>
                    <p className="text-sm text-slate-700 leading-relaxed">{sb.action}</p>
                  </div>
                  {sb.errorBehavior && (
                    <div className="bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 mt-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600 mb-0.5">On failure</div>
                      <p className="text-sm text-amber-900 leading-relaxed">{sb.errorBehavior}</p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {d.regulatoryConstraints && d.regulatoryConstraints.length > 0 && (
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Regulatory Constraints</div>
          <ul className="space-y-2">
            {d.regulatoryConstraints.map((c, i) => (
              <li key={i} className="bg-rose-50 border border-rose-100 rounded-lg px-3 py-2 text-sm text-rose-900">
                ⚖ {c}
              </li>
            ))}
          </ul>
        </div>
      )}
      {d.technicalNotes && (
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Technical Solution</div>
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{d.technicalNotes}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function L4View({ data }: { data: Record<string, unknown> }) {
  type Field = { name: string; type: string; notes: string };
  type Entity = { name: string; description: string; fields: Field[] };
  const d = data as { entities?: Entity[]; dataFlows?: string[]; retentionRules?: string[] };
  const [openEntity, setOpenEntity] = useState<string | null>(d.entities?.[0]?.name ?? null);
  return (
    <div className="space-y-6">
      {d.entities && d.entities.length > 0 && (
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Entities</div>
          <div className="flex gap-4">
            <div className="w-44 flex-shrink-0 space-y-1">
              {d.entities.map(e => (
                <button
                  key={e.name}
                  onClick={() => setOpenEntity(e.name)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold transition-colors font-mono ${openEntity === e.name ? 'bg-orange-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                >
                  {e.name}
                </button>
              ))}
            </div>
            {(() => {
              const entity = d.entities.find(e => e.name === openEntity);
              if (!entity) return null;
              return (
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-500 mb-3">{entity.description}</p>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-100">
                        <th className="text-left text-slate-400 font-semibold pb-1.5 pr-3 w-32">Field</th>
                        <th className="text-left text-slate-400 font-semibold pb-1.5 pr-3 w-40">Type</th>
                        <th className="text-left text-slate-400 font-semibold pb-1.5">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {entity.fields.map(f => (
                        <tr key={f.name}>
                          <td className="py-1.5 pr-3 font-mono font-semibold text-orange-700">{f.name}</td>
                          <td className="py-1.5 pr-3 font-mono text-slate-500">{f.type}</td>
                          <td className="py-1.5 text-slate-600">{f.notes}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        </div>
      )}
      {d.dataFlows && d.dataFlows.length > 0 && (
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Data Flows</div>
          <ol className="space-y-1.5">
            {d.dataFlows.map((flow, i) => (
              <li key={i} className="flex gap-2 text-sm text-slate-700">
                <span className="flex-shrink-0 text-slate-400 font-mono">{i + 1}.</span>{flow}
              </li>
            ))}
          </ol>
        </div>
      )}
      {d.retentionRules && d.retentionRules.length > 0 && (
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Retention Rules</div>
          <ul className="space-y-2">
            {d.retentionRules.map((r, i) => (
              <li key={i} className="bg-rose-50 border border-rose-100 rounded-lg px-3 py-2 text-xs text-rose-900">⏱ {r}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function L5View({ data }: { data: Record<string, unknown> }) {
  type Criterion = { id: string; given: string; when: string; then: string; priority: string };
  type NFR = { id: string; category: string; given: string; when: string; then: string };
  const d = data as { criteria?: Criterion[]; nfrs?: NFR[] };
  const [tab, setTab] = useState<'ac' | 'nfr'>('ac');
  const priorityColor = (p: string) =>
    p === 'MUST' ? 'bg-red-100 text-red-700' : p === 'SHOULD' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600';
  return (
    <div>
      <div className="flex gap-1 mb-4">
        <button onClick={() => setTab('ac')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${tab === 'ac' ? 'bg-green-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
          Acceptance Criteria {d.criteria ? `(${d.criteria.length})` : ''}
        </button>
        <button onClick={() => setTab('nfr')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${tab === 'nfr' ? 'bg-green-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
          NFRs {d.nfrs ? `(${d.nfrs.length})` : ''}
        </button>
      </div>
      {tab === 'ac' && (
        <div className="space-y-3">
          {(!d.criteria || d.criteria.length === 0) && <div className="text-slate-400 text-sm text-center py-8">No acceptance criteria defined.</div>}
          {d.criteria?.map(ac => (
            <div key={ac.id} className="border border-slate-200 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="font-mono text-xs font-bold text-slate-500">{ac.id}</span>
                <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${priorityColor(ac.priority)}`}>{ac.priority}</span>
              </div>
              <div className="space-y-1 text-xs text-slate-600">
                <p><span className="font-semibold text-slate-700">Given </span>{ac.given}</p>
                <p><span className="font-semibold text-slate-700">When </span>{ac.when}</p>
                <p><span className="font-semibold text-slate-700">Then </span>{ac.then}</p>
              </div>
            </div>
          ))}
        </div>
      )}
      {tab === 'nfr' && (
        <div className="space-y-3">
          {(!d.nfrs || d.nfrs.length === 0) && <div className="text-slate-400 text-sm text-center py-8">No NFRs defined.</div>}
          {d.nfrs?.map(nfr => (
            <div key={nfr.id} className="border border-slate-200 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="font-mono text-xs font-bold text-slate-500">{nfr.id}</span>
                <span className="text-xs bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-semibold">{nfr.category}</span>
              </div>
              <div className="space-y-1 text-xs text-slate-600">
                <p><span className="font-semibold text-slate-700">Given </span>{nfr.given}</p>
                <p><span className="font-semibold text-slate-700">When </span>{nfr.when}</p>
                <p><span className="font-semibold text-slate-700">Then </span>{nfr.then}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ViewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, isLoading } = useSWR<LayersData>(`/api/specs/${id}/layers`, fetcher);
  const { data: linkedKrs } = useSWR<LinkedKrsData>(`/api/specs/${id}/linked-krs`, fetcher);
  const [activeLayer, setActiveLayer] = useState<'L1' | 'L2' | 'L3' | 'L4' | 'L5'>('L1');

  const spec = data?.spec;
  const version = data?.version;
  const layers = data?.layers ?? {};
  const krBaselines = Object.fromEntries(
    (linkedKrs?.keyResults ?? []).map(kr => [kr.id, {
      baselineSource: kr.baselineSource,
      baselineMeasuredAt: kr.baselineMeasuredAt,
      baselineConfidence: kr.baselineConfidence,
      current: kr.current,
      unit: kr.unit,
    }])
  );

  function renderLayer(layer: string) {
    const content = layers[layer] as Record<string, unknown> | undefined;
    if (!content) return <div className="text-slate-400 text-sm text-center py-8">Layer {layer} not yet generated.</div>;
    if (layer === 'L1') return <L1View data={content} krBaselines={krBaselines} />;
    if (layer === 'L2') return <L2View data={content} />;
    if (layer === 'L3') return <L3View data={content} />;
    if (layer === 'L4') return <L4View data={content} />;
    if (layer === 'L5') return <L5View data={content} />;
    return <pre className="text-xs text-slate-700 whitespace-pre-wrap font-mono bg-slate-50 rounded-lg p-4">{JSON.stringify(content, null, 2)}</pre>;
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-2">
        <Link href="/specs" className="text-xs text-slate-400 hover:text-slate-600">← Specs</Link>
      </div>

      {isLoading && (
        <div className="animate-pulse space-y-3">
          <div className="h-8 bg-slate-200 rounded w-1/3" />
          <div className="h-4 bg-slate-100 rounded w-1/4" />
        </div>
      )}

      {!isLoading && !version && (
        <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-12 text-center">
          <p className="text-slate-500 text-sm mb-4">No published version yet.</p>
          <Link href={`/specs/${id}/red-team`} className="text-amber-600 hover:underline text-sm">Run red-team and synthesis first →</Link>
        </div>
      )}

      {spec && version && (
        <>
          <div className="flex items-start justify-between mb-6">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h1 className="text-2xl font-bold text-slate-900">{spec.name}</h1>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${version.status === 'published' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                  {version.status === 'published' ? '● Published' : '● Draft'}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span>v{version.versionNumber}</span>
                <span className="uppercase">{spec.playbook}</span>
                {version.publishedAt && <span>Published {new Date(version.publishedAt).toLocaleDateString()}</span>}
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <a
                href={`/api/specs/${id}/export`}
                download
                className="text-xs font-semibold text-slate-500 hover:text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-lg px-3 py-1.5 transition-colors"
              >
                ↓ Export MD
              </a>
              <Link
                href={`/specs/${id}/changes`}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg px-3 py-1.5 transition-colors"
              >
                Changes →
              </Link>
            </div>
          </div>

          <div className="flex gap-1 mb-6 overflow-x-auto pb-1">
            {(['L1', 'L2', 'L3', 'L4', 'L5'] as const).map(l => {
              const meta = LAYER_LABELS[l];
              return (
                <button
                  key={l}
                  onClick={() => setActiveLayer(l)}
                  className={`flex-shrink-0 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${activeLayer === l ? `${meta.color} text-white` : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                >
                  {meta.short}
                  <span className={`ml-1.5 text-xs font-normal hidden sm:inline ${activeLayer === l ? 'text-white/80' : 'text-slate-400'}`}>{meta.description}</span>
                </button>
              );
            })}
          </div>

          <div className="bg-white rounded-xl border border-slate-100 p-6">
            <div className="flex items-center gap-2 mb-5">
              <span className={`text-xs font-bold text-white px-2 py-1 rounded ${LAYER_LABELS[activeLayer].color}`}>{activeLayer}</span>
              <span className="text-sm font-semibold text-slate-700">{LAYER_LABELS[activeLayer].description}</span>
            </div>
            {renderLayer(activeLayer)}
          </div>
        </>
      )}
    </div>
  );
}
