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

const OFF = 'Matter runs only over IPv6, and no network card of the controller has an IPv6 address.'
  + ' The bridge goes online by itself, no restart needed.';
const WAITING = 'Matter runs only over IPv6, and no network card of the controller has an IPv6 address yet.'
  + ' The bridge goes online by itself as soon as a card gets one.';
const IPV6_OFF = 'Matter runs only over IPv6, and it is switched off on the card with a link.'
  + ' If that was not on purpose, switch IPv6 on for that card: the bridge goes online by itself.';
const CABLE = 'Check the cable, the switch or Wi-Fi.';
const SETTINGS = 'Check the network settings of the controller.';
const NONE = 'The bridge finds no network card for a cable or Wi-Fi.'
  + ' Details are in the system journal, service wb-mqtt-matter-bridge.';

describe('the network cards of a bridge off the network', () => {
  it.each([
    {
      title: 'eth0 has no link and wlan0 is switched off',
      code: 'no_network', serviceStatus: 'error_network_unreachable', advice: 'check_cable',
      cards: [{ name: 'eth0', state: 'no_link' }, { name: 'wlan0', state: 'off' }],
      todo: OFF, cardLines: ['eth0 — no link', 'wlan0 — switched off'], adviceText: CABLE,
    },
    {
      title: 'eth0 is connected with no address and the other cards are not',
      code: 'no_network', serviceStatus: 'error_network_unreachable', advice: 'check_network_settings',
      cards: [
        { name: 'eth0', state: 'no_address' }, { name: 'eth1', state: 'no_link' }, { name: 'wlan0', state: 'no_link' },
        { name: 'wlan1', state: 'off' },
      ],
      todo: OFF,
      cardLines: ['eth0 — connected, no IPv6 address', 'eth1 — no link', 'wlan0 — no link', 'wlan1 — switched off'],
      adviceText: SETTINGS,
    },
    {
      title: 'the bridge still waits and eth0 has no link',
      code: 'no_network', serviceStatus: 'waiting_for_network', advice: 'check_cable',
      cards: [{ name: 'eth0', state: 'no_link' }],
      todo: WAITING, cardLines: ['eth0 — no link'],
    },
    {
      title: 'IPv6 is switched off on eth0 and the other cards have no link',
      code: 'ipv6_disabled', serviceStatus: 'error_ipv6_disabled', advice: null,
      cards: [
        { name: 'eth0', state: 'ipv6_disabled' }, { name: 'eth1', state: 'no_link' },
        { name: 'wlan0', state: 'no_link' },
      ],
      todo: IPV6_OFF, cardLines: ['eth0 — IPv6 switched off', 'eth1 — no link', 'wlan0 — no link'],
    },
    {
      title: 'a card is in a state newer than the page',
      code: 'no_network', serviceStatus: 'error_network_unreachable', advice: 'check_cable',
      cards: [{ name: 'eth0', state: 'from_the_future' }, { name: 'wlan0', state: 'off' }],
      todo: OFF, cardLines: ['eth0 — unknown (from_the_future)', 'wlan0 — switched off'], adviceText: CABLE,
    },
    {
      title: 'the bridge advises something newer than the page',
      code: 'no_network', serviceStatus: 'error_network_unreachable', advice: 'from_the_future',
      cards: [{ name: 'eth0', state: 'no_link' }],
      todo: OFF, cardLines: ['eth0 — no link'],
    },
    {
      title: 'the bridge could read no card',
      code: 'no_network', serviceStatus: 'error_network_unreachable', advice: null, cards: [],
      todo: `${OFF} ${NONE}`,
    },
  ])('shows each card and its state, and the advice if any, when $title', async ({
    code, serviceStatus, cards, advice, todo, cardLines, adviceText,
  }) => {
    await renderMatterBridgePage(makeStatus({
      network_error: {
        code, reason: 'off the network', cards, advice,
      },
      service_status: serviceStatus,
      fabrics: null,
    }));

    expect(problems().map((problem) => ({ todo: problem.todo, items: problem.list?.items, advice: problem.advice })))
      .toEqual([{ todo, items: cardLines, advice: adviceText }]);
  });
});
