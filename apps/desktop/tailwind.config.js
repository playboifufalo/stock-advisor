/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/**/*.{ts,tsx,html}'],
  theme: {
    extend: {
      colors: {
        peach: {
          50: '#fff8f5',
          100: '#ffeee6',
          200: '#ffd5c2',
          300: '#ffb899',
          400: '#ff9470',
          500: '#ff7048',
          600: '#f05030',
          700: '#c83820',
          800: '#a02818',
          900: '#801810'
        },
        cream: '#fffaf7'
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif']
      }
    }
  },
  plugins: []
}
