'use client';
import { useState, useCallback } from 'react';
import useSWR from 'swr';
import Link from 'next/link';

import { fetcher } from '@/lib/api-client';

type SpecSummary = {
  id: string;
  name: string;
  phase: string;
  status: string;
};

type KeyResult = {
  id: string;
  name: string;
  target: number;
  current: number;
  unit: string;
  contributionWeightPct: number;
  healthPct: number;
};

type PortfolioNode = {
  id: string;
  name: string;
  objectiveText: string;
  level: string;
  parentNodeId: string | null;
  healthPct: number;
  coverageGap: boolean;
  isCurrentUserDomain: boolean;
  hasActiveSpec: boolean;
  activeSpecCount: number;
  keyResults: KeyResult[];
  activeSpecs: SpecSummary[];
  children: PortfolioNode[];
};

type PortfolioData = {
  tree: PortfolioNode[];
  summary: { totalNodes?: number; coverageGaps?: number; avgHealthPct?: number };
};

type FilterMode = 'all' | 'active' | 'offtrack';

const LEVEL_ICONS: Record<string, string> = {
  enterprise: '🌐',
  portfolio: '📦',
  product: '📱',
  domain: '🔧',
};

const PHASE_LABELS: Record<string, string> = {
  foundation_input: 'Foundation ⏳',
  framing: 'Framing ⏳',
  journey: 'Journey ⏳',
  process: 'Process ⏳',
  data: 'Data Model ⏳',
  edge_cases: 'Edge Cases ⏳',
  nfr: 'NFR ⏳',
  regulatory: 'Regulatory ⏳',
  red_team: 'Red Team ⏳',
  synthesis: 'Synthesis ⏳',
  published: 'Published ✅',
};

function healthPill(pct: number): { bg: string; text: string; dot: string } {
  if (pct >= 70) return { bg: 'bg-green-100', text: 'text-green-800', dot: '●' };
  if (pct >= 40) return { bg: 'bg-amber-100', text: 'text-amber-800', dot: '●' };
  return { bg: 'bg-red-100', text: 'text-red-800', dot: '●' };
}

function healthBarColor(pct: number): string {
  if (pct >= 70) return 'bg-green-500';
  if (pct >= 40) return 'bg-amber-400';
  return 'bg-red-400';
}

function nodeMatchesFilter(node: PortfolioNode, filter: FilterMode): boolean {
  if (filter === 'all') return true;
  if (filter === 'active') return node.hasActiveSpec || node.children.some(c => nodeMatchesFilter(c, filter));
  if (filter === 'offtrack') return (node.healthPct < 50 && node.healthPct > 0) || node.coverageGap || node.children.some(c => nodeMatchesFilter(c, filter));
  return true;
}

type DetailNode = PortfolioNode | null;

function DetailPanel({ node, onClose }: { node: PortfolioNode; onClose: () => void }) {
  const pill = healthPill(node.healthPct);
  return (
    <div className="w-96 flex-shrink-0 bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden sticky top-0">
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-gray-50">
        <div>
          <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
            {LEVEL_ICONS[node.level]} {node.level}
          </div>
          <div className="text-base font-bold text-gray-900">{node.name}</div>
        </div>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl font-light leading-none">✕</button>
      </div>
      <div className="p-5 overflow-y-auto" style={{ maxHeight: '80vh' }}>
        {/* Health */}
        <div className="flex items-center gap-2 mb-4">
          <span className={`px-2.5 py-1 rounded-full text-sm font-bold ${pill.bg} ${pill.text}`}>
            {node.healthPct}% {pill.dot}
          </span>
          {node.coverageGap && (
            <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-semibold rounded-full">
              ⚠ Coverage gap
            </span>
          )}
          {node.isCurrentUserDomain && (
            <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-xs font-bold rounded-full">
              📍 You
            </span>
          )}
        </div>

        {/* Objective */}
        <div className="mb-4">
          <div className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">Objective</div>
          <p className="text-sm text-gray-800">{node.objectiveText}</p>
        </div>

        {/* Key Results */}
        {node.keyResults.length > 0 && (
          <div className="mb-4">
            <div className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Key Results</div>
            <div className="space-y-3">
              {node.keyResults.map((kr) => {
                const kpill = healthPill(kr.healthPct);
                return (
                  <div key={kr.id} className="bg-gray-50 rounded-lg p-3">
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <span className="text-xs text-gray-700 leading-snug">{kr.name}</span>
                      <span className={`text-xs font-bold whitespace-nowrap ${kpill.text}`}>{kr.healthPct}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-1.5 mb-1.5">
                      <div className={`h-1.5 rounded-full ${healthBarColor(kr.healthPct)}`} style={{ width: `${kr.healthPct}%` }} />
                    </div>
                    <div className="flex justify-between text-xs text-gray-400">
                      <span>Current: {kr.current} {kr.unit}</span>
                      <span>Target: {kr.target} {kr.unit}</span>
                    </div>
                    {kr.contributionWeightPct > 0 && (
                      <div className="mt-1 text-xs text-gray-400">↑ {kr.contributionWeightPct}% weight to parent</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Specs */}
        {node.level === 'domain' && (
          <div className="mb-4">
            <div className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Active Specs</div>
            {node.activeSpecs.length === 0 ? (
              <div className="text-xs text-red-500 italic bg-red-50 rounded-lg p-3">
                No active specs — gap in coverage.{' '}
                <Link href="/specs/new" className="underline font-medium">Start one →</Link>
              </div>
            ) : (
              <div className="space-y-2">
                {node.activeSpecs.map((spec) => (
                  <div key={spec.id} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2">
                    <span className="text-xs text-gray-800 font-medium truncate mr-2">{spec.name}</span>
                    <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full whitespace-nowrap font-medium">
                      {PHASE_LABELS[spec.phase] ?? spec.phase}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

type TreeNodeProps = {
  node: PortfolioNode;
  depth: number;
  filter: FilterMode;
  showContributions: boolean;
  expandedIds: Set<string>;
  onToggle: (id: string) => void;
  onSelect: (node: PortfolioNode) => void;
  selectedId: string | null;
};

function TreeNode({ node, depth, filter, showContributions, expandedIds, onToggle, onSelect, selectedId }: TreeNodeProps) {
  if (!nodeMatchesFilter(node, filter)) return null;

  const isExpanded = expandedIds.has(node.id);
  const isSelected = selectedId === node.id;
  const pill = healthPill(node.healthPct);
  const isAtRisk = node.healthPct < 40 && node.healthPct > 0;
  const visibleChildren = node.children.filter(c => nodeMatchesFilter(c, filter));

  const indent = depth > 0 ? 'ml-6 border-l border-gray-200 pl-2' : '';

  return (
    <div className={indent}>
      <div
        className={`mt-1 portfolio-node`}
        data-node-id={node.id}
        data-level={depth + 1}
      >
        {/* Row */}
        <div
          className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
            node.isCurrentUserDomain
              ? 'border-l-4 border-amber-400 bg-amber-50'
              : isSelected
              ? 'bg-blue-50 border border-blue-200'
              : isAtRisk
              ? 'hover:bg-red-50 border border-transparent'
              : 'hover:bg-gray-50 border border-transparent'
          }`}
          onClick={() => { onSelect(node); onToggle(node.id); }}
        >
          {/* Chevron */}
          {visibleChildren.length > 0 ? (
            <span
              className={`text-gray-400 text-xs w-4 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}
            >
              ▶
            </span>
          ) : (
            <span className="w-4" />
          )}

          <span className="text-base flex-shrink-0">{LEVEL_ICONS[node.level] ?? '📌'}</span>

          {/* Name */}
          <span className={`flex-1 min-w-0 font-medium text-sm truncate ${isAtRisk ? 'text-red-800' : 'text-gray-800'}`}>
            {node.name}
            {isAtRisk && (
              <span className="ml-1.5 text-xs bg-red-100 text-red-700 px-1.5 py-0.5 rounded font-semibold">AT RISK</span>
            )}
          </span>

          {/* You badge */}
          {node.isCurrentUserDomain && (
            <span className="bg-amber-200 text-amber-900 text-xs font-bold px-1.5 py-0.5 rounded whitespace-nowrap">📍 You</span>
          )}

          {/* Health pill */}
          {node.healthPct > 0 ? (
            <span className={`${pill.bg} ${pill.text} text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap`}>
              {node.healthPct}% {pill.dot}
            </span>
          ) : (
            <span className="bg-gray-100 text-gray-500 text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap">No OKR</span>
          )}

          {/* Spec count or coverage gap */}
          {node.level === 'domain' && (
            node.coverageGap ? (
              <span className="bg-red-100 text-red-700 text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap">
                No specs ⚠
              </span>
            ) : node.activeSpecCount > 0 ? (
              <span className="bg-blue-100 text-blue-700 text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap">
                {node.activeSpecCount} spec{node.activeSpecCount !== 1 ? 's' : ''}
              </span>
            ) : null
          )}
        </div>

        {/* Contribution row */}
        {showContributions && node.keyResults.some(kr => kr.contributionWeightPct > 0) && (
          <div className="ml-8 text-xs text-gray-400 mt-0.5 mb-1">
            {node.keyResults
              .filter(kr => kr.contributionWeightPct > 0)
              .map(kr => `↑ ${kr.contributionWeightPct}% → ${kr.name}`)
              .join(' · ')
            }
          </div>
        )}

        {/* Specs under domain (when expanded) */}
        {isExpanded && node.level === 'domain' && node.activeSpecs.length > 0 && (
          <div className="ml-6 border-l border-amber-200 pl-2">
            {node.activeSpecs.map(spec => (
              <div key={spec.id} className="mt-1 flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-gray-50 cursor-pointer border border-transparent">
                <span className="w-4" />
                <span className="text-sm">📄</span>
                <span className="text-sm text-gray-800 flex-1 min-w-0 truncate">{spec.name}</span>
                <span className="bg-blue-100 text-blue-700 text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap">
                  {PHASE_LABELS[spec.phase] ?? spec.phase}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Coverage gap message */}
        {isExpanded && node.level === 'domain' && node.activeSpecs.length === 0 && (
          <div className="ml-6 border-l border-red-200 pl-2">
            <div className="px-3 py-2 text-xs text-red-500 italic">
              No active specs — gap in coverage.{' '}
              <Link href="/specs/new" className="underline font-medium">Start one →</Link>
            </div>
          </div>
        )}

        {/* Children */}
        {isExpanded && visibleChildren.length > 0 && (
          <div>
            {visibleChildren.map(child => (
              <TreeNode
                key={child.id}
                node={child}
                depth={depth + 1}
                filter={filter}
                showContributions={showContributions}
                expandedIds={expandedIds}
                onToggle={onToggle}
                onSelect={onSelect}
                selectedId={selectedId}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function collectAllIds(nodes: PortfolioNode[]): string[] {
  return nodes.flatMap(n => [n.id, ...collectAllIds(n.children)]);
}

export default function PortfolioMapPage() {
  const { data, isLoading } = useSWR<PortfolioData>('/api/portfolio-map', fetcher);
  const [filter, setFilter] = useState<FilterMode>('all');
  const [showContributions, setShowContributions] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [selectedNode, setSelectedNode] = useState<DetailNode>(null);

  const tree = data?.tree ?? [];
  const summary = data?.summary ?? {};

  const toggleNode = useCallback((id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const expandAll = useCallback(() => {
    setExpandedIds(new Set(collectAllIds(tree)));
  }, [tree]);

  const collapseAll = useCallback(() => {
    setExpandedIds(new Set());
  }, []);

  // Find "You Are Here" domains for banner
  const youAreHereDomains: string[] = [];
  const findYouAreHere = (nodes: PortfolioNode[]) => {
    for (const n of nodes) {
      if (n.isCurrentUserDomain) youAreHereDomains.push(n.name);
      findYouAreHere(n.children);
    }
  };
  findYouAreHere(tree);

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto">
        <div className="animate-pulse space-y-3">
          <div className="h-8 bg-slate-200 rounded w-48" />
          <div className="h-4 bg-slate-100 rounded w-64" />
          <div className="h-48 bg-slate-100 rounded-xl mt-6" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Portfolio Map</h1>
        <p className="text-sm text-gray-500 mt-1">
          Cascading OKR view · {summary.totalNodes ?? 0} nodes · {summary.coverageGaps ?? 0} coverage gaps · avg health {summary.avgHealthPct ?? 0}%
        </p>
      </div>

      {/* OKR cascade explanation */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-4 text-xs text-blue-800">
        <strong>How OKR cascade works:</strong> Each node&apos;s health is the average of its key results&apos; progress. A domain going off-track pulls down every level above it. Spec coverage matters — an off-track domain with no spec in flight has no mechanism to improve.
      </div>

      {/* You Are Here banner */}
      {youAreHereDomains.length > 0 && (
        <div className="mb-4 bg-amber-50 border border-amber-300 rounded-lg px-4 py-3 flex items-center gap-2 text-sm">
          <span className="text-amber-700 font-medium">
            📍 You have active specs in: {youAreHereDomains.join(', ')}
          </span>
        </div>
      )}

      {/* Filter / Action Bar */}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <button
          onClick={expandAll}
          className="px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-md hover:bg-gray-50 font-medium"
        >
          Expand All
        </button>
        <button
          onClick={collapseAll}
          className="px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-md hover:bg-gray-50 font-medium"
        >
          Collapse All
        </button>
        <button
          onClick={() => setShowContributions(v => !v)}
          className={`px-3 py-1.5 text-sm rounded-md font-medium border ${showContributions ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700' : 'bg-white border-gray-300 hover:bg-gray-50'}`}
        >
          Show Contributions {showContributions ? '✓' : ''}
        </button>
        <div className="flex items-center gap-1 ml-2">
          <span className="text-sm text-gray-500 mr-1">Filter:</span>
          {(['all', 'active', 'offtrack'] as FilterMode[]).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 text-sm rounded-md font-medium ${filter === f ? 'bg-blue-600 text-white' : 'bg-white border border-gray-300 hover:bg-gray-50'}`}
            >
              {f === 'all' ? 'All' : f === 'active' ? 'Active Specs Only' : 'Off-track Only'}
            </button>
          ))}
        </div>
      </div>

      <div className="text-xs text-slate-400 mb-4 italic">
        Click any node to see its full OKR detail. Red nodes are off-track. Nodes with &quot;No specs ⚠&quot; have an OKR but no spec in flight to improve it.
      </div>

      {tree.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-100 p-12 text-center">
          <div className="text-slate-400 mb-4">No portfolio hierarchy yet.</div>
          <Link href="/strategy" className="bg-amber-500 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-amber-600">
            Create strategy objects →
          </Link>
        </div>
      ) : (
        /* Main layout: tree + detail panel */
        <div className="flex gap-6 items-start">
          <div className="flex-1 min-w-0">
            {tree.map(node => (
              <TreeNode
                key={node.id}
                node={node}
                depth={0}
                filter={filter}
                showContributions={showContributions}
                expandedIds={expandedIds}
                onToggle={toggleNode}
                onSelect={setSelectedNode}
                selectedId={selectedNode?.id ?? null}
              />
            ))}
          </div>
          {selectedNode && (
            <DetailPanel node={selectedNode} onClose={() => setSelectedNode(null)} />
          )}
        </div>
      )}
    </div>
  );
}
