// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { authStore } from '@/stores/auth';
import { matterStore } from '@/stores/matter';
import { getMatterStatus, openMatterWindow, unpairFabric } from '@/stores/matter/api';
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
  openMatterWindow: vi.fn(),
}));
vi.mock('@/assets/icons/copy.svg', () => ({ default: () => null }));

const fabric = (index: number, text: string) => ({
  index, adminFabricLabel: text, vendor_id: 4660, label: { source: 'admin', text },
});

const CLOSED = {
  version: '1.0.0',
  paired: true,
  fabrics: [fabric(1, 'First'), fabric(2, 'Second')],
  pairing: null,
  devices: { configured: 0, exposed: 0, skipped: 0, config_error: null, list: [] },
};

/** Opens the unpair dialog of the fabric that stands at the given place in the list. */
const askToUnpair = async (place: number) => {
  fireEvent.click((await screen.findAllByLabelText('matter.buttons.fabric-actions'))[place]);
  fireEvent.click(screen.getByText('matter.buttons.unpair'));
  await screen.findByText('matter.labels.unpair-heading');
};

// A failure is said to whoever asked: the page opened again starts clean.
describe('MatterPage, a failure of the last visit', () => {
  beforeEach(() => {
    // The menu of a row is drawn through a portal into the root the app shell provides.
    const floatingRoot = document.createElement('div');
    floatingRoot.className = 'floating';
    document.body.append(floatingRoot);

    vi.mocked(authStore.hasRights).mockReturnValue(true);
    vi.mocked(getMatterStatus).mockReset();
    vi.mocked(getMatterStatus).mockResolvedValue(CLOSED as any);
    vi.mocked(unpairFabric).mockReset();
    vi.mocked(unpairFabric).mockRejectedValue(new Error('409'));
    vi.mocked(openMatterWindow).mockReset();
    vi.mocked(openMatterWindow).mockRejectedValue(new Error('409'));
    runInAction(() => {
      matterStore.status = null;
      matterStore.isLoading = true;
      matterStore.isUnreachable = false;
      matterStore.hasUnpairFailed = false;
      matterStore.hasWindowFailed = false;
    });
  });

  afterEach(() => {
    cleanup();
    matterStore.stopWatching();
  });

  it('is not said under the button that adds a fabric on the next visit', async () => {
    const page = render(<MatterPage />);
    fireEvent.click(await screen.findByText('matter.buttons.open-window'));
    expect(await screen.findByText('matter.labels.window-failed')).toBeInTheDocument();
    page.unmount();

    render(<MatterPage />);

    expect(await screen.findByText('First')).toBeInTheDocument();
    expect(screen.queryByText('matter.labels.window-failed')).not.toBeInTheDocument();
  });

  it('is not said in the dialog of another fabric when the page was left with the dialog open', async () => {
    const page = render(<MatterPage />);
    await askToUnpair(0);
    fireEvent.click(screen.getByText('matter.buttons.unpair-here'));
    expect(await screen.findByText('matter.labels.unpair-failed')).toBeInTheDocument();
    // Left by the menu of the interface: the dialog was never closed.
    page.unmount();

    render(<MatterPage />);
    await askToUnpair(1);

    expect(screen.queryByText('matter.labels.unpair-failed')).not.toBeInTheDocument();
  });
});
