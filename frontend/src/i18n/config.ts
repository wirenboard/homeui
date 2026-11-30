import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { defaultLanguage, detectLanguage, languages } from './languages';

i18n.use(initReactI18next).init({
  fallbackLng: defaultLanguage.code,
  supportedLngs: languages.map(({ code }) => code),
  lng: detectLanguage().code,
  resources: Object.fromEntries(languages.map(({ code, translations }) => [code, { translations }])),
  defaultNS: 'translations',
  react: {
    transSupportBasicHtmlNodes: true,
  },
});

i18n.languages = languages.map(({ code }) => code);

document.documentElement.lang = i18n.language;
i18n.on('languageChanged', (lang) => {
  document.documentElement.lang = lang;
});

export default i18n;
