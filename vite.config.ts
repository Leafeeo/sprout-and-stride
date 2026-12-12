import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

// base is './' so the build works from any GitHub Pages sub-path.
export default defineConfig({
  base: './',
  plugins: [preact()],
  build: { target: 'safari16', sourcemap: false },
  test: {
    globals: true,
    environment: 'happy-dom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
  },
});
