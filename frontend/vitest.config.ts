import { readFileSync } from 'fs';
import path from 'path';
import { parse } from 'dotenv';
import svgr from 'vite-plugin-svgr';
import { defineConfig } from 'vitest/config';
import { languagesPlugin } from './vite-plugin-languages';

export default defineConfig({
  plugins: [
    svgr({ include: '**/*.svg' }),
    // Tests always see the full default language set, regardless of a local .env
    languagesPlugin(parse(readFileSync(path.resolve(__dirname, '.env.default'))).LANGUAGES),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  css: false,
  test: {
    globals: true,
    setupFiles: ['./src/test/setup-components.ts'],
    // Isolated like threads, but node_modules and happy-dom load once per worker instead of once per file
    pool: 'vmThreads',
    vmMemoryLimit: '300MB',
    // On CI the tests run alongside eslint, tsc and pylint, all workers on every core starve each other
    maxWorkers: '50%',
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/**/*.d.ts', 'src/test/**'],
    },
  },
});
