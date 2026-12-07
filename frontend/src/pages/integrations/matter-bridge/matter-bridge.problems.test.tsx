// @vitest-environment happy-dom
import { makeStatus } from '@/stores/matter-bridge/fixtures';
import { screen, within } from '@/test/render';
import { makeParts } from './fixtures';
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
const CANNOT_PARSE = 'cannot parse /var/lib/wb-converter-ext/devices.json: Unexpected end of JSON input';
const BROKEN_CONFIG = makeParts([], { config_error: CANNOT_PARSE });
const PATH = '/var/lib/wb-mqtt-matter-bridge/device-metadata.json';
const REASON = 'Unexpected end of JSON input';
// Broken on the way: the bridge holds its last good choice.
const BROKEN = {
  code: 'device_metadata_unread', path: PATH, reason: REASON, held: true, bad_path: null, bad_at: null,
};
// Broken at the start: no choice to hold, and the bridge stays off the network.
const OFF_THE_NETWORK = { code: 'device_metadata_unread', reason: 'stays off the network until the file is read' };
const AT_START = { ...BROKEN, held: false };

describe('MatterBridgePage', () => {
  describe('the network and the broker', () => {
    const BROKER = { code: 'broker_lost', reason: 'the bridge lost its connection to the MQTT broker' };

    it.each([
      { over: { network_error: NO_IPV6 }, head: 'network-no_ipv6' },
      {
        over: { network_error: { code: 'something_new', reason: 'a newer reason' } },
        head: 'network-error(reason=a newer reason)',
      },
      { over: { broker_error: BROKER }, head: 'broker-lost' },
    ])('shows $head over the page as a danger', async ({ over, head }) => {
      await renderMatterBridgePage(makeStatus(over));

      expect(problems()).toEqual([{ variant: 'danger', head: `matter-bridge.labels.${head}` }]);
    });

    it('shows every problem at once, in order', async () => {
      await renderMatterBridgePage(makeStatus({ network_error: NO_IPV6, broker_error: BROKER, parts: BROKEN_CONFIG }));

      expect(problems()).toEqual([
        { variant: 'danger', head: 'matter-bridge.labels.network-no_ipv6' },
        { variant: 'danger', head: 'matter-bridge.labels.broker-lost' },
        { variant: 'warn', head: `matter-bridge.labels.config-error(error=${CANNOT_PARSE})` },
      ]);
    });
  });

  describe('the device config', () => {
    it('shows a missing config once, with what to do and a link to the configurator', async () => {
      await renderMatterBridgePage(makeStatus({
        network_error: { code: 'config_missing', reason: 'stays off the network until the config is saved' },
        parts: makeParts([], { config_error: 'no device config at /var/lib/wb-converter-ext/devices.json' }),
      }));

      expect(problems()).toEqual([{
        variant: 'danger',
        head: 'matter-bridge.labels.network-config_missing',
        todo: 'matter-bridge.labels.network-config_missing-do',
      }]);
      expect(within(screen.getByTestId('page-error')).getByRole('link'))
        .toHaveAttribute('href', '/integrations/device-configurator');
    });

    it('shows a paired bridge without its file of switches, with a link to the configurator', async () => {
      await renderMatterBridgePage(makeStatus({
        network_error: { code: 'device_metadata_missing', reason: 'off the network until a device is switched on' },
      }));

      expect(problems()).toEqual([{
        variant: 'danger',
        head: 'matter-bridge.labels.network-device_metadata_missing',
        todo: 'matter-bridge.labels.network-device_metadata_missing-do',
      }]);
      expect(within(screen.getByTestId('page-error')).getByRole('link'))
        .toHaveAttribute('href', '/integrations/device-configurator');
    });

    it.each([
      { file: 'devices.json', over: { parts: BROKEN_CONFIG } },
      { file: 'device-metadata.json', over: { network_error: OFF_THE_NETWORK, device_metadata_error: AT_START } },
    ])('shows the list of the devices card as unread while $file is unread', async ({ over }) => {
      await renderMatterBridgePage(makeStatus(over));

      expect(within(cardOf('matter-bridge.labels.devices')).getByText('matter-bridge.labels.devices-unread'))
        .toBeInTheDocument();
    });
  });

  describe('the file of the switches', () => {
    // The copy of the broken file, made at 14:05 local time: the minute reads the same in any time zone.
    const WITH_COPY = { ...BROKEN, bad_path: `${PATH}.bad`, bad_at: new Date(2027, 0, 15, 14, 5).getTime() };
    const COPY_SAID = `matter-bridge.labels.device-metadata-bad-copy(at=15/01/2027, 14:05|bad_path=${PATH}.bad)`;

    it('warns of a file broken on the way that left no copy', async () => {
      await renderMatterBridgePage(makeStatus({ device_metadata_error: BROKEN }));

      expect(problems()).toEqual([
        { variant: 'warn', head: `matter-bridge.labels.device-metadata-error(path=${PATH}|reason=${REASON})` },
      ]);
    });

    it('warns of a file broken on the way and names its copy', async () => {
      await renderMatterBridgePage(makeStatus({ device_metadata_error: WITH_COPY }));

      expect(problems()).toEqual([
        {
          variant: 'warn',
          head: `matter-bridge.labels.device-metadata-error(path=${PATH}|reason=${REASON}) ${COPY_SAID}`,
        },
      ]);
    });

    it('warns briefly of a file with no last good choice to hold', async () => {
      await renderMatterBridgePage(makeStatus({ device_metadata_error: { ...WITH_COPY, held: false } }));

      expect(problems()).toEqual([
        { variant: 'warn', head: `matter-bridge.labels.device-metadata-error-short(path=${PATH}|reason=${REASON})` },
      ]);
    });

    it('shows a file unread at start once, with what to do and no link', async () => {
      await renderMatterBridgePage(makeStatus({ network_error: OFF_THE_NETWORK, device_metadata_error: AT_START }));

      expect(problems()).toEqual([{
        variant: 'danger',
        head: `matter-bridge.labels.network-device_metadata_unread(path=${PATH})`,
        todo: 'matter-bridge.labels.network-device_metadata_unread-do',
      }]);
      // The file is mended by hand: there is no page to lead to.
      expect(within(screen.getByTestId('page-error')).queryByRole('link')).not.toBeInTheDocument();
    });

    it('names the copy of a file unread at start in what to do', async () => {
      await renderMatterBridgePage(makeStatus({
        network_error: OFF_THE_NETWORK, device_metadata_error: { ...WITH_COPY, held: false },
      }));

      expect(problems()).toEqual([{
        variant: 'danger',
        head: `matter-bridge.labels.network-device_metadata_unread(path=${PATH})`,
        todo: `matter-bridge.labels.network-device_metadata_unread-do ${COPY_SAID}`,
      }]);
    });

    it('warns of it briefly under a config that keeps the bridge off the network', async () => {
      await renderMatterBridgePage(makeStatus({
        network_error: CONFIG_UNREAD, device_metadata_error: WITH_COPY, parts: BROKEN_CONFIG,
      }));

      expect(problems()).toEqual([
        {
          variant: 'danger',
          head: 'matter-bridge.labels.network-config_unread',
          todo: 'matter-bridge.labels.network-config_unread-do',
        },
        { variant: 'warn', head: `matter-bridge.labels.config-error(error=${CANNOT_PARSE})` },
        { variant: 'warn', head: `matter-bridge.labels.device-metadata-error-short(path=${PATH}|reason=${REASON})` },
      ]);
    });
  });
});
