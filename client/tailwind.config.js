/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#F0F4FA',
          100: '#D9E2F1',
          200: '#B3C6E3',
          300: '#81A0CE',
          400: '#4E75B2',
          500: '#2E5490',
          600: '#1D3B6D',
          700: '#152B52',
          800: '#0F1E3A',
          900: '#0A1428',
          950: '#060C1A',
        },
        brand: {
          50: '#EFF6FF',
          100: '#DBEAFE',
          200: '#BFDBFE',
          400: '#60A5FA',
          500: '#3B82F6',
          600: '#2563EB',
          700: '#1D4ED8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(10, 20, 40, 0.04), 0 4px 16px -4px rgba(10, 20, 40, 0.06)',
        elevated: '0 12px 32px -8px rgba(10, 20, 40, 0.14), 0 2px 6px rgba(10, 20, 40, 0.05)',
        glow: '0 0 0 1px rgba(59, 130, 246, 0.18), 0 10px 30px -10px rgba(37, 99, 235, 0.32)',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideIn: {
          '0%': { opacity: '0', transform: 'translateX(16px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
      },
      animation: {
        fadeIn: 'fadeIn 0.28s ease-out',
        slideIn: 'slideIn 0.25s ease-out',
      },
    },
  },
  plugins: [],
};
