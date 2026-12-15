const react = require('@vitejs/plugin-react');

module.exports = {
  plugins: [react()],
  resolve: {
    alias: {
      '@': '/src',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    clearMocks: true,
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
};
