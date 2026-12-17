import { ru as dayPickerLocale } from '@daypicker/react/locale/ru';
import { ru as dateLocale } from 'date-fns/locale/ru';
import plotlyLocale from 'plotly.js-locales/ru';
import { CodeEditorRussianPhrases } from '@/components/code-editor/phrases-ru';
import { JsonEditorRussianTranslation } from '@/components/json-editor/extensions/json-editor-ru';
import translations from '../locales/ru.json';
import { type Language } from '../types';

export default {
  code: 'ru',
  label: 'Русский',
  translations,
  dateLocale,
  dayPickerLocale,
  dateFormat: 'dd.MM.yyyy',
  plotlyLocale,
  jsonEditorTranslation: JsonEditorRussianTranslation,
  codeEditorPhrases: CodeEditorRussianPhrases,
} satisfies Language;
