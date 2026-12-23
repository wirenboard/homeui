// @vitest-environment happy-dom
import { defaultLanguage, detectLanguage } from '.';

// The build's languages come from LANGUAGES in .env.default, which a vendor build narrows
vi.mock('virtual:languages', async () => ({
  default: [(await import('@/i18n/languages/en')).default, (await import('@/i18n/languages/ru')).default],
}));

const setBrowserLanguages = (tags: string[]) => {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(tags);
};

describe('detectLanguage', () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  test('defaults to English', () => {
    expect(defaultLanguage.code).toBe('en');
  });

  test('a language chosen in the UI wins over the browser preferences', () => {
    localStorage.setItem('language', 'en');
    setBrowserLanguages(['ru-RU', 'ru']);
    expect(detectLanguage().code).toBe('en');
  });

  test('without a stored choice, takes the first browser-preferred language in the build, by base tag', () => {
    setBrowserLanguages(['de-DE', 'ru-RU', 'en-US']);
    expect(detectLanguage().code).toBe('ru');
  });

  test('a stored language missing from the build is ignored in favour of the browser preferences', () => {
    localStorage.setItem('language', 'xx');
    setBrowserLanguages(['ru']);
    expect(detectLanguage().code).toBe('ru');
  });

  test('matches browser tags case-insensitively', () => {
    setBrowserLanguages(['RU-ru']);
    expect(detectLanguage().code).toBe('ru');
  });

  test('uses navigator.language when the browser has no navigator.languages', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(undefined);
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('ru-RU');
    expect(detectLanguage().code).toBe('ru');
  });

  test('uses navigator.language when navigator.languages is empty', () => {
    setBrowserLanguages([]);
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('ru-RU');
    expect(detectLanguage().code).toBe('ru');
  });

  test('falls back to English when no browser-preferred language is in the build', () => {
    setBrowserLanguages(['de-DE', 'fr']);
    expect(detectLanguage().code).toBe('en');
  });
});
