import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-fira-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-fira-code)', 'ui-monospace', 'monospace'],
      },
      colors: {
        ink: {
          950: '#f8fafc',
          900: '#ffffff',
          850: '#ffffff',
          800: '#f1f5f9',
          700: '#e2e8f0',
          600: '#cbd5e1',
        },
        line: '#e2e8f0',
        brand: { 600: '#2563eb', 500: '#3b82f6', 400: '#60a5fa', 300: '#93c5fd' },
      },
    },
  },
  plugins: [],
};

export default config;
