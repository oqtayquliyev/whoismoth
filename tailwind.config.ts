import type { Config } from 'tailwindcss';

export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#1C1B20', raised: '#24222A', deep: '#16151A' },
        ivory: { DEFAULT: '#EDE6D8', muted: '#A9A193', faint: '#77716A' },
        lavender: { DEFAULT: '#A79BC6', dim: '#6E6589' },
        silver: '#8E8B94',
        rule: 'rgba(237, 230, 216, 0.12)',
        alert: '#D9A0A0',
      },
      fontFamily: {
        display: ['Gloock', 'Georgia', 'serif'],
        sans: ['"Instrument Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        // Modular scale (ratio ~1.25) on a 17px base.
        xs: ['0.8125rem', { lineHeight: '1.45' }],
        sm: ['0.9375rem', { lineHeight: '1.5' }],
        base: ['1.0625rem', { lineHeight: '1.6' }],
        lg: ['1.3125rem', { lineHeight: '1.45' }],
        xl: ['1.625rem', { lineHeight: '1.25' }],
        '2xl': ['2.0625rem', { lineHeight: '1.15' }],
        '3xl': ['2.5625rem', { lineHeight: '1.08' }],
        '4xl': ['3.25rem', { lineHeight: '1.02' }],
        '5xl': ['4.5rem', { lineHeight: '0.98' }],
      },
      maxWidth: { prose: '38rem', page: '72rem' },
    },
  },
  plugins: [],
} satisfies Config;
