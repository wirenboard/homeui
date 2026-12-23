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

const NO_IPV6 = { code: 'no_ipv6', reason: 'no network card has an IPv6 address' };
const CONFIG_UNREAD = { code: 'config_unread', reason: 'stays off the network until the config can be read' };
const CANNOT_PARSE = 'cannot parse /etc/wb-device-configurator-devices.conf: Unexpected end of JSON input';
const BROKEN_CONFIG = makeParts([], { config_error: CANNOT_PARSE });
const PATH = '/etc/wb-mqtt-matter-bridge-devices.conf';
const REASON = 'Unexpected end of JSON input';
const BROKEN = {
  code: 'device_metadata_unread', path: PATH, reason: REASON, has_last_good: true, bad_path: null, bad_at: null,
};
const OFF_THE_NETWORK = { code: 'device_metadata_unread', reason: 'stays off the network until the file is read' };
const AT_START = { ...BROKEN, has_last_good: false };

describe('MatterBridgePage', () => {
  describe('the network and the broker', () => {
    const BROKER = { code: 'broker_lost', reason: 'the bridge lost its connection to the MQTT broker' };

    it.each([
      { over: { network_error: NO_IPV6 }, head: 'network-no_ipv6', todo: 'network-no_ipv6-do' },
      {
        over: { network_error: { code: 'something_new', reason: 'a newer reason' } },
        head: 'network-error',
        todo: 'problem-reason(reason=a newer reason) matter-bridge.labels.network-error-do',
      },
      { over: { broker_error: BROKER }, head: 'broker-lost', todo: 'broker-lost-do' },
    ])('shows $head over the page as a danger, with what to do under it', async ({ over, head, todo }) => {
      await renderMatterBridgePage(makeStatus(over));

      expect(problems()).toEqual([
        { variant: 'danger', head: `matter-bridge.labels.${head}`, todo: `matter-bridge.labels.${todo}` },
      ]);
    });

    it('shows every problem at once, in order', async () => {
      await renderMatterBridgePage(makeStatus({ network_error: NO_IPV6, broker_error: BROKER, parts: BROKEN_CONFIG }));

      expect(problems()).toEqual([
        {
          variant: 'danger',
          head: 'matter-bridge.labels.network-no_ipv6',
          todo: 'matter-bridge.labels.network-no_ipv6-do',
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
    it('shows a missing config once, with what to do and a link to the configurator', async () => {
      await renderMatterBridgePage(makeStatus({
        network_error: { code: 'config_missing', reason: 'stays off the network until the config is saved' },
        parts: makeParts([], { config_error: 'no device config at /etc/wb-device-configurator-devices.conf' }),
      }));

      expect(problems()).toEqual([{
        variant: 'danger',
        head: 'matter-bridge.labels.network-config_missing',
        todo: 'matter-bridge.labels.network-config_missing-do',
      }]);
      expect(within(screen.getByTestId('page-error')).getByRole('link'))
        .toHaveAttribute('href', '/integrations/device-configurator');
    });

    const NOTHING = { code: 'nothing_to_expose', reason: 'off the network until a device is switched on' };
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
      await renderMatterBridgePage(makeStatus({ network_error: NOTHING, fabrics }));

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
      { file: 'the switches', over: { network_error: OFF_THE_NETWORK, device_metadata_error: AT_START } },
    ])('shows the list of the devices card as unread while $file is unread', async ({ over }) => {
      await renderMatterBridgePage(makeStatus(over));

      expect(within(cardOf('matter-bridge.labels.devices')).getByText('matter-bridge.labels.devices-unread'))
        .toBeInTheDocument();
    });
  });

  describe('the file of exposure switches', () => {
    const WITH_COPY = { ...BROKEN, bad_path: `${PATH}.bad`, bad_at: localTime(2027, 0, 15, 14, 5) };
    const COPY_SAID = `matter-bridge.labels.device-metadata-bad-copy(at=15/01/2027, 14:05|bad_path=${PATH}.bad)`;

    it.each([
      { copy: 'no copy', error: BROKEN, said: '' },
      { copy: 'a copy', error: WITH_COPY, said: ` ${COPY_SAID}` },
    ])('sends to the configurator when the file broke while the bridge ran and left $copy', async ({ error, said }) => {
      await renderMatterBridgePage(makeStatus({ network_error: OFF_THE_NETWORK, device_metadata_error: error }));

      expect(problems()).toEqual([{
        variant: 'danger',
        head: 'matter-bridge.labels.network-device_metadata_unread',
        todo: `matter-bridge.labels.network-device_metadata_unread-do-rewritable(path=${PATH})${said}`,
      }]);
    });

    it('says the list of devices is unread when the bridge is off the network with nothing put on it', async () => {
      await renderMatterBridgePage(makeStatus({ network_error: NO_IPV6 }));

      expect(within(cardOf('matter-bridge.labels.devices')).getByText('matter-bridge.labels.devices-unread'))
        .toBeInTheDocument();
    });

    it('shows a file unread at start once, with what to do and no link', async () => {
      await renderMatterBridgePage(makeStatus({ network_error: OFF_THE_NETWORK, device_metadata_error: AT_START }));

      expect(problems()).toEqual([{
        variant: 'danger',
        head: 'matter-bridge.labels.network-device_metadata_unread',
        todo: `matter-bridge.labels.network-device_metadata_unread-do(path=${PATH})`,
      }]);
      expect(within(screen.getByTestId('page-error')).queryByRole('link')).not.toBeInTheDocument();
    });

    it('names the copy of a file unread at start in what to do', async () => {
      await renderMatterBridgePage(makeStatus({
        network_error: OFF_THE_NETWORK, device_metadata_error: { ...WITH_COPY, has_last_good: false },
      }));

      expect(problems()).toEqual([{
        variant: 'danger',
        head: 'matter-bridge.labels.network-device_metadata_unread',
        todo: `matter-bridge.labels.network-device_metadata_unread-do(path=${PATH}) ${COPY_SAID}`,
      }]);
    });

    it('says the reason of an unread config in its one message, and warns of the file under it', async () => {
      await renderMatterBridgePage(makeStatus({
        network_error: CONFIG_UNREAD, device_metadata_error: WITH_COPY, parts: BROKEN_CONFIG,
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
          head: 'matter-bridge.labels.device-metadata-error',
          todo: `matter-bridge.labels.problem-file(path=${PATH}|reason=${REASON})`
            + ' matter-bridge.labels.device-metadata-error-do',
        },
      ]);
    });
  });
});
