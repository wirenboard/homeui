// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { authStore } from '@/stores/auth';
import { matterStore } from '@/stores/matter';
import { getMatterStatus } from '@/stores/matter/api';
import { act, cleanup, render, screen } from '@/test/render';
import MatterPage from './matter';

const { uiMock } = vi.hoisted(() => ({
  uiMock: { modules: ['matter-bridge'], menuItems: [{ id: 'integrations' }] },
}));

vi.mock('@/stores/ui', () => ({ uiStore: uiMock }));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/layouts/page', () => import('@/test/mocks/page-layout'));
vi.mock('@/stores/matter/api', async (importOriginal) => ({
  ...await importOriginal() as Record<string, unknown>,
  getMatterStatus: vi.fn(),
}));

const status = (networkError: { code: string; reason: string } | null) => ({
  version: '0.0.2',
  paired: false,
  fabrics: [],
  pairing: null,
  network_error: networkError,
  broker_error: null,
  settings: { name_in_model: true },
  devices: { configured: 0, exposed: 0, skipped: 0, config_error: null, list: [] },
});

/** The line of the pairing code says why there is no button, and offers none. */
const expectNoChange = () => {
  expect(screen.queryByText('matter.buttons.new-code')).not.toBeInTheDocument();
  expect(screen.queryByText('matter.labels.pairing-code-hint')).not.toBeInTheDocument();
  expect(screen.getByText('matter.labels.pairing-code-offline')).toBeInTheDocument();
};

// The bridge refuses to change the code while Matter is not running: the button would offer a refusal.
describe('MatterPage, the pairing code while the bridge is off the network', () => {
  beforeEach(() => {
    vi.mocked(authStore.hasRights).mockReturnValue(true);
    vi.mocked(getMatterStatus).mockReset();
    runInAction(() => {
      matterStore.status = null;
      matterStore.isLoading = true;
      matterStore.isUnreachable = false;
    });
  });

  afterEach(() => {
    cleanup();
    matterStore.stopWatching();
  });

  it.each(['config_missing', 'config_unread', 'no_ipv6'])('offers no change of the code with %s', async (code) => {
    vi.mocked(getMatterStatus).mockResolvedValue(status({ code, reason: 'r' }) as any);
    render(<MatterPage />);
    await screen.findByText('matter.labels.pairing-code');

    expectNoChange();
  });

  it('offers no change of the code while the bridge does not answer', async () => {
    vi.mocked(getMatterStatus).mockResolvedValue(status(null) as any);
    render(<MatterPage />);
    expect(await screen.findByText('matter.buttons.new-code')).toBeInTheDocument();

    vi.mocked(getMatterStatus).mockRejectedValue(new Error('502'));
    await act(() => matterStore.fetch());

    expectNoChange();
  });
});
