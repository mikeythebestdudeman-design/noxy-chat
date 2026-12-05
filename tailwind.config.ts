import type { Config } from 'tailwindcss';
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: { extend: { colors: { accent: '#ef4444', bg: '#0a0a0a', panel: '#111111', line: '#262626' } } },
  plugins: [],
} satisfies Config;
