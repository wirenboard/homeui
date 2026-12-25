import { readFileSync } from 'fs';
import path from 'path';
import { parse } from 'dotenv';
import { defineConfig } from 'vitest/config';
import { languagesPlugin } from './vite-plugin-languages.mts';
import { testDepsBundlePlugin } from './vite-plugin-test-deps-bundle.mts';
import { themesPlugin } from './vite-plugin-themes.mts';

const defaults = parse(readFileSync(path.resolve(import.meta.dirname, '.env.default')));

export default defineConfig({
  plugins: [
    // Tests always see the full default language and theme sets, regardless of a local .env
    languagesPlugin(defaults.LANGUAGES),
    themesPlugin(defaults.THEMES),
    testDepsBundlePlugin(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    globals: true,
    setupFiles: ['./src/test/setup-components.ts'],
    // vmThreads broke react-router-dom's CJS/ESM interop (vitest can't execute the "module-sync"
    // condition's ESM file inside its CJS shim) - back to the per-file-isolated default pool
    pool: 'threads',
    // On CI the tests run alongside eslint, tsc and pylint, all workers on every core starve each other
    maxWorkers: '50%',
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/**/*.d.ts', 'src/test/**'],
    },
  },
});
