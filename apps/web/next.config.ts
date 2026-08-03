import type { NextConfig } from 'next';

const config: NextConfig = {
  typedRoutes: true,
  // Compile workspace packages from source — avoids needing pnpm build before dev
  transpilePackages: ['@crucible/db', '@crucible/types'],
  env: {
    ENGINE_URL: process.env['ENGINE_URL'] ?? 'http://localhost:3001',
    ENGINE_WS_URL: process.env['ENGINE_WS_URL'] ?? 'ws://localhost:3001',
    // Exposed to the browser so the session page can open a WebSocket directly.
    // Set NEXT_PUBLIC_ENGINE_WS in your .env.local for non-default hosts.
    NEXT_PUBLIC_ENGINE_WS: process.env['NEXT_PUBLIC_ENGINE_WS'] ?? process.env['ENGINE_WS_URL'] ?? 'ws://localhost:3001',
  },
  // Suppress the middleware→proxy deprecation warning until we migrate
  serverExternalPackages: ['postgres'],
};

export default config;
