import Link from 'next/link';
import type { Route } from 'next';
import { notFound } from 'next/navigation';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getProductDetail } from '@/lib/data/buildProductView';
import { PHASE_LABELS } from '@/lib/phases';
import AddDomainForm from './AddDomainForm';
import DomainCard from './DomainCard';
import SpecPipelinePanel from './SpecPipelinePanel';

function healthColor(pct: number): string {
  if (pct >= 70) return 'bg-green-100 text-green-700';
  if (pct >= 40) return 'bg-amber-100 text-amber-700';
  return 'bg-red-100 text-red-700';
}

function krBarColor(pct: number): string {
  if (pct >= 70) return 'bg-green-400';
  if (pct >= 40) return 'bg-amber-400';
  return 'bg-red-400';
}


export default async function ProductHubPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAuth();
  const { id } = await params;
  const data = await getProductDetail(session.tenantId, id);
  if (!data) notFound();

  const { product, domains, summary } = data;
  const firstGapDomain = domains.find(d => d.coverageGap);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <Link href="/products" className="text-xs text-slate-400 hover:text-slate-600 mb-1 inline-block">
            ← Products
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">{product.name}</h1>
          {product.objectiveText && (
            <p className="text-sm text-slate-500 mt-1 max-w-2xl">{product.objectiveText}</p>
          )}
        </div>
        <div className="flex items-center gap-3 flex-shrink-0 mt-5">
          <span className={`text-sm px-3 py-1 rounded-full font-bold ${healthColor(product.healthPct)}`}>
            {product.healthPct}% health
          </span>
          <Link
            href={`/specs/new${firstGapDomain ? `?domainId=${firstGapDomain.id}` : ''}` as Route}
            className="bg-amber-500 hover:bg-amber-600 text-white font-semibold text-sm px-4 py-2 rounded-lg transition-colors"
          >
            + New spec
          </Link>
        </div>
      </div>

      {/* OKR Panel */}
      {product.keyResults.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900">Product OKRs</h2>
            <Link href="/okr-map" className="text-xs text-amber-600 hover:underline">
              Edit in OKR Map →
            </Link>
          </div>
          <div className="space-y-3">
            {product.keyResults.map(kr => (
              <div key={kr.id}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-700 font-medium">{kr.name}</span>
                  <span className="text-slate-500">
                    {kr.current} / {kr.target} {kr.unit}
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${krBarColor(kr.healthPct)}`}
                    style={{ width: `${kr.healthPct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Domain Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-900">
            Domains{' '}
            <span className="text-slate-400 font-normal">({domains.length})</span>
          </h2>
          <AddDomainForm productId={product.id} />
        </div>
        {domains.length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-400 text-sm">
            No domains yet — add one above.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {domains.map(domain => (
              <DomainCard
                key={domain.id}
                domain={domain}
                productId={product.id}
                productObjective={product.objectiveText}
              />
            ))}
          </div>
        )}
      </div>

      {/* Spec Pipeline Strip */}
      {summary.totalSpecs > 0 && (
        <SpecPipelinePanel
          totalSpecs={summary.totalSpecs}
          byPhase={summary.byPhase}
          openAssumptions={summary.openAssumptions}
          coverageGaps={summary.coverageGaps}
          allSpecs={data.allSpecs}
        />
      )}
    </div>
  );
}
