// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { authStore } from '@/stores/auth';
import { configuratorStore } from '@/stores/configurator';
import { matterStore } from '@/stores/matter';
import { getMatterStatus, unpairFabric } from '@/stores/matter/api';
import { act, cleanup, render, screen, fireEvent, waitFor } from '@/test/render';
import { copyToClipboard } from '@/utils/clipboard';
import MatterPage from './matter';

const { uiMock, navigateMock } = vi.hoisted(() => ({
  uiMock: { modules: ['matter-bridge'], menuItems: [{ id: 'integrations' }] },
  navigateMock: vi.fn(),
}));

vi.mock('@/stores/ui', () => ({ uiStore: uiMock }));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/layouts/page', () => import('@/test/mocks/page-layout'));
// Only the transport is mocked: the store decides what the page sees, and that decision
// is what these tests are about.
vi.mock('@/stores/matter/api', async (importOriginal) => ({
  // pairingQrUrl stays real: the test of the picture URL must check the function the
  // page uses, not a copy of it written here.
  ...await importOriginal() as Record<string, unknown>,
  getMatterStatus: vi.fn(),
  unpairFabric: vi.fn(),
  openMatterWindow: vi.fn(),
  closeMatterWindow: vi.fn(),
}));
vi.mock('@/utils/clipboard', () => ({ copyToClipboard: vi.fn() }));
// Only useNavigate: the page is rendered inside a real MemoryRouter, and Link has to
// stay the real one.
vi.mock('react-router-dom', async (importOriginal) => ({
  ...await importOriginal() as Record<string, unknown>,
  useNavigate: () => navigateMock,
}));
vi.mock('@/assets/icons/copy.svg', () => ({ default: () => null }));
// The shared tooltip mock drops the text, and the text is what the copy button reports.
vi.mock('@/components/tooltip', () => ({
  Tooltip: ({ children, text }: any) => <div data-tooltip={text}>{children}</div>,
}));

/** A device of a WB module: one source, and the module is that source. */
const WB_DEVICE = {
  did: 10,
  name: 'Kitchen light',
  type: 'switch',
  module: 'wb-mr6c_21',
  zone: { id: 'z1', name: 'Kitchen' },
  roles: ['on_off'],
  exposed: true,
  reason_code: null,
  reason: null,
  reason_status: null,
  channels: [{
    role: 'on_off', control: 'wb-mr6c_21/K1', status: 'ok', text: 'on',
  }],
  matter: { type: 'Switch', power: 'wired', endpoint: 3 },
  followed_by: { answer: 'yes', of: 0, answers: [] },
};

/** A device composed by hand: its services read controls of other devices. */
const OWN_DEVICE = {
  did: 11,
  name: 'Boiler',
  type: 'sensor.temperature',
  module: 'Boiler',
  zone: null,
  roles: ['temperature'],
  exposed: false,
  reason_code: 'type_unsupported',
  reason: 'type sensor.temperature cannot be exposed yet',
  reason_status: 'off',
  channels: [],
  matter: null,
  followed_by: null,
};

const NOT_PAIRED = {
  version: '1.0.0',
  paired: false,
  fabrics: [],
  pairing: {
    closes_at: Date.now() + 15 * 60 * 1000,
    manual_code: '23331712339',
    payload: 'MT:Y.K9042C00KA0648G00',
    qr_version: 'abcdef12',
  },
  devices: {
    configured: 2, exposed: 1, skipped: 0, config_error: null, list: [WB_DEVICE, OWN_DEVICE],
  },
};

const PAIRED = {
  ...NOT_PAIRED,
  paired: true,
  pairing: null,
  fabrics: [{
    index: 1, adminFabricLabel: 'Yandex', vendor_id: 4660, label: { source: 'admin', text: 'Yandex' },
  }],
};

describe('MatterPage', () => {
  // The row menu is a shared Popup, and that renders through a portal into
  // <div class="floating">, which the app shell provides (layouts/app/app.tsx). These
  // tests render the page without the shell, so the menu would open and draw nothing.
  beforeEach(() => {
    const floatingRoot = document.createElement('div');
    floatingRoot.className = 'floating';
    document.body.append(floatingRoot);
  });

  beforeEach(() => {
    vi.mocked(copyToClipboard).mockClear();
    navigateMock.mockClear();
    configuratorStore.select(null);
    vi.mocked(authStore.hasRights).mockReturnValue(true);
    vi.mocked(getMatterStatus).mockClear();
    vi.mocked(unpairFabric).mockReset();
    vi.mocked(unpairFabric).mockResolvedValue(undefined as any);
    vi.mocked(getMatterStatus).mockResolvedValue(NOT_PAIRED as any);
    uiMock.modules = ['matter-bridge'];
    uiMock.menuItems = [{ id: 'integrations' }];
    runInAction(() => {
      matterStore.status = null;
      matterStore.isLoading = true;
      matterStore.isUnreachable = false;
      matterStore.unpairingIndex = null;
      matterStore.hasUnpairFailed = false;
      matterStore.isChangingWindow = false;
      matterStore.hasWindowFailed = false;
    });
  });

  afterEach(() => {
    // The page goes first, as it does in the browser: stopping the store drops the
    // pairing code, and a page still mounted would be drawn again outside act.
    cleanup();
    matterStore.stopWatching();
  });

  it('shows the pairing code the service gave it', async () => {
    render(<MatterPage />);

    expect(await screen.findByText('2333-171-2339')).toBeInTheDocument();
    // The payload is what the picture encodes; as text it is for tools, not for this page.
    expect(screen.queryByText('MT:Y.K9042C00KA0648G00')).not.toBeInTheDocument();
  });

  it('points the picture at the service, with the version and not the payload', async () => {
    render(<MatterPage />);

    const qr = await screen.findByAltText('matter.labels.qr-alt');
    expect(qr).toHaveAttribute('src', '/matter/pairing.svg?v=abcdef12');
  });

  it('copies the manual code without the grouping dashes', async () => {
    render(<MatterPage />);
    await screen.findByText('2333-171-2339');

    fireEvent.click(screen.getByLabelText('matter.buttons.copy: matter.labels.manual-code'));

    expect(copyToClipboard).toHaveBeenCalledWith('23331712339');
  });

  it('drops the code once the bridge is paired, and names the fabric', async () => {
    // The pairing window closes with the first pairing and the code stops working, so
    // the page must not keep it on screen. The card stays, because that is where the
    // window is opened again for a second app.
    vi.mocked(getMatterStatus).mockResolvedValue(PAIRED as any);
    render(<MatterPage />);

    expect(await screen.findByText('Yandex')).toBeInTheDocument();
    expect(screen.queryByAltText('matter.labels.qr-alt')).not.toBeInTheDocument();
    expect(screen.queryByText('2333-171-2339')).not.toBeInTheDocument();
    expect(screen.getByText('matter.buttons.open-window')).toBeInTheDocument();
  });

  it('says where the devices are picked, and nothing of skipped ones while there are none', async () => {
    render(<MatterPage />);

    expect(await screen.findByText(/matter\.labels\.devices-hint/)).toBeInTheDocument();
    expect(screen.queryByText(/matter\.labels\.devices-skipped/)).not.toBeInTheDocument();
  });

  it('mentions the devices it skipped', async () => {
    vi.mocked(getMatterStatus).mockResolvedValue({
      ...NOT_PAIRED,
      devices: { ...NOT_PAIRED.devices, skipped: 1 },
    } as any);
    render(<MatterPage />);

    expect(await screen.findByText(/matter\.labels\.devices-skipped/)).toBeInTheDocument();
  });

  it('warns about a config it cannot read, and still shows the pairing data', async () => {
    vi.mocked(getMatterStatus).mockResolvedValue({
      ...NOT_PAIRED,
      devices: { ...NOT_PAIRED.devices, config_error: 'cannot parse devices.yaml' },
    } as any);
    render(<MatterPage />);

    expect(await screen.findByTestId('page-error')).toHaveTextContent('matter.labels.config-error');
    expect(screen.getByText('2333-171-2339')).toBeInTheDocument();
  });

  it('says the bridge is starting when it has just gone quiet, and that it does not answer later', async () => {
    vi.mocked(getMatterStatus).mockRejectedValue(new Error('502'));
    render(<MatterPage />);

    // Calmly at first: a service that was restarted or updated is back within a minute.
    expect(await screen.findByTestId('page-error')).toHaveTextContent('matter.labels.starting');
    act(() => runInAction(() => {
      matterStore.silentFor = 10 * 60 * 1000;
    }));
    expect(await screen.findByText('matter.labels.unreachable')).toBeInTheDocument();
    expect(screen.queryByAltText('matter.labels.qr-alt')).not.toBeInTheDocument();
  });

  it('asks nothing of a service that is not installed', async () => {
    uiMock.modules = ['alice'];
    render(<MatterPage />);

    expect(await screen.findByTestId('page-error')).toHaveTextContent('matter.labels.unavailable');
    expect(getMatterStatus).not.toHaveBeenCalled();
  });

  it('takes the menu id of a bridge before Р87, "matter", for a service that is not installed', async () => {
    // That bridge has no matter-bridge page to answer: its menu leads to integrations/matter.
    uiMock.modules = ['matter'];
    render(<MatterPage />);

    expect(await screen.findByTestId('page-error')).toHaveTextContent('matter.labels.unavailable');
    expect(getMatterStatus).not.toHaveBeenCalled();
  });

  it('asks nothing when the operator is not an admin', async () => {
    // The endpoint is closed to anyone below admin anyway, and PageLayout shows the page
    // of missing rights, so the request would only ever come back 403.
    vi.mocked(authStore.hasRights).mockReturnValue(false);
    render(<MatterPage />);

    await waitFor(() => expect(getMatterStatus).not.toHaveBeenCalled());
  });

  it('names the app side first and only then offers to unpair here', async () => {
    // The order is the point: unpairing in the app leaves no litter there, unpairing
    // here may - not every app acts on the word that the bridge leaves. See
    // docs/ecosystems.md of the bridge, Я41, and docs/aqara.md, АК12.
    vi.mocked(getMatterStatus).mockResolvedValue(PAIRED as any);
    render(<MatterPage />);

    // Two clicks and not one: unpairing lives behind the row's menu now, because it
    // cannot be undone in the app and a button one row off is a click somebody makes.
    fireEvent.click(await screen.findByLabelText('matter.buttons.fabric-actions'));
    fireEvent.click(screen.getByText('matter.buttons.unpair'));

    expect(await screen.findByText('matter.labels.unpair-heading')).toBeInTheDocument();
    expect(screen.getByText('matter.labels.unpair-where')).toBeInTheDocument();
    expect(screen.getByText('matter.labels.unpair-code')).toBeInTheDocument();
    expect(screen.getByText('matter.labels.unpair-here-note')).toBeInTheDocument();
    expect(vi.mocked(unpairFabric)).not.toHaveBeenCalled();
  });

  it('unpairs the fabric the dialog was opened for, and closes', async () => {
    vi.mocked(getMatterStatus).mockResolvedValue({
      ...PAIRED,
      fabrics: [{
        index: 3, adminFabricLabel: 'Yandex', vendor_id: 4911, label: { source: 'admin', text: 'Yandex' },
      }],
    } as any);
    render(<MatterPage />);
    fireEvent.click(await screen.findByLabelText('matter.buttons.fabric-actions'));
    fireEvent.click(screen.getByText('matter.buttons.unpair'));

    fireEvent.click(await screen.findByText('matter.buttons.unpair-here'));

    await waitFor(() => expect(vi.mocked(unpairFabric)).toHaveBeenCalledWith(3));
    await waitFor(() => {
      expect(screen.queryByText('matter.labels.unpair-heading')).not.toBeInTheDocument();
    });
  });

  it('keeps the dialog open and says so when unpairing fails', async () => {
    vi.mocked(getMatterStatus).mockResolvedValue(PAIRED as any);
    vi.mocked(unpairFabric).mockRejectedValue(new Error('conflict'));
    render(<MatterPage />);
    fireEvent.click(await screen.findByLabelText('matter.buttons.fabric-actions'));
    fireEvent.click(screen.getByText('matter.buttons.unpair'));

    fireEvent.click(await screen.findByText('matter.buttons.unpair-here'));

    expect(await screen.findByText('matter.labels.unpair-failed')).toBeInTheDocument();
    expect(screen.getByText('matter.labels.unpair-heading')).toBeInTheDocument();
  });

  it('opens the card of the device in the configurator', async () => {
    // The store of the configurator is the real one: the selection it keeps is what
    // makes its page open on this device, and no file of that page is touched for it.
    render(<MatterPage />);

    // The device, by the name its card has in the configurator.
    fireEvent.click(await screen.findByRole('button', { name: 'wb-mr6c_21' }));

    expect(configuratorStore.selection).toEqual({ id: 'module:wb-mr6c_21' });
    expect(navigateMock).toHaveBeenCalledWith('/configurator');
  });

  it('goes to the configurator without a selection when there is no module', async () => {
    vi.mocked(getMatterStatus).mockResolvedValue({
      ...NOT_PAIRED,
      devices: { ...NOT_PAIRED.devices, list: [{ ...WB_DEVICE, module: null }] },
    } as any);
    render(<MatterPage />);

    // No card to name beside it: the way to the configurator is in its details.
    await screen.findByText('Kitchen light');
    fireEvent.click(screen.getByRole('button', { name: 'matter.buttons.device-details' }));
    fireEvent.click(screen.getByRole('button', { name: 'matter.buttons.open-configurator' }));

    // Nothing to open: the page lets the configurator choose, instead of selecting a
    // card that does not exist.
    expect(configuratorStore.selection).toEqual(null);
    expect(navigateMock).toHaveBeenCalledWith('/configurator');
  });

  it('waits for the menu instead of calling the service missing', async () => {
    // An empty menu means /ui/menu has not answered yet, not that the bridge is absent.
    uiMock.modules = [];
    uiMock.menuItems = [];
    render(<MatterPage />);

    expect(screen.getByTestId('loading')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByTestId('page-error')).not.toBeInTheDocument());
  });
});
