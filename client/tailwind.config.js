/** @type {import('tailwindcss').Config} */
// Warm human-centric reference design tokens (cream/forest/terracotta). Token NAMES (cream/ink/forest/brand/
// rust/peach) are kept from the previous theme so every page inherits the
// new look without class changes; only the values are remapped:
//   cream  -> warm light greys (page background #f4f2ee)
//   ink    -> neutral greys (text/borders)
//   forest + brand -> Rozvia deep-teal scale (600 #0b7268, 700 #0b5e57)
//   rust   -> coral accent scale (eyebrows, unread dots, alerts)
//   peach  -> light teal/grey (info surfaces)
const teal = {
  50: '#eef4ec', 100: '#dbe8d8', 200: '#b7d0b2', 300: '#8db38a',
  400: '#5f8f5e', 500: '#3f7040', 600: '#2f5d33', 700: '#264e2b',
  800: '#1e3f23', 900: '#16301b',
};
const sans = ['Inter', '-apple-system', 'system-ui', 'BlinkMacSystemFont',
  '"Segoe UI"', 'Roboto', '"Helvetica Neue"', 'Arial', 'sans-serif'];

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans,
        // No serif display face in this theme - headings use the same sans.
        display: ['Fraunces','Georgia','"Times New Roman"','serif'],
      },
      colors: {
        cream: { 50: '#faf3e3', 100: '#f5ead2', 200: '#eeddc0', 300: '#e2cba3', 400: '#c9a97a', 500: '#a9855a' },
        forest: teal,
        brand: teal,
        rust: { 50: '#fdf0e6', 100: '#fbe0cc', 200: '#f5c39b', 300: '#eda06e', 400: '#e07f4a', 500: '#cf6530', 600: '#b34e22' },
        peach: { 50: '#fdf6ec', 100: '#faead2', 200: '#f4d9b0', 300: '#ecc088', 400: '#e0a35e', 500: '#cd843c', 600: '#a9682a' },
        ink: {
          50: '#fbf7ef', 100: '#f3e9d7', 200: '#e6d5ba', 300: '#cbb28c',
          400: '#a68a64', 500: '#84684a', 600: '#66492e', 700: '#4d3520',
          800: '#382514', 900: '#2b1c0e', 950: '#1d1208',
        },
        glow: { emerald: '#34d399', amber: '#fbbf24', rose: '#fb7185' },
      },
      backgroundImage: {
        'grain': "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.02'/%3E%3C/svg%3E\")",
        'radial-fade': 'radial-gradient(circle at top left, var(--tw-gradient-stops))',
      },
      borderRadius: { xl: '1rem', '2xl': '1.25rem', '3xl': '1.75rem', '4xl': '2.25rem' },
      boxShadow: {
        soft: '0 2px 6px rgba(77,53,32,0.06), 0 12px 32px -12px rgba(77,53,32,0.18)',
        lift: '0 8px 20px -6px rgba(38,78,43,0.45)',
        glow: '0 0 0 1px rgba(47,93,51,0.25), 0 12px 32px -12px rgba(77,53,32,0.35)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: 0, transform: 'translateY(12px)' },
          '100%': { opacity: 1, transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-400px 0' },
          '100%': { backgroundPosition: '400px 0' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.5s cubic-bezier(0.16,1,0.3,1) both',
        shimmer: 'shimmer 1.6s linear infinite',
      },
    },
  },
  plugins: [],
};
