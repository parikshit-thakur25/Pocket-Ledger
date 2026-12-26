/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        background: 'var(--surface-base)',
        foreground: 'var(--text-primary)',
        'muted-foreground': 'var(--text-muted)',
        border: 'var(--border-default)',
        card: 'var(--surface-card)',
        subtle: 'var(--surface-subtle)',
        hover: 'var(--surface-hover)',
        primary: 'var(--text-primary)',
        secondary: 'var(--text-secondary)',
        muted: 'var(--text-muted)',
        line: 'var(--border-default)',
        'line-hover': 'var(--border-hover)',
        accent: 'var(--accent-primary)',
        'accent-hover': 'var(--accent-primary-hover)',
        success: 'var(--status-success)',
        warning: 'var(--status-warning)',
        danger: 'var(--status-danger)',
      },
      borderRadius: {
        control: '6px',
        component: '10px',
        panel: '12px',
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        mono: ['var(--font-mono)'],
      },
    },
  },
  plugins: [],
};
