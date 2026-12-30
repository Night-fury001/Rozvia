/** @type {import('tailwindcss').Config} */
// Professional-network design tokens. Token NAMES (cream/ink/forest/brand/
// rust/peach) are kept from the previous theme so every page inherits the
// new look without class changes; only the values are remapped:
//   cream  -> warm light greys (page background #f4f2ee)
//   ink    -> neutral greys (text/borders)
//   forest + brand -> TalentMatch blue scale (600 #0b5cad, 700 #084a8a)
//   rust   -> muted amber/rust accent (eyebrows, unread dots, alerts)
//   peach  -> light blue/grey (info surfaces)
const blue = {
  50: '#eaf2fa', 100: '#d3e5f5', 200: '#a8cbee', 300: '#76a9dd',
  400: '#3d82c4', 500: '#1a6fbf', 600: '#0b5cad', 700: '#084a8a',
  800: '#063a6d', 900: '#042b52',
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
        display: sans,
      },
      colors: {
        cream: { 50: '#f4f2ee', 100: '#eceae6', 200: '#dcd9d3', 300: '#c8c4bc', 400: '#a8a29a', 500: '#8a857c' },
        forest: blue,
        brand: blue,
        rust: { 50: '#fbf3ec', 100: '#f6e3d3', 200: '#eec9ab', 300: '#e0a474', 400: '#cf7f45', 500: '#b85c26', 600: '#96491d' },
        peach: { 50: '#eef4fb', 100: '#dcebf7', 200: '#bcd6ef', 300: '#93bde2', 400: '#5f97cc', 500: '#3573b3', 600: '#1f5c96' },
        ink: {
          50: '#f7f7f7', 100: '#efefef', 200: '#d9d9d9', 300: '#b3b3b3',
          400: '#737373', 500: '#666666', 600: '#4d4d4d', 700: '#383838',
          800: '#262626', 900: '#191919', 950: '#0d0d0d',
        },
        glow: { emerald: '#34d399', amber: '#fbbf24', rose: '#fb7185' },
      },
      backgroundImage: {
        'grain': "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.02'/%3E%3C/svg%3E\")",
        'radial-fade': 'radial-gradient(circle at top left, var(--tw-gradient-stops))',
      },
      borderRadius: { xl: '0.5rem', '2xl': '0.5rem', '3xl': '0.5rem', '4xl': '0.75rem' },
      boxShadow: {
        soft: '0 1px 2px rgba(0,0,0,0.08), 0 2px 8px rgba(0,0,0,0.06)',
        lift: '0 2px 6px rgba(11,92,173,0.25)',
        glow: '0 0 0 1px rgba(11,92,173,0.25), 0 4px 16px -4px rgba(11,92,173,0.35)',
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
