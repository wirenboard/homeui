import legacy, { type Options } from '@vitejs/plugin-legacy';
import { type Plugin } from 'vite';

const LANGUAGE_SERVICE = /\/src\/stores\/rules\/language-service\/index\.ts$/;
const EXPORT_NAME = 'createLanguageService';
const STUB = `export const ${EXPORT_NAME} = () => null;\n`;

// @vitejs/plugin-legacy that keeps TypeScript, used by the rules editor, away from Babel: it takes too much memory.
// Old browsers get a stub, the editor works without the language service. For the modern ones Babel only looks for
// polyfills, and TypeScript needs none.
export function legacyPlugin(options: Options): Plugin[] {
  const plugins = legacy(options) as Plugin[];
  const plugin = plugins.find(({ name }) => name === 'vite:legacy-post-process');
  if (typeof plugin?.renderChunk !== 'function') {
    throw new Error('@vitejs/plugin-legacy has changed, check vite-plugin-legacy.mts');
  }
  const renderChunk = plugin.renderChunk;

  plugin.renderChunk = function (code, chunk, ...rest) {
    if (!LANGUAGE_SERVICE.test(chunk.facadeModuleId ?? '')) {
      return renderChunk.call(this, code, chunk, ...rest);
    }
    // Something else in the chunk would be missing in old browsers
    if (chunk.exports.join() !== EXPORT_NAME) {
      throw new Error(`The language service chunk must export only ${EXPORT_NAME}, got ${chunk.exports.join(', ')}`);
    }
    return chunk.fileName.includes('-legacy') ? renderChunk.call(this, STUB, chunk, ...rest) : null;
  };
  return plugins;
}
