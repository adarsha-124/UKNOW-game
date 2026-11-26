/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#0D0F14',
        surface: '#141720',
        uknow: {
          red: '#FF3355',
          blue: '#1E88FF',
          green: '#00D97E',
          yellow: '#FFD12A',
        },
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Space Grotesk"', '"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        'neon-red': '0 0 24px rgba(255, 51, 85, 0.45)',
        'neon-blue': '0 0 24px rgba(30, 136, 255, 0.45)',
        'neon-green': '0 0 24px rgba(0, 217, 126, 0.45)',
        'neon-yellow': '0 0 24px rgba(255, 209, 42, 0.45)',
        'glass': '0 8px 32px rgba(0, 0, 0, 0.45)',
      },
      animation: {
        'pulse-danger': 'pulseDanger 1.2s ease-in-out infinite',
        'shimmer': 'shimmer 3.5s linear infinite',
      },
      keyframes: {
        pulseDanger: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(255, 51, 85, 0.5)' },
          '50%': { boxShadow: '0 0 24px 6px rgba(255, 51, 85, 0.35)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
          '100%': { backgroundPosition: '0% 50%' },
        },
      },
    },
  },
  plugins: [],
};
