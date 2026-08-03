'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';

type Props = { productId: string };
type KrRow = { name: string; target: string; unit: string };
type AlignmentResult = { aligned: boolean; confidence: string; message: string };

const EMPTY_KR: KrRow = { name: '', target: '', unit: '' };

export default function AddDomainForm({ productId }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [name, setName] = useState('');
  const [objectiveText, setObjectiveText] = useState('');
  const [krs, setKrs] = useState<KrRow[]>([{ ...EMPTY_KR }]);
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [alignment, setAlignment] = useState<AlignmentResult | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') cancel(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open]);

  function updateKr(i: number, field: keyof KrRow, value: string) {
    setKrs(rows => rows.map((r, idx) => idx === i ? { ...r, [field]: value } : r));
    setAlignment(null);
  }

  function addKr() { if (krs.length < 5) setKrs(rows => [...rows, { ...EMPTY_KR }]); }
  function removeKr(i: number) { if (krs.length > 1) setKrs(rows => rows.filter((_, idx) => idx !== i)); }

  async function checkAlignment() {
    setError('');
    const validKrs = krs.filter(kr => kr.name.trim() && kr.unit.trim() && parseFloat(kr.target) > 0);
    if (!objectiveText.trim() || validKrs.length === 0) {
      setError('Fill in the objective and at least one complete metric first.');
      return;
    }
    setChecking(true);
    const res = await fetch(`/api/products/${productId}/check-alignment`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        domainName: name.trim() || undefined,
        domainObjective: objectiveText.trim(),
        domainKrs: validKrs.map(kr => ({ name: kr.name.trim(), target: parseFloat(kr.target), unit: kr.unit.trim() })),
      }),
    });
    setChecking(false);
    if (res.ok) setAlignment(await res.json() as AlignmentResult);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const validKrs = krs.filter(kr => kr.name.trim() && kr.unit.trim() && parseFloat(kr.target) > 0);
    if (objectiveText.trim().length < 10) { setError('Objective must be at least 10 characters.'); return; }
    if (validKrs.length === 0) { setError('At least one complete success metric is required.'); return; }

    const validUntil = new Date();
    validUntil.setFullYear(validUntil.getFullYear() + 1);

    setSubmitting(true);
    const res = await fetch('/api/strategy-objects', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: name.trim() || undefined,
        objectiveText: objectiveText.trim(),
        level: 'domain',
        parentNodeId: productId,
        metrics: validKrs.map(kr => ({ name: kr.name.trim(), target: parseFloat(kr.target), unit: kr.unit.trim() })),
        validUntil: validUntil.toISOString(),
      }),
    });
    setSubmitting(false);

    if (!res.ok) {
      const body = await res.json().catch(() => ({})) as { message?: string };
      setError(body.message ?? 'Failed to create domain.');
      return;
    }

    cancel();
    router.refresh();
  }

  function cancel() {
    setOpen(false);
    setName(''); setObjectiveText(''); setKrs([{ ...EMPTY_KR }]); setError(''); setAlignment(null);
  }

  const modal = open && mounted ? createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={cancel} />

      {/* Panel */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">New domain</h2>
          <button onClick={cancel} className="text-slate-400 hover:text-slate-600 text-xl leading-none">×</button>
        </div>

        {/* Scrollable body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Domain name <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                type="text" maxLength={100} value={name} autoFocus
                onChange={e => setName(e.target.value)}
                placeholder="e.g. SME Onboarding"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Objective <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3} maxLength={500} value={objectiveText}
                onChange={e => { setObjectiveText(e.target.value); setAlignment(null); }}
                placeholder="What does this domain aim to achieve?"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none resize-none"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-slate-700">
                  Key results <span className="text-red-500">*</span>
                </label>
                {krs.length < 5 && (
                  <button type="button" onClick={addKr} className="text-xs text-amber-600 hover:text-amber-700 font-semibold">
                    + Add metric
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {krs.map((kr, i) => (
                  <div key={i} className="flex gap-2 items-center">
                    <input
                      type="text" value={kr.name}
                      onChange={e => updateKr(i, 'name', e.target.value)}
                      placeholder="Metric name"
                      className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none"
                    />
                    <input
                      type="number" value={kr.target}
                      onChange={e => updateKr(i, 'target', e.target.value)}
                      placeholder="Target" min={0.01} step="any"
                      className="w-24 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none"
                    />
                    <input
                      type="text" value={kr.unit}
                      onChange={e => updateKr(i, 'unit', e.target.value)}
                      placeholder="Unit"
                      className="w-20 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none"
                    />
                    {krs.length > 1 && (
                      <button type="button" onClick={() => removeKr(i)} className="text-slate-300 hover:text-red-400 text-xl leading-none flex-shrink-0">
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Alignment check */}
            <div className="pt-1">
              <button
                type="button" onClick={checkAlignment} disabled={checking}
                className="text-xs text-slate-500 hover:text-amber-600 font-semibold disabled:opacity-50 transition-colors flex items-center gap-1.5"
              >
                <span>◆</span>
                <span>{checking ? 'Checking alignment…' : 'Check alignment with product objective'}</span>
              </button>
              {alignment && (
                <div className={`mt-2 flex items-start gap-2 text-xs rounded-lg px-3 py-2.5 border ${alignment.aligned ? 'bg-green-50 border-green-200 text-green-800' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
                  <span className="flex-shrink-0 font-bold">{alignment.aligned ? '✓' : '⚠'}</span>
                  <span className="flex-1 leading-relaxed">{alignment.message}</span>
                  <span className="flex-shrink-0 text-slate-400 ml-2">{alignment.confidence}</span>
                </div>
              )}
            </div>

            {error && <p className="text-xs text-red-600">{error}</p>}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button type="button" onClick={cancel} className="text-sm text-slate-500 hover:text-slate-700 font-medium px-4 py-2 rounded-lg hover:bg-slate-50 transition-colors">
              Cancel
            </button>
            <button
              type="submit" disabled={submitting}
              className="bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-semibold px-5 py-2 rounded-lg text-sm transition-colors"
            >
              {submitting ? 'Creating…' : 'Create domain'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  ) : null;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="text-xs font-semibold text-amber-600 hover:text-amber-700 border border-amber-200 hover:border-amber-400 bg-white px-3 py-1.5 rounded-lg transition-colors"
      >
        + Add domain
      </button>
      {modal}
    </>
  );
}
