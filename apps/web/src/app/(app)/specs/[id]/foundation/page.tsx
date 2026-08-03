'use client';
import { useState, useEffect, useRef, use, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { AnyDimensionLabel } from '@/lib/foundation-dimensions';
import { PLAYBOOK_DIM_INDICES } from '@/lib/phases';
import ChallengesPanel from '../_components/ChallengesPanel';
import { ContextPanel } from '../_components/ContextPanel';

const ALL_DIMENSIONS: Array<{ label: AnyDimensionLabel; pillar: string; placeholder: string }> = [
  { label: 'Outcome / Purpose',       pillar: 'DESIRABILITY',  placeholder: 'What result are you trying to achieve, for whom? Include a measurable target.' },
  { label: 'Friction / Problem',      pillar: 'DESIRABILITY',  placeholder: 'What is breaking or missing today? How painful is it — quantify if you can.' },
  { label: 'Why Now',                 pillar: 'DESIRABILITY',  placeholder: 'What specifically triggered this? Name the event, deadline, or signal.' },
  { label: 'Alternatives Considered', pillar: 'DESIRABILITY',  placeholder: 'What else did you consider? Why was each rejected?' },
  { label: 'Business Case',           pillar: 'VIABILITY',     placeholder: 'What is the quantified value (£, %, time)? Who is the named sponsor?' },
  { label: 'Rollout Scope',           pillar: 'VIABILITY',     placeholder: 'Who gets this first, with what criteria? What are the phases?' },
  { label: 'Solution Scope',          pillar: 'FEASIBILITY',   placeholder: 'What are we building? List at least 3 explicit non-goals.' },
  { label: 'Strategic Alignment',     pillar: 'STRATEGIC FIT', placeholder: 'Which strategy object and which KR does this directly advance?' },
  { label: 'Regulatory Obligations',  pillar: 'REGULATORY',    placeholder: 'Which regulations apply (cite instruments)? Are there enforcement deadlines or audit requirements?' },
];

const PILLAR_COLORS: Record<string, string> = {
  DESIRABILITY:    'bg-blue-700',
  VIABILITY:       'bg-green-700',
  FEASIBILITY:     'bg-amber-600',
  'STRATEGIC FIT': 'bg-slate-700',
  REGULATORY:      'bg-red-700',
};
const PILLAR_BORDER: Record<string, string> = {
  DESIRABILITY:    'border-blue-100',
  VIABILITY:       'border-green-100',
  FEASIBILITY:     'border-amber-100',
  'STRATEGIC FIT': 'border-slate-200',
  REGULATORY:      'border-red-100',
};
const PILLAR_BG: Record<string, string> = {
  DESIRABILITY:    'bg-blue-50/40',
  VIABILITY:       'bg-green-50/40',
  FEASIBILITY:     'bg-amber-50/40',
  'STRATEGIC FIT': 'bg-slate-50/40',
  REGULATORY:      'bg-red-50/40',
};

type DimResult   = { index: number; label: string; classification: 'Strong' | 'NeedsDepth' | 'Missing'; reason: string };
type ChatMessage = { role: 'user' | 'assistant'; content: string; suggestion?: string | null; readyToFinalize?: boolean };
type DimContext  = { index: number; label: string; content: string };

function wordCount(s: string) { return s.trim().split(/\s+/).filter(Boolean).length; }

// ── Chat panel ────────────────────────────────────────────────────────────────

function ChatPanel({
  specId, dimIndex, label, pillar, placeholder, currentContent, allDimensions,
  onApply, onClose,
}: {
  specId: string; dimIndex: number; label: string; pillar: string; placeholder: string;
  currentContent: string; allDimensions: DimContext[];
  onApply: (text: string) => void; onClose: () => void;
}) {
  const [history,  setHistory]  = useState<ChatMessage[]>([]);
  const [input,    setInput]    = useState('');
  const [sending,  setSending]  = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const filledContextCount = allDimensions.filter(d => d.content.trim() && d.label !== label).length;
  const lastMsg = history[history.length - 1];
  const showFinalizeButton = history.length >= 2 && !finalizing;
  const readyToFinalize = lastMsg?.readyToFinalize === true;

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [history]);

  async function sendMessage(msg: string, finalize = false) {
    if (!msg.trim() && !finalize) return;
    if (sending || finalizing) return;

    const display = finalize ? 'Finalize & apply structured output →' : msg;
    const userMsg: ChatMessage = { role: 'user', content: display };
    setHistory(h => [...h, userMsg]);
    if (finalize) setFinalizing(true); else setSending(true);
    setInput('');

    try {
      const res = await fetch(`/api/foundation-inputs/${specId}/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          dimensionIndex: dimIndex,
          dimensionLabel: label,
          dimensionPillar: pillar,
          dimensionPlaceholder: placeholder,
          currentContent,
          allDimensions,
          history: history.map(m => ({ role: m.role, content: m.content })),
          userMessage: msg || 'Finalize',
          finalize,
        }),
      });
      const data = await res.json() as { reply: string; suggestion: string | null; readyToFinalize: boolean };
      const assistantMsg: ChatMessage = {
        role: 'assistant',
        content: data.reply,
        suggestion: data.suggestion,
        readyToFinalize: data.readyToFinalize,
      };
      setHistory(h => [...h, assistantMsg]);
      // Auto-apply if finalized with a suggestion
      if (finalize && data.suggestion) {
        onApply(data.suggestion);
      }
    } catch {
      setHistory(h => [...h, { role: 'assistant', content: 'Something went wrong. Please try again.' }]);
    }
    setSending(false);
    setFinalizing(false);
  }

  function send() { void sendMessage(input.trim()); }

  function handleKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  }

  return (
    <div className="fixed inset-y-0 right-0 w-[440px] bg-white border-l border-slate-200 shadow-2xl flex flex-col z-50">
      {/* Panel header */}
      <div className="flex items-start justify-between p-4 border-b border-slate-100">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-xs font-bold text-white px-2 py-0.5 rounded-full ${PILLAR_COLORS[pillar]}`}>{pillar}</span>
            <span className="font-semibold text-slate-900 text-sm">{label}</span>
          </div>
          <div className="flex items-center gap-1.5 mt-1">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 flex-shrink-0" />
            <span className="text-xs text-slate-400">
              {filledContextCount} other dimension{filledContextCount !== 1 ? 's' : ''} loaded as context
            </span>
          </div>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors ml-2 mt-0.5 flex-shrink-0">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Current content preview */}
      {currentContent.trim() && (
        <div className="mx-4 mt-3 mb-1 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 leading-relaxed">
          <span className="font-semibold text-slate-400 block mb-1 uppercase tracking-wide text-[10px]">Current content</span>
          {currentContent}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {history.length === 0 && (
          <div className="text-center pt-6">
            <div className="text-slate-300 text-3xl mb-3">💬</div>
            <p className="text-sm text-slate-400 mb-1">Claude has the full context of all your dimensions. Ask anything to refine this section.</p>
            <p className="text-xs text-slate-400 mb-4">When you&apos;re happy, use <strong className="text-slate-500">Finalize &amp; apply</strong> to save a structured version directly to your foundation.</p>
            <div className="space-y-2">
              {[
                "What's missing from this section?",
                "How does this connect to other dimensions?",
                "Draft the structured version for me",
              ].map(s => (
                <button
                  key={s}
                  onClick={() => setInput(s)}
                  className="block w-full text-left text-xs text-slate-500 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {history.map((msg, i) => (
          <div key={i} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div
              className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-amber-500 text-white rounded-br-sm'
                  : 'bg-slate-100 text-slate-800 rounded-bl-sm'
              }`}
            >
              {msg.content}
            </div>

            {/* readyToFinalize nudge */}
            {msg.role === 'assistant' && msg.readyToFinalize && !msg.suggestion && (
              <div className="mt-1.5 text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-2.5 py-1.5 max-w-[90%]">
                Content looks ready. Use "Finalize &amp; apply" below to generate the structured output.
              </div>
            )}

            {/* Structured output block */}
            {msg.role === 'assistant' && msg.suggestion && (
              <div className="mt-2 w-full max-w-[90%] border border-green-200 bg-green-50 rounded-xl p-3">
                <div className="text-xs font-semibold text-green-700 mb-1.5 uppercase tracking-wide">Structured output</div>
                <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap mb-2.5">{msg.suggestion}</p>
                <button
                  onClick={() => onApply(msg.suggestion!)}
                  className="w-full text-xs font-semibold bg-green-600 hover:bg-green-700 text-white py-1.5 rounded-lg transition-colors"
                >
                  Apply to foundation
                </button>
              </div>
            )}
          </div>
        ))}

        {(sending || finalizing) && (
          <div className="flex items-start">
            <div className="bg-slate-100 rounded-2xl rounded-bl-sm px-3.5 py-2.5">
              <span className="flex gap-1 items-center">
                <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:0ms]"/>
                <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:150ms]"/>
                <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:300ms]"/>
                {finalizing && <span className="ml-1.5 text-xs text-slate-400">Finalizing…</span>}
              </span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Finalize button */}
      {showFinalizeButton && (
        <div className="px-3 pt-2">
          <button
            onClick={() => void sendMessage('', true)}
            disabled={finalizing || sending}
            className={`w-full text-xs font-semibold py-2 rounded-xl transition-colors ${
              readyToFinalize
                ? 'bg-green-600 hover:bg-green-700 text-white'
                : 'bg-amber-500 hover:bg-amber-600 text-white'
            }`}
          >
            {readyToFinalize ? '✓ Finalize & apply structured output →' : 'Finalize & apply →'}
          </button>
        </div>
      )}

      {/* Input */}
      <div className="p-3 border-t border-slate-100 mt-2">
        <div className="flex gap-2 items-end">
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Message Claude… (Enter to send, Shift+Enter for newline)"
            className="flex-1 text-sm border border-slate-200 rounded-xl px-3 py-2 focus:ring-2 focus:ring-amber-400 focus:outline-none resize-none"
            rows={2}
          />
          <button
            onClick={send}
            disabled={!input.trim() || sending || finalizing}
            className="flex-shrink-0 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white p-2.5 rounded-xl transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function FoundationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const [dimensions, setDimensions] = useState(ALL_DIMENSIONS);
  const [saved,     setSaved]     = useState<string[]>(ALL_DIMENSIONS.map(() => ''));
  const [draft,     setDraft]     = useState<string[]>(ALL_DIMENSIONS.map(() => ''));
  const [loading,   setLoading]   = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [saving,    setSaving]    = useState(false);
  const [analysing, setAnalysing] = useState(false);
  const [results,   setResults]   = useState<DimResult[] | null>(null);
  const [challengePlan, setChallengePlan] = useState('');
  const [error,     setError]     = useState('');
  const [chatDim,   setChatDim]   = useState<number | null>(null);
  const [specName,  setSpecName]  = useState('');
  const [ideaDesc,  setIdeaDesc]  = useState('');

  // Build corpus search query from everything filled in so far
  const contextQuery = useMemo(() => {
    const parts = [specName, ideaDesc, ...saved.filter(Boolean)].filter(Boolean);
    return parts.join(' ').slice(0, 400);
  }, [specName, ideaDesc, saved]);

  useEffect(() => {
    Promise.all([
      fetch(`/api/specs/${id}`).then(r => r.ok ? r.json() as Promise<{ playbook: string; name: string; ideaDescription?: string }> : null),
      fetch(`/api/foundation-inputs/${id}/dimensions`).then(r => r.ok ? r.json() : null),
    ]).then(([specData, dimData]: [{ playbook: string; name: string; ideaDescription?: string } | null, { dimensions: Array<{ dimensionIndex: number; content: string }> } | null]) => {
      if (specData?.name) setSpecName(specData.name);
      if (specData?.ideaDescription) setIdeaDesc(specData.ideaDescription);
      // Derive active dimensions from playbook
      let activeDims = ALL_DIMENSIONS;
      if (specData?.playbook) {
        const indices = PLAYBOOK_DIM_INDICES[specData.playbook] ?? [0, 1, 2, 3, 4, 5, 6, 7];
        const isRegulated = ['banking', 'insurance'].includes(specData.playbook);
        const allIndices = [...indices, ...(isRegulated ? [8] : [])];
        activeDims = allIndices.map(i => ALL_DIMENSIONS[i]!);
      }
      setDimensions(activeDims);

      const empty = activeDims.map(() => '');
      if (dimData?.dimensions?.length) {
        const next = [...empty];
        for (const d of dimData.dimensions) {
          if (d.dimensionIndex < next.length) next[d.dimensionIndex] = d.content ?? '';
        }
        setSaved(next);
        setDraft(next);
      } else {
        setSaved(empty);
        setDraft(empty);
      }
    }).finally(() => setLoading(false));
  }, [id]);

  function startEditing() { setDraft([...saved]); setIsEditing(true); setResults(null); setError(''); }
  function cancelEditing() { setDraft([...saved]); setIsEditing(false); setError(''); }

  async function saveAll() {
    setSaving(true);
    setError('');
    const saves = await Promise.all(dimensions.map((_, i) =>
      fetch(`/api/foundation-inputs/${id}/dimensions`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ dimensionIndex: i, content: draft[i] ?? '', confidencePct: 70 }),
      }).then(r => r.ok, () => false)
    ));
    if (saves.every(Boolean)) {
      setSaved([...draft]);
      setIsEditing(false);
    } else {
      setError('Failed to save some dimensions. Check your connection.');
    }
    setSaving(false);
  }

  async function analyse() {
    setError('');
    setAnalysing(true);
    const res = await fetch(`/api/foundation-inputs/${id}/analyse`, { method: 'POST' }).catch(() => null);
    if (res?.ok) {
      const data = await res.json();
      setResults(data.dimensions ?? []);
      setChallengePlan(data.challengePlan ?? '');
    } else {
      setError('Analysis is unavailable right now — please try again in a moment.');
    }
    setAnalysing(false);
  }

  function applyChat(text: string) {
    if (chatDim === null) return;
    const next = [...saved];
    next[chatDim] = text;
    setSaved(next);
    setDraft(next);
    setResults(null);
    setChatDim(null);
    void fetch(`/api/foundation-inputs/${id}/dimensions`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ dimensionIndex: chatDim, content: text, confidencePct: 70 }),
    });
  }

  const allDimContexts: DimContext[] = dimensions.map((dim, i) => ({
    index: i,
    label: dim.label,
    content: saved[i] ?? '',
  }));

  const filledCount = saved.filter(v => wordCount(v) > 0).length;
  const classColor      = (c: string) => c === 'Strong' ? 'border-green-300' : c === 'NeedsDepth' ? 'border-amber-300' : 'border-slate-200';
  const classLabel      = (c: string) => c === 'Strong' ? '✓ Strong' : c === 'NeedsDepth' ? '⚡ Needs depth' : '○ Missing';
  const classLabelColor = (c: string) => c === 'Strong' ? 'text-green-600' : c === 'NeedsDepth' ? 'text-amber-600' : 'text-slate-400';

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto animate-pulse">
        <div className="h-8 bg-slate-200 rounded w-56 mb-2" />
        <div className="h-4 bg-slate-100 rounded w-80 mb-8" />
        <div className="grid grid-cols-2 gap-4">
          {ALL_DIMENSIONS.map((_, i) => <div key={i} className="h-40 bg-slate-100 rounded-xl" />)}
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Backdrop when chat panel is open */}
      {chatDim !== null && (
        <div
          className="fixed inset-0 bg-black/20 z-40"
          onClick={() => setChatDim(null)}
        />
      )}

      {/* Chat slide-over panel */}
      {chatDim !== null && (
        <ChatPanel
          specId={id}
          dimIndex={chatDim}
          label={dimensions[chatDim]!.label}
          pillar={dimensions[chatDim]!.pillar}
          placeholder={dimensions[chatDim]!.placeholder}
          currentContent={saved[chatDim] ?? ''}
          allDimensions={allDimContexts}
          onApply={applyChat}
          onClose={() => setChatDim(null)}
        />
      )}

      <div className={`max-w-4xl mx-auto transition-all duration-300 ${chatDim !== null ? 'pr-[460px]' : ''}`}>
        {/* ── Header ── */}
        <div className="flex items-start justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Product Foundation</h1>
            <p className="text-slate-500 text-sm mt-1">
              {filledCount === 0
                ? `Fill in the ${dimensions.length} dimension${dimensions.length === 1 ? '' : 's'} below to ground your idea before the challenge session.`
                : `${filledCount} of ${dimensions.length} dimensions filled — the more specific, the sharper the challenges.`}
            </p>
          </div>
          <div className="flex items-center gap-2 mt-1">
            {isEditing ? (
              <>
                <button onClick={cancelEditing} className="px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
                  Cancel
                </button>
                <button onClick={saveAll} disabled={saving} className="px-4 py-2 text-sm font-semibold text-white bg-amber-500 hover:bg-amber-600 disabled:opacity-50 rounded-lg transition-colors">
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
              </>
            ) : (
              <button onClick={startEditing} className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                Edit
              </button>
            )}
          </div>
        </div>

        {error && <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700 mb-5">{error}</div>}

        {/* ── Context library hints ── */}
        <ContextPanel query={contextQuery} className="mb-5" />

        {/* ── Dimension cards ── */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          {dimensions.map((dim, i) => {
            const result  = results?.find(r => r.index === i);
            const isEmpty = !saved[i]?.trim();
            const wc      = wordCount(saved[i] ?? '');
            const isOpen  = chatDim === i;

            return (
              <div
                key={i}
                className={`rounded-xl border-2 flex flex-col transition-all ${
                  isOpen
                    ? 'border-amber-400 bg-amber-50/20 shadow-md'
                    : result
                      ? classColor(result.classification)
                      : `${PILLAR_BORDER[dim.pillar]} ${isEmpty ? 'bg-white' : PILLAR_BG[dim.pillar]}`
                }`}
              >
                {/* Card header */}
                <div className="flex items-center justify-between px-4 pt-4 pb-3 gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`shrink-0 text-[10px] font-bold text-white px-2 py-0.5 rounded-full ${PILLAR_COLORS[dim.pillar]}`}>{dim.pillar}</span>
                    <span className="font-semibold text-slate-800 text-sm">{dim.label}</span>
                  </div>
                  {result && (
                    <span className={`text-xs font-medium shrink-0 ${classLabelColor(result.classification)}`}>
                      {classLabel(result.classification)}
                    </span>
                  )}
                </div>

                <div className="border-t border-slate-100 mx-4" />

                {/* Content — flex-1 pushes footer to bottom */}
                <div className="px-4 py-3 flex-1">
                  {isEditing ? (
                    <textarea
                      value={draft[i] ?? ''}
                      onChange={e => { const v = [...draft]; v[i] = e.target.value; setDraft(v); }}
                      className="w-full text-sm border border-slate-200 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-400 focus:outline-none resize-none bg-white"
                      rows={5}
                      placeholder={dim.placeholder}
                    />
                  ) : isEmpty ? (
                    <p className="text-sm text-slate-400 italic">{dim.placeholder}</p>
                  ) : (
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{saved[i]}</p>
                  )}
                </div>

                {/* AI feedback */}
                {!isEditing && result && result.classification !== 'Strong' && (
                  <div className={`mx-4 mb-2 text-xs rounded-lg px-2.5 py-2 ${result.classification === 'NeedsDepth' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-500'}`}>
                    {result.reason}
                  </div>
                )}
                {!isEditing && result?.classification === 'Strong' && (
                  <div className="mx-4 mb-2 text-xs text-green-700 bg-green-100 rounded-lg px-2.5 py-2">{result.reason}</div>
                )}

                {/* Footer — always at bottom */}
                {!isEditing && (
                  <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
                    <span className="text-xs text-slate-400">{wc} {wc === 1 ? 'word' : 'words'}</span>
                    <button
                      onClick={() => setChatDim(isOpen ? null : i)}
                      className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors ${
                        isOpen
                          ? 'bg-amber-500 text-white'
                          : 'text-amber-600 bg-white hover:bg-amber-50 border border-amber-200'
                      }`}
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                      </svg>
                      {isOpen ? 'Chatting…' : 'Refine with AI'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* ── Analysis section — view mode only ── */}
        {!isEditing && (
          <>
            {results && (
              <div className="bg-white rounded-xl border border-slate-100 p-5 mb-4">
                <h3 className="font-bold text-slate-900 mb-1">Analysis complete</h3>
                <p className="text-sm text-slate-600 mb-4">{challengePlan}</p>
                <div className="grid grid-cols-2 gap-3 mb-4">
                  {results.filter(r => r.classification !== 'Strong').length > 0 && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                      <div className="text-xs font-bold text-amber-700 uppercase tracking-wide mb-1">Needs more depth</div>
                      <p className="text-[10px] text-amber-600 mb-1.5">Click any to refine with AI</p>
                      {results.filter(r => r.classification !== 'Strong').map(r => (
                        <button key={r.index} onClick={() => setChatDim(r.index)} className="block text-left text-xs text-amber-800 hover:text-amber-600 mt-1 underline underline-offset-2">
                          · {r.label}
                        </button>
                      ))}
                    </div>
                  )}
                  {results.filter(r => r.classification === 'Strong').length > 0 && (
                    <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                      <div className="text-xs font-bold text-green-700 uppercase tracking-wide mb-1">Looking strong</div>
                      <p className="text-[10px] text-green-600 mb-1.5">These dimensions are solid</p>
                      {results.filter(r => r.classification === 'Strong').map(r => (
                        <div key={r.index} className="text-xs text-green-800 mt-1">· {r.label}</div>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  onClick={async () => {
                    // Only advance if still in foundation_input — guard against double-clicks on back-navigation
                    const check = await fetch(`/api/specs/${id}`).then(r => r.ok ? r.json() : null) as { phase?: string } | null;
                    if (!check?.phase || check.phase === 'foundation_input') {
                      await fetch(`/api/specs/${id}/advance-phase`, { method: 'POST' });
                    }
                    router.push(`/specs/${id}/session`);
                  }}
                  className="w-full bg-amber-500 hover:bg-amber-600 text-white font-semibold py-3 rounded-xl transition-colors"
                >
                  Start the challenge session →
                </button>
              </div>
            )}

            {filledCount > 0 && (
              <button
                onClick={results ? () => { setResults(null); setChallengePlan(''); } : analyse}
                disabled={analysing}
                className="w-full bg-amber-500 hover:bg-amber-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-colors"
              >
                {analysing ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                    </svg>
                    Claude is assessing your input…
                  </span>
                ) : results ? '← Re-analyse' : 'Analyse my foundation & generate targeted challenges →'}
              </button>
            )}

            {filledCount > 0 && !results && (
              <div className="text-center text-xs text-slate-500 mt-1">
                Powered by{' '}
                <Link href="/agents/foundation-assessor" className="text-slate-400 hover:text-amber-400 underline underline-offset-2">
                  Foundation Assessor ⚙
                </Link>
              </div>
            )}

            {filledCount === 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 text-center">
                <p className="text-sm font-semibold text-slate-800 mb-1">Start by answering the {dimensions.length} question{dimensions.length === 1 ? '' : 's'} above</p>
                <p className="text-xs text-slate-500 mb-4 max-w-sm mx-auto">
                  Click <strong>Edit</strong> to type your answers, or open any dimension&apos;s <strong>Refine with AI</strong> panel to have Claude help you draft it. Fill at least 3 before running analysis.
                </p>
                <button onClick={startEditing} className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold rounded-xl transition-colors">
                  Edit dimensions →
                </button>
              </div>
            )}

            <ChallengesPanel specId={id} />
          </>
        )}
      </div>
    </>
  );
}
