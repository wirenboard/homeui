import { existsSync } from 'fs';
import path from 'path';
import { type Plugin } from 'vite';

const VIRTUAL_ID = 'virtual:languages';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;
const LANGUAGES_DIR = path.resolve(import.meta.dirname, 'src/i18n/languages');

// Generates `virtual:languages` importing only the listed languages,
// so the unlisted ones (translations, date/chart/json-editor locales) never reach the bundle.
export function languagesPlugin(languages: string): Plugin {
  const codes = (languages || '').split(',').map((code) => code.trim()).filter(Boolean);
  if (!codes.length) {
    throw new Error('LANGUAGES must list at least one language, e.g. "en,ru"');
  }
  const files = codes.map((code) => {
    const file = path.join(LANGUAGES_DIR, `${code}.ts`);
    if (!/^[a-z]{2,3}(-[A-Za-z0-9]+)?$/.test(code) || !existsSync(file)) {
      throw new Error(`LANGUAGES: unknown language "${code}", expected src/i18n/languages/${code}.ts`);
    }
    return file;
  });

  return {
    name: 'wb-languages',
    resolveId: (id) => (id === VIRTUAL_ID ? RESOLVED_ID : undefined),
    load(id) {
      if (id !== RESOLVED_ID) {
        return undefined;
      }
      const imports = files.map((file, i) => `import lang${i} from ${JSON.stringify(file)};`);
      return `${imports.join('\n')}\nexport default [${files.map((_, i) => `lang${i}`).join(', ')}];\n`;
    },
  };
}
