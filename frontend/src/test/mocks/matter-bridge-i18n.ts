import type { Mock } from 'vitest';

// Like the shared mock in setup-components.ts, but a sentence shows what it was given: 'key(name=value|…)'.
// A key of what to do (`*-do`) carries the markup of its link, as the real words do.
const t = (key: string, params: Record<string, unknown> = {}) => {
  const given = Object.entries(params)
    .filter(([name]) => name !== 'defaultValue')
    .map(([name, value]) => `${name}=${value}`);
  const said = given.length > 0 ? `${key}(${given.join('|')})` : key;
  return key.endsWith('-do') ? `<link>${said}</link>` : said;
};

const i18n = { language: 'en', changeLanguage: vi.fn() as Mock, t };

export const useTranslation = () => ({ t, i18n });
export const Trans = ({ children }: { children?: unknown }) => children;
export const initReactI18next = { type: '3rdParty', init: vi.fn() as Mock };
