export default function DashboardLoading() {
  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-pulse">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-48 bg-slate-200 rounded-lg" />
          <div className="h-4 w-20 bg-slate-100 rounded" />
        </div>
        <div className="h-9 w-24 bg-slate-200 rounded-lg" />
      </div>

      {/* Decision inbox placeholder */}
      <div className="h-16 bg-slate-100 rounded-xl" />

      {/* Stat tiles */}
      <div className="grid grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-white rounded-xl border border-slate-100 p-4">
            <div className="h-8 w-10 bg-slate-200 rounded mb-2" />
            <div className="h-3 w-24 bg-slate-100 rounded" />
          </div>
        ))}
      </div>

      {/* Specs section */}
      <div className="space-y-3">
        <div className="h-4 w-20 bg-slate-200 rounded" />
        {[...Array(3)].map((_, i) => (
          <div key={i} className="bg-white rounded-lg border border-slate-100 p-3 flex items-center gap-3">
            <div className="flex-1 space-y-2">
              <div className="h-4 w-56 bg-slate-200 rounded" />
              <div className="h-2 w-full bg-slate-100 rounded-full" />
            </div>
            <div className="h-4 w-16 bg-slate-100 rounded" />
          </div>
        ))}
      </div>

      {/* Bottom panels */}
      <div className="grid grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border border-slate-100 p-5 h-48" />
        <div className="col-span-2 bg-white rounded-xl border border-slate-100 p-5 h-48" />
      </div>
    </div>
  );
}
