import path from 'path';
import { type Plugin } from 'vite';

const VIRTUAL_ID = 'virtual:themes';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;
const THEMES_DIR = path.resolve(import.meta.dirname, 'src/assets/styles/themes');

// The stylesheets each theme needs: "system" switches between light and dark after the OS.
const THEME_STYLES: Record<string, string[]> = {
  light: ['light'],
  dark: ['dark'],
  system: ['light', 'dark'],
  bootstrap: ['bootstrap'],
};

// Generates `virtual:themes` exporting the listed themes and importing only their stylesheets,
// so the unlisted ones never reach the bundle.
export function themesPlugin(themes: string): Plugin {
  const names = [...new Set((themes || '').split(',').map((name) => name.trim()).filter(Boolean))];
  if (!names.length) {
    throw new Error('THEMES must list at least one theme, e.g. "light,dark,system,bootstrap"');
  }
  names.forEach((name) => {
    if (!Object.hasOwn(THEME_STYLES, name)) {
      throw new Error(`THEMES: unknown theme "${name}", expected one of ${Object.keys(THEME_STYLES).join(', ')}`);
    }
  });
  const files = [...new Set(names.flatMap((name) => THEME_STYLES[name]))]
    .map((style) => path.join(THEMES_DIR, `${style}.css`));

  return {
    name: 'wb-themes',
    resolveId: (id) => (id === VIRTUAL_ID ? RESOLVED_ID : undefined),
    load(id) {
      if (id !== RESOLVED_ID) {
        return undefined;
      }
      const imports = files.map((file) => `import ${JSON.stringify(file)};`);
      return `${imports.join('\n')}\nexport default ${JSON.stringify(names)};\n`;
    },
  };
}
