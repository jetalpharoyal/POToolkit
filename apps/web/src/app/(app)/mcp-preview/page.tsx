import { cookies } from 'next/headers';
import Link from 'next/link';

type PublishedSpec = {
  id: string;
  name: string;
  publishedAt: string;
  versionNumber: number;
  layerKeys: string[];
};

type McpData = {
  publishedSpecs: PublishedSpec[];
  engineUrl: string;
  hasApiKey: boolean;
};

const MCP_TOOLS = [
  { method: 'GET', path: '/spec/{id}', description: 'Full published spec — all 5 layers (L1–L5) in a single response.' },
  { method: 'GET', path: '/spec/{id}/layer/{layer}', description: 'Single layer. layer = L1 | L2 | L3 | L4 | L5.' },
  { method: 'GET', path: '/spec/{id}/assumptions', description: 'Open assumptions with expiry. EH-007: expired assumptions halt agent execution.' },
];

const LAYER_COLORS: Record<string, string> = {
  L1: 'bg-blue-100 text-blue-700',
  L2: 'bg-purple-100 text-purple-700',
  L3: 'bg-amber-100 text-amber-700',
  L4: 'bg-orange-100 text-orange-700',
  L5: 'bg-green-100 text-green-700',
};

function formatDate(iso: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

async function getMcpData(): Promise<McpData> {
  const base = process.env['NEXT_PUBLIC_APP_URL'] ?? 'http://localhost:3000';
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.getAll().map(c => `${c.name}=${c.value}`).join('; ');
  const res = await fetch(`${base}/api/mcp-preview`, { cache: 'no-store', headers: { Cookie: cookieHeader } });
  if (!res.ok) return { publishedSpecs: [], engineUrl: 'http://localhost:3001', hasApiKey: false };
  return res.json() as Promise<McpData>;
}

export default async function McpPreviewPage() {
  const { publishedSpecs, engineUrl, hasApiKey } = await getMcpData();

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900 mb-1">API Access</h1>
        <p className="text-slate-500 text-sm">Published specs accessible to AI agents via the engine&apos;s MCP server.</p>
      </div>

      {/* Engine status */}
      <div className="flex items-center gap-4 mb-6">
        <div className="flex items-center gap-2 bg-white border border-slate-100 rounded-lg px-3 py-2">
          <span className="w-2 h-2 rounded-full bg-green-400" />
          <span className="text-xs font-mono text-slate-700">{engineUrl}</span>
        </div>
        <div className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${hasApiKey ? 'bg-green-50 border border-green-200 text-green-700' : 'bg-amber-50 border border-amber-200 text-amber-700'}`}>
          <span className={`w-2 h-2 rounded-full ${hasApiKey ? 'bg-green-500' : 'bg-amber-400'}`} />
          {hasApiKey ? 'API key configured' : 'No API key — agents cannot authenticate'}
        </div>
      </div>

      {/* MCP tool reference */}
      <div className="mb-8">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Available tools</h2>
        <div className="space-y-2">
          {MCP_TOOLS.map(tool => (
            <div key={tool.path} className="bg-white rounded-xl border border-slate-100 p-4 flex items-start gap-3">
              <span className="flex-shrink-0 text-xs font-bold bg-blue-100 text-blue-700 px-2 py-1 rounded font-mono mt-0.5">
                {tool.method}
              </span>
              <div>
                <div className="text-sm font-mono font-semibold text-slate-900 mb-0.5">{tool.path}</div>
                <div className="text-xs text-slate-500">{tool.description}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 bg-slate-50 rounded-lg border border-slate-200 p-3 text-xs text-slate-600">
          Authenticate with <code className="bg-slate-200 px-1 rounded font-mono">Authorization: Bearer &lt;your-api-key&gt;</code>.
          Keys are stored as SHA-256 hashes — contact your admin to provision one.
        </div>
      </div>

      {/* Published specs */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Published specs</h2>
          <span className="text-xs text-slate-400">{publishedSpecs.length} available</span>
        </div>

        {publishedSpecs.length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center">
            <p className="text-slate-500 text-sm mb-3">No specs published yet.</p>
            <p className="text-slate-400 text-xs mb-4">Complete the full lifecycle to publish one.</p>
            <Link href="/specs" className="text-amber-600 hover:underline text-sm font-semibold">
              Go to Specs →
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-4 py-3">Spec</th>
                  <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-4 py-3">Published</th>
                  <th className="text-left text-xs font-bold text-slate-500 uppercase tracking-wider px-4 py-3">Layers</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {publishedSpecs.map(spec => (
                  <tr key={spec.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{spec.name}</div>
                      <div className="text-xs text-slate-400 font-mono mt-0.5">{spec.id.substring(0, 8)}…</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {formatDate(spec.publishedAt)}
                      <div className="text-slate-400">v{spec.versionNumber}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1 flex-wrap">
                        {['L1', 'L2', 'L3', 'L4', 'L5'].map(l => (
                          <span
                            key={l}
                            className={`text-xs px-1.5 py-0.5 rounded font-bold ${spec.layerKeys.includes(l) ? (LAYER_COLORS[l] ?? 'bg-slate-100 text-slate-600') : 'bg-slate-50 text-slate-300'}`}
                          >
                            {l}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/specs/${spec.id}/view`} className="text-xs font-semibold text-amber-600 hover:text-amber-800 whitespace-nowrap">
                        View spec →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
