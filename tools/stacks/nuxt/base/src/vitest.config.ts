import { defineConfig } from 'vitest/config';

// Plain Vitest for server utils and pure logic.
// Component tests that need the Nuxt runtime: add @nuxt/test-utils (environment: 'nuxt').
export default defineConfig({
  test: {
    environment: 'node',
    include: ['server/**/*.test.ts', 'shared/**/*.test.ts', 'app/**/*.test.ts'],
  },
});
