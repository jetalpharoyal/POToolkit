'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import useSWR from 'swr';
import { fetcher } from '@/lib/api-client';
import TenantSwitcher from './TenantSwitcher';
import type { Route } from 'next';
import type { AuthSession } from '@crucible/types';

const PRIMARY_NAV: Array<{ label: string; href: Route; icon: string }> = [
  { label: 'Home', href: '/dashboard', icon: '⊞' },
  { label: 'My Specs', href: '/specs', icon: '◉' },
  { label: 'Initiatives', href: '/initiatives', icon: '▣' },
  { label: 'OKR Map', href: '/okr-map', icon: '◎' },
  { label: 'Products', href: '/products', icon: '◆' },
  { label: 'Teams', href: '/teams', icon: '◈' },
];

const EXPERT_NAV: Array<{ label: string; href: Route; icon: string }> = [
  { label: 'My Packs', href: '/my-packs', icon: '💬' },
];

const SETTINGS_NAV: Array<{ label: string; href: Route; icon: string }> = [
  { label: 'Expert Packs', href: '/sme-packs', icon: '💬' },
  { label: 'Workspace', href: '/settings', icon: '◧' },
  { label: 'Agent Studio', href: '/agents', icon: '⚙' },
  { label: 'API Access', href: '/mcp-preview', icon: '⬡' },
  { label: 'Context Library', href: '/context', icon: '📄' },
];

export default function Sidebar({ role }: { role: AuthSession['role'] }) {
  const pathname = usePathname();
  const isExpert = role === 'expert';

  // Real workspace + user for the footer chip (falls back to placeholders)
  const { data: settings } = useSWR<{
    workspace?: { name?: string };
    members?: Array<{ id: string; name: string }>;
    currentUserId?: string;
  }>('/api/settings', fetcher, { revalidateOnFocus: false, shouldRetryOnError: false });
  const me = settings?.members?.find(m => m.id === settings.currentUserId);
  const userName = me?.name ?? 'Dev Admin';
  const tenantName = settings?.workspace?.name ?? 'local-tenant-001';

  function navClass(href: string) {
    return `flex items-center gap-2.5 px-3 py-2 rounded-lg transition-colors ${
      pathname.startsWith(href)
        ? 'bg-amber-500/20 text-amber-400 font-semibold'
        : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
    }`;
  }

  const primaryItems = isExpert ? EXPERT_NAV : PRIMARY_NAV;

  return (
    <aside className="fixed top-0 left-0 w-56 h-screen flex flex-col overflow-y-auto" style={{ background: '#1e1b2e' }}>
      <div className="p-4 border-b border-white/10">
        <div className="text-xl font-bold text-white">◆ Crucible</div>
        <div className="text-xs text-slate-400 mt-0.5">{isExpert ? 'Expert Portal' : 'AI Spec Authoring'}</div>
      </div>
      <nav className="flex-1 p-3 space-y-0.5 text-sm">
        {primaryItems.map(item => (
          <Link key={item.href} href={item.href} className={navClass(item.href)}>
            <span className="w-4 text-center">{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>
      {!isExpert && (
        <div className="px-3 pb-3">
          <div className="text-xs font-semibold text-slate-600 uppercase tracking-wider px-3 py-2 mt-1">Settings</div>
          <div className="space-y-0.5 text-sm">
            {SETTINGS_NAV.map(item => (
              <Link key={item.href} href={item.href} className={navClass(item.href)}>
                <span className="w-4 text-center">{item.icon}</span>
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}
      <TenantSwitcher />
      <div className="p-3 border-t border-white/10 text-xs">
        <div className="font-medium text-white truncate">{userName}</div>
        <div className="text-slate-400 truncate">{tenantName}</div>
      </div>
    </aside>
  );
}
