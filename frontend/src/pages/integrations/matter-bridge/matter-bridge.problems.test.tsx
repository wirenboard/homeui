// @vitest-environment happy-dom
import { makeStatus } from '@/stores/matter-bridge/fixtures';
import { screen, within } from '@/test/render';
import { localTime, makeFabric, makeParts, makeUnexposedPart } from './fixtures';
import {
  cardOf, closeMatterBridgePage, problems, renderMatterBridgePage, resetMatterBridgePage,
} from './page-helpers';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));
vi.mock('@/stores/ui', () => import('@/test/mocks/matter-bridge-ui-store'));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/layouts/page', () => import('@/test/mocks/matter-bridge-page-layout'));
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

beforeEach(resetMatterBridgePage);
afterEach(closeMatterBridgePage);

// One card connected with no address: the words of the cards follow those of the code, the advice comes last.
const NO_NETWORK = {
  code: 'no_network', reason: 'no network card has an IPv6 address yet', cards: [{ name: 'eth0', state: 'no_address' }],
  advice: 'check_network_settings',
};
const CARDS_SAID = 'matter-bridge.labels.card-list';
const SETTINGS_SAID = 'matter-bridge.labels.card-advice-check_network_settings';
const IPV6_DISABLED = {
  code: 'ipv6_disabled', reason: 'IPv6 is switched off on a connected network card',
  cards: [{ name: 'eth0', state: 'ipv6_disabled' }], advice: null,
};
const CONFIG_UNREAD = {
  code: 'config_unread', reason: 'stays off the network until the config can be read', cards: null, advice: null,
};
const CANNOT_PARSE = 'cannot parse /etc/wb-device-configurator-devices.conf: Unexpected end of JSON input';
const BROKEN_CONFIG = makeParts([], { config_error: CANNOT_PARSE });
const PATH = '/etc/wb-mqtt-matter-bridge.conf';
const REASON = 'Unexpected end of JSON input';
const BROKEN = {
  code: 'connector_config_unread', path: PATH, reason: REASON, has_last_good: true, bad_path: null, bad_at: null,
};
const OFF_THE_NETWORK = {
  code: 'connector_config_unread', reason: 'stays off the network until the file is read', cards: null, advice: null,
};
const OFF_THE_NETWORK_WORD = 'error_connector_config_unread';
const AT_START = { ...BROKEN, has_last_good: false };

describe('MatterBridgePage', () => {
  describe('the network and the broker', () => {
    const BROKER = { code: 'broker_lost', reason: 'the bridge lost its connection to the MQTT broker' };
    const NEWER = {
      code: 'something_new', reason: 'a newer reason', cards: null, advice: null,
    };
    const NEWER_TODO = 'problem-reason(reason=a newer reason) matter-bridge.labels.network-error-do';

    it.each([
      {
        over: { network_error: IPV6_DISABLED, service_status: 'error_ipv6_disabled', fabrics: null },
        head: 'network-ipv6_disabled',
        todo: 'network-ipv6_disabled-do',
        more: [CARDS_SAID],
        cards: ['eth0 — matter-bridge.labels.card-ipv6_disabled'],
      },
      {
        over: { network_error: NEWER, service_status: 'error_something_new' },
        head: 'network-error',
        todo: NEWER_TODO,
      },
      { over: { broker_error: BROKER }, head: 'broker-lost', todo: 'broker-lost-do' },
    ])('shows $head over the page as a danger, with what to do under it', async ({
      over, head, todo, more, cards,
    }) => {
      await renderMatterBridgePage(makeStatus(over));

      expect(problems()).toEqual([{
        variant: 'danger', head: `matter-bridge.labels.${head}`, todo: `matter-bridge.labels.${todo}`, more, cards,
      }]);
    });

    it.each([
      { word: 'waiting_for_network', variant: 'info', head: 'network-no_network-waiting', more: [CARDS_SAID] },
      {
        word: 'error_network_unreachable', variant: 'danger', head: 'network-no_network',
        more: [CARDS_SAID, SETTINGS_SAID],
      },
    ])('shows no network as $variant when the bridge says $word', async ({
      word, variant, head, more,
    }) => {
      await renderMatterBridgePage(makeStatus({ network_error: NO_NETWORK, service_status: word, fabrics: null }));

      expect(problems()).toEqual([{
        variant,
        head: `matter-bridge.labels.${head}`,
        todo: `matter-bridge.labels.${head}-do`,
        more,
        cards: ['eth0 — matter-bridge.labels.card-no_address'],
      }]);
    });

    it.each([
      { word: 'waiting_for_something', fabrics: [makeFabric(1, 'Aqara')], paired: 'a paired fabric', variant: 'info' },
      { word: 'warning_something', fabrics: [], paired: 'no fabrics', variant: 'info' },
      { word: 'warning_something', fabrics: [makeFabric(1, 'Aqara')], paired: 'a paired fabric', variant: 'warn' },
      { word: 'error_something', fabrics: [], paired: 'no fabrics', variant: 'danger' },
      { word: 'paused', fabrics: [], paired: 'no fabrics', variant: 'danger' },
    ])('shows a code newer than the page as $variant when the bridge status is $word over $paired', async ({
      word, fabrics, variant,
    }) => {
      await renderMatterBridgePage(makeStatus({ network_error: NEWER, service_status: word, fabrics }));

      expect(problems()).toEqual([
        { variant, head: 'matter-bridge.labels.network-error', todo: `matter-bridge.labels.${NEWER_TODO}` },
      ]);
    });

    it('shows every problem at once, in order', async () => {
      await renderMatterBridgePage(makeStatus({
        network_error: NO_NETWORK, service_status: 'error_network_unreachable', fabrics: null,
        broker_error: BROKER, parts: BROKEN_CONFIG,
      }));

      expect(problems()).toEqual([
        {
          variant: 'danger',
          head: 'matter-bridge.labels.network-no_network',
          todo: 'matter-bridge.labels.network-no_network-do',
          more: [CARDS_SAID, SETTINGS_SAID],
          cards: ['eth0 — matter-bridge.labels.card-no_address'],
        },
        { variant: 'danger', head: 'matter-bridge.labels.broker-lost', todo: 'matter-bridge.labels.broker-lost-do' },
        {
          variant: 'warn',
          head: 'matter-bridge.labels.config-error',
          todo: `matter-bridge.labels.problem-reason(reason=${CANNOT_PARSE}) matter-bridge.labels.config-error-do`,
        },
      ]);
    });
  });

  describe('the device config', () => {
    it('shows a device config gone from a bridge set up once, with what to do, a link to the configurator'
      + ' and its devices card unread', async () => {
      await renderMatterBridgePage(makeStatus({
        network_error: {
          code: 'config_missing', reason: 'stays off the network until the config is saved', cards: null, advice: null,
        },
        service_status: 'error_config_missing',
      }));

      expect(problems()).toEqual([{
        variant: 'danger',
        head: 'matter-bridge.labels.network-config_missing',
        todo: 'matter-bridge.labels.network-config_missing-do',
      }]);
      expect(within(screen.getByTestId('page-error')).getByRole('link'))
        .toHaveAttribute('href', '/integrations/device-configurator');
      expect(within(cardOf('matter-bridge.labels.devices')).getByText('matter-bridge.labels.devices-unread'))
        .toBeInTheDocument();
    });

    it('shows a bridge never set up calmly, with a link to the configurator and its devices card empty, not unread',
      async () => {
        await renderMatterBridgePage(makeStatus({
          network_error: {
            code: 'not_configured', reason: 'stays off the network until the configurator saves', cards: null,
            advice: null,
          },
          service_status: 'warning_not_configured',
        }));

        expect(problems()).toEqual([{
          variant: 'info',
          head: 'matter-bridge.labels.network-not_configured',
          todo: 'matter-bridge.labels.network-not_configured-do',
        }]);
        expect(within(screen.getByTestId('page-error')).getByRole('link'))
          .toHaveAttribute('href', '/integrations/device-configurator');
        expect(within(cardOf('matter-bridge.labels.devices')).getByText('matter-bridge.labels.devices-empty'))
          .toBeInTheDocument();
      });

    const NOTHING = {
      code: 'nothing_to_expose', reason: 'off the network until a device is switched on', cards: null, advice: null,
    };
    const NOTHING_DO = 'matter-bridge.labels.network-nothing_to_expose-do';

    it.each([
      { title: 'calmly while nothing is paired', fabrics: [], variant: 'info', todo: NOTHING_DO },
      {
        title: 'as a warning over paired fabrics, with what they will see',
        fabrics: [makeFabric(1, 'Aqara')], variant: 'warn',
        todo: `${NOTHING_DO} matter-bridge.labels.network-nothing_to_expose-paired`,
      },
    ])('shows a bridge with nothing to expose $title, with a link to the configurator', async ({
      fabrics, variant, todo,
    }) => {
      await renderMatterBridgePage(makeStatus({
        network_error: NOTHING, service_status: 'warning_nothing_to_expose', fabrics,
      }));

      expect(problems()).toEqual([{ variant, head: 'matter-bridge.labels.network-nothing_to_expose', todo }]);
      expect(within(screen.getByTestId('page-error')).getByRole('link'))
        .toHaveAttribute('href', '/integrations/device-configurator');
      expect(screen.getByRole('button', { name: 'matter-bridge.buttons.open-window' })).toBeDisabled();
    });

    it.each([
      {
        title: 'none is turned on',
        list: [makeUnexposedPart(1, 'exposure_off', 'off', { device: { exposure: 'off' } })],
        said: 'devices-exposure-none',
      },
      { title: 'the config has none', list: [], said: 'devices-empty' },
    ])('shows the devices card of a bridge with nothing to expose as read when $title', async ({ list, said }) => {
      await renderMatterBridgePage(makeStatus({ network_error: NOTHING, parts: makeParts(list) }));

      expect(within(cardOf('matter-bridge.labels.devices')).getByText(`matter-bridge.labels.${said}`))
        .toBeInTheDocument();
    });

    it.each([
      { file: 'the device config', over: { parts: BROKEN_CONFIG } },
      { file: 'the connector config', over: { network_error: OFF_THE_NETWORK, connector_config_error: AT_START } },
    ])('shows the list of the devices card as unread while $file is unread', async ({ over }) => {
      await renderMatterBridgePage(makeStatus(over));

      expect(within(cardOf('matter-bridge.labels.devices')).getByText('matter-bridge.labels.devices-unread'))
        .toBeInTheDocument();
    });
  });

  describe('the connector config', () => {
    const WITH_COPY = { ...BROKEN, bad_path: `${PATH}.bad`, bad_at: localTime(2027, 0, 15, 14, 5) };
    const COPY_SAID = `matter-bridge.labels.connector-config-bad-copy(at=15/01/2027, 14:05|bad_path=${PATH}.bad)`;

    it.each([
      { copy: 'no copy', error: BROKEN, said: '' },
      { copy: 'a copy', error: WITH_COPY, said: ` ${COPY_SAID}` },
    ])('sends to the configurator when the file broke while the bridge ran and left $copy', async ({ error, said }) => {
      await renderMatterBridgePage(makeStatus({
        network_error: OFF_THE_NETWORK, service_status: OFF_THE_NETWORK_WORD, connector_config_error: error,
      }));

      expect(problems()).toEqual([{
        variant: 'danger',
        head: 'matter-bridge.labels.network-connector_config_unread',
        todo: `matter-bridge.labels.network-connector_config_unread-do-rewritable(path=${PATH})${said}`,
      }]);
    });

    it('says the list of devices is unread when the bridge is off the network with nothing put on it', async () => {
      await renderMatterBridgePage(makeStatus({ network_error: OFF_THE_NETWORK }));

      expect(within(cardOf('matter-bridge.labels.devices')).getByText('matter-bridge.labels.devices-unread'))
        .toBeInTheDocument();
    });

    it('shows a file unread at start once, with what to do and no link', async () => {
      await renderMatterBridgePage(makeStatus({
        network_error: OFF_THE_NETWORK, service_status: OFF_THE_NETWORK_WORD, connector_config_error: AT_START,
      }));

      expect(problems()).toEqual([{
        variant: 'danger',
        head: 'matter-bridge.labels.network-connector_config_unread',
        todo: `matter-bridge.labels.network-connector_config_unread-do(path=${PATH})`,
      }]);
      expect(within(screen.getByTestId('page-error')).queryByRole('link')).not.toBeInTheDocument();
    });

    it('names the copy of a file unread at start in what to do', async () => {
      await renderMatterBridgePage(makeStatus({
        network_error: OFF_THE_NETWORK,
        service_status: OFF_THE_NETWORK_WORD,
        connector_config_error: { ...WITH_COPY, has_last_good: false },
      }));

      expect(problems()).toEqual([{
        variant: 'danger',
        head: 'matter-bridge.labels.network-connector_config_unread',
        todo: `matter-bridge.labels.network-connector_config_unread-do(path=${PATH}) ${COPY_SAID}`,
      }]);
    });

    it('says the reason of an unread config in its one message, and warns of the file under it', async () => {
      await renderMatterBridgePage(makeStatus({
        network_error: CONFIG_UNREAD, service_status: 'error_config_unread', connector_config_error: WITH_COPY,
        parts: BROKEN_CONFIG,
      }));

      expect(problems()).toEqual([
        {
          variant: 'danger',
          head: 'matter-bridge.labels.network-config_unread',
          todo: `matter-bridge.labels.problem-reason(reason=${CANNOT_PARSE})`
            + ' matter-bridge.labels.network-config_unread-do',
        },
        {
          variant: 'warn',
          head: 'matter-bridge.labels.connector-config-error',
          todo: `matter-bridge.labels.problem-file(path=${PATH}|reason=${REASON})`
            + ' matter-bridge.labels.connector-config-error-do',
        },
      ]);
    });
  });
});
