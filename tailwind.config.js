/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#eef9f4',
          100: '#d6f1e4',
          200: '#b0e3cc',
          300: '#7dcfae',
          400: '#48b48a',
          500: '#279970',
          600: '#1a7b59',
          700: '#166349',
          800: '#144f3b',
          900: '#124132',
        },
      },
    },
  },
  plugins: [],
}
