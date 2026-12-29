/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#060C17',
          900: '#0A1322',
          850: '#0D1829',
          800: '#101D33',
          700: '#172944',
          600: '#22395C',
          500: '#34527D',
        },
        chalk: '#F5F1E6',
        flame: {
          DEFAULT: '#E8552F',
          400: '#FF7A4D',
          600: '#C53F1D',
        },
        turf: {
          DEFAULT: '#1E8D5A',
          light: '#3FB57C',
          dark: '#13623F',
        },
        lime: '#C6F135',
        cyan: '#46D4F5',
        gold: '#FFC53D',
        violet: '#7B5BE8',
        berry: '#E23D6D',
      },
      fontFamily: {
        display: ['"Big Shoulders Display"', '"Arial Narrow"', 'Impact', 'sans-serif'],
        sans: ['Barlow', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      keyframes: {
        ticker: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        // These use the individual `translate` / `scale` properties (not `transform`)
        // so they compose with Tailwind translate utilities such as -translate-x-1/2.
        'pop-in': {
          '0%': { opacity: '0', translate: '0 8px', scale: '.92' },
          '60%': { opacity: '1', translate: '0 0', scale: '1.04' },
          '100%': { opacity: '1', translate: '0 0', scale: '1' },
        },
        'rise-in': {
          '0%': { opacity: '0', translate: '0 18px' },
          '100%': { opacity: '1', translate: '0 0' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'pulse-ring': {
          '0%': { transform: 'scale(1)', opacity: '0.85' },
          '100%': { transform: 'scale(2.4)', opacity: '0' },
        },
        'callout': {
          '0%': { opacity: '0', translate: '0 14px', transform: 'skewX(-8deg) scale(.9)' },
          '12%': { opacity: '1', translate: '0 0', transform: 'skewX(-8deg) scale(1.06)' },
          '22%': { translate: '0 0', transform: 'skewX(-8deg) scale(1)' },
          '80%': { opacity: '1', translate: '0 0', transform: 'skewX(-8deg) scale(1)' },
          '100%': { opacity: '0', translate: '0 -16px', transform: 'skewX(-8deg) scale(.96)' },
        },
        'speed-lines': {
          '0%': { opacity: '0', backgroundPosition: '0 0' },
          '25%': { opacity: '0.85' },
          '100%': { opacity: '0', backgroundPosition: '0 600px' },
        },
        'plaque-shine': {
          '0%': { transform: 'translateX(-120%) skewX(-20deg)' },
          '55%, 100%': { transform: 'translateX(260%) skewX(-20deg)' },
        },
        'float-slow': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        ticker: 'ticker 28s linear infinite',
        'pop-in': 'pop-in .28s cubic-bezier(.2,.9,.3,1.2) both',
        'rise-in': 'rise-in .45s cubic-bezier(.2,.8,.2,1) both',
        'fade-in': 'fade-in .25s ease-out both',
        'pulse-ring': 'pulse-ring 1.8s ease-out infinite',
        callout: 'callout 1.9s cubic-bezier(.2,.8,.2,1) both',
        'plaque-shine': 'plaque-shine 4.5s ease-in-out infinite',
        'float-slow': 'float-slow 4s ease-in-out infinite',
        shimmer: 'shimmer 2.4s linear infinite',
      },
    },
  },
  plugins: [],
};
