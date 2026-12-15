import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node22',
  clean: true,
  sourcemap: true,
  // The shared package ships TypeScript source, so it must be bundled in.
  noExternal: ['@wfm/shared'],
});
