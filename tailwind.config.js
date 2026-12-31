/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Warm scoreboard-cabinet blacks: clay, espresso and lamp light. No navy, no violet.
        ink: {
          950: '#15100C',
          900: '#1E1712',
          850: '#282019',
          800: '#34291F',
          700: '#4A3A2A',
          600: '#66513A',
          500: '#866A4C',
        },
        chalk: '#F7EDD3',
        flame: {
          DEFAULT: '#E8552F',
          400: '#FF7E52',
          600: '#B93E1B',
        },
        turf: {
          DEFAULT: '#2B955C',
          light: '#4FBF83',
          dark: '#1A6740',
        },
        lime: '#C6F135',
        cyan: '#45D6C4',
        gold: '#FFC53D',
        berry: '#F25F6B',
      },
      fontFamily: {
        display: ['"Jersey 15"', '"Arial Narrow"', 'Impact', 'sans-serif'],
        pixel: ['"Pixelify Sans"', 'system-ui', 'sans-serif'],
        sans: ['"Pixelify Sans"', 'system-ui', 'sans-serif'],
      },
      // Chunky, near-square corners keep the whole UI in the 16-bit arcade family.
      borderRadius: {
        DEFAULT: '3px',
        sm: '2px',
        md: '4px',
        lg: '6px',
        xl: '8px',
        '2xl': '10px',
        '3xl': '12px',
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
