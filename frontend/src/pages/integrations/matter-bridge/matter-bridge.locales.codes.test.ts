import en from '@/i18n/locales/en.json';
import ru from '@/i18n/locales/ru.json';
import type { MatterBridgeControllerRole } from '@/stores/matter-bridge';
import { roleSaysKey } from './utils';

// A code of the bridge the page has no word for reads as "unknown (<code>)": a word missing here is a word a person
// does not get. The values are those of the bridge, another repository, kept by hand; a new one is added here first.
const LANGUAGES = [{ language: 'ru', bundle: ru }, { language: 'en', bundle: en }];
const labelsOf = (bundle: Record<string, any>) => Object.keys(bundle['matter-bridge'].labels as Record<string, string>);

const ROLES: MatterBridgeControllerRole[] = ['works', 'works_paired', 'paired', 'paired_alone', 'silent', 'idle'];
const STRUCTURES = ['part_as_flat_device', 'part_as_nested_device', 'parts_as_composed_device'];

// The keys the page builds of each list, and the keys of the words that share their start.
const PLACES = [
  // linkLine in src/page/fabrics.js
  {
    place: 'the state of the link of a fabric', start: 'status-',
    keys: ['online', 'quiet', 'away', 'unanswered', 'left', 'removed', 'busy', 'forgot', 'offline', 'no_route']
      .map((kind) => `status-${kind}`),
  },
  // followedBy in src/matter/app-facts.js
  {
    place: 'what an app answers of a part', start: 'app-says-',
    keys: ['yes', 'no', 'wildcard', 'none'].map((answer) => `app-says-${answer}`),
  },
  // src/matter/power.js; none - the page's own, for a part whose power the bridge does not say
  { place: 'the power of a part', start: 'power-', keys: ['wired', 'battery', 'none'].map((kind) => `power-${kind}`) },
  // summaryOf in src/matter/link.js; unknown - the page's own, for a question not asked
  {
    place: 'an answer of a check of the link', start: 'reply-',
    keys: ['yes', 'no', 'dropped', 'unknown'].map((answer) => `reply-${answer}`),
  },
  // ROLE_NAMES and roleOf in src/matter/app-facts.js
  {
    place: 'the role of a controller', start: 'role-',
    keys: [
      ...['controller', 'commissioner', 'controller_commissioner'].map((name) => `role-${name.replace(/_/g, '-')}`),
      ...ROLES.flatMap((role) => [roleSaysKey(role, true), roleSaysKey(role, false)]),
    ],
  },
  // actionOf in src/matter/app-facts.js
  { place: 'a command', start: 'asked-', keys: ['on', 'off'].map((action) => `asked-${action}`) },
  // settingsLocked in src/page/buttons.js; unknown - a reason of a newer bridge
  {
    place: 'a setting that cannot be changed', start: 'setting-locked-',
    keys: ['paired', 'pairing', 'remaking', 'unknown'].map((lock) => `setting-locked-${lock}`),
  },
  // STRUCTURES in src/matter/tops.js
  {
    place: 'the structure of devices in Matter', start: 'device-structure-',
    keys: [
      'device-structure-hint',
      ...STRUCTURES.flatMap((one) => [`device-structure-${one}`, `device-structure-${one}-hint`]),
    ],
  },
];

describe('the words of the codes of the bridge', () => {
  describe.each(LANGUAGES)('in $language', ({ bundle }) => {
    it.each(PLACES)('keeps a word for every code of $place, and none for a code the bridge does not have', ({
      start, keys,
    }) => {
      expect(labelsOf(bundle).filter((key) => key.startsWith(start)).sort()).toEqual([...new Set(keys)].sort());
    });

    it('keeps the word said for any code the page has no word for', () => {
      expect(labelsOf(bundle)).toContain('unknown-value');
    });
  });
});
