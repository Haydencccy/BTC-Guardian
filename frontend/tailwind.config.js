/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        btc: {
          DEFAULT: '#F7931A',
          dim: '#b36a0f',
          glow: 'rgba(247, 147, 26, 0.35)',
        },
        safe: {
          DEFAULT: '#00E676',
          glow: 'rgba(0, 230, 118, 0.25)',
        },
        warning: {
          DEFAULT: '#FFB800',
          glow: 'rgba(255, 184, 0, 0.25)',
        },
        danger: {
          DEFAULT: '#FF2E2E',
          glow: 'rgba(255, 46, 46, 0.25)',
        },
        surface: {
          DEFAULT: '#0d0d0d',
          raised: '#141414',
          hover: '#1a1a1a',
          border: '#222222',
        },
      },
      fontFamily: {
        display: ['"Syne"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      animation: {
        'pulse-danger': 'pulseDanger 1.5s ease-in-out infinite',
        'shake': 'shake 0.4s ease-in-out',
        'glow-in': 'glowIn 0.6s ease-out',
      },
      keyframes: {
        pulseDanger: {
          '0%, 100%': { boxShadow: '0 0 15px rgba(255, 46, 46, 0.2)' },
          '50%': { boxShadow: '0 0 40px rgba(255, 46, 46, 0.5)' },
        },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%': { transform: 'translateX(-6px)' },
          '40%': { transform: 'translateX(6px)' },
          '60%': { transform: 'translateX(-4px)' },
          '80%': { transform: 'translateX(4px)' },
        },
        glowIn: {
          '0%': { opacity: 0, transform: 'scale(0.95)' },
          '100%': { opacity: 1, transform: 'scale(1)' },
        },
      },
    },
  },
  plugins: [],
};
