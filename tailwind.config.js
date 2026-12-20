/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        green: {
          DEFAULT: '#064B35',
          deep: '#073D2D',
          50: '#eef6f2',
          100: '#d8ebe1',
          600: '#0a5c42',
          700: '#064B35',
          800: '#073D2D',
          900: '#052e21',
        },
        orange: { DEFAULT: '#F58220', 600: '#e06f0e', 50: '#fff3e6' },
        cream: '#FFF9F0',
        beige: '#F5EFE5',
        ink: '#17251F',
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: { '2xl': '1.25rem', '3xl': '1.75rem' },
      boxShadow: {
        card: '0 1px 2px rgb(23 37 31 / 0.06), 0 8px 24px -12px rgb(23 37 31 / 0.15)',
      },
    },
  },
  plugins: [],
}
