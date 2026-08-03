import { Fragment } from 'react';

type AnyRecord = Record<string, unknown>;

// Baseline evidence for a linked key result, keyed by krId (Feature: sourced baselines on L1)
export type KrBaseline = {
  baselineSource: string | null;
  baselineMeasuredAt: string | null;
  baselineConfidence: string | null;
  current: number | null;
  unit: string | null;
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

function formatBaselineDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function BaselineLine({ baseline }: { baseline: KrBaseline }) {
  if (!baseline.baselineSource) {
    return <span className="inline-block mt-1 text-xs font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-700">⚠ unsourced baseline</span>;
  }
  const parts = [
    `baseline ${baseline.current ?? '?'}${baseline.unit ? ` ${baseline.unit}` : ''}`,
    baseline.baselineSource,
    formatBaselineDate(baseline.baselineMeasuredAt),
    baseline.baselineConfidence ? `${baseline.baselineConfidence} confidence` : null,
  ].filter(Boolean);
  return <p className="text-xs text-slate-400 mt-1">{parts.join(' · ')}</p>;
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{children}</h4>;
}

function BulletList({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className="space-y-1">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
          <span className="text-slate-300 flex-shrink-0 mt-1">•</span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="bg-slate-50 rounded-lg border border-slate-100 px-4 py-3">{children}</div>;
}

// ─── L1: Strategic Intent ────────────────────────────────────────────────────

function L1Content({ data, krBaselines }: { data: AnyRecord; krBaselines?: Record<string, KrBaseline> }) {
  const inScope = (data.inScope as string[]) ?? [];
  const outOfScope = (data.outOfScope as string[]) ?? [];
  const krLinks = (data.keyResultLinks as Array<{ krId: string; krName: string; contribution: string }>) ?? [];

  return (
    <div className="space-y-5">
      {!!data.outcomeStatement && (
        <div>
          <SectionHeading>Outcome statement</SectionHeading>
          <Card>
            <p className="text-sm text-slate-800 font-medium leading-relaxed">{String(data.outcomeStatement)}</p>
          </Card>
        </div>
      )}

      {!!data.summary && (
        <div>
          <SectionHeading>Summary</SectionHeading>
          <p className="text-sm text-slate-700 leading-relaxed">{String(data.summary)}</p>
        </div>
      )}

      {inScope.length > 0 && (
        <div>
          <SectionHeading>In scope</SectionHeading>
          <BulletList items={inScope} />
        </div>
      )}

      {outOfScope.length > 0 && (
        <div>
          <SectionHeading>Out of scope</SectionHeading>
          <BulletList items={outOfScope} />
        </div>
      )}

      {krLinks.length > 0 && (
        <div>
          <SectionHeading>Key results linked</SectionHeading>
          <div className="space-y-1.5">
            {krLinks.map((kr, i) => {
              const baseline = krBaselines?.[kr.krId];
              return (
                <Fragment key={i}>
                  <div className="flex items-start gap-2 text-sm">
                    <span className={`flex-shrink-0 text-xs font-semibold rounded px-1.5 py-0.5 mt-0.5 ${kr.contribution === 'Primary' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
                      {kr.contribution}
                    </span>
                    <span className="text-slate-500 font-mono text-xs mt-1">{kr.krId}</span>
                    <span className="text-slate-700">{kr.krName}</span>
                  </div>
                  {baseline && <BaselineLine baseline={baseline} />}
                </Fragment>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── L2: Customer & Journey ──────────────────────────────────────────────────

function L2Content({ data }: { data: AnyRecord }) {
  const journeys = (data.journeys as Array<{ id: string; name: string; actor: string; steps: string[]; successMetric?: string; currentSteps?: string[]; deltaType?: string; wasNote?: string }>) ?? [];
  const screenBriefs = (data.screenBriefs as Array<{ screen: string; components: string[]; notes?: string }>) ?? [];

  return (
    <div className="space-y-6">
      {journeys.length > 0 && (
        <div>
          <SectionHeading>User journeys</SectionHeading>
          <div className="space-y-4">
            {journeys.map((j) => (
              <Card key={j.id}>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-bold text-slate-400 font-mono">{j.id}</span>
                  <h5 className="text-sm font-semibold text-slate-800">{j.name}</h5>
                  {j.deltaType && <DeltaBadge deltaType={j.deltaType} />}
                </div>
                <p className="text-xs text-slate-500 mb-2.5">Actor: <span className="font-medium text-slate-700">{j.actor}</span></p>
                {j.currentSteps && j.currentSteps.length > 0 && (
                  <div className="mb-3">
                    <p className="text-xs font-semibold text-slate-400 mb-1">Current:</p>
                    <ol className="space-y-1">
                      {j.currentSteps.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-500">
                          <span className="flex-shrink-0 w-4 h-4 rounded-full bg-slate-100 text-slate-400 text-[10px] font-bold flex items-center justify-center mt-0.5">{idx + 1}</span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
                <ol className="space-y-1.5 mb-3">
                  {j.steps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                      <span className="flex-shrink-0 w-5 h-5 rounded-full bg-slate-200 text-slate-600 text-[10px] font-bold flex items-center justify-center mt-0.5">{idx + 1}</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
                {j.wasNote && (
                  <p className="text-xs text-slate-500 italic mb-2">Was: {j.wasNote}</p>
                )}
                {j.successMetric && (
                  <p className="text-xs text-green-700 bg-green-50 rounded px-2 py-1.5">
                    <span className="font-semibold">Success: </span>{j.successMetric}
                  </p>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      {screenBriefs.length > 0 && (
        <div>
          <SectionHeading>Screen briefs</SectionHeading>
          <div className="space-y-3">
            {screenBriefs.map((s, i) => (
              <Card key={i}>
                <h5 className="text-sm font-semibold text-slate-800 mb-2">{s.screen}</h5>
                {s.components?.length > 0 && (
                  <div className="mb-2">
                    <p className="text-xs text-slate-500 mb-1">Components</p>
                    <BulletList items={s.components} />
                  </div>
                )}
                {s.notes && <p className="text-xs text-slate-500 italic mt-2">{s.notes}</p>}
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── L3: Business Process & Rules ────────────────────────────────────────────

function L3Content({ data }: { data: AnyRecord }) {
  const rules = (data.rules as Array<{ id: string; rule: string; category: string; deltaType?: string; currentState?: string }>) ?? [];
  const regulatory = (data.regulatoryConstraints as Array<{ id?: string; constraint?: string; citation?: string; [key: string]: unknown }>) ?? [];
  const behaviors = (data.systemBehaviors as Array<{ id?: string; behavior?: string; trigger?: string; [key: string]: unknown }>) ?? [];

  const byCategory = rules.reduce<Record<string, typeof rules>>((acc, rule) => {
    const cat = rule.category ?? 'General';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(rule);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      {Object.keys(byCategory).length > 0 && (
        <div>
          <SectionHeading>Business rules</SectionHeading>
          <div className="space-y-4">
            {Object.entries(byCategory).map(([category, catRules]) => (
              <div key={category}>
                <p className="text-xs font-semibold text-slate-600 mb-1.5">{category}</p>
                <div className="space-y-2">
                  {catRules.map((rule) => (
                    <Fragment key={rule.id}>
                      <div className="flex items-start gap-3 text-sm">
                        <span className="flex-shrink-0 text-xs font-bold text-slate-400 font-mono mt-0.5 w-12">{rule.id}</span>
                        {rule.deltaType && <DeltaBadge deltaType={rule.deltaType} />}
                        <span className="text-slate-700">{rule.rule}</span>
                      </div>
                      {rule.currentState && (
                        <p className={`ml-15 mt-1 text-xs rounded px-2 py-1.5 ${rule.deltaType === 'MODIFIED' ? 'bg-amber-50 text-amber-700' : rule.deltaType === 'NEW' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-500'}`}>
                          <span className="font-semibold">Today: </span>{rule.currentState}
                        </p>
                      )}
                    </Fragment>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {regulatory.length > 0 && (
        <div>
          <SectionHeading>Regulatory constraints</SectionHeading>
          <div className="space-y-2">
            {regulatory.map((r, i) => (
              <Card key={i}>
                <p className="text-sm text-slate-700">{r.constraint ?? JSON.stringify(r)}</p>
                {r.citation && <p className="text-xs text-slate-500 mt-1 font-mono">{String(r.citation)}</p>}
              </Card>
            ))}
          </div>
        </div>
      )}

      {behaviors.length > 0 && (
        <div>
          <SectionHeading>System behaviors</SectionHeading>
          <div className="space-y-2">
            {behaviors.map((b, i) => (
              <Card key={i}>
                {b.trigger && <p className="text-xs text-slate-500 mb-1">Trigger: <span className="font-medium text-slate-700">{String(b.trigger)}</span></p>}
                <p className="text-sm text-slate-700">{b.behavior ?? JSON.stringify(b)}</p>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── L4: Data & Domain Model ─────────────────────────────────────────────────

function L4Content({ data }: { data: AnyRecord }) {
  const entities = (data.entities as Array<{
    name: string;
    description?: string;
    fields?: Array<{ name: string; type: string; notes?: string }>;
  }>) ?? [];

  return (
    <div className="space-y-4">
      <SectionHeading>Entities</SectionHeading>
      {entities.map((entity) => (
        <Card key={entity.name}>
          <h5 className="text-sm font-bold text-slate-800 mb-1">{entity.name}</h5>
          {entity.description && <p className="text-xs text-slate-600 mb-3">{entity.description}</p>}
          {entity.fields && entity.fields.length > 0 && (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-500 text-left border-b border-slate-100">
                  <th className="pb-1.5 font-semibold pr-3 w-32">Field</th>
                  <th className="pb-1.5 font-semibold pr-3 w-20">Type</th>
                  <th className="pb-1.5 font-semibold">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {entity.fields.map((field) => (
                  <tr key={field.name} className="text-slate-700">
                    <td className="py-1.5 pr-3 font-mono font-semibold text-slate-800">{field.name}</td>
                    <td className="py-1.5 pr-3 text-slate-500">{field.type}</td>
                    <td className="py-1.5 text-slate-600">{field.notes ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      ))}
    </div>
  );
}

// ─── L5: Executable Specification ────────────────────────────────────────────

const PRIORITY_COLORS: Record<string, string> = {
  MUST: 'bg-red-100 text-red-800',
  SHOULD: 'bg-amber-100 text-amber-800',
  MAY: 'bg-slate-100 text-slate-600',
};

function AcRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex items-start gap-2">
      <span className={`flex-shrink-0 text-xs font-bold w-12 mt-0.5 ${highlight ? 'text-green-600' : 'text-slate-400'}`}>{label}</span>
      <span className="text-slate-700">{value}</span>
    </div>
  );
}

function L5Content({ data }: { data: AnyRecord }) {
  const criteria = (data.criteria as Array<{
    id: string;
    priority: string;
    given: string;
    when: string;
    then: string;
  }>) ?? [];

  return (
    <div className="space-y-3">
      <SectionHeading>Acceptance criteria</SectionHeading>
      {criteria.map((ac) => (
        <Card key={ac.id}>
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs font-bold font-mono text-slate-500">{ac.id}</span>
            <span className={`text-[10px] font-bold uppercase tracking-wider rounded px-1.5 py-0.5 ${PRIORITY_COLORS[ac.priority] ?? PRIORITY_COLORS.MAY}`}>
              {ac.priority}
            </span>
          </div>
          <div className="space-y-2 text-sm">
            <AcRow label="Given" value={ac.given} />
            <AcRow label="When" value={ac.when} />
            <AcRow label="Then" value={ac.then} highlight />
          </div>
        </Card>
      ))}
    </div>
  );
}

// ─── Error state ─────────────────────────────────────────────────────────────

function SynthesisError({ layerKey }: { layerKey: string }) {
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
      <p className="text-sm font-semibold text-amber-800 mb-1">Layer {layerKey} synthesis incomplete</p>
      <p className="text-xs text-amber-700">
        The LLM output was truncated before producing valid JSON. Re-run synthesis from the Red Team page to regenerate this layer.
      </p>
    </div>
  );
}

// ─── Main dispatcher ─────────────────────────────────────────────────────────

export function LayerContent({ layerKey, content, krBaselines }: { layerKey: string; content: unknown; krBaselines?: Record<string, KrBaseline> }) {
  if (content === undefined || content === null) return null;
  const data = content as AnyRecord;

  if (data?.error === 'synthesis_parse_failed') {
    return <SynthesisError layerKey={layerKey} />;
  }

  switch (layerKey) {
    case 'L1': return <L1Content data={data} krBaselines={krBaselines} />;
    case 'L2': return <L2Content data={data} />;
    case 'L3': return <L3Content data={data} />;
    case 'L4': return <L4Content data={data} />;
    case 'L5': return <L5Content data={data} />;
    default: return (
      <pre className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed font-mono">
        {JSON.stringify(content, null, 2)}
      </pre>
    );
  }
}
