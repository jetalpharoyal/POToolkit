import Sidebar from './Sidebar';
import type { AuthSession } from '@crucible/types';

export default function Shell({ children, role }: { children: React.ReactNode; role: AuthSession['role'] }) {
  return (
    <div className="flex min-h-screen">
      <Sidebar role={role} />
      <main className="flex-1 ml-56 min-h-screen p-8 bg-slate-50">{children}</main>
    </div>
  );
}
