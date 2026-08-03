'use client';
import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import useSWR from 'swr';
import { fetcher } from '@/lib/api-client';

type Dimension = { dimensionIndex: number; label: string; content: string };
type Question = {
  id: string;
  questionText: string;
  dimensionLabel: string | null;
  answeredAt: string | null;
  existingAnswer: string | null;
};
type Pack = {
  id: string;
  specName: string;
  assigneeName: string;
  effortEstimateMinutes: number;
  status: string;
};
type PackDetail = { pack: Pack; questions: Question[]; dimensions: Dimension[] };

export default function MyPackDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, isLoading } = useSWR<PackDetail>(`/api/my-packs/${id}`, fetcher);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const pack = data?.pack;
  const questions = data?.questions ?? [];
  const dimensions = data?.dimensions ?? [];

  // Seed textarea values from existing answers on load
  const getAnswer = (q: Question) => answers[q.id] ?? q.existingAnswer ?? '';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const toSubmit = questions
      .map(q => ({ questionId: q.id, answerText: getAnswer(q) }))
      .filter(a => a.answerText.trim().length > 0);

    if (toSubmit.length === 0) {
      setError('Please answer at least one question.');
      return;
    }

    setSubmitting(true);
    const res = await fetch(`/api/my-packs/${id}/answers`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ answers: toSubmit }),
    });
    setSubmitting(false);

    if (!res.ok) {
      const body = await res.json().catch(() => ({})) as { message?: string };
      setError(body.message ?? 'Failed to save answers.');
      return;
    }

    const result = await res.json() as { answeredCount: number; totalCount: number; status: string };
    if (result.status === 'complete') {
      setSaved(true);
    } else {
      router.refresh();
    }
  }

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        {[1, 2, 3].map(i => <div key={i} className="bg-white rounded-xl border p-5 h-28 animate-pulse" />)}
      </div>
    );
  }

  if (!pack) {
    return <div className="max-w-2xl mx-auto text-slate-400 text-sm">Pack not found.</div>;
  }

  if (saved) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-green-50 border border-green-200 rounded-xl p-10 text-center">
          <div className="text-3xl mb-3">✓</div>
          <h2 className="text-lg font-bold text-slate-900 mb-1">All done — thank you!</h2>
          <p className="text-sm text-slate-500">
            Your answers have been sent to the team. They will use your input to strengthen the product spec for <strong>{pack.specName}</strong>.
          </p>
        </div>
      </div>
    );
  }

  const unanswered = questions.filter(q => !q.answeredAt && !answers[q.id]?.trim());

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">{pack.specName}</h1>
        <p className="text-slate-500 text-sm mt-1">
          {pack.effortEstimateMinutes} min estimated · {unanswered.length} question{unanswered.length !== 1 ? 's' : ''} remaining
        </p>
      </div>

      {/* Read-only spec context */}
      {dimensions.length > 0 && (
        <details className="mb-6 bg-white rounded-xl border border-slate-100 overflow-hidden">
          <summary className="px-5 py-3 text-sm font-semibold text-slate-700 cursor-pointer select-none">
            Spec context (read-only)
          </summary>
          <div className="px-5 pb-4 space-y-3 text-xs text-slate-600 border-t border-slate-100 pt-3">
            {dimensions.filter(d => d.content.trim()).map(d => (
              <div key={d.dimensionIndex}>
                <div className="font-semibold text-slate-800 mb-0.5">{d.label}</div>
                <div className="leading-relaxed">{d.content.slice(0, 400)}</div>
              </div>
            ))}
          </div>
        </details>
      )}

      {/* Questions */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {questions.map((q, i) => (
          <div
            key={q.id}
            className={`bg-white rounded-xl border p-5 ${q.answeredAt ? 'border-green-200 bg-green-50/30' : 'border-slate-100'}`}
          >
            {q.dimensionLabel && (
              <div className="text-xs font-semibold text-amber-600 mb-1 uppercase tracking-wide">{q.dimensionLabel}</div>
            )}
            <p className="text-sm font-medium text-slate-900 mb-3 leading-relaxed">
              {i + 1}. {q.questionText}
            </p>
            {q.answeredAt ? (
              <div className="text-xs text-green-700 bg-green-50 rounded-lg px-3 py-2 border border-green-200">
                {getAnswer(q) || q.existingAnswer}
              </div>
            ) : (
              <textarea
                rows={3}
                value={getAnswer(q)}
                onChange={e => setAnswers(a => ({ ...a, [q.id]: e.target.value }))}
                placeholder="Share your expertise here…"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none resize-none"
              />
            )}
          </div>
        ))}

        {error && <p className="text-xs text-red-600">{error}</p>}

        {questions.some(q => !q.answeredAt) && (
          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl text-sm transition-colors"
          >
            {submitting ? 'Saving…' : 'Submit answers'}
          </button>
        )}
      </form>
    </div>
  );
}
