/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        background: '#0B0F14',
        surface: '#151B24',
        card: '#1D2530',
        primary: {
          DEFAULT: '#75F779',
          soft: '#9CFB9F',
          dark: '#3CBF52',
          dim: 'rgba(117, 247, 121, 0.14)',
        },
        danger: '#EF4444',
        warning: '#FBBF24',
        muted: '#9CA3AF',
        line: 'rgba(255,255,255,0.07)',
      },
      fontFamily: {
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        '4xl': '2rem',
        '5xl': '2.5rem',
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(117,247,121,.25), 0 12px 40px -12px rgba(117,247,121,.35)',
        card: '0 20px 60px -30px rgba(0,0,0,.8)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pulse-soft': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '.55' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
      },
      animation: {
        'fade-up': 'fade-up .6s cubic-bezier(.22,1,.36,1) both',
        'pulse-soft': 'pulse-soft 2.4s ease-in-out infinite',
        float: 'float 6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
