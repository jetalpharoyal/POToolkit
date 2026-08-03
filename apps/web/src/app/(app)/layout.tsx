import Shell from '@/components/layout/Shell';
import { requireAuth } from '@/lib/auth/requireAuth';
import { ErrorBoundary } from '@/components/ErrorBoundary';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAuth();
  return (
    <Shell role={session.role}>
      <ErrorBoundary>{children}</ErrorBoundary>
    </Shell>
  );
}
