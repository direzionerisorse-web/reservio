/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // PRIMARY - VIOLA INDACO
        primary: {
          50: '#f8f5ff',
          100: '#f0ebff',
          200: '#e4d9ff',
          300: '#d1bbff',
          400: '#b492ff',
          500: '#9c6eff',  // MAIN
          600: '#8b52e8',
          700: '#7a3fd9',
          800: '#6a2ec4',
          900: '#5a1db0',
          950: '#4a1098',
        },
        // SECONDARY - TEAL MODERNO
        secondary: {
          50: '#f0fdf9',
          100: '#dffdf3',
          200: '#b3f8e8',
          300: '#80f4da',
          400: '#4cebcc',
          500: '#20dab3',  // MAIN
          600: '#16c994',
          700: '#10a876',
          800: '#0d8a5e',
          900: '#0a6d4b',
          950: '#07523a',
        },
        // ACCENT - ORO ELEGANTE
        accent: {
          50: '#fefbf3',
          100: '#fdf6e8',
          200: '#fae9c8',
          300: '#f7d8a1',
          400: '#f2c56a',
          500: '#eab333',  // MAIN
          600: '#d89821',
          700: '#b87a1a',
          800: '#9a6218',
          900: '#7d4d17',
          950: '#623a0f',
        },
        // NEUTRAL - SFUMATURE
        neutral: {
          50: '#f9f8f7',
          100: '#f1efed',
          200: '#e8e5e2',
          300: '#dfd9d4',
          400: '#cfc5be',
          500: '#bfb2aa',
          600: '#a89c8f',
          700: '#968f85',
          800: '#726965',
          900: '#5a534a',
          950: '#3e362a',
        },
      },
    },
  },
  plugins: [],
}
