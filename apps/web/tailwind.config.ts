import type { Config } from 'tailwindcss';
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: { extend: { colors: { accent: '#f59e0b' } } },
  plugins: [require('@tailwindcss/forms')],
} satisfies Config;
