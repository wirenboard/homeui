// @vitest-environment happy-dom
import { authStore } from '@/stores/auth';
import {
  getMatterBridgeStatus, MatterBridgeNetworkErrorCode, matterBridgeStore, openMatterWindow,
} from '@/stores/matter-bridge';
import {
  MINUTE, NOW, makePairing, makeStatus, refusedWith,
} from '@/stores/matter-bridge/fixtures';
import { uiStore } from '@/stores/ui';
import {
  act, fireEvent, render, screen, within,
} from '@/test/render';
import { makeFabric } from './fixtures';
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

beforeEach(resetMatterBridgePage);
afterEach(closeMatterBridgePage);
// The silence is a private field of the store: only an answer clears it for the next test.
afterEach(async () => {
  vi.mocked(getMatterBridgeStatus).mockResolvedValue(makeStatus());
  await act(() => matterBridgeStore.fetch());
});

// The check of the link stands in the details of a fabric: they are opened first.
const buttons = () => {
  fireEvent.click(screen.getByRole('button', { name: /^matter-bridge\.buttons\.fabric-details/ }));
  return Object.fromEntries(['open-window', 'new-code', 'check-link', 'reset']
    .map((name) => [name, buttonState(`matter-bridge.buttons.${name}`)]));
};

describe('MatterBridgePage', () => {
  it('asks no status and shows the bridge as not installed when the menu came without it', () => {
    Object.assign(uiStore, { modules: ['alice'], menuItems: [{ id: 'integrations' }] });

    render(<MatterBridgePage />);

    expect(getMatterBridgeStatus).not.toHaveBeenCalled();
    expect(screen.getByTestId('page-error')).toBeInTheDocument();
    expect(problems()).toEqual([{ variant: 'danger', head: 'matter-bridge.labels.unavailable' }]);
  });

  // An empty menu has not come yet: the bridge is not missing, it is still unknown.
  it('asks no status and shows the spinner while the menu has not come', () => {
    Object.assign(uiStore, { modules: [], menuItems: [] });

    render(<MatterBridgePage />);

    expect(getMatterBridgeStatus).not.toHaveBeenCalled();
    expect(screen.getByTestId('loading')).toBeInTheDocument();
    expect(problems()).toEqual([]);
  });

  it('asks no status and shows missing rights to a person who is not an admin', () => {
    vi.mocked(authStore.hasRights).mockReturnValue(false);

    render(<MatterBridgePage />);

    expect(getMatterBridgeStatus).not.toHaveBeenCalled();
    expect(screen.getByTestId('access-denied')).toBeInTheDocument();
    expect(problems()).toEqual([]);
  });

  describe('a bridge that went quiet', () => {
    const goQuiet = async () => {
      vi.mocked(getMatterBridgeStatus).mockRejectedValue(new Error('502'));
      await act(() => matterBridgeStore.fetch());
    };

    it('shows a quiet bridge as starting, then as unreachable after two minutes', async () => {
      vi.setSystemTime(NOW);
      vi.mocked(getMatterBridgeStatus).mockRejectedValue(new Error('502'));
      await renderMatterBridgePage();
      expect(problems()).toEqual([{ variant: 'info', head: 'matter-bridge.labels.starting' }]);

      vi.setSystemTime(NOW + 3 * MINUTE);
      await act(() => matterBridgeStore.fetch());
      expect(problems()).toEqual([{ variant: 'danger', head: 'matter-bridge.labels.unreachable' }]);
    });

    it('shows a bridge that builds its node as starting and no card, then the cards once it is up', async () => {
      const starting = { code: MatterBridgeNetworkErrorCode.Starting, reason: 'the bridge is starting', detail: null };
      await renderMatterBridgePage(makeStatus({ network_error: starting }));

      expect(problems()).toEqual([{ variant: 'info', head: 'matter-bridge.labels.starting' }]);
      expect(screen.queryByRole('heading', { level: 4 })).not.toBeInTheDocument();

      vi.mocked(getMatterBridgeStatus).mockResolvedValue(makeStatus());
      await act(() => matterBridgeStore.fetch());

      expect(problems()).toEqual([]);
      expect(screen.getAllByRole('heading', { level: 4 }).length).toBeGreaterThan(0);
    });

    it('disables Add and the reset while the bridge is silent', async () => {
      await renderMatterBridgePage(makeStatus({ fabrics: [makeFabric(1, 'Aqara')] }));

      await goQuiet();

      expect(buttons()).toEqual({
        'open-window': 'disabled', 'new-code': 'absent', 'check-link': 'absent', reset: 'disabled',
      });
    });

    it('shows no refused window over a bridge that went quiet', async () => {
      vi.mocked(openMatterWindow).mockRejectedValue(refusedWith('pairing_now'));
      await renderMatterBridgePage();
      fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.open-window' }));
      await screen.findByText(/refused-pair/);

      await goQuiet();

      expect(screen.queryByText(/refused-pair/)).not.toBeInTheDocument();
    });
  });

  describe('the buttons', () => {
    it('keeps only the reset enabled when the bridge is off the network', async () => {
      await renderMatterBridgePage(makeStatus({
        fabrics: [makeFabric(1, 'Aqara')], network_error: { code: 'no_ipv6', reason: 'r' },
      }));

      // Unpairing and the reset work off the network too; the apps just do not hear of them.
      expect(buttons()).toEqual({
        'open-window': 'disabled', 'new-code': 'absent', 'check-link': 'absent', reset: 'enabled',
      });
    });

    it('leaves the check of the link and the reset enabled while a fabric is being added', async () => {
      await renderMatterBridgePage(makeStatus({ fabrics: [makeFabric(1, 'Aqara')], pairing: makePairing() }));

      expect(buttons()).toEqual({
        'open-window': 'absent', 'new-code': 'absent', 'check-link': 'enabled', reset: 'enabled',
      });
    });
  });

  it('shows the four cards in order with the settings and the name the bridge holds', async () => {
    await renderMatterBridgePage(makeStatus({
      settings: {
        name_in_model: true, expose_new_devices: true, matter_device_structure: 'part_as_flat_device',
        detailed_journal: false,
      },
      bridge: { name: 'WB-8.5-A1B2C3D4', matter_version: '1.6.0', identity_since: NOW },
    }));

    expect(screen.getAllByRole('heading', { level: 4 }).map((heading) => heading.textContent)).toEqual([
      'matter-bridge.labels.fabrics', 'matter-bridge.labels.devices', 'matter-bridge.labels.settings',
      'matter-bridge.labels.about',
    ]);
    expect(within(cardOf('matter-bridge.labels.settings'))
      .getByRole('checkbox', { name: 'matter-bridge.labels.detailed-journal' })).not.toBeChecked();
    expect(factIn(cardOf('matter-bridge.labels.about'), 'matter-bridge.labels.about-name')).toBe('WB-8.5-A1B2C3D4');
  });
});
