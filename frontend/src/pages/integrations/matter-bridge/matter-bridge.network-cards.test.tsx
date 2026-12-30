// @vitest-environment happy-dom
import { makeStatus } from '@/stores/matter-bridge/fixtures';
import { closeMatterBridgePage, problems, renderMatterBridgePage, resetMatterBridgePage } from './page-helpers';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));
vi.mock('@/stores/ui', () => import('@/test/mocks/matter-bridge-ui-store'));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/layouts/page', () => import('@/test/mocks/matter-bridge-page-layout'));
vi.mock('react-i18next', async () => {
  const { default: i18next } = await import('i18next');
  const { default: en } = await import('@/i18n/locales/en.json');
  const i18n = i18next.createInstance();
  await i18n.init({ lng: 'en', initAsync: false, resources: { en: { translation: en } } });
  return {
    useTranslation: () => ({ t: i18n.t, i18n }),
    Trans: ({ children }: { children?: unknown }) => children,
    initReactI18next: { type: '3rdParty', init: vi.fn() },
  };
});

beforeEach(resetMatterBridgePage);
afterEach(closeMatterBridgePage);

const OFF = 'No network card of the controller has an IPv6 address.'
  + ' The bridge goes online by itself, no restart needed.';
const WAITING = 'No network card of the controller has an IPv6 address yet.'
  + ' The bridge goes online by itself as soon as one has.';
const IPV6_OFF = 'Matter runs only over IPv6, and it is switched off where there is a link.'
  + ' Switch it on in the network settings of the controller or with the sysctl'
  + ' net.ipv6.conf.<card>.disable_ipv6 = 0; if it is off in the kernel (the boot parameter ipv6.disable=1),'
  + ' switch it on there. The bridge goes online by itself.';
const CABLE = 'Check the cable, the switch or Wi-Fi.';
const SETTINGS = 'There is a link and still no IPv6 address: check the network settings of the controller.'
  + ' Details are in the system journal, filtered by the service wb-mqtt-matter-bridge.';
const NONE = 'The bridge finds no network card at all.'
  + ' Details are in the system journal, filtered by the service wb-mqtt-matter-bridge.';

describe('the network cards of a bridge off the network', () => {
  // the code, the MQTT status word, the cards and the advice of /status; what to do under the head.
  it.each([
    {
      title: 'eth0 has no link and wlan0 is switched off',
      code: 'no_network', word: 'error_network_unreachable', advice: 'check_cable',
      cards: [{ name: 'eth0', state: 'no_link' }, { name: 'wlan0', state: 'off' }],
      todo: `${OFF} Network cards: eth0 — no link; wlan0 — switched off. ${CABLE}`,
    },
    {
      title: 'eth0 is connected with no address among other cards',
      code: 'no_network', word: 'error_network_unreachable', advice: 'check_network_settings',
      cards: [
        { name: 'dbg0', state: 'no_link' }, { name: 'eth0', state: 'no_address' }, { name: 'eth1', state: 'no_link' },
        { name: 'wlan0', state: 'off' },
      ],
      todo: `${OFF} Network cards: dbg0, eth1 — no link; eth0 — connected, no IPv6 address;`
        + ` wlan0 — switched off. ${SETTINGS}`,
    },
    {
      title: 'the bridge still waits and eth0 has no link',
      code: 'no_network', word: 'waiting_for_network', advice: 'check_cable',
      cards: [{ name: 'eth0', state: 'no_link' }],
      todo: `${WAITING} Network cards: eth0 — no link.`,
    },
    {
      title: 'IPv6 is switched off on eth0 and the other cards have no link',
      code: 'ipv6_disabled', word: 'error_ipv6_disabled', advice: null,
      cards: [
        { name: 'eth0', state: 'ipv6_disabled' }, { name: 'eth1', state: 'no_link' },
        { name: 'wlan0', state: 'no_link' },
      ],
      todo: `${IPV6_OFF} Network cards: eth0 — IPv6 switched off; eth1, wlan0 — no link.`,
    },
    {
      title: 'a card is in a state newer than the page',
      code: 'no_network', word: 'error_network_unreachable', advice: 'check_cable',
      cards: [{ name: 'eth0', state: 'from_the_future' }, { name: 'wlan0', state: 'off' }],
      todo: `${OFF} Network cards: eth0 — unknown (from_the_future); wlan0 — switched off. ${CABLE}`,
    },
    {
      title: 'the bridge advises something newer than the page',
      code: 'no_network', word: 'error_network_unreachable', advice: 'from_the_future',
      cards: [{ name: 'eth0', state: 'no_link' }],
      todo: `${OFF} Network cards: eth0 — no link.`,
    },
    {
      title: 'the bridge could read no card',
      code: 'no_network', word: 'error_network_unreachable', advice: null, cards: [],
      todo: `${OFF} ${NONE}`,
    },
  ])('says each card and its state when $title, and the advice of the bridge once the wait is over', async ({
    code, word, cards, advice, todo,
  }) => {
    await renderMatterBridgePage(makeStatus({
      network_error: {
        code, reason: 'off the network', cards, advice,
      },
      service_status: word,
      fabrics: null,
    }));

    expect(problems().map((problem) => problem.todo)).toEqual([todo]);
  });
});
