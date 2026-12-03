/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eef4ff',
          100: '#dbe6fe',
          200: '#bfd3fe',
          300: '#93b4fd',
          400: '#608ffa',
          500: '#3b6df6',
          600: '#254eeb',
          700: '#1d3bd8',
          800: '#1e32af',
          900: '#1e2f8a',
          950: '#172055',
        },
        accent: {
          50: '#eefbf6',
          100: '#d5f5e9',
          200: '#aeead6',
          300: '#79d8bd',
          400: '#43be9f',
          500: '#1fa385',
          600: '#12836c',
          700: '#106958',
          800: '#105348',
          900: '#0f453c',
        },
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(16 24 40 / 0.04), 0 1px 3px 0 rgb(16 24 40 / 0.06)',
        lift: '0 4px 6px -1px rgb(16 24 40 / 0.06), 0 10px 24px -6px rgb(16 24 40 / 0.10)',
      },
    },
  },
  plugins: [],
}
