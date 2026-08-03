'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { fetcher, patchJson, postJson, deleteJson } from '@/lib/api-client';

type Workspace = { id: string; name: string; domain: string; plan: string; status: string };
type Member = { id: string; workosUserId: string; name: string; email: string; role: string; status: string; createdAt: string };
type PendingInvitation = { id: string; email: string; role: string; createdAt: string };
type SettingsData = { workspace: Workspace; members: Member[]; pendingInvitations: PendingInvitation[]; currentUserId: string; currentUserRole: string };

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin', author: 'Author', reviewer: 'Reviewer', viewer: 'Viewer', expert: 'Expert',
};

const ROLE_COLORS: Record<string, string> = {
  admin:    'bg-purple-50 text-purple-700 border border-purple-200',
  author:   'bg-slate-50 text-slate-600 border border-slate-200',
  reviewer: 'bg-blue-50 text-blue-700 border border-blue-200',
  viewer:   'bg-slate-50 text-slate-400 border border-slate-200',
  expert:   'bg-green-50 text-green-700 border border-green-200',
};

const PLAN_LABELS: Record<string, string> = {
  team: 'Team', enterprise: 'Enterprise', starter: 'Starter',
};

function initials(name: string): string {
  return name.split(' ').map(w => w[0] ?? '').join('').toUpperCase().slice(0, 2);
}

function Avatar({ name }: { name: string }) {
  const colors = ['bg-amber-400', 'bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-rose-500'];
  const color = colors[name.charCodeAt(0) % colors.length];
  return (
    <div className={`w-9 h-9 ${color} rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0`}>
      {initials(name)}
    </div>
  );
}

function MemberRow({
  member, isCurrentUser, canEdit, onRoleChange, onStatusChange,
}: {
  member: Member; isCurrentUser: boolean; canEdit: boolean;
  onRoleChange: (id: string, role: string) => void;
  onStatusChange: (id: string, status: string) => void;
}) {
  const [changing, setChanging] = useState(false);
  const suspended = member.status === 'suspended';

  async function handleRoleChange(newRole: string) {
    if (newRole === member.role) return;
    setChanging(true);
    try {
      await patchJson(`/api/members/${member.id}`, { role: newRole });
      onRoleChange(member.id, newRole);
    } catch {
      // silently fail — parent will show stale data
    } finally {
      setChanging(false);
    }
  }

  async function handleStatusToggle() {
    const newStatus = suspended ? 'active' : 'suspended';
    if (!window.confirm(`${suspended ? 'Reactivate' : 'Suspend'} ${member.name}?`)) return;
    setChanging(true);
    try {
      await patchJson(`/api/members/${member.id}`, { status: newStatus });
      onStatusChange(member.id, newStatus);
    } catch {
      // silently fail — parent will show stale data
    } finally {
      setChanging(false);
    }
  }

  return (
    <div className={`flex items-center gap-3 px-4 py-3 ${suspended ? 'opacity-60' : ''}`}>
      <Avatar name={member.name} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-900">{member.name}</span>
          {isCurrentUser && (
            <span className="text-[10px] font-semibold bg-amber-50 text-amber-600 border border-amber-200 rounded px-1.5 py-0.5">You</span>
          )}
          {suspended && (
            <span className="text-[10px] font-semibold bg-slate-100 text-slate-500 border border-slate-200 rounded px-1.5 py-0.5">Suspended</span>
          )}
        </div>
        <p className="text-xs text-slate-400 truncate">{member.email}</p>
      </div>
      <div className="flex-shrink-0 flex items-center gap-2">
        {canEdit && !isCurrentUser ? (
          <>
            <select
              value={member.role}
              disabled={changing}
              onChange={e => handleRoleChange(e.target.value)}
              className={`text-xs font-semibold rounded-lg px-2 py-1 border cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400 transition-opacity ${changing ? 'opacity-50' : ''} ${ROLE_COLORS[member.role] ?? ROLE_COLORS['author']}`}
            >
              {Object.entries(ROLE_LABELS).filter(([k]) => k !== 'expert').map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
            <button
              onClick={handleStatusToggle}
              disabled={changing}
              className={`text-xs font-semibold rounded-lg px-2 py-1 border cursor-pointer transition-opacity ${changing ? 'opacity-50' : ''} ${
                suspended
                  ? 'text-green-700 border-green-200 hover:bg-green-50'
                  : 'text-slate-500 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {suspended ? 'Reactivate' : 'Suspend'}
            </button>
          </>
        ) : (
          <span className={`text-xs font-semibold rounded-lg px-2 py-1 ${ROLE_COLORS[member.role] ?? ROLE_COLORS['author']}`}>
            {ROLE_LABELS[member.role] ?? member.role}
          </span>
        )}
      </div>
    </div>
  );
}

function InviteForm({ onInvited }: { onInvited: () => void }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('author');
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSending(true);
    setSuccess(null);
    setError(null);
    try {
      const res = await postJson<{ invited: boolean; email: string }>('/api/members/invite', { email, role });
      setSuccess(`Invite sent to ${res.email} — they'll get an email to join.`);
      setEmail('');
      onInvited();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'ALREADY_MEMBER') setError(`${email} is already a member.`);
      else if (msg === 'INVITE_PENDING') setError(`${email} has already been invited.`);
      else setError(msg || 'Failed to send invite.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="w-full">
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="email"
          required
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="colleague@company.com"
          className="flex-1 min-w-0 text-xs rounded-lg border border-slate-200 px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-400"
        />
        <select
          value={role}
          onChange={e => setRole(e.target.value)}
          className="text-xs font-semibold rounded-lg px-2 py-1.5 border border-slate-200 bg-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400"
        >
          <option value="author">Author</option>
          <option value="reviewer">Reviewer</option>
          <option value="viewer">Viewer</option>
          <option value="admin">Admin</option>
        </select>
        <button
          type="submit"
          disabled={sending}
          className={`text-xs font-semibold rounded-lg px-3 py-1.5 bg-amber-400 text-white hover:bg-amber-500 transition-opacity ${sending ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          Invite
        </button>
      </form>
      {success && <p className="text-xs text-green-600 mt-2">{success}</p>}
      {error && <p className="text-xs text-rose-600 mt-2">{error}</p>}
    </div>
  );
}

function daysAgoLabel(createdAt: string): string {
  const days = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 86_400_000));
  if (days === 0) return 'invited today';
  if (days === 1) return 'invited 1 day ago';
  return `invited ${days} days ago`;
}

function PendingInvitationRow({ invitation, onRevoked }: { invitation: PendingInvitation; onRevoked: () => void }) {
  const [revoking, setRevoking] = useState(false);

  async function handleRevoke() {
    if (!window.confirm(`Revoke the invitation for ${invitation.email}?`)) return;
    setRevoking(true);
    try {
      await deleteJson(`/api/members/invite/${invitation.id}`);
      onRevoked();
    } catch {
      setRevoking(false);
    }
  }

  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-900 truncate">{invitation.email}</p>
        <p className="text-xs text-slate-400">{daysAgoLabel(invitation.createdAt)}</p>
      </div>
      <span className={`text-xs font-semibold rounded-lg px-2 py-1 ${ROLE_COLORS[invitation.role] ?? ROLE_COLORS['author']}`}>
        {ROLE_LABELS[invitation.role] ?? invitation.role}
      </span>
      <button
        onClick={handleRevoke}
        disabled={revoking}
        className={`text-xs font-semibold rounded-lg px-2 py-1 border text-slate-500 border-slate-200 hover:bg-slate-50 transition-opacity ${revoking ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        Revoke
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const { data, mutate, isLoading } = useSWR<SettingsData>('/api/settings', fetcher);

  function handleRoleChange(id: string, newRole: string) {
    mutate(prev => {
      if (!prev) return prev;
      return { ...prev, members: prev.members.map(m => m.id === id ? { ...m, role: newRole } : m) };
    }, { revalidate: false });
  }

  function handleStatusChange(id: string, newStatus: string) {
    mutate(prev => {
      if (!prev) return prev;
      return { ...prev, members: prev.members.map(m => m.id === id ? { ...m, status: newStatus } : m) };
    }, { revalidate: false });
  }

  const isAdmin = data?.currentUserRole === 'admin';
  const currentUser = data?.members.find(m => m.workosUserId === data.currentUserId);

  return (
    <div className="max-w-2xl mx-auto py-4">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900 mb-1">Workspace</h1>
        <p className="text-sm text-slate-500">Workspace details and member management.</p>
      </div>

      {isLoading && (
        <div className="space-y-4">
          {[1, 2].map(n => <div key={n} className="bg-white rounded-xl border border-slate-100 p-5 h-32 animate-pulse" />)}
        </div>
      )}

      {!isLoading && data && (
        <div className="space-y-6">

          {/* Workspace info */}
          <div className="bg-white rounded-xl border border-slate-100 divide-y divide-slate-50">
            <div className="px-5 py-4">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Workspace</p>
              <div className="grid grid-cols-2 gap-y-3 gap-x-6">
                <div>
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Name</p>
                  <p className="text-sm font-semibold text-slate-900">{data.workspace.name}</p>
                  <p className="text-[10px] text-slate-300 mt-0.5">Editing not yet supported</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Plan</p>
                  <span className="text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 rounded px-2 py-0.5">
                    {PLAN_LABELS[data.workspace.plan] ?? data.workspace.plan}
                  </span>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Domain</p>
                  <p className="text-sm text-slate-600">{data.workspace.domain}</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Tenant ID</p>
                  <p className="text-xs text-slate-400 font-mono">{data.workspace.id}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Quick links to full management tools */}
          <div className="grid grid-cols-2 gap-3">
            <Link
              href="/okr-map"
              className="bg-white rounded-xl border border-slate-100 hover:border-amber-200 hover:shadow-sm transition-all p-4 group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-lg">◎</span>
                <span className="text-xs font-semibold text-amber-600 opacity-0 group-hover:opacity-100 transition-opacity">Open →</span>
              </div>
              <p className="text-sm font-semibold text-slate-900">OKR Structure</p>
              <p className="text-xs text-slate-400 mt-0.5">Manage the portfolio hierarchy, objectives, and key results</p>
            </Link>
            <Link
              href="/teams"
              className="bg-white rounded-xl border border-slate-100 hover:border-amber-200 hover:shadow-sm transition-all p-4 group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-lg">◈</span>
                <span className="text-xs font-semibold text-amber-600 opacity-0 group-hover:opacity-100 transition-opacity">Open →</span>
              </div>
              <p className="text-sm font-semibold text-slate-900">Teams & Modules</p>
              <p className="text-xs text-slate-400 mt-0.5">Deployment map, straddle detection, and team member management</p>
            </Link>
          </div>

          {/* Members */}
          <div className="bg-white rounded-xl border border-slate-100">
            <div className="px-5 py-4 border-b border-slate-50">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Members</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {data.members.filter(m => m.status === 'active').length} active member{data.members.filter(m => m.status === 'active').length !== 1 ? 's' : ''}
                  </p>
                </div>
                {isAdmin && (
                  <p className="text-[10px] text-slate-400">Admins can change roles and suspend members</p>
                )}
              </div>
              {isAdmin && (
                <div className="mt-3">
                  <InviteForm onInvited={() => mutate()} />
                </div>
              )}
            </div>
            <div className="divide-y divide-slate-50">
              {data.members.length === 0 && (
                <p className="text-xs text-slate-400 italic px-5 py-4">No members yet.</p>
              )}
              {data.members.map(m => (
                <MemberRow
                  key={m.id}
                  member={m}
                  isCurrentUser={m.workosUserId === data.currentUserId || m.id === data.currentUserId}
                  canEdit={isAdmin}
                  onRoleChange={handleRoleChange}
                  onStatusChange={handleStatusChange}
                />
              ))}
            </div>
          </div>

          {/* Pending invitations */}
          {data.pendingInvitations.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-100">
              <div className="px-5 py-4 border-b border-slate-50">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Pending invitations</p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  {data.pendingInvitations.length} invitation{data.pendingInvitations.length !== 1 ? 's' : ''} awaiting acceptance
                </p>
              </div>
              <div className="divide-y divide-slate-50">
                {data.pendingInvitations.map(inv => (
                  <PendingInvitationRow key={inv.id} invitation={inv} onRevoked={() => mutate()} />
                ))}
              </div>
            </div>
          )}

          {/* Your profile */}
          {currentUser && (
            <div className="bg-white rounded-xl border border-slate-100 px-5 py-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Your profile</p>
                <p className="text-[10px] text-slate-300">Name and email editing not yet supported</p>
              </div>
              <div className="grid grid-cols-2 gap-y-3 gap-x-6">
                <div>
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Name</p>
                  <p className="text-sm font-semibold text-slate-900">{currentUser.name}</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Role</p>
                  <span className={`text-xs font-semibold rounded px-2 py-0.5 ${ROLE_COLORS[currentUser.role] ?? ROLE_COLORS['author']}`}>
                    {ROLE_LABELS[currentUser.role] ?? currentUser.role}
                  </span>
                </div>
                <div className="col-span-2">
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Email</p>
                  <p className="text-sm text-slate-600">{currentUser.email}</p>
                </div>
              </div>
            </div>
          )}

        </div>
      )}
    </div>
  );
}
