/** @type {import('tailwindcss').Config} */
export default {
  content: [
  './index.html',
  './src/**/*.{js,ts,jsx,tsx}'
],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Poppins', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        canvas: 'var(--cove-canvas)',
        surface: 'var(--cove-surface)',
        'surface-alt': 'var(--cove-surface-alt)',
        sunken: 'var(--cove-sunken)',
        line: 'var(--cove-border)',
        'line-strong': 'var(--cove-border-strong)',
        ink: 'var(--cove-ink)',
        'ink-muted': 'var(--cove-ink-muted)',
        'ink-subtle': 'var(--cove-ink-subtle)',
        accent: 'var(--cove-accent)',
        'accent-hover': 'var(--cove-accent-hover)',
        'accent-ink': 'var(--cove-accent-ink)',
        'accent-soft': 'var(--cove-accent-soft)',
        danger: 'var(--cove-danger)',
        'danger-soft': 'var(--cove-danger-soft)',
        warn: 'var(--cove-warn)',
        'warn-soft': 'var(--cove-warn-soft)',
        ok: 'var(--cove-ok)',
        'ok-soft': 'var(--cove-ok-soft)',
      },
      borderColor: {
        DEFAULT: 'var(--cove-border)',
      },
      boxShadow: {
        soft: '0 1px 2px var(--cove-shadow-1)',
        card: '0 1px 2px var(--cove-shadow-1), 0 6px 14px -10px var(--cove-shadow-2)',
        lift: '0 2px 6px var(--cove-shadow-1), 0 16px 30px -18px var(--cove-shadow-2)',
        pop: '0 4px 10px var(--cove-shadow-1), 0 28px 60px -24px var(--cove-shadow-2)',
      },
      borderRadius: {
        lg: '0.625rem',
        xl: '0.875rem',
        '2xl': '1.125rem',
      },
      transitionTimingFunction: {
        cove: 'cubic-bezier(0.23, 1, 0.32, 1)',
      },
    },
  },
  plugins: [],
};
