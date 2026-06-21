/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eff6ff',
          100: '#dbeafe',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
        },
        risk: {
          low: '#16a34a',
          medium: '#ca8a04',
          review: '#ea580c',
          high: '#dc2626',
        },
      },
    },
  },
  plugins: [],
};
