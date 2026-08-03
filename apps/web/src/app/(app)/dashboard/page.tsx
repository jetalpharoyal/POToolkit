import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Route } from 'next';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getTenantDb, portfolioNodes } from '@crucible/db';
import { eq, and } from 'drizzle-orm';
import { getDashboardData, type DecisionItem, type KrHealthRow, type TeamSpec, type ModuleGroup } from '@/lib/data/getDashboardData';
import { PHASE_LABELS, continueHref, phaseProgress } from '@/lib/phases';

const PIPELINE_STEPS = ['analysis', 'design', 'sign_off', 'in_keel', 'building'] as const;
const PIPELINE_LABELS: Record<string, string> = {
  analysis: 'Analysis', design: 'Design', sign_off: 'Sign-off',
  in_keel: 'In Keel', building: 'Building', merged: 'Merged',
};
const PRIORITY_STYLES: Record<string, string> = {
  critical: 'border-red-200 bg-red-50',
  high: 'border-amber-200 bg-amber-50',
  medium: 'border-slate-100 bg-white',
};
const PRIORITY_DOT: Record<string, string> = {
  critical: 'bg-red-500', high: 'bg-amber-400', medium: 'bg-slate-300',
};
const DECISION_TYPE_LABEL: Record<string, string> = {
  sign_off_waiting: 'Sign-off', feature_no_kr: 'Blocked', assumption_expiring: 'Expires soon',
  challenge_waiting: 'Challenge', sme_pack_pending: 'SME pack',
};
const DECISION_TYPE_STYLE: Record<string, string> = {
  sign_off_waiting: 'bg-blue-100 text-blue-700',
  feature_no_kr: 'bg-red-100 text-red-700',
  assumption_expiring: 'bg-amber-100 text-amber-700',
  challenge_waiting: 'bg-slate-100 text-slate-600',
  sme_pack_pending: 'bg-slate-100 text-slate-600',
};

function ProgressBar({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="flex-1 bg-slate-100 rounded-full h-1.5 min-w-0">
      <div className={`h-1.5 rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function StatTile({ label, value, sub, warn, href }: { label: string; value: number; sub?: string; warn?: boolean; href?: Route }) {
  const inner = (
    <div className={`bg-white rounded-xl border p-4 h-full ${warn && value > 0 ? 'border-red-200' : 'border-slate-100'} ${href && value > 0 ? 'hover:border-amber-300 hover:shadow-sm transition-all cursor-pointer' : ''}`}>
      <div className={`text-2xl font-bold tabular-nums ${warn && value > 0 ? 'text-red-600' : value === 0 ? 'text-slate-300' : 'text-slate-900'}`}>{value}</div>
      <div className="text-xs text-slate-500 mt-0.5 leading-snug">{label}</div>
      {sub && value > 0 && <div className="text-[10px] text-slate-400 mt-0.5">{sub}</div>}
    </div>
  );
  if (href && value > 0) return <Link href={href} className="block">{inner}</Link>;
  return inner;
}

export default async function DashboardPage() {
  const session = await requireAuth();

  const db = getTenantDb(session.tenantId);
  const [anyDomain] = await db
    .select({ id: portfolioNodes.id })
    .from(portfolioNodes)
    .where(and(eq(portfolioNodes.level, 'domain'), eq(portfolioNodes.status, 'active')))
    .limit(1);
  if (!anyDomain) redirect('/setup');

  const data = await getDashboardData(session);
  const { teamContext, decisionItems, stats, changePipeline, krHealth, moduleGroups } = data;

  const criticalItems = decisionItems.filter(i => i.priority === 'critical');
  const otherItems = decisionItems.filter(i => i.priority !== 'critical');

  const pipelineMax = Math.max(1, ...PIPELINE_STEPS.map(s => changePipeline[s] ?? 0));
  const mergedCount = changePipeline['merged'] ?? 0;

  const krsToShow = krHealth.slice(0, 6);
  const firstSpec = moduleGroups.flatMap(g => [...g.published, ...g.wip])[0];

  return (
    <div className="max-w-6xl mx-auto space-y-6">

      {/* ── Header ───────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {teamContext ? teamContext.teamName : 'Dashboard'}
          </h1>
          {teamContext && (
            <p className="text-sm text-slate-400 mt-0.5 capitalize">{teamContext.role}</p>
          )}
        </div>
        <Link
          href="/specs/new"
          className="bg-amber-500 hover:bg-amber-600 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-colors"
        >
          + New spec
        </Link>
      </div>

      {/* ── Decision inbox ────────────────────────────────────────────────────── */}
      {decisionItems.length > 0 ? (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Needs your attention</h2>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${criticalItems.length > 0 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
              {decisionItems.length} item{decisionItems.length !== 1 ? 's' : ''}
            </span>
          </div>
          <div className="space-y-2">
            {[...criticalItems, ...otherItems].map((item: DecisionItem) => (
              <div key={item.id} className={`rounded-xl border p-4 ${PRIORITY_STYLES[item.priority]}`}>
                <div className="flex items-start gap-3">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 mt-1.5 ${PRIORITY_DOT[item.priority]}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${DECISION_TYPE_STYLE[item.type]}`}>
                        {DECISION_TYPE_LABEL[item.type]}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">{item.title}</span>
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed">{item.subtitle}</p>
                  </div>
                  <Link href={item.href} className="flex-shrink-0 text-xs font-semibold text-amber-600 hover:text-amber-800 whitespace-nowrap">
                    {item.action}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-green-50 border border-green-100 rounded-xl p-4 flex items-center gap-3">
          <span className="text-green-500 text-lg">✓</span>
          <span className="text-sm text-green-700 font-medium">Nothing needs your attention right now.</span>
        </div>
      )}

      {/* ── Stat tiles ────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-4 gap-4">
        <StatTile label="In build" value={stats.inBuild} sub="change packages with engineering" href={'/specs' as Route} />
        <StatTile label="In design" value={stats.inDesign} sub="change packages in analysis or design" href={'/specs' as Route} />
        <StatTile label="KRs off track" value={stats.krsLagging} sub="key results below 50% of target" warn href={'/okr-map' as Route} />
        <StatTile label="Coverage gaps" value={stats.coverageGaps} sub="domains with no active spec" warn href={'/okr-map' as Route} />
      </div>

      {/* ── My specs ──────────────────────────────────────────────────────────── */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {teamContext ? `${teamContext.teamName} — specs` : 'My specs'}
          </h2>
          <Link href="/specs" className="text-xs text-amber-600 hover:underline">All specs →</Link>
        </div>

        {moduleGroups.length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-slate-200 p-8 text-center">
            <p className="text-slate-400 text-sm mb-2">No specs assigned to your team yet.</p>
            <Link href="/specs/new" className="text-xs text-amber-600 hover:underline">Create the first one →</Link>
          </div>
        ) : (
          <div className="space-y-4">
            {moduleGroups.map((group: ModuleGroup) => (
              <div key={group.moduleId}>
                <div className="flex items-center gap-2 mb-2 px-1">
                  <span className="text-[10px] text-slate-400 font-mono">◈</span>
                  <span className="text-xs font-bold text-slate-700">{group.moduleName}</span>
                  <span className="text-[10px] text-slate-400 capitalize">{group.role}</span>
                  <div className="flex-1 border-t border-slate-100" />
                  <span className="text-[10px] text-slate-400 tabular-nums">
                    {group.published.length + group.wip.length} spec{group.published.length + group.wip.length !== 1 ? 's' : ''}
                  </span>
                </div>

                <div className="space-y-1.5 ml-4">
                  {group.published.map((spec: TeamSpec) => (
                    <div key={spec.id} className="bg-white rounded-lg border border-slate-100 p-3 flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                          <span className="text-sm font-semibold text-slate-900 truncate">{spec.name}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-green-100 text-green-700 font-semibold flex-shrink-0">
                            ● Published
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-[10px] text-slate-400">
                          {spec.activeChangeCount > 0 && (
                            <span className="text-amber-600 font-semibold">{spec.activeChangeCount} change{spec.activeChangeCount !== 1 ? 's' : ''} in flight</span>
                          )}
                          {spec.mergedChangeCount > 0 && (
                            <span>{spec.mergedChangeCount} merged</span>
                          )}
                          {spec.activeChangeCount === 0 && spec.mergedChangeCount === 0 && (
                            <span>No change packages</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {spec.activeChangeCount > 0 && (
                          <Link href={`/specs/${spec.id}/changes`} className="text-xs font-semibold text-amber-600 hover:text-amber-800">
                            Changes →
                          </Link>
                        )}
                        <Link href={`/specs/${spec.id}/view`} className="text-xs font-semibold text-slate-500 hover:text-slate-700">
                          View →
                        </Link>
                      </div>
                    </div>
                  ))}

                  {group.wip.map((spec: TeamSpec) => {
                    const pct = phaseProgress(spec.phase);
                    return (
                      <div key={spec.id} className="bg-white rounded-lg border border-slate-100 p-3 flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <span className="text-sm font-semibold text-slate-900 truncate">{spec.name}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-semibold flex-shrink-0">
                              {PHASE_LABELS[spec.phase] ?? spec.phase}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <ProgressBar pct={pct} color="bg-amber-400" />
                            <span className="text-[10px] text-slate-400 flex-shrink-0 w-8 text-right tabular-nums">{pct}%</span>
                          </div>
                        </div>
                        <Link
                          href={continueHref(spec)}
                          className="flex-shrink-0 text-xs font-semibold text-amber-600 hover:text-amber-800"
                        >
                          Continue →
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Change pipeline + OKR health ─────────────────────────────────────── */}
      <div className="grid grid-cols-3 gap-6">

        {/* Change pipeline */}
        <div className="bg-white rounded-xl border border-slate-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Change pipeline</h2>
            {mergedCount > 0 && (
              <span className="text-[10px] text-slate-400">{mergedCount} merged</span>
            )}
          </div>
          {PIPELINE_STEPS.every(s => (changePipeline[s] ?? 0) === 0) ? (
            <div className="text-center py-4">
              <p className="text-xs text-slate-400 mb-2">No change packages yet.</p>
              {firstSpec && (
                <Link href={`/specs/${firstSpec.id}/changes`} className="text-xs text-amber-600 hover:underline">
                  Start one →
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {PIPELINE_STEPS.map(step => {
                const n = changePipeline[step] ?? 0;
                const barColor = n === 0 ? '' : step === 'sign_off' ? 'bg-blue-400' : step === 'in_keel' || step === 'building' ? 'bg-green-400' : 'bg-amber-400';
                return (
                  <div key={step} className="flex items-center gap-3">
                    <div className="w-16 text-xs text-slate-500 flex-shrink-0">{PIPELINE_LABELS[step]}</div>
                    <div className="flex-1 bg-slate-100 rounded-full h-2">
                      <div className={`h-2 rounded-full transition-all ${barColor}`} style={{ width: `${Math.round((n / pipelineMax) * 100)}%` }} />
                    </div>
                    <div className={`text-xs font-bold w-4 text-right flex-shrink-0 tabular-nums ${n === 0 ? 'text-slate-200' : 'text-slate-700'}`}>{n}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* OKR health */}
        <div className="col-span-2 bg-white rounded-xl border border-slate-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">OKR health</h2>
            <Link href="/okr-map" className="text-xs text-amber-600 hover:underline">Full map →</Link>
          </div>
          {krsToShow.length === 0 ? (
            <div className="text-center py-4">
              <p className="text-xs text-slate-400 mb-2">No key results set yet.</p>
              <Link href="/okr-map" className="text-xs text-amber-600 hover:underline">Add them →</Link>
            </div>
          ) : (
            <div className="space-y-3">
              {krsToShow.map((kr: KrHealthRow) => {
                const color = kr.healthPct >= 70 ? 'bg-green-400' : kr.healthPct >= 40 ? 'bg-amber-400' : 'bg-red-400';
                const labelColor = kr.healthPct >= 70 ? 'text-green-600' : kr.healthPct >= 40 ? 'text-amber-600' : 'text-red-600';
                const label = kr.healthPct >= 70 ? 'On track' : kr.healthPct >= 40 ? 'Lagging' : 'Off track';
                return (
                  <div key={kr.id}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[10px] text-slate-400 flex-shrink-0 font-medium">{kr.nodeName}</span>
                        <span className="text-[10px] text-slate-300">·</span>
                        <span className="text-xs text-slate-600 truncate">{kr.name}</span>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                        <span className={`text-[10px] font-semibold ${labelColor}`}>{label}</span>
                        <span className="text-xs font-bold text-slate-700 tabular-nums w-8 text-right">{kr.healthPct}%</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <ProgressBar pct={kr.healthPct} color={color} />
                      <span className="text-[10px] text-slate-400 flex-shrink-0 tabular-nums">
                        {kr.current} / {kr.target} {kr.unit}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
