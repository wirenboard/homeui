import en from '@/i18n/locales/en.json';
import ru from '@/i18n/locales/ru.json';

const LANGUAGES = [{ language: 'ru', bundle: ru }, { language: 'en', bundle: en }];
const labelsOf = (bundle: Record<string, any>) => bundle['matter-bridge'].labels as Record<string, string>;
const buttonsOf = (bundle: Record<string, any>) => bundle['matter-bridge'].buttons as Record<string, string>;
const keyOf = (key: string) => key.replace(/_(zero|one|two|few|many|other)$/, '');
const wordsOf = (bundle: Record<string, any>) => [
  ...Object.entries(labelsOf(bundle)).map(([key, text]) => [`labels.${keyOf(key)}`, text]),
  ...Object.entries(buttonsOf(bundle)).map(([key, text]) => [`buttons.${keyOf(key)}`, text]),
];

describe('the reasons a part is not exposed to Matter', () => {
  // REASONS of the bridge, kept by hand, less exposure_off and exposure_unset: the page does not show those.
  const REASON_CODES = [
    'type_unsupported', 'type_held', 'role_missing', 'command_missing',
    'control_readonly',
    'scale_broken', 'unit_unknown', 'build_failed', 'role_unused', 'role_needs_others', 'silent', 'control_gone',
    'tail_repeated', 'too_many_parts',
  ];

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
  // REFUSALS of the bridge, kept by hand, less those said by its own phrase, by setting-locked-* or by network-*.
  const REFUSAL_CODES = [
    'not_started', 'window_busy', 'pairing_now', 'window_open', 'no_app', 'no_stable_id', 'failed',
    'part_unknown', 'matter_type_unknown', 'device_metadata_unread',
  ];
  const ACTIONS = ['unpair', 'label', 'check', 'pair', 'close', 'new_code', 'reset', 'settings', 'matter-type'];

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
  const placeholdersOf = (bundle: Record<string, any>) => [...new Set(wordsOf(bundle)
    .flatMap(([key, text]) => [...text.matchAll(/\{\{(-?)\s*(\w+)\s*\}\}/g)]
      .map(([, dash, name]) => [key, dash, name].join(' '))))]
    .sort()
    .map((joined) => joined.split(' '));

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

  it.each(LANGUAGES)('names the service wherever it sends to its journal in $language', ({ bundle }) => {
    expect(wordsOf(bundle).filter(([, text]) => /журнал\S* сервиса|journal of the service|service journal/i.test(text)))
      .toEqual([]);
    expect(wordsOf(bundle).filter(([, text]) => /системн\S* журнал|system (journal|log)/i.test(text))
      .filter(([, text]) => !text.includes('wb-mqtt-matter-bridge'))).toEqual([]);
  });

  it.each(LANGUAGES)('does not speak of a window or name Alice in $language', ({ bundle }) => {
    expect(wordsOf(bundle).filter(([, text]) => /окн|window|алис|alice/i.test(text))).toEqual([]);
  });
});
