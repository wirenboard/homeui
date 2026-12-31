import en from '@/i18n/locales/en.json';
import ru from '@/i18n/locales/ru.json';
import {
  type MatterBridgeControllerRole, MatterBridgeNetworkAdvice, MatterBridgeNetworkCardState,
  MatterBridgeNetworkErrorCode,
} from '@/stores/matter-bridge/types';
import { roleSaysKey } from './utils';

const LANGUAGES = [{ language: 'ru', bundle: ru }, { language: 'en', bundle: en }];
const labelsOf = (bundle: Record<string, any>) => Object.keys(bundle['matter-bridge'].labels as Record<string, string>);

// Codes copied by hand from wb-mqtt-matter-bridge. When the bridge gets a new code, add it here first.
const ROLES: MatterBridgeControllerRole[] = ['works', 'works_paired', 'paired', 'paired_alone', 'silent', 'idle'];

const NETWORK_WORDS = [...Object.values(MatterBridgeNetworkErrorCode), 'no_network-waiting', 'error'];

const PLACES = [
  {
    place: 'the state of the link of a fabric', start: 'status-',
    keys: ['online', 'quiet', 'away', 'unanswered', 'left', 'removed', 'busy', 'forgot', 'offline', 'no_route']
      .map((kind) => `status-${kind}`),
  },
  {
    place: 'what a fabric answers of a part', start: 'fabric-says-',
    keys: ['yes', 'no', 'wildcard', 'none'].map((answer) => `fabric-says-${answer}`),
  },
  {
    place: 'an answer of a check of the link', start: 'reply-',
    keys: ['yes', 'no', 'dropped', 'unknown'].map((answer) => `reply-${answer}`),
  },
  {
    place: 'the role of a controller', start: 'role-',
    keys: [
      ...['controller', 'commissioner', 'controller_commissioner'].map((name) => `role-${name.replace(/_/g, '-')}`),
      ...ROLES.flatMap((role) => [roleSaysKey(role, true), roleSaysKey(role, false)]),
    ],
  },
  { place: 'a command', start: 'asked-', keys: ['on', 'off'].map((action) => `asked-${action}`) },
  {
    place: 'the bridge off the network', start: 'network-',
    keys: [
      ...NETWORK_WORDS.map((code) => `network-${code}`),
      ...NETWORK_WORDS.filter((code) => code !== MatterBridgeNetworkErrorCode.Starting)
        .map((code) => `network-${code}-do`),
      'network-nothing_to_expose-paired', 'network-connector_config_unread-do-rewritable',
    ],
  },
  {
    place: 'a network card of a bridge off the network', start: 'card-',
    keys: [
      ...Object.values(MatterBridgeNetworkCardState).map((state) => `card-${state}`),
      ...Object.values(MatterBridgeNetworkAdvice).map((advice) => `card-advice-${advice}`),
      'card-list', 'card-none-do',
    ],
  },
  {
    place: 'a setting that cannot be changed', start: 'setting-locked-',
    keys: ['paired', 'pairing', 'rebuilding', 'unknown'].map((lock) => `setting-locked-${lock}`),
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
