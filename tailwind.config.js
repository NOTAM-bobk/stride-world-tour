/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Phone landscape: short viewport (phones held sideways) under desktop width.
      screens: {
        short: { raw: '(max-height: 540px) and (max-width: 1023px)' },
      },
      colors: {
        // Neon arcade cabinet: midnight indigo cabinets, CRT neon paint, coin gold.
        ink: {
          950: '#07061A',
          900: '#0D0B26',
          850: '#141136',
          800: '#1D1A4A',
          700: '#302B73',
          600: '#48409F',
          500: '#655BC9',
        },
        chalk: '#F6F1FF',
        flame: {
          DEFAULT: '#FF3D5A',
          400: '#FF7189',
          600: '#C21F44',
        },
        turf: {
          DEFAULT: '#28D17C',
          light: '#5CF0A0',
          dark: '#136B42',
        },
        lime: '#C6FF3D',
        cyan: '#3BE8FF',
        gold: '#FFD23F',
        berry: '#FF4FA3',
      },
      fontFamily: {
        display: ['"Jersey 15"', '"Arial Narrow"', 'Impact', 'sans-serif'],
        pixel: ['"Pixelify Sans"', 'system-ui', 'sans-serif'],
        sans: ['"Pixelify Sans"', 'system-ui', 'sans-serif'],
      },
      // Hard square pixel corners everywhere: rounded utilities collapse to 0.
      borderRadius: {
        DEFAULT: '0px',
        sm: '0px',
        md: '0px',
        lg: '0px',
        xl: '0px',
        '2xl': '0px',
        '3xl': '0px',
      },
      keyframes: {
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
        callout: {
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
      },
      animation: {
        'pop-in': 'pop-in .28s cubic-bezier(.2,.9,.3,1.2) both',
        'rise-in': 'rise-in .4s cubic-bezier(.2,.8,.2,1) both',
        'fade-in': 'fade-in .25s ease-out both',
        'pulse-ring': 'pulse-ring 1.8s ease-out infinite',
        callout: 'callout 1.9s cubic-bezier(.2,.8,.2,1) both',
      },
    },
  },
  plugins: [],
};
