import { enGB } from '@daypicker/react/locale/en-GB';
import { enUS } from 'date-fns/locale/en-US';
import translations from '../locales/en.json';
import { type Language } from '../types';

export default {
  code: 'en',
  label: 'English',
  translations,
  dateLocale: enUS,
  dayPickerLocale: enGB,
  dateFormat: 'dd/MM/yyyy',
} satisfies Language;
