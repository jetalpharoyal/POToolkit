'use client';

/**
 * TenantSwitcher — dev-only product switcher for local multi-tenant work.
 * Renders only when the dev tenant API responds (it 404s in production or
 * without CRUCIBLE_DEV_SESSION, in which case this component stays hidden).
 * Switching sets the crucible_dev_tenant cookie and reloads so every
 * SWR cache refetches under the new tenant.
 */
import { useState } from 'react';
import useSWR from 'swr';
import { fetcher } from '@/lib/api-client';

type TenantRow = { id: string; name: string; activePlaybook: string; status: string; createdAt: string };
type TenantsResponse = { tenants: TenantRow[]; currentTenantId: string | null };

const PLAYBOOKS = [
  { value: 'generic_saas', label: 'Generic SaaS' },
  { value: 'insurance', label: 'Insurance' },
  { value: 'banking', label: 'Banking' },
] as const;

export default function TenantSwitcher() {
  const { data, error, isLoading } = useSWR<TenantsResponse>(
    '/api/dev/tenants', fetcher, { revalidateOnFocus: false, shouldRetryOnError: false },
  );
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [playbook, setPlaybook] = useState<string>('generic_saas');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  // Hidden in production / without the dev bypass (API 404s) and while loading.
  if (error || isLoading || !data) return null;

  async function switchTenant(tenantId: string) {
    if (tenantId === data!.currentTenantId) return;
    setBusy(true);
    await fetch('/api/dev/tenants/switch', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ tenantId }),
    }).catch(() => null);
    window.location.href = '/dashboard';
  }

  async function createTenant() {
    if (name.trim().length < 3) { setFormError('Name needs at least 3 characters.'); return; }
    setBusy(true);
    setFormError('');
    const res = await fetch('/api/dev/tenants', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: name.trim(), playbook }),
    }).catch(() => null);
    if (!res?.ok) {
      setBusy(false);
      setFormError('Could not create the product — try again.');
      return;
    }
    window.location.href = '/dashboard';
  }

  return (
    <div className="px-3 pb-2 border-t border-white/10 pt-2">
      <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider px-1 mb-1">Product (dev)</div>
      <select
        value={data.currentTenantId ?? ''}
        disabled={busy}
        onChange={e => void switchTenant(e.target.value)}
        className="w-full bg-white/5 text-slate-200 text-xs rounded-lg px-2 py-1.5 border border-white/10 focus:outline-none focus:border-amber-400 disabled:opacity-50"
      >
        {data.tenants.map(t => (
          <option key={t.id} value={t.id} className="text-slate-900">{t.name}</option>
        ))}
      </select>

      {creating ? (
        <div className="mt-2 space-y-1.5">
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="New product name"
            className="w-full bg-white/5 text-slate-200 text-xs rounded-lg px-2 py-1.5 border border-white/10 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
          />
          <select
            value={playbook}
            onChange={e => setPlaybook(e.target.value)}
            className="w-full bg-white/5 text-slate-200 text-xs rounded-lg px-2 py-1.5 border border-white/10 focus:outline-none focus:border-amber-400"
          >
            {PLAYBOOKS.map(p => <option key={p.value} value={p.value} className="text-slate-900">{p.label}</option>)}
          </select>
          {formError && <div className="text-[11px] text-red-400">{formError}</div>}
          <div className="flex items-center gap-2">
            <button
              onClick={() => void createTenant()}
              disabled={busy}
              className="text-[11px] font-semibold text-amber-400 hover:text-amber-300 disabled:opacity-50"
            >
              {busy ? 'Creating…' : 'Create + switch'}
            </button>
            <button
              onClick={() => { setCreating(false); setFormError(''); setName(''); }}
              className="text-[11px] text-slate-500 hover:text-slate-300"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setCreating(true)}
          className="mt-1.5 text-[11px] text-slate-400 hover:text-amber-300 px-1"
        >
          ＋ New product
        </button>
      )}
    </div>
  );
}
