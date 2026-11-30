import languages from 'virtual:languages';
import { type Language } from '../types';

export { languages };

// Browsers differ in tag case (pt-BR vs pt-br).
const findLanguage = (code: string | null | undefined): Language | undefined =>
  languages.find((language) => language.code.toLowerCase() === code?.toLowerCase());

export const defaultLanguage: Language = findLanguage('en') ?? languages[0];

export const getLanguage = (code: string | null | undefined): Language => findLanguage(code) ?? defaultLanguage;

// The language chosen in the UI wins; until then, the first browser-preferred language this build has.
export const detectLanguage = (): Language => {
  const candidates = [
    localStorage.getItem('language'),
    // Older browsers served by the legacy bundle, and some WebViews, have only navigator.language.
    ...(navigator.languages?.length ? navigator.languages : [navigator.language])
      .flatMap((tag) => [tag, tag?.split('-')[0]]),
  ];
  return candidates.map(findLanguage).find(Boolean) ?? defaultLanguage;
};

export const getDateMask = (language: Language): string => language.dateFormat.replace(/[a-z]/gi, '0');
