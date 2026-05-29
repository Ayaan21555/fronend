/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        "emerald-vibrant": "#10B981",
        "forest-green": "#1A2E23",
        "warm-orange": "#F97316",
        "golden-yellow": "#EABB00",
      },
      animation: {
        'pulse-glow': 'pulseGlow 2s infinite ease-in-out',
        'soundwave-1': 'soundwave 1s ease-in-out infinite alternate',
        'soundwave-2': 'soundwave 0.8s ease-in-out infinite alternate 0.2s',
        'soundwave-3': 'soundwave 1.2s ease-in-out infinite alternate 0.4s',
        'soundwave-4': 'soundwave 0.9s ease-in-out infinite alternate 0.1s',
      },
      keyframes: {
        pulseGlow: {
          '0%, 100%': { transform: 'scale(1)', boxShadow: '0 0 0 0px rgba(16, 185, 129, 0.4)' },
          '50%': { transform: 'scale(1.05)', boxShadow: '0 0 25px 8px rgba(16, 185, 129, 0.1)' },
        },
        soundwave: {
          '0%': { height: '6px' },
          '100%': { height: '28px' },
        }
      }
    },
  },
  plugins: [],
}
