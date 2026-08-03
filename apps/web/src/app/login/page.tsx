import { errorMessage } from '@/lib/auth/login-errors';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const notice = errorMessage(error);

  return (
    <main style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#f8fafc' }}>
      <div style={{ textAlign: 'center', maxWidth: 400 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>◆ Crucible</h1>
        <p style={{ color: '#64748b', marginBottom: 32 }}>Intent-Formation Layer for Agentic Delivery</p>
        {notice && (
          <p style={{
            background: '#fffbeb', border: '1px solid #f59e0b', color: '#92400e',
            borderRadius: 10, padding: '10px 16px', fontSize: 13, marginBottom: 24,
          }}>
            {notice}
          </p>
        )}
        <a
          href="/api/auth/login"
          style={{
            display: 'inline-block', padding: '12px 32px', background: '#f59e0b',
            color: '#fff', borderRadius: 10, fontWeight: 600, textDecoration: 'none', fontSize: 15,
          }}
        >
          Sign in with SSO →
        </a>
        <p style={{ marginTop: 16, fontSize: 12, color: '#94a3b8' }}>
          Enterprise SSO via WorkOS. Contact your admin if you need access.
        </p>
      </div>
    </main>
  );
}
