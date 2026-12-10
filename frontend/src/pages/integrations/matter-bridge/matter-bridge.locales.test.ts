import en from '@/i18n/locales/en.json';
import ru from '@/i18n/locales/ru.json';

// The page tests mock `t`, so a wrong word of the page shows up here or nowhere.
const LANGUAGES = [{ language: 'ru', bundle: ru }, { language: 'en', bundle: en }];
// Not `typeof ru`: some other section of ru.json is short of keys en.json has, so the two are not one type.
const labelsOf = (bundle: Record<string, any>) => bundle['matter-bridge'].labels as Record<string, string>;
const buttonsOf = (bundle: Record<string, any>) => bundle['matter-bridge'].buttons as Record<string, string>;
// Russian has three plural forms of a text and English two or one: they are one text of one key.
const keyOf = (key: string) => key.replace(/_(zero|one|two|few|many|other)$/, '');
const wordsOf = (bundle: Record<string, any>) => [
  ...Object.entries(labelsOf(bundle)).map(([key, text]) => [`labels.${keyOf(key)}`, text]),
  ...Object.entries(buttonsOf(bundle)).map(([key, text]) => [`buttons.${keyOf(key)}`, text]),
];

describe('the reasons a part is not given to Matter', () => {
  // REASONS of src/matter/endpoints.js of the bridge, another repository, kept by hand, less the two set only on a
  // device not given, which never reaches the list: adapter_off and adapter_unset, a device only counted.
  const REASON_CODES = [
    'type_unsupported', 'type_held', 'role_missing', 'command_missing',
    'control_readonly',
    'scale_broken', 'unit_unknown', 'build_failed', 'role_unused', 'role_needs_others', 'silent', 'control_gone',
    'tail_repeated',
  ];

  // A phrase stands after the dash of its line and after a colon in the details: a dash of its own reads as a third piece.
  it.each(LANGUAGES)(
    'keeps one small $language phrase per reason the bridge can put in the list, with no dash or full stop',
    ({ bundle }) => {
      const phrases = Object.entries(labelsOf(bundle)).filter(([key]) => key.startsWith('reason-'));

      expect(phrases.map(([key]) => key.slice('reason-'.length)).sort()).toEqual([...REASON_CODES].sort());
      expect(phrases.filter(([, phrase]) => / [-–—] |\.$|^\p{Lu}/u.test(phrase))).toEqual([]);
    },
  );
});

describe('what the page puts into its words', () => {
  // Each name put into a text as [section.key, dash, name], once for all plural forms: `{{- name}}` goes in unescaped.
  const placeholdersOf = (bundle: Record<string, any>) => [...new Set(wordsOf(bundle)
    .flatMap(([key, text]) => [...text.matchAll(/\{\{(-?)\s*(\w+)\s*\}\}/g)]
      .map(([, dash, name]) => [key, dash, name].join(' '))))]
    .sort()
    .map((joined) => joined.split(' '));

  // i18next escapes what it puts in and React escapes again: "/var/lib" came out as "&#x2F;var&#x2F;lib".
  it.each(LANGUAGES)('escapes nothing but its own numbers and carries no escaped entity in $language', ({ bundle }) => {
    const NUMBERS = ['count', 'of', 'index', 'revision', 'shown', 'left'];

    expect(placeholdersOf(bundle).filter(([, dash, name]) => !dash && !NUMBERS.includes(name))).toEqual([]);
    expect(wordsOf(bundle).filter(([, text]) => /&#x[0-9a-f]+;/i.test(text))).toEqual([]);
  });

  it('keeps the same placeholders in each text of ru and en', () => {
    expect(placeholdersOf(en)).toEqual(placeholdersOf(ru));
  });
});

describe('the words of the page', () => {
  it('keeps the same keys in ru and en', () => {
    const keysOf = (bundle: Record<string, any>) => [
      Object.keys(bundle['matter-bridge']).sort(), [...new Set(Object.keys(labelsOf(bundle)).map(keyOf))].sort(),
      [...new Set(Object.keys(buttonsOf(bundle)).map(keyOf))].sort(),
    ];

    expect(keysOf(en)).toEqual(keysOf(ru));
  });

  // A broken file is mended by hand, not on a page; its copy is named only by what the bridge says of it.
  it.each(LANGUAGES)('links no page and promises no copy for an unread file in $language', ({
    bundle,
  }) => {
    const labels = labelsOf(bundle);

    expect(['network-config_unread-do', 'network-device_metadata_unread-do']
      .filter((key) => labels[key].includes('<link>'))).toEqual([]);
    expect(['network-device_metadata_unread-do', 'device-metadata-error', 'device-metadata-error-short']
      .filter((key) => labels[key].includes('.bad'))).toEqual([]);
  });

  // The page says "a new fabric", not "a window"; no one ecosystem is named beside the others that fit as well.
  it.each(LANGUAGES)('does not speak of a window or name Alice in $language', ({ bundle }) => {
    expect(wordsOf(bundle).filter(([, text]) => /окн|window|алис|alice/i.test(text))).toEqual([]);
  });
});
