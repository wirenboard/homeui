// @vitest-environment happy-dom
import { makeStatus } from '@/stores/matter-bridge/fixtures';
import { screen, within } from '@/test/render';
import { makeFabric, makeParts } from './fixtures';
import {
  cardOf, closeMatterBridgePage, problems, renderMatterBridgePage, resetMatterBridgePage,
} from './page-helpers';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));
vi.mock('@/stores/ui', () => import('@/test/mocks/matter-bridge-ui-store'));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/layouts/page', () => import('@/test/mocks/matter-bridge-page-layout'));
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

// What stands over the page, in order and with its colour: no problem hides another.
// The cards are the real ones, not stand-ins as in users.test.tsx: the page holds the link "store -> card".

beforeEach(resetMatterBridgePage);
afterEach(closeMatterBridgePage);

// Used by several groups below.
const NO_IPV6 = { code: 'no_ipv6', reason: 'no network card has an IPv6 address' };
const CONFIG_UNREAD = { code: 'config_unread', reason: 'stays off the network until the config can be read' };
const CANNOT_PARSE = 'cannot parse /var/lib/wb-converter-ext/devices.json: Unexpected end of JSON input';

describe('MatterBridgePage, over the page: the network and the broker', () => {
  const BROKER = { code: 'broker_lost', reason: 'the bridge lost its connection to the MQTT broker' };

  it('says nothing over the page of a bridge that is well', async () => {
    await renderMatterBridgePage(makeStatus({ fabrics: [makeFabric(1, 'Aqara')] }));

    expect(problems()).toEqual([]);
  });

  it.each([
    ['no IPv6 in its own words', { network_error: NO_IPV6 }, 'matter-bridge.labels.network-no_ipv6'],
    [
      'a network problem of a newer bridge in its reason',
      { network_error: { code: 'something_new', reason: 'a reason of a newer service' } },
      'matter-bridge.labels.network-error(reason=a reason of a newer service)',
    ],
    ['the broker lost', { broker_error: BROKER }, 'matter-bridge.labels.broker-lost'],
  ])('says %s, as a danger', async (_what, over, head) => {
    await renderMatterBridgePage(makeStatus(over));

    expect(problems()).toEqual([{ variant: 'danger', head }]);
  });

  it('says every problem at once and in order', async () => {
    await renderMatterBridgePage(makeStatus({
      network_error: NO_IPV6, broker_error: BROKER, parts: makeParts([], { config_error: CANNOT_PARSE }),
    }));

    expect(problems()).toEqual([
      { variant: 'danger', head: 'matter-bridge.labels.network-no_ipv6' },
      { variant: 'danger', head: 'matter-bridge.labels.broker-lost' },
      { variant: 'warn', head: `matter-bridge.labels.config-error(error=${CANNOT_PARSE})` },
    ]);
  });
});

describe('MatterBridgePage, over the page: the device config', () => {
  const CONFIG_MISSING = { code: 'config_missing', reason: 'stays off the network until the config is saved' };
  const MISSING = 'no device config at /var/lib/wb-converter-ext/devices.json';

  it('warns of a config broken while running on the last good one', async () => {
    await renderMatterBridgePage(makeStatus({ parts: makeParts([], { config_error: CANNOT_PARSE }) }));

    expect(problems()).toEqual([{ variant: 'warn', head: `matter-bridge.labels.config-error(error=${CANNOT_PARSE})` }]);
  });

  it('says a missing config once: its line and what to do', async () => {
    await renderMatterBridgePage(makeStatus({
      network_error: CONFIG_MISSING, parts: makeParts([], { config_error: MISSING }),
    }));

    expect(problems()).toEqual([{
      variant: 'danger',
      head: 'matter-bridge.labels.network-config_missing',
      todo: 'matter-bridge.labels.network-config_missing-do',
    }]);
  });

  it('says a missing config as a warning behind an earlier offline problem', async () => {
    await renderMatterBridgePage(
      makeStatus({ network_error: NO_IPV6, parts: makeParts([], { config_error: MISSING }) }),
    );

    expect(problems()).toEqual([
      { variant: 'danger', head: 'matter-bridge.labels.network-no_ipv6' },
      { variant: 'warn', head: `matter-bridge.labels.config-error(error=${MISSING})` },
    ]);
  });

  it('says an unread config with what to do, then what to fix', async () => {
    await renderMatterBridgePage(makeStatus({
      network_error: CONFIG_UNREAD, parts: makeParts([], { config_error: CANNOT_PARSE }),
    }));

    expect(problems()).toEqual([
      {
        variant: 'danger',
        head: 'matter-bridge.labels.network-config_unread',
        todo: 'matter-bridge.labels.network-config_unread-do',
      },
      { variant: 'warn', head: `matter-bridge.labels.config-error(error=${CANNOT_PARSE})` },
    ]);
  });

  it('leads from the line of a missing config to the configurator', async () => {
    await renderMatterBridgePage(makeStatus({ network_error: CONFIG_MISSING }));

    expect(within(screen.getByTestId('page-error')).getByRole('link')).toHaveAttribute('href', '/configurator');
  });

  it('tells the devices card the list is unread with a broken config', async () => {
    await renderMatterBridgePage(makeStatus({ parts: makeParts([], { config_error: CANNOT_PARSE }) }));

    expect(within(cardOf('matter-bridge.labels.devices')).getByText('matter-bridge.labels.devices-unread'))
      .toBeInTheDocument();
  });
});

describe('MatterBridgePage, over the page: the file of the switches "give to Matter"', () => {
  const PATH = '/var/lib/wb-mqtt-matter-bridge/device-metadata.json';
  const REASON = 'Unexpected end of JSON input';
  // Broken on the way: the bridge holds its last good choice.
  const BROKEN = {
    code: 'device_metadata_unread', path: PATH, reason: REASON, held: true, bad_path: null, bad_at: null,
  };
  // The copy of the broken file, made at 14:05 local time: the minute reads the same in any time zone.
  const WITH_COPY = { ...BROKEN, bad_path: `${PATH}.bad`, bad_at: new Date(2027, 0, 15, 14, 5).getTime() };
  const COPY_SAID = `matter-bridge.labels.device-metadata-bad-copy(at=15/01/2027, 14:05|bad_path=${PATH}.bad)`;
  // Broken at the start: no choice to hold, and the bridge stays off the network.
  const OFF_THE_NETWORK = { code: 'device_metadata_unread', reason: 'stays off the network until the file is read' };
  const AT_START = { ...BROKEN, held: false };

  it('warns of a file broken on the way that left no copy', async () => {
    await renderMatterBridgePage(makeStatus({ device_metadata_error: BROKEN }));

    expect(problems()).toEqual([
      { variant: 'warn', head: `matter-bridge.labels.device-metadata-error(path=${PATH}|reason=${REASON})` },
    ]);
  });

  it('warns of a file broken on the way, and names its copy', async () => {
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

  it('says a file unread at start once, with what to do', async () => {
    await renderMatterBridgePage(makeStatus({ network_error: OFF_THE_NETWORK, device_metadata_error: AT_START }));

    expect(problems()).toEqual([{
      variant: 'danger',
      head: `matter-bridge.labels.network-device_metadata_unread(path=${PATH})`,
      todo: 'matter-bridge.labels.network-device_metadata_unread-do',
    }]);
  });

  it('names the copy of a file unread at start in the advice', async () => {
    await renderMatterBridgePage(makeStatus({
      network_error: OFF_THE_NETWORK, device_metadata_error: { ...WITH_COPY, held: false },
    }));

    expect(problems()).toEqual([{
      variant: 'danger',
      head: `matter-bridge.labels.network-device_metadata_unread(path=${PATH})`,
      todo: `matter-bridge.labels.network-device_metadata_unread-do ${COPY_SAID}`,
    }]);
  });

  it('warns of it briefly under a config that keeps the bridge offline', async () => {
    await renderMatterBridgePage(makeStatus({
      network_error: CONFIG_UNREAD,
      device_metadata_error: WITH_COPY,
      parts: makeParts([], { config_error: CANNOT_PARSE }),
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

  it('gives no link in its line: the file is mended by hand', async () => {
    await renderMatterBridgePage(makeStatus({ network_error: OFF_THE_NETWORK, device_metadata_error: AT_START }));

    expect(within(screen.getByTestId('page-error')).queryByRole('link')).not.toBeInTheDocument();
  });

  it('tells the devices card the list is unread while the file is', async () => {
    await renderMatterBridgePage(makeStatus({ network_error: OFF_THE_NETWORK, device_metadata_error: AT_START }));

    expect(within(cardOf('matter-bridge.labels.devices')).getByText('matter-bridge.labels.devices-unread'))
      .toBeInTheDocument();
  });
});
