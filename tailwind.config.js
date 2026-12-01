/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'media',
  content: ['./app/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        navy: '#1E293B', brand: '#E11D48', canvas: '#FAFAFA', ink: '#0F172A',
        muted: '#64748B', line: '#E2E8F0', success: '#1FA66A', rating: '#F4B400'
      },
      fontFamily: {
        sans: ['Inter_400Regular'], medium: ['Inter_600SemiBold'], display: ['RobotoCondensed_700Bold']
      }
    }
  },
  plugins: []
};
