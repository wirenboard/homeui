import en from '@/i18n/locales/en.json';
import ru from '@/i18n/locales/ru.json';

// The words of the page in both languages: the page tests mock `t`, so a wrong word shows up here or nowhere.

// Used by several groups below.
const LANGUAGES = [['ru', ru], ['en', en]] as const;
// Not `typeof ru`: some other section of ru.json is short of keys en.json has, so the two are not one type.
const labelsOf = (bundle: Record<string, any>) => bundle['matter-bridge'].labels as Record<string, string>;
const buttonsOf = (bundle: Record<string, any>) => bundle['matter-bridge'].buttons as Record<string, string>;
// Every text of the page as [section.key, text]: a key both sections have, such as `copied`, is two texts.
const wordsOf = (bundle: Record<string, any>) => [
  ...Object.entries(labelsOf(bundle)).map(([key, text]) => [`labels.${key}`, text]),
  ...Object.entries(buttonsOf(bundle)).map(([key, text]) => [`buttons.${key}`, text]),
];
// Each name put into a text, as [section.key, name].
const placeholdersOf = (bundle: Record<string, any>) => wordsOf(bundle)
  .flatMap(([key, text]) => [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map(([, name]) => [key, name]));

describe('the reasons a part is not given to Matter', () => {
  // REASONS of src/matter/endpoints.js of the bridge, another repository: kept by hand, a new code goes here too.
  const REASON_CODES = [
    'adapter_off', 'type_unsupported', 'type_held', 'role_missing', 'command_missing', 'control_readonly',
    'scale_broken', 'unit_unknown', 'build_failed', 'role_unused', 'role_needs_others', 'silent', 'control_gone',
    'tail_repeated',
  ];

  it.each(LANGUAGES)('has a %s phrase for each reason the bridge gives, no other', (_language, bundle) => {
    const codes = Object.keys(labelsOf(bundle))
      .filter((key) => key.startsWith('reason-'))
      .map((key) => key.slice('reason-'.length));

    expect(codes.sort()).toEqual([...REASON_CODES].sort());
  });

  // A phrase stands after the dash of its line and after a colon in the details: a dash of its own reads as a third piece.
  it.each(LANGUAGES)('says every %s phrase small, with no dash or full stop', (_language, bundle) => {
    const phrases = Object.entries(labelsOf(bundle)).filter(([key]) => key.startsWith('reason-'));

    expect(phrases.filter(([, phrase]) => / [-–—] |\.$|^\p{Lu}/u.test(phrase))).toEqual([]);
  });
});

describe('what the page puts into its words', () => {
  // What the page puts in escaped: counts, the number of a fabric, a revision and the countdown as m:ss.
  const NUMBERS = ['count', 'of', 'index', 'revision', 'shown', 'left'];

  // i18next escapes what it puts in and React escapes again: "/var/lib" came out as "&#x2F;var&#x2F;lib".
  it.each(LANGUAGES)('escapes nothing but its own numbers in %s', (_language, bundle) => {
    expect(placeholdersOf(bundle).filter(([, name]) => !NUMBERS.includes(name))).toEqual([]);
  });

  it.each(LANGUAGES)('carries no entity escaped beforehand in %s', (_language, bundle) => {
    const escaped = wordsOf(bundle).filter(([, text]) => /&#x[0-9a-f]+;/i.test(text));

    expect(escaped).toEqual([]);
  });

  // Free text a person typed or a program wrote: the rule above holds only while the sentence still puts it in.
  it.each([
    ['config-error', 'error'],
    ['network-error', 'reason'],
    ['network-device_metadata_unread', 'path'],
    ['device-metadata-error', 'path'],
    ['device-metadata-error', 'reason'],
    ['device-metadata-error-short', 'path'],
    ['device-metadata-error-short', 'reason'],
    ['device-metadata-bad-copy', 'at'],
    ['device-metadata-bad-copy', 'bad_path'],
  ])('a problem, labels.%s, puts in %s unescaped in both languages', (key, name) => {
    expect([labelsOf(ru)[key], labelsOf(en)[key]]).toEqual([
      expect.stringContaining(`{{- ${name}}}`), expect.stringContaining(`{{- ${name}}}`),
    ]);
  });

  it.each([
    ['export-switch', 'name'],
    ['status-quiet', 'ago'],
    ['unpair-where', 'label'],
    ['open-device', 'name'],
    ['apps-no', 'names'],
    ['apps-unknown', 'names'],
    ['zone-as-room', 'zone'],
    ['device-unnamed', 'tail'],
    ['command', 'part'],
    ['command', 'asked'],
    ['paired-before', 'date'],
  ])('labels.%s puts in %s unescaped in both languages', (key, name) => {
    expect([labelsOf(ru)[key], labelsOf(en)[key]]).toEqual([
      expect.stringContaining(`{{- ${name}}}`), expect.stringContaining(`{{- ${name}}}`),
    ]);
  });

  it.each([
    ['fabric-actions', 'label'],
    ['part-details', 'name'],
  ])('buttons.%s puts in %s unescaped in both languages', (key, name) => {
    expect([buttonsOf(ru)[key], buttonsOf(en)[key]]).toEqual([
      expect.stringContaining(`{{- ${name}}}`), expect.stringContaining(`{{- ${name}}}`),
    ]);
  });
});

it('has the same keys of the page in ru and en', () => {
  const keysOf = (bundle: Record<string, any>) => [
    Object.keys(bundle['matter-bridge']).sort(), Object.keys(labelsOf(bundle)).sort(),
    Object.keys(buttonsOf(bundle)).sort(),
  ];

  expect(keysOf(en)).toEqual(keysOf(ru));
});

describe('the words over the page and of pairing', () => {
  // Every text the page can put over itself: see `errors` in matter-bridge.tsx.
  const PAGE_PROBLEMS = [
    'unavailable', 'starting', 'unreachable', 'network-no_ipv6', 'network-config_unread', 'network-config_missing',
    'network-config_unread-do', 'network-config_missing-do', 'network-device_metadata_unread',
    'network-device_metadata_unread-do', 'network-error', 'broker-lost', 'config-error', 'device-metadata-error',
    'device-metadata-error-short', 'device-metadata-bad-copy',
  ];

  it.each(LANGUAGES)('has words for each problem over the page in %s', (_language, bundle) => {
    expect(PAGE_PROBLEMS.filter((key) => !labelsOf(bundle)[key])).toEqual([]);
  });

  it.each([
    ['ru', ru, /конфиг/, /сам/],
    ['en', en, /config/, /by itself/],
  ])('names the config and the bridge recovering by itself, in %s', (_language, bundle, config, itself) => {
    const labels = labelsOf(bundle);

    expect([labels['network-config_missing'], labels['network-config_unread']])
      .toEqual([expect.stringMatching(config), expect.stringMatching(config)]);
    expect([labels['network-config_missing-do'], labels['network-config_unread-do']])
      .toEqual([expect.stringMatching(itself), expect.stringMatching(itself)]);
  });

  it.each([
    ['ru', ru, /не прочитан/],
    ['en', en, /not been read/],
  ])('says in %s that the list of devices was not read', (_language, bundle, unread) => {
    expect(labelsOf(bundle)['devices-unread']).toMatch(unread);
  });

  it.each([
    ['ru', ru, /<link>конфигурат[^<]*<\/link>/],
    ['en', en, /<link>configurator<\/link>/],
  ])('links the configurator from the missing-config advice, in %s', (_language, bundle, link) => {
    expect(labelsOf(bundle)['network-config_missing-do']).toMatch(link);
  });

  // The config is mended in the file, not on a page: a link here would lead nowhere useful.
  it.each(LANGUAGES)('links nothing from what to do of an unread config, in %s', (_language, bundle) => {
    expect(labelsOf(bundle)['network-config_unread-do']).not.toContain('<link>');
  });

  // The copy of a broken file of the switches is named only by what the bridge says of it.
  it.each(LANGUAGES)('promises no copy of a broken file of the switches in %s', (_language, bundle) => {
    const said = ['network-device_metadata_unread-do', 'device-metadata-error', 'device-metadata-error-short']
      .filter((key) => labelsOf(bundle)[key].includes('.bad'));

    expect(said).toEqual([]);
  });

  it.each(LANGUAGES)('links nothing from the advice on an unread switches file, in %s', (_language, bundle) => {
    expect(labelsOf(bundle)['network-device_metadata_unread-do']).not.toContain('<link>');
  });

  it.each([
    ['ru', ru, /фабрик/],
    ['en', en, /fabric/],
  ])('names a fabric, the goal, on the pairing button, in %s', (_language, bundle, goal) => {
    expect(buttonsOf(bundle)['open-window']).toMatch(goal);
  });

  it.each(LANGUAGES)('gives pairing its time left, count and fifteen minutes, in %s', (_language, bundle) => {
    const labels = labelsOf(bundle);

    expect([labels['window-left'], labels['window-closed'], labels['window-expired']]).toEqual([
      expect.stringContaining('{{left}}'), expect.stringContaining('{{count}}'), expect.stringContaining('15'),
    ]);
  });

  it.each(LANGUAGES)('speaks of no window in %s', (_language, bundle) => {
    const said = wordsOf(bundle).filter(([, text]) => /окн|window/i.test(text));

    expect(said).toEqual([]);
  });

  // No one ecosystem is singled out by name beside the others that fit as well.
  it.each(LANGUAGES)('names no Alice beside the other apps in %s', (_language, bundle) => {
    const said = wordsOf(bundle).filter(([, text]) => /алис|alice/i.test(text));

    expect(said).toEqual([]);
  });
});
