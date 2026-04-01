/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        bg: '#020617',
        surface: '#0f172a',
        border: '#1e293b',
        text: '#f8fafc',
        muted: '#94a3b8',
      },
    },
  },
  plugins: [],
}
