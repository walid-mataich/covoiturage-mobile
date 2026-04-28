// tailwind.config.js
module.exports = {
  content: ["./App.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0f4ff',
          100: '#d9e2ff',
          200: '#bacaff',
          300: '#8ca6ff',
          400: '#5978ff',
          500: '#334cff',
          600: '#1a27ff',
          700: '#0008ff',
          800: '#0006cc',
          900: '#0005a1',
        },
        secondary: {
          50: '#fdf2f8',
          100: '#fce7f3',
          200: '#fbcfe8',
          300: '#f9a8d4',
          400: '#f472b6',
          500: '#ec4899',
          600: '#db2777',
          700: '#be185d',
          800: '#9d174d',
          900: '#831843',
        },
        dark: {
          DEFAULT: '#0f172a',
          lighter: '#1e293b',
          lightest: '#334155',
        }
      },
      fontFamily: {
        // We will add custom fonts later
        sans: ['Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
