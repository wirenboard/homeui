import { defaultLanguages, findLanguage, type Language } from '@wirenboard/ui-kit';
import { languages } from './languages';

export const uiKitLanguages: Language[] = languages.map((
  { code, label, dayPickerLocale, dateFormat, uiKitTranslations },
) => ({
  code,
  label,
  dayPickerLocale,
  dateFormat,
  translations: uiKitTranslations ?? findLanguage(defaultLanguages, code)?.translations ?? {},
}));
