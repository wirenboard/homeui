// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { authStore } from '@/stores/auth';
import { matterStore } from '@/stores/matter';
import { getMatterStatus, unpairFabric } from '@/stores/matter/api';
import { cleanup, fireEvent, render, screen } from '@/test/render';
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
  unpairFabric: vi.fn(),
}));

const status = (networkError: { code: string; reason: string } | null) => ({
  version: '0.0.2',
  paired: true,
  fabrics: [{
    index: 1,
    adminFabricLabel: 'Yandex',
    vendor_id: 0x1349,
    label: { source: 'admin', text: 'Yandex' },
    controllers: [],
    link: { code: 'online', says: 'on the line' },
  }],
  pairing: null,
  network_error: networkError,
  broker_error: null,
  settings: { name_in_model: true },
  parts: { configured: 0, exposed: 0, skipped: 0, config_error: null, list: [] },
});

const OFF = { code: 'config_missing', reason: 'r' };

/** Opens the unpair dialog of the one fabric, the way a person does: the row menu, then the item. */
const askToUnpair = async () => {
  fireEvent.click(await screen.findByLabelText('matter.buttons.fabric-actions'));
  fireEvent.click(screen.getByText('matter.buttons.unpair'));
  await screen.findByText('matter.labels.unpair-heading');
};

// Off the network the fabric still goes from the bridge, but no Leave reaches the app.
describe('MatterPage, a fabric while the bridge is off the network', () => {
  // The row menu renders through a portal into the shell's <div class="floating">.
  beforeEach(() => {
    const floatingRoot = document.createElement('div');
    floatingRoot.className = 'floating';
    document.body.append(floatingRoot);
    vi.mocked(authStore.hasRights).mockReturnValue(true);
    vi.mocked(getMatterStatus).mockReset();
    vi.mocked(unpairFabric).mockReset();
    runInAction(() => {
      matterStore.status = null;
      matterStore.isLoading = true;
      matterStore.isUnreachable = false;
    });
  });

  afterEach(() => {
    cleanup();
    matterStore.stopWatching();
    document.querySelectorAll('.floating').forEach((node) => node.remove());
  });

  it('warns in the unpair dialog that the app will not learn of it, and still lets the fabric go', async () => {
    vi.mocked(getMatterStatus).mockResolvedValue(status(OFF) as any);
    render(<MatterPage />);
    await askToUnpair();

    expect(screen.getByText('matter.labels.unpair-offline')).toBeInTheDocument();
    expect(screen.getByText('matter.buttons.unpair-here')).toBeEnabled();
  });

  it('says nothing of that on the network', async () => {
    vi.mocked(getMatterStatus).mockResolvedValue(status(null) as any);
    render(<MatterPage />);
    await askToUnpair();

    expect(screen.queryByText('matter.labels.unpair-offline')).not.toBeInTheDocument();
  });

  it('offers no check of the link in the details of a fabric', async () => {
    vi.mocked(getMatterStatus).mockResolvedValue(status(OFF) as any);
    render(<MatterPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'matter.buttons.fabric-details' }));

    expect(screen.queryByRole('button', { name: 'matter.buttons.check-link' })).not.toBeInTheDocument();
    expect(screen.getByText('matter.labels.check-offline')).toBeInTheDocument();
  });
});
