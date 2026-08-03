'use client';
import { useState, use } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { fetcher } from '@/lib/api-client';
import { LayerContent } from './_components/LayerContent';
import type { KrBaseline } from './_components/LayerContent';

type SpecLayer = {
  outcomeStatement?: string;
  criteria?: Array<{ id: string; priority: string }>;
  [key: string]: unknown;
};

type LayersData = {
  spec: { id: string; name: string; phase: string; playbook: string };
  version: { id: string; versionNumber: number; status: string; publishedAt: string | null };
  layers: Record<string, SpecLayer>;
};

type RedTeamFinding = {
  id: string;
  type: string;
  severity: string;
  title: string;
  description: string;
  suggestion: string;
  isBlocking: boolean;
  status: string;
  resolvedAt?: string | null;
};

type RedTeamData = {
  specVersionId: string | null;
  findings: RedTeamFinding[];
  ran: boolean;
};

type SignOffApproval = {
  id: string;
  reviewerRole: string;
  status: string;
  layer?: string | null;
  layersToReview?: string[];
  approvedAt?: string | null;
  notes?: string | null;
};

type SignOffData = {
  workflowId?: string;
  status?: string;
  approvals?: SignOffApproval[];
};

type LinkedKrsData = {
  keyResults: Array<KrBaseline & { id: string; name: string }>;
};

const LAYER_DESCRIPTIONS: Record<string, string> = {
  L1: 'Strategic Intent',
  L2: 'Customer & Journey',
  L3: 'Business Process & Rules',
  L4: 'Data & Domain Model',
  L5: 'Executable Specification',
};

const SEVERITY_COLORS: Record<string, string> = {
  critical: 'text-red-700 bg-red-50 border-red-200',
  high: 'text-orange-700 bg-orange-50 border-orange-200',
  medium: 'text-amber-700 bg-amber-50 border-amber-200',
  low: 'text-slate-600 bg-slate-50 border-slate-200',
};

const PO_CHECKLIST = [
  'Strategic intent reflects the committed product direction and OKR linkage',
  'Scope boundaries (in-scope / out-of-scope) are correct and agreed with stakeholders',
  'Customer journey accurately represents the intended user experience',
  'No unresolved business assumptions that could materially change scope remain open',
];

const PE_CHECKLIST = [
  'Business rules and process flows are implementable without unplanned architectural changes',
  'Data model is consistent with existing schema conventions and doesn\'t introduce hidden migrations',
  'All acceptance criteria are unambiguous, testable, and sufficient to drive implementation',
  'No unresolved technical feasibility risks or external dependency gaps remain',
];

function GateRow({ label, passed, detail }: { label: string; passed: boolean; detail?: string }) {
  return (
    <div className="flex items-start gap-3 py-3 border-b border-slate-100 last:border-0">
      <span className={`flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold mt-0.5 ${passed ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
        {passed ? '✓' : '✗'}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-900">{label}</p>
        {detail && <p className="text-xs text-slate-500 mt-0.5">{detail}</p>}
      </div>
    </div>
  );
}

function FindingRow({ finding }: { finding: RedTeamFinding }) {
  const [open, setOpen] = useState(false);
  const colorClass = SEVERITY_COLORS[finding.severity] ?? SEVERITY_COLORS.low;
  return (
    <div className={`rounded-lg border px-3 py-2.5 ${colorClass}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider opacity-70">{finding.severity}</span>
            {finding.isBlocking && (
              <span className="text-[10px] font-bold uppercase tracking-wider bg-red-600 text-white rounded px-1.5 py-0.5">blocking</span>
            )}
            {finding.status !== 'open' && (
              <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">resolved</span>
            )}
          </div>
          <p className="text-xs font-semibold mt-0.5 leading-snug">{finding.title}</p>
        </div>
        <button onClick={() => setOpen(v => !v)} className="flex-shrink-0 text-[10px] opacity-60 hover:opacity-100 font-semibold mt-1">
          {open ? '▲' : '▼'}
        </button>
      </div>
      {open && (
        <div className="mt-2 space-y-1.5 text-xs opacity-90">
          <p>{finding.description}</p>
          {finding.suggestion && (
            <p className="italic opacity-80">Suggestion: {finding.suggestion}</p>
          )}
        </div>
      )}
    </div>
  );
}

function LayerSection({ layerKey, content, krBaselines }: { layerKey: string; content: unknown; krBaselines?: Record<string, KrBaseline> }) {
  return (
    <div>
      <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-2">
        <span className="font-mono bg-slate-100 text-slate-600 rounded px-1.5 py-0.5">{layerKey}</span>
        {LAYER_DESCRIPTIONS[layerKey]}
      </div>
      <LayerContent layerKey={layerKey} content={content} krBaselines={krBaselines} />
    </div>
  );
}

function SpecSummaryCard({
  role,
  label,
  layers,
  layersData,
}: {
  role: string;
  label: string;
  layers: string[];
  layersData: LayersData | undefined;
}) {
  const l1 = layersData?.layers['L1'] as Record<string, unknown> | undefined;
  const l3 = layersData?.layers['L3'] as Record<string, unknown> | undefined;
  const outcomeStatement = l1?.outcomeStatement as string | undefined;
  const inScope = (l1?.inScope as string[] | undefined) ?? [];
  const krLinks = (l1?.keyResultLinks as Array<{ krId: string; krName: string; contribution: string }> | undefined) ?? [];
  const technicalConstraints = ((l3?.rules as Array<{ id: string; rule: string; category: string }> | undefined) ?? [])
    .filter(r => r.category === 'Technical Constraint');

  const playbookLabel = layersData?.spec.playbook
    ? layersData.spec.playbook.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase())
    : null;

  return (
    <div className="rounded-xl border border-slate-200 overflow-hidden">
      {/* Header band */}
      <div className="bg-slate-900 text-white px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-0.5">{label} — sign-off package</p>
            <h3 className="text-sm font-bold truncate">{layersData?.spec.name ?? 'Loading…'}</h3>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {playbookLabel && (
              <span className="text-[10px] font-semibold bg-slate-700 text-slate-300 rounded px-1.5 py-0.5 uppercase tracking-wide">{playbookLabel}</span>
            )}
            <span className="text-[10px] font-semibold bg-slate-700 text-slate-300 rounded px-1.5 py-0.5">
              {layers.join(' · ')}
            </span>
          </div>
        </div>
      </div>

      <div className="bg-white px-4 py-3 space-y-3">
        {/* Outcome statement */}
        {outcomeStatement && (
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">What this spec achieves</p>
            <p className="text-sm text-slate-800 leading-relaxed">{outcomeStatement}</p>
          </div>
        )}

        {/* Role-specific context */}
        {role === 'product_owner' && (
          <>
            {inScope.length > 0 && (
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Key scope boundaries</p>
                <ul className="space-y-1">
                  {inScope.slice(0, 4).map((item, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-slate-700">
                      <span className="text-green-500 flex-shrink-0 mt-0.5 font-bold">✓</span>
                      <span>{item}</span>
                    </li>
                  ))}
                  {inScope.length > 4 && (
                    <li className="text-xs text-slate-400 ml-4">+{inScope.length - 4} more in L1</li>
                  )}
                </ul>
              </div>
            )}
            {krLinks.length > 0 && (
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">OKR linkage</p>
                <div className="flex flex-wrap gap-1.5">
                  {krLinks.map((kr, i) => (
                    <span key={i} className={`inline-flex items-center gap-1 text-xs rounded-full px-2.5 py-1 font-medium ${kr.contribution === 'Primary' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
                      <span className="font-mono text-[10px]">{kr.krId}</span>
                      <span className="opacity-70">·</span>
                      <span>{kr.contribution}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {role === 'principal_engineer' && (
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Technical constraints</p>
            {technicalConstraints.length > 0 ? (
              <ul className="space-y-1">
                {technicalConstraints.map(r => (
                  <li key={r.id} className="flex items-start gap-2 text-xs text-slate-700">
                    <span className="font-mono text-slate-400 flex-shrink-0 mt-0.5">{r.id}</span>
                    <span>{r.rule}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">No explicit technical constraints — see L3 for full rules.</p>
            )}
          </div>
        )}

        <div className="pt-1 border-t border-slate-100">
          <p className="text-xs text-slate-500">
            Review the <span className="font-semibold">{layers.map(l => LAYER_DESCRIPTIONS[l]).join(', ')}</span> layers below, confirm all checklist items, then sign off.
          </p>
        </div>
      </div>
    </div>
  );
}

function ReviewTab({
  role,
  label,
  layers,
  checklist,
  relevantFindingTypes,
  layersData,
  redTeamFindings,
  approval,
  onApprove,
  approving,
  krBaselines,
}: {
  role: string;
  label: string;
  layers: string[];
  checklist: string[];
  relevantFindingTypes: string[];
  layersData: LayersData | undefined;
  redTeamFindings: RedTeamFinding[];
  approval: SignOffApproval | undefined;
  onApprove: (notes: string) => Promise<void>;
  approving: boolean;
  krBaselines?: Record<string, KrBaseline>;
}) {
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [notes, setNotes] = useState('');
  const isApproved = approval?.status === 'approved';
  const allChecked = checked.size === checklist.length;

  const relevantFindings = redTeamFindings.filter(f => relevantFindingTypes.includes(f.type));
  const openFindings = relevantFindings.filter(f => f.status === 'open');

  function toggle(i: number) {
    setChecked(prev => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });
  }

  return (
    <div className="space-y-5">
      {/* Spec summary — what the reviewer is signing off on */}
      <SpecSummaryCard role={role} label={label} layers={layers} layersData={layersData} />

      {/* Sign-off checklist */}
      <div>
        <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
          {isApproved ? 'Confirmed' : 'Sign-off checklist'} — confirm all before approving
        </div>
        {isApproved ? (
          <div className="flex items-center gap-2 text-green-700 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
            <span className="text-lg">✓</span>
            <div>
              <p className="text-sm font-semibold">Approved by {label}</p>
              {approval?.approvedAt && (
                <p className="text-xs opacity-70 mt-0.5">{new Date(approval.approvedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
              )}
              {approval?.notes && <p className="text-xs mt-1 italic opacity-80">"{approval.notes}"</p>}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {checklist.map((item, i) => (
              <label key={i} className={`flex items-start gap-3 cursor-pointer rounded-lg px-3 py-2.5 border transition-colors ${checked.has(i) ? 'bg-green-50 border-green-200' : 'bg-white border-slate-100 hover:border-slate-200'}`}>
                <input
                  type="checkbox"
                  checked={checked.has(i)}
                  onChange={() => toggle(i)}
                  className="mt-0.5 flex-shrink-0 accent-green-600"
                />
                <span className={`text-sm leading-snug ${checked.has(i) ? 'text-green-800 line-through opacity-70' : 'text-slate-700'}`}>{item}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Red-team findings relevant to this role */}
      <div>
        <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
          Red-team findings ({relevantFindings.length} total{openFindings.length > 0 ? `, ${openFindings.length} open` : ', all resolved'})
        </div>
        {relevantFindings.length === 0 ? (
          <div className="flex items-center gap-2 text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2.5 text-sm">
            <span>✓</span> <span>No findings from adversarial checks in this scope.</span>
          </div>
        ) : (
          <div className="space-y-2">
            {relevantFindings.map(f => <FindingRow key={f.id} finding={f} />)}
          </div>
        )}
      </div>

      {/* Layer content */}
      <div className="space-y-4">
        {layers.map(layerKey => (
          <LayerSection
            key={layerKey}
            layerKey={layerKey}
            content={layersData?.layers[layerKey]}
            krBaselines={krBaselines}
          />
        ))}
      </div>

      {/* Approve action */}
      {!isApproved && (
        <div className="border-t border-slate-100 pt-4 space-y-3">
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Optional notes (e.g. conditions, caveats, or context for this approval)"
            rows={2}
            className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2 text-slate-700 placeholder-slate-400 resize-none focus:outline-none focus:ring-1 focus:ring-amber-400"
          />
          <button
            onClick={() => onApprove(notes)}
            disabled={!allChecked || approving}
            className="w-full bg-slate-900 hover:bg-slate-700 disabled:opacity-30 text-white font-semibold py-2.5 rounded-lg text-sm transition-colors"
          >
            {approving ? 'Approving…' : !allChecked ? `Confirm ${checklist.length - checked.size} more item${checklist.length - checked.size !== 1 ? 's' : ''} to approve` : `Approve as ${label}`}
          </button>
        </div>
      )}
    </div>
  );
}

export default function PublishPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: layersData, isLoading: layersLoading } = useSWR<LayersData>(`/api/specs/${id}/layers`, fetcher);
  const { data: redTeam } = useSWR<RedTeamData>(`/api/specs/${id}/red-team`, fetcher);
  const { data: signOff, mutate: mutateSignOff } = useSWR<SignOffData>(`/api/specs/${id}/sign-off`, fetcher);
  const { data: progress } = useSWR<{ expiredAssumptionCount: number }>(`/api/specs/${id}/progress`, fetcher);
  const { data: linkedKrs } = useSWR<LinkedKrsData>(`/api/specs/${id}/linked-krs`, fetcher);

  const [activeTab, setActiveTab] = useState<'po' | 'pe'>('po');
  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState<{ success: boolean; message: string; failures?: string[] } | null>(null);
  const [approvingRole, setApprovingRole] = useState<string | null>(null);
  const [approveError, setApproveError] = useState<string | null>(null);

  const blockingFindings = (redTeam?.findings ?? []).filter(f => f.isBlocking && f.status === 'open');
  const gate1 = redTeam?.ran && blockingFindings.length === 0;
  const gate2 = !!(layersData?.version);

  const poApproval = signOff?.approvals?.find(a => a.reviewerRole === 'product_owner');
  const peApproval = signOff?.approvals?.find(a => a.reviewerRole === 'principal_engineer');
  const gate3 = poApproval?.status === 'approved' && peApproval?.status === 'approved';

  const allGatesPass = gate1 && gate2 && gate3;
  const isAlreadyPublished = layersData?.version?.status === 'published';

  const krBaselines = Object.fromEntries(
    (linkedKrs?.keyResults ?? []).map(kr => [kr.id, {
      baselineSource: kr.baselineSource,
      baselineMeasuredAt: kr.baselineMeasuredAt,
      baselineConfidence: kr.baselineConfidence,
      current: kr.current,
      unit: kr.unit,
    }])
  );

  async function approve(role: string, notes: string) {
    setApprovingRole(role);
    setApproveError(null);
    const res = await fetch(`/api/specs/${id}/sign-off/approve`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ reviewerRole: role, notes: notes || undefined }),
    });
    setApprovingRole(null);
    if (!res.ok) {
      const body = await res.json().catch(() => ({})) as Record<string, unknown>;
      setApproveError(String(body['message'] ?? 'Approval failed — please try again'));
      return;
    }
    mutateSignOff();
  }

  async function publish() {
    setPublishing(true);
    setPublishResult(null);
    const res = await fetch(`/api/specs/${id}/publish`, { method: 'POST' });
    const body = await res.json() as Record<string, unknown>;
    if (res.ok) {
      setPublishResult({ success: true, message: 'Spec published successfully! Redirecting…' });
      setTimeout(() => router.push(`/specs/${id}/view`), 1500);
    } else {
      setPublishResult({
        success: false,
        message: String(body['message'] ?? 'Publish failed'),
        failures: Array.isArray(body['failures']) ? body['failures'] as string[] : undefined,
      });
    }
    setPublishing(false);
  }

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center gap-2 mb-1">
        <Link href="/specs" className="text-xs text-slate-400 hover:text-slate-600">← Specs</Link>
        <span className="text-xs text-slate-300">/</span>
        <Link href={`/specs/${id}/red-team`} className="text-xs text-slate-400 hover:text-slate-600">Red Team</Link>
      </div>
      <h1 className="text-2xl font-bold text-slate-900 mb-1">Publish</h1>
      <p className="text-slate-500 text-sm mb-6">Review gates, sign off each layer package, then publish to make this spec available via MCP.</p>

      <div className="grid grid-cols-3 gap-6 items-start">
        {/* Left: gates + publish */}
        <div className="col-span-1 space-y-4">
          <div className="bg-white rounded-xl border border-slate-100 p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Publish Gates</div>
            <GateRow
              label="Red-team review passed"
              passed={!!gate1}
              detail={!redTeam?.ran ? 'Run red-team review first' : blockingFindings.length > 0 ? `${blockingFindings.length} blocking finding(s) open` : undefined}
            />
            <GateRow
              label="Spec artifact generated"
              passed={!!gate2}
              detail={!gate2 ? 'Run synthesis first' : `Version ${layersData?.version?.versionNumber}`}
            />
            <GateRow
              label="No expired assumptions"
              passed={(progress?.expiredAssumptionCount ?? 0) === 0}
              detail={(progress?.expiredAssumptionCount ?? 0) > 0
                ? `${progress!.expiredAssumptionCount} expired assumption${progress!.expiredAssumptionCount > 1 ? 's' : ''} must be resolved`
                : 'All assumptions current'}
            />
            <GateRow
              label="Product Owner sign-off"
              passed={poApproval?.status === 'approved'}
              detail={poApproval?.status === 'approved' ? 'L1 + L2 approved' : 'L1 + L2 pending review →'}
            />
            <GateRow
              label="Principal Engineer sign-off"
              passed={peApproval?.status === 'approved'}
              detail={peApproval?.status === 'approved' ? 'L3 + L4 + L5 approved' : 'L3 + L4 + L5 pending review →'}
            />
          </div>

          <div className="bg-white rounded-xl border border-slate-100 p-4">
            {isAlreadyPublished ? (
              <div className="text-center">
                <p className="text-sm font-semibold text-green-700 mb-2">Published ✓</p>
                <Link href={`/specs/${id}/view`} className="block text-center text-xs text-amber-600 hover:underline">
                  View published spec →
                </Link>
              </div>
            ) : (
              <>
                {publishResult && (
                  <div className={`rounded-lg px-3 py-2 text-xs mb-3 ${publishResult.success ? 'bg-green-50 text-green-800 border border-green-200' : 'bg-red-50 text-red-800 border border-red-200'}`}>
                    <p className="font-semibold">{publishResult.message}</p>
                    {publishResult.failures?.map((f, i) => <p key={i} className="mt-1">• {f}</p>)}
                  </div>
                )}
                <button
                  onClick={publish}
                  disabled={publishing || !allGatesPass}
                  className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-40 text-white font-semibold py-2.5 rounded-lg text-sm transition-colors"
                >
                  {publishing ? 'Publishing…' : 'Publish spec'}
                </button>
                {!allGatesPass && (
                  <p className="text-xs text-slate-400 text-center mt-2">Complete all gates to publish</p>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right: review packages */}
        <div className="col-span-2 bg-white rounded-xl border border-slate-100">
          {/* Tab bar */}
          <div className="flex border-b border-slate-100">
            {([
              { key: 'po', label: 'Product Owner', approval: poApproval },
              { key: 'pe', label: 'Principal Engineer', approval: peApproval },
            ] as const).map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-3.5 text-sm font-semibold transition-colors border-b-2 ${
                  activeTab === tab.key
                    ? 'border-slate-900 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                {tab.approval?.status === 'approved'
                  ? <span className="w-4 h-4 rounded-full bg-green-500 text-white text-[10px] flex items-center justify-center font-bold flex-shrink-0">✓</span>
                  : <span className="w-4 h-4 rounded-full bg-amber-400 flex-shrink-0" />
                }
                {tab.label}
              </button>
            ))}
          </div>

          {layersLoading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map(i => <div key={i} className="h-12 bg-slate-50 rounded-lg animate-pulse" />)}
            </div>
          ) : !layersData?.version ? (
            <div className="p-6 text-center text-slate-400 text-sm">
              No spec artifact yet.{' '}
              <Link href={`/specs/${id}/red-team`} className="text-amber-600 hover:underline">Run synthesis first →</Link>
            </div>
          ) : (
            <div className="p-5">
              {approveError && (
                <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
                  {approveError}
                </div>
              )}
              {activeTab === 'po' && (
                <ReviewTab
                  role="product_owner"
                  label="Product Owner"
                  layers={['L1', 'L2']}
                  checklist={PO_CHECKLIST}
                  relevantFindingTypes={['design_risk', 'assumption']}
                  layersData={layersData}
                  redTeamFindings={redTeam?.findings ?? []}
                  approval={poApproval}
                  onApprove={(notes) => approve('product_owner', notes)}
                  approving={approvingRole === 'product_owner'}
                  krBaselines={krBaselines}
                />
              )}
              {activeTab === 'pe' && (
                <ReviewTab
                  role="principal_engineer"
                  label="Principal Engineer"
                  layers={['L3', 'L4', 'L5']}
                  checklist={PE_CHECKLIST}
                  relevantFindingTypes={['technical', 'regulatory']}
                  layersData={layersData}
                  redTeamFindings={redTeam?.findings ?? []}
                  approval={peApproval}
                  onApprove={(notes) => approve('principal_engineer', notes)}
                  approving={approvingRole === 'principal_engineer'}
                  krBaselines={krBaselines}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
