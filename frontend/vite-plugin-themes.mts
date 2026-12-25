import { type Plugin } from 'vite';

const VIRTUAL_ID = 'virtual:themes';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;
const UI_KIT_STYLES = /@wirenboard\/ui-kit\/dist\/assets\/styles\/index\.css$/;

// The stylesheets each theme needs: "system" switches between light and dark after the OS.
const THEME_STYLES: Record<string, string[]> = {
  light: ['light'],
  dark: ['dark'],
  system: ['light', 'dark'],
  bootstrap: ['bootstrap'],
};

// Generates `virtual:themes` exporting the listed themes and drops the stylesheets of the unlisted ones
// from the global styles of @wirenboard/ui-kit, so they never reach the bundle.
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
  const styles = new Set(names.flatMap((name) => THEME_STYLES[name]));

  let isUiKitFiltered = false;

  return {
    name: 'wb-themes',
    enforce: 'pre',
    resolveId: (id) => (id === VIRTUAL_ID ? RESOLVED_ID : undefined),
    load: (id) => (id === RESOLVED_ID ? `export default ${JSON.stringify(names)};\n` : undefined),
    transform(code, id) {
      if (!UI_KIT_STYLES.test(id.split('?')[0])) {
        return undefined;
      }
      const missing = Object.values(THEME_STYLES).flat()
        .find((style) => !code.includes(`@import 'themes/${style}.css';`));
      if (missing) {
        throw new Error(`THEMES: no import of the "${missing}" theme in the styles of @wirenboard/ui-kit`);
      }
      isUiKitFiltered = true;
      return code.replace(/@import 'themes\/([a-z]+)\.css';/g, (line, style) => (styles.has(style) ? line : ''));
    },
    generateBundle() {
      if (!isUiKitFiltered) {
        throw new Error('THEMES: the global styles of @wirenboard/ui-kit are not found, check UI_KIT_STYLES');
      }
    },
  };
}
