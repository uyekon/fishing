export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--canvas)',
        sidebar: 'var(--sidebar)',
        surface: 'var(--surface)',
        ink: 'var(--ink)',
        muted: 'var(--muted)',
        line: 'var(--line)',
        accent: 'var(--accent)',
      },
      fontFamily: { reading: 'var(--font-reading)' },
      maxWidth: { reading: 'var(--reading-width)' },
    },
  },
  plugins: [],
};
