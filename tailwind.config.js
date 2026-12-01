/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // "Latest Google" palette — Material 3 inspired, adapted to Zapmattress brand
        primary: {
          DEFAULT: '#1A73E8', // Google Blue 600
          hover: '#1557B0',
          light: '#E8F0FE',
        },
        accent: {
          DEFAULT: '#34A853', // Google Green — "delivered / available" states
          light: '#E6F4EA',
        },
        warn: {
          DEFAULT: '#FBBC04', // Google Yellow — offers/badges
        },
        danger: {
          DEFAULT: '#EA4335', // Google Red — out of stock / urgent
        },
        surface: {
          DEFAULT: '#FFFFFF',
          alt: '#F8F9FA',
          dark: '#202124',
        },
        ink: {
          DEFAULT: '#202124',
          muted: '#5F6368',
          soft: '#80868B',
        },
        border: {
          DEFAULT: '#E8EAED',
        },
      },
      fontFamily: {
        sans: ['"Google Sans"', 'Roboto', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        xl: '16px',
        '2xl': '24px',
        full: '9999px',
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(60,64,67,0.3), 0 1px 3px 1px rgba(60,64,67,0.15)',
        elevated: '0 2px 6px 2px rgba(60,64,67,0.15), 0 1px 2px 0 rgba(60,64,67,0.3)',
        fab: '0 4px 12px rgba(26,115,232,0.35)',
      },
      keyframes: {
        pulseRing: {
          '0%': { transform: 'scale(0.9)', opacity: '0.7' },
          '70%': { transform: 'scale(1.4)', opacity: '0' },
          '100%': { transform: 'scale(1.4)', opacity: '0' },
        },
      },
      animation: {
        pulseRing: 'pulseRing 1.8s cubic-bezier(0.4,0,0.6,1) infinite',
      },
    },
  },
  plugins: [],
}
