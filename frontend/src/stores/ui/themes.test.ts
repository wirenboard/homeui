// @vitest-environment happy-dom
import { Theme } from './types';

const loadThemes = async (built: Theme[]) => {
  vi.resetModules();
  vi.doMock('virtual:themes', () => ({ default: built }));
  return import('./themes');
};

describe('themes', () => {
  afterEach(() => {
    localStorage.clear();
    vi.doUnmock('virtual:themes');
  });

  test('without a stored choice, defaults to light', async () => {
    const { detectTheme } = await loadThemes([Theme.Dark, Theme.Light]);
    expect(detectTheme()).toBe(Theme.Light);
  });

  test('a build without light defaults to its first theme', async () => {
    const { detectTheme } = await loadThemes([Theme.Bootstrap, Theme.Dark]);
    expect(detectTheme()).toBe(Theme.Bootstrap);
  });

  test('a theme chosen in the UI wins over the default', async () => {
    localStorage.setItem('theme', Theme.Dark);
    const { detectTheme } = await loadThemes([Theme.Light, Theme.Dark]);
    expect(detectTheme()).toBe(Theme.Dark);
  });

  test('a stored theme missing from the build is ignored in favour of the default', async () => {
    localStorage.setItem('theme', Theme.Bootstrap);
    const { detectTheme } = await loadThemes([Theme.System]);
    expect(detectTheme()).toBe(Theme.System);
  });

  // A vendor build may narrow THEMES in .env.default, so only check they are known themes
  test('the default build has only known themes', async () => {
    vi.resetModules();
    const { themes } = await import('./themes');
    expect(themes.length).toBeGreaterThan(0);
    expect(Object.values(Theme)).toEqual(expect.arrayContaining(themes));
  });
});
