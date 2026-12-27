import { defineConfig } from 'vitest/config';

export default defineConfig({
  // tsconfig.json leaves JSX for Next to compile, so tests must compile it themselves
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    globals: true,
  },
});
