import { ru } from '@wirenboard/ui-kit';
import { uiKitLanguages } from './ui-kit-languages';

vi.mock('./languages', () => ({
  languages: [
    { code: 'ru', label: 'Русский', dateFormat: 'dd.MM.yyyy' },
    {
      code: 'de',
      label: 'Deutsch',
      dateFormat: 'dd.MM.yyyy',
      dayPickerLocale: { code: 'de' },
      uiKitTranslations: { 'common.buttons.cancel': 'Abbrechen' },
    },
    { code: 'kk', label: 'Қазақша', dateFormat: 'dd.MM.yyyy' },
  ],
}));

describe('uiKitLanguages', () => {
  const byCode = (code: string) => uiKitLanguages.find((language) => language.code === code);

  test('a language built into the package takes the strings of the package', () => {
    expect(byCode('ru').translations).toBe(ru.translations);
  });

  test('another language brings its own strings, calendar locale and date format', () => {
    expect(byCode('de')).toEqual({
      code: 'de',
      label: 'Deutsch',
      dateFormat: 'dd.MM.yyyy',
      dayPickerLocale: { code: 'de' },
      translations: { 'common.buttons.cancel': 'Abbrechen' },
    });
  });

  test('a language without strings for the package gets none, so the package falls back to English', () => {
    expect(byCode('kk').translations).toEqual({});
  });
});
