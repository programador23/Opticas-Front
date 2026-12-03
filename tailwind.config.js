/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        // La escala se resuelve en tiempo de ejecucion desde el color de la
        // optica (ver src/lib/paleta.ts); los valores de respaldo son el azul
        // de Enfoca para cuando no hay sesion.
        brand: {
          50: 'rgb(var(--brand-50, 238 244 255) / <alpha-value>)',
          100: 'rgb(var(--brand-100, 219 230 254) / <alpha-value>)',
          200: 'rgb(var(--brand-200, 191 211 254) / <alpha-value>)',
          300: 'rgb(var(--brand-300, 147 180 253) / <alpha-value>)',
          400: 'rgb(var(--brand-400, 96 143 250) / <alpha-value>)',
          500: 'rgb(var(--brand-500, 59 109 246) / <alpha-value>)',
          600: 'rgb(var(--brand-600, 37 78 235) / <alpha-value>)',
          700: 'rgb(var(--brand-700, 29 59 216) / <alpha-value>)',
          800: 'rgb(var(--brand-800, 30 50 175) / <alpha-value>)',
          900: 'rgb(var(--brand-900, 30 47 138) / <alpha-value>)',
          950: 'rgb(var(--brand-950, 23 32 85) / <alpha-value>)',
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
