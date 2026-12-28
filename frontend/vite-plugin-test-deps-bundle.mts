import path from 'path';
import { build, type Plugin } from 'vite';

const MODULES_DIR = path.resolve(import.meta.dirname, 'node_modules');
const OUT_DIR = path.join(MODULES_DIR, '.cache/test-deps-bundle');

const emptyCss: Plugin = {
  name: 'empty-css',
  enforce: 'pre',
  load: (id) => (id.endsWith('.css') ? { code: '', moduleType: 'js' } : null),
};

/**
 * For tests only. Every test file evaluates its imports anew, and these packages consist of hundreds of files
 * (the UI kit brings in date-fns too), which takes seconds. Bundled into a few files they load in ~50 ms.
 */
export const testDepsBundlePlugin = (): Plugin => ({
  name: 'test-deps-bundle',
  async config() {
    await build({
      configFile: false,
      logLevel: 'warn',
      plugins: [emptyCss],
      build: {
        outDir: OUT_DIR,
        // A parallel run may be reading these files
        emptyOutDir: false,
        copyPublicDir: false,
        minify: false,
        target: 'esnext',
        lib: {
          entry: {
            'ui-kit': path.join(MODULES_DIR, '@wirenboard/ui-kit/dist/index.js'),
            'ui-kit-icons': path.join(MODULES_DIR, '@wirenboard/ui-kit/dist/icons/index.js'),
            'date-fns': path.join(MODULES_DIR, 'date-fns/index.js'),
          },
          formats: ['es'],
        },
        rolldownOptions: {
          external: [/^react($|\/)/, /^react-dom($|\/)/],
          output: { entryFileNames: '[name].mjs', chunkFileNames: '[name]-[hash].mjs' },
        },
      },
    });

    return {
      resolve: {
        alias: [
          { find: /^@wirenboard\/ui-kit$/, replacement: path.join(OUT_DIR, 'ui-kit.mjs') },
          { find: /^@wirenboard\/ui-kit\/icons$/, replacement: path.join(OUT_DIR, 'ui-kit-icons.mjs') },
          { find: /^date-fns$/, replacement: path.join(OUT_DIR, 'date-fns.mjs') },
        ],
      },
    };
  },
});
