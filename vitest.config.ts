import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    exclude: ['src/integration/**/*.int.test.ts'],
    environment: 'node',
    globals: false,
    reporters: ['default'],
  },
});
