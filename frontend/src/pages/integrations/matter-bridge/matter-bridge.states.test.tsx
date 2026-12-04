// @vitest-environment happy-dom
import { authStore } from '@/stores/auth';
import { getMatterBridgeStatus, matterBridgeStore } from '@/stores/matter-bridge';
import {
  MINUTE, NOW, makePairing, makeStatus,
} from '@/stores/matter-bridge/fixtures';
import { uiStore } from '@/stores/ui';
import {
  act, fireEvent, render, screen, within,
} from '@/test/render';
import {
  makeFabric, makePart, makeParts,
} from './fixtures';
import MatterBridgePage from './matter-bridge';
import {
  cardOf, closeMatterBridgePage, problems, renderMatterBridgePage, resetMatterBridgePage,
} from './page-helpers';
import { buttonState, factIn } from './test-helpers';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));
vi.mock('@/stores/ui', () => import('@/test/mocks/matter-bridge-ui-store'));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/layouts/page', () => import('@/test/mocks/matter-bridge-page-layout'));
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

// Whether the page asks the bridge, whether it answers, and what is locked while it is off the network.
// The cards are the real ones, not stand-ins as in users.test.tsx: the page holds the link "store -> card".

beforeEach(resetMatterBridgePage);
afterEach(closeMatterBridgePage);

// Used by several groups below.
const AQARA = makeFabric(1, 'Aqara');

describe('MatterBridgePage, when it asks the bridge nothing', () => {
  it('says the bridge is not installed when the menu came without it', () => {
    Object.assign(uiStore, { modules: ['alice'] });

    render(<MatterBridgePage />);

    expect(getMatterBridgeStatus).not.toHaveBeenCalled();
    expect(problems()).toEqual([{ variant: 'danger', head: 'matter-bridge.labels.unavailable' }]);
  });

  it('shows the spinner while the menu has not come', () => {
    Object.assign(uiStore, { modules: [], menuItems: [] });

    render(<MatterBridgePage />);

    expect(getMatterBridgeStatus).not.toHaveBeenCalled();
    expect(screen.getByTestId('loading')).toBeInTheDocument();
    expect(problems()).toEqual([]);
  });

  it('shows missing rights to a person who is not an admin', () => {
    vi.mocked(authStore.hasRights).mockReturnValue(false);

    render(<MatterBridgePage />);

    expect(getMatterBridgeStatus).not.toHaveBeenCalled();
    expect(screen.getByTestId('access-denied')).toBeInTheDocument();
  });
});

describe('MatterBridgePage, a bridge that went quiet', () => {
  // The silence is a private field of the store: only an answer clears it for the next test.
  afterEach(async () => {
    vi.mocked(getMatterBridgeStatus).mockResolvedValue(makeStatus());
    await act(() => matterBridgeStore.fetch());
  });

  it('says a quiet bridge is starting, then unreachable after two minutes', async () => {
    vi.setSystemTime(NOW);
    vi.mocked(getMatterBridgeStatus).mockRejectedValue(new Error('502'));
    await renderMatterBridgePage();
    expect(problems()).toEqual([{ variant: 'info', head: 'matter-bridge.labels.starting' }]);

    vi.setSystemTime(NOW + 3 * MINUTE);
    await act(() => matterBridgeStore.fetch());
    expect(problems()).toEqual([{ variant: 'danger', head: 'matter-bridge.labels.unreachable' }]);
  });
});

// Used by several groups below: the check of the link is in the details of a fabric.
const openFabricDetails = () => fireEvent.click(
  screen.getByRole('button', { name: /^matter-bridge\.buttons\.fabric-details/ }),
);

describe('MatterBridgePage, a bridge that says it is off the network', () => {
  const NO_IPV6 = { code: 'no_ipv6', reason: 'no network card has an IPv6 address' };

  it.each([
    ['matter-bridge.buttons.open-window', 'disabled'],
    ['matter-bridge.buttons.new-code', 'absent'],
    ['matter-bridge.buttons.check-link', 'absent'],
    // A reset is how a bridge off the network is brought back.
    ['matter-bridge.buttons.reset', 'enabled'],
  ])('leaves %s %s while off the network', async (button, state) => {
    await renderMatterBridgePage(makeStatus({ network_error: NO_IPV6, fabrics: [AQARA] }));
    openFabricDetails();

    expect(buttonState(button)).toBe(state);
  });
});

describe('MatterBridgePage, a bridge that stops answering', () => {
  it.each([
    ['matter-bridge.buttons.open-window', 'disabled'],
    ['matter-bridge.buttons.new-code', 'absent'],
    ['matter-bridge.buttons.check-link', 'absent'],
    ['matter-bridge.buttons.reset', 'disabled'],
  ])('leaves %s %s while the bridge is silent', async (button, state) => {
    await renderMatterBridgePage(makeStatus({ fabrics: [AQARA] }));
    vi.mocked(getMatterBridgeStatus).mockRejectedValue(new Error('502'));
    await act(() => matterBridgeStore.fetch());
    openFabricDetails();

    expect(buttonState(button)).toBe(state);
  });
});

it('draws the warnings and four ordered cards with what each was told', async () => {
  await renderMatterBridgePage(makeStatus({
    fabrics: [AQARA],
    parts: makeParts([makePart(10, 1, { name: 'Kitchen light' })], { config_error: 'cannot parse the config' }),
    pairing: makePairing({ manual_code: '23331712339' }),
    broker_error: { code: 'broker_lost', reason: 'the bridge lost its connection to the MQTT broker' },
    settings: { name_in_model: true, parts_apart: true, detailed_journal: false },
    bridge: { name: 'WB-8.5-A1B2C3D4', matter_version: '1.6.0', identity_since: NOW },
  }));

  expect(problems()).toEqual([
    { variant: 'danger', head: 'matter-bridge.labels.broker-lost' },
    { variant: 'warn', head: 'matter-bridge.labels.config-error(error=cannot parse the config)' },
  ]);
  expect(screen.getByText('matter-bridge.labels.subtitle')).toBeInTheDocument();
  expect(screen.getAllByRole('heading', { level: 4 }).map((heading) => heading.textContent)).toEqual([
    'matter-bridge.labels.fabrics', 'matter-bridge.labels.devices', 'matter-bridge.labels.settings',
    'matter-bridge.labels.about',
  ]);
  expect(within(cardOf('matter-bridge.labels.fabrics')).getByText('Aqara')).toBeInTheDocument();
  expect(within(cardOf('matter-bridge.labels.fabrics')).getByText('2333-171-2339')).toBeInTheDocument();
  expect(within(cardOf('matter-bridge.labels.devices')).getByText('Kitchen light')).toBeInTheDocument();
  expect(within(cardOf('matter-bridge.labels.settings'))
    .getByRole('checkbox', { name: 'matter-bridge.labels.name-in-model' })).toBeChecked();
  expect(factIn(cardOf('matter-bridge.labels.about'), 'matter-bridge.labels.about-name')).toBe('WB-8.5-A1B2C3D4');
});
