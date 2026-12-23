import { type DayPickerLocale } from '@daypicker/react';
import { type Locale } from 'date-fns';

export interface Language {
  code: string;
  // Shown in the language pickers, in the language itself.
  label: string;
  translations: Record<string, unknown>;
  // date-fns locale for formatted dates (e.g. the history table).
  dateLocale: Locale;
  dayPickerLocale: DayPickerLocale;
  // date-fns pattern of a numeric date; the date input mask is derived from it.
  dateFormat: string;
  // plotly.js-locales entry; omitted for English, which plotly has built in.
  plotlyLocale?: object;
  // json-editor UI strings; omitted for English, which json-editor has built in.
  jsonEditorTranslation?: Record<string, string>;
  // CodeMirror UI strings keyed by their English text; omitted for English, which CodeMirror has built in.
  codeEditorPhrases?: Record<string, string>;
}
