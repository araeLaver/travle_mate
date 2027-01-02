/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Doorimate DESIGN.md (Toss TDS + Karrot SEED Korean Consumer Palette)
        primary: {
          50: '#FFF6F3',
          100: '#FFF1EC',
          200: '#FFD9CC',
          300: '#FFB89E',
          400: '#FF7A4D',
          500: '#FF5A26',
          600: '#FF5A26',
          700: '#E84A18',
          800: '#C93C10',
          900: '#9E2D0A',
        },
        ink: '#191F28',
        sand: {
          50: '#F9FAFB',
          100: '#F4F5F7',
          200: '#ECEEF2',
          300: '#E5E8EB',
          400: '#D1D6DB',
          500: '#B0B8C1',
        },
        rarity: {
          common: '#6B7684',
          rare: '#3182F6',
          epic: '#7C3AED',
          legendary: '#F59E0B',
        },
        success: '#059669',
        danger: '#E11D48',
      },
      fontFamily: {
        sans: ['Pretendard Variable', 'Pretendard', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['Pretendard Variable', 'Pretendard', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-out',
        'slide-up': 'slideUp 0.5s ease-out',
        'slide-down': 'slideDown 0.5s ease-out',
        'scale-in': 'scaleIn 0.3s ease-out',
        float: 'float 6s ease-in-out infinite',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideDown: {
          '0%': { opacity: '0', transform: 'translateY(-20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-20px)' },
        },
      },
    },
  },
  plugins: [],
};
