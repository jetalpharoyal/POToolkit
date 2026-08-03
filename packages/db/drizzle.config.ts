import type { Config } from 'drizzle-kit';

export default {
  schema: ['./src/schema/global.ts', './src/schema/tenant/*.ts'],
  out: './migrations',
  dialect: 'postgresql',
  dbCredentials: { url: process.env['DATABASE_URL'] ?? '' },
} satisfies Config;
