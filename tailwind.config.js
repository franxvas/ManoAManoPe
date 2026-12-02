/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./app/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        navy: 'rgb(var(--color-navy) / <alpha-value>)',
        brand: '#E11D48',
        canvas: 'rgb(var(--color-canvas) / <alpha-value>)',
        ink: 'rgb(var(--color-ink) / <alpha-value>)',
        muted: 'rgb(var(--color-muted) / <alpha-value>)',
        line: 'rgb(var(--color-line) / <alpha-value>)',
        success: '#1FA66A',
        rating: '#F4B400'
      },
      backgroundColor: {
        navy: '#1E293B',
        success: '#15803D',
      },
      textColor: {
        success: '#15803D',
      },
      fontFamily: {
        sans: ['Inter_400Regular'], medium: ['Inter_600SemiBold'], display: ['RobotoCondensed_700Bold']
      }
    }
  },
  plugins: []
};
