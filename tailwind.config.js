/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: 'hsl(var(--navy))', 800: 'hsl(var(--navy-800))', 700: 'hsl(var(--navy-700))' },
        ivory: { DEFAULT: 'hsl(var(--ivory))', 100: 'hsl(var(--ivory-100))', 200: 'hsl(var(--ivory-200))' },
        gold: { DEFAULT: 'hsl(var(--gold))', soft: 'hsl(var(--gold-soft))', deep: 'hsl(var(--gold-deep))' },
        ink: { DEFAULT: 'hsl(var(--ink))', soft: 'hsl(var(--ink-soft))', mute: 'hsl(var(--ink-mute))' },
        ok: 'hsl(var(--ok))',
        warn: 'hsl(var(--warn))',
        bad: 'hsl(var(--bad))',
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: { card: '12px' },
      boxShadow: { card: '0 1px 0 hsl(var(--gold) / 0.25), 0 8px 24px -16px hsl(var(--navy) / 0.35)' },
      keyframes: {
        rise: { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: { rise: 'rise .35s ease-out both' },
    },
  },
  plugins: [],
};
