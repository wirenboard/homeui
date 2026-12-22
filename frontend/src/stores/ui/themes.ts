import builtThemes from 'virtual:themes';
import { Theme } from './types';

// The themes bundled into this build (THEMES env var), in its order.
export const themes: Theme[] = builtThemes;

export const defaultTheme: Theme = themes.includes(Theme.Light) ? Theme.Light : themes[0];

// The theme chosen in the UI, unless this build no longer has it.
export const detectTheme = (): Theme => {
  const stored = localStorage.getItem('theme') as Theme;
  return themes.includes(stored) ? stored : defaultTheme;
};
