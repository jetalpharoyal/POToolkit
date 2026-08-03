import Link from 'next/link';
import { requireAuth } from '@/lib/auth/requireAuth';
import { getProductSummaries } from '@/lib/data/buildProductView';

function healthColor(pct: number): string {
  if (pct >= 70) return 'bg-green-100 text-green-700';
  if (pct >= 40) return 'bg-amber-100 text-amber-700';
  return 'bg-red-100 text-red-700';
}

export default async function ProductsPage() {
  const session = await requireAuth();
  const products = await getProductSummaries(session.tenantId);

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Products</h1>
        <p className="text-slate-500 text-sm mt-1">Your active products and their coverage health.</p>
      </div>

      {products.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center">
          <p className="text-slate-400 text-sm mb-3">No products defined yet.</p>
          <Link href="/okr-map" className="text-amber-600 text-sm font-semibold hover:underline">
            Set up your portfolio structure →
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {products.map(product => (
            <Link
              key={product.id}
              href={`/products/${product.id}`}
              className="group block bg-white rounded-xl border border-slate-100 p-5 hover:border-amber-200 hover:shadow-sm transition-all"
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate group-hover:text-amber-700 transition-colors">
                    {product.name}
                  </div>
                  {product.objectiveText && (
                    <div className="text-xs text-slate-400 mt-0.5 line-clamp-2 leading-relaxed">
                      {product.objectiveText}
                    </div>
                  )}
                </div>
                <span className={`flex-shrink-0 text-xs px-2 py-0.5 rounded-full font-semibold ${healthColor(product.healthPct)}`}>
                  {product.healthPct}%
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <span>{product.domainCount} domain{product.domainCount !== 1 ? 's' : ''}</span>
                <span>·</span>
                <span>{product.activeSpecCount} active spec{product.activeSpecCount !== 1 ? 's' : ''}</span>
                {product.coverageGaps > 0 && (
                  <>
                    <span>·</span>
                    <span className="text-red-600 font-semibold">
                      {product.coverageGaps} gap{product.coverageGaps !== 1 ? 's' : ''}
                    </span>
                  </>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
