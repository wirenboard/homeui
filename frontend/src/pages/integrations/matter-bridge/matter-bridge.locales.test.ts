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

describe('the reasons a part is not exposed to Matter', () => {
  // REASONS of src/matter/endpoints.js of the bridge, another repository, kept by hand, less the two set only on a
  // device whose exposure is off, which the page does not show, only counts: exposure_off and exposure_unset.
  const REASON_CODES = [
    'type_unsupported', 'type_held', 'role_missing', 'command_missing',
    'control_readonly',
    'scale_broken', 'unit_unknown', 'build_failed', 'role_unused', 'role_needs_others', 'silent', 'control_gone',
    'tail_repeated', 'too_many_parts',
  ];

  // A phrase follows a dash or a colon: a dash of its own reads as a third piece.
  it.each(LANGUAGES)(
    'keeps one small $language phrase per reason the page can show, with no dash or full stop',
    ({ bundle }) => {
      const phrases = Object.entries(labelsOf(bundle)).filter(([key]) => key.startsWith('reason-'));

      expect(phrases.map(([key]) => key.slice('reason-'.length)).sort()).toEqual([...REASON_CODES].sort());
      expect(phrases.filter(([, phrase]) => / [-–—] |\.$|^\p{Lu}/u.test(phrase))).toEqual([]);
    },
  );
});

describe('the refusals of a request', () => {
  // REFUSALS of src/refusals.js of the bridge, kept by hand, less those said otherwise: bad_request and
  // another_site by the bridge's own phrase, remaking, paired and pairing by setting-locked-*, the codes of
  // network_error by network-*.
  const REFUSAL_CODES = [
    'not_started', 'window_busy', 'pairing_now', 'window_open', 'no_app', 'no_stable_id', 'failed',
  ];
  // MatterBridgeAction: what the store keeps a refusal of.
  const ACTIONS = ['unpair', 'label', 'check', 'pair', 'close', 'new_code', 'reset', 'settings'];

  // A phrase follows "<action> failed:".
  it.each(LANGUAGES)('keeps one small $language phrase per code of a refusal, with no dash or full stop', ({
    bundle,
  }) => {
    const phrases = Object.entries(labelsOf(bundle)).filter(([key]) => key.startsWith('refusal-'));

    expect(phrases.map(([key]) => key.slice('refusal-'.length)).sort()).toEqual([...REFUSAL_CODES].sort());
    expect(phrases.filter(([, phrase]) => / [-–—] |\.$|^\p{Lu}/u.test(phrase))).toEqual([]);
  });

  it.each(LANGUAGES)('says in $language what failed for every request, with no full stop', ({ bundle }) => {
    const heads = Object.entries(labelsOf(bundle)).filter(([key]) => key.startsWith('refused-'));

    expect(heads.map(([key]) => key.slice('refused-'.length)).sort()).toEqual([...ACTIONS].sort());
    expect(heads.filter(([, head]) => /[.:]$/.test(head))).toEqual([]);
  });
});

describe('the readings of a part', () => {
  // The words of a reading of the bridge (the contract of /status), kept by hand.
  const WORDS = [
    'on', 'off', 'closed', 'open', 'leak', 'dry', 'smoke', 'clear', 'motion', 'no_motion', 'occupied', 'empty',
    'single', 'double', 'triple', 'long', 'not_pressed', 'open_by', 'below',
    'air_good', 'air_moderate', 'air_poor', 'air_unknown',
  ];
  const WITH_NUMBER = ['open_by', 'below', 'air_good', 'air_moderate', 'air_poor', 'air_unknown'];

  it.each(LANGUAGES)('keeps a $language word per word of the bridge, the number and its unit in those with one', ({
    bundle,
  }) => {
    const words = Object.entries(labelsOf(bundle)).filter(([key]) => key.startsWith('reading-'));

    expect(words.map(([key]) => key.slice('reading-'.length)).sort()).toEqual([...WORDS].sort());
    expect(words.filter(([key]) => WITH_NUMBER.includes(key.slice('reading-'.length)))
      .filter(([, word]) => !word.includes('{{- value}} {{- unit}}'))).toEqual([]);
  });
});

describe('what the page puts into its words', () => {
  // Each name put into a text as [section.key, dash, name], once for all plural forms: `{{- name}}` goes in unescaped.
  const placeholdersOf = (bundle: Record<string, any>) => [...new Set(wordsOf(bundle)
    .flatMap(([key, text]) => [...text.matchAll(/\{\{(-?)\s*(\w+)\s*\}\}/g)]
      .map(([, dash, name]) => [key, dash, name].join(' '))))]
    .sort()
    .map((joined) => joined.split(' '));

  // i18next and React both escape: free text goes in as `{{- name}}`.
  it.each(LANGUAGES)('escapes nothing but its own numbers and carries no escaped entity in $language', ({ bundle }) => {
    const NUMBERS = ['count', 'of', 'index', 'data', 'interaction', 'shown', 'left'];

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

  // A file unread since the start is mended by hand, one broken later by a switch thrown in the configurator;
  // the copy of the broken file is named only by what the bridge says of it.
  it.each(LANGUAGES)('links the configurator only where it mends the file, and promises no copy, in $language', ({
    bundle,
  }) => {
    const labels = labelsOf(bundle);

    expect(['network-config_unread-do', 'network-device_metadata_unread-do']
      .filter((key) => labels[key].includes('<link>'))).toEqual([]);
    expect(labels['network-device_metadata_unread-do-held']).toContain('<link>');
    expect(['network-device_metadata_unread-do', 'network-device_metadata_unread-do-held', 'device-metadata-error']
      .filter((key) => labels[key].includes('.bad'))).toEqual([]);
  });

  // "The journal of the service" leaves the reader to guess which service.
  it.each(LANGUAGES)('names the service wherever it sends to its journal in $language', ({ bundle }) => {
    expect(wordsOf(bundle).filter(([, text]) => /журнал\S* сервиса|journal of the service|service journal/i.test(text)))
      .toEqual([]);
    expect(wordsOf(bundle).filter(([, text]) => /системн\S* журнал|system (journal|log)/i.test(text))
      .filter(([, text]) => !text.includes('wb-mqtt-matter-bridge'))).toEqual([]);
  });

  // The page says "a new fabric", not "a window"; no one ecosystem is named beside the others that fit as well.
  it.each(LANGUAGES)('does not speak of a window or name Alice in $language', ({ bundle }) => {
    expect(wordsOf(bundle).filter(([, text]) => /окн|window|алис|alice/i.test(text))).toEqual([]);
  });
});
