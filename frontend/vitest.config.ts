import { readFileSync } from 'fs';
import path from 'path';
import { parse } from 'dotenv';
import svgr from 'vite-plugin-svgr';
import { defineConfig } from 'vitest/config';
import { languagesPlugin } from './vite-plugin-languages';
import { themesPlugin } from './vite-plugin-themes';

const defaults = parse(readFileSync(path.resolve(__dirname, '.env.default')));

export default defineConfig({
  plugins: [
    svgr({ include: '**/*.svg' }),
    // Tests always see the full default language and theme sets, regardless of a local .env
    languagesPlugin(defaults.LANGUAGES),
    themesPlugin(defaults.THEMES),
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
    pool: 'threads',
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/**/*.d.ts', 'src/test/**'],
    },
  },
});
