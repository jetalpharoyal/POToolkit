import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  resolve: {
    // Resolve workspace packages from source during tests (no build step needed)
    alias: {
      '@crucible/types': resolve(__dirname, 'packages/types/src/index.ts'),
      '@crucible/db': resolve(__dirname, 'packages/db/src/index.ts'),
      '@': resolve(__dirname, 'apps/web/src'),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: [
      'apps/*/src/**/*.test.ts',
      'packages/*/src/**/*.test.ts',
    ],
    exclude: ['**/node_modules/**', '**/dist/**', '**/.next/**'],
  },
});
