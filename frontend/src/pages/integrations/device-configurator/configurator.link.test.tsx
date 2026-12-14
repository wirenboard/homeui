// @vitest-environment happy-dom
import { Route, Routes, useLocation } from 'react-router-dom';
import type * as ConfiguratorModule from '@/stores/device-configurator';
import { authStoreMock } from '@/test/mocks/auth-store';
import { render, screen, waitFor } from '@/test/render';
import ConfiguratorPage from './configurator';

const { storeMock } = vi.hoisted(() => ({
  storeMock: {
    devices: [] as unknown[],
    adapters: [],
    isDirty: false,
    isSaving: false,
    isLoading: false,
    backendState: 'available',
    isOverview: true,
    isConfigLoadFailed: false,
    selected: undefined as unknown,
    selection: null as unknown,
    nameConflicts: new Set(),
    nameless: new Set(),
    partLimits: { isOverTotal: false, overDevices: new Set(), crowdedTypes: new Map() },
    load: vi.fn(async () => {}),
    select: vi.fn(),
    showOverview: vi.fn(),
  },
}));

vi.mock('@/stores/device-configurator', async (importOriginal) => ({
  ...(await importOriginal<typeof ConfiguratorModule>()),
  configuratorStore: storeMock,
}));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/utils/prevent-page-leave', () => ({ usePreventLeavePage: () => ({ setIsDirty: vi.fn() }) }));
vi.mock('@/layouts/page', () => ({ PageLayout: ({ children }: any) => <div>{children}</div> }));
vi.mock('./components/device-list', () => ({ DeviceList: () => null }));
vi.mock('./components/device-panel', () => ({ DevicePanel: () => null }));
vi.mock('./components/overview', () => ({ Overview: () => null }));
vi.mock('./components/new-devices-alert', () => ({ NewDevicesAlert: () => null }));
vi.mock('./components/add-dialog', () => ({ AddDialog: () => null }));
vi.mock('./components/devices-dialog', () => ({ DevicesDialog: () => null }));

const LAMP = { id: 'did:d1', did: 'd1', name: 'Лампа', zoneId: '', rows: [] };

// Where the page put the address.
const Address = () => {
  const { pathname, search } = useLocation();
  return <output aria-label="address">{pathname + search}</output>;
};
// Under the route of the app, so the device in the path reaches the page.
const show = (url: string) => render(
  <Routes>
    <Route path="/integrations/device-configurator/:did?" element={<><ConfiguratorPage /><Address /></>} />
  </Routes>,
  { initialEntries: [url] },
);

beforeEach(() => {
  Object.assign(storeMock, { devices: [LAMP], isOverview: true, selected: undefined, selection: null });
  storeMock.select.mockClear();
  storeMock.load.mockClear();
  authStoreMock.hasRights.mockImplementation((role: string) => role === 'admin');
});

describe('ConfiguratorPage rights', () => {
  it('loads nothing for a role below admin, as nginx refuses it', () => {
    authStoreMock.hasRights.mockImplementation((role: string) => role !== 'admin');
    show('/integrations/device-configurator');

    expect(storeMock.load).not.toHaveBeenCalled();
  });
});

describe('ConfiguratorPage link to a device', () => {
  it.each([
    { url: '/integrations/device-configurator/d1', selection: { id: 'did:d1' } },
    { url: '/integrations/device-configurator/d1?pid=2', selection: { id: 'did:d1', pid: 2 } },
  ])('opens the device and part of $url once the config is loaded', async ({ url, selection }) => {
    show(url);

    await waitFor(() => expect(storeMock.select).toHaveBeenCalledExactlyOnceWith(selection));
  });

  it('says the device of a link is not there and opens nothing', async () => {
    show('/integrations/device-configurator/gone');

    expect(await screen.findByText('configurator.labels.link-missing')).toBeInTheDocument();
    expect(storeMock.select).not.toHaveBeenCalled();
  });

  it('writes the selected device and part into the address', async () => {
    Object.assign(storeMock, { isOverview: false, selected: LAMP, selection: { id: LAMP.id, pid: 3 } });
    show('/integrations/device-configurator');

    await waitFor(() => expect(screen.getByRole('status', { name: 'address' }))
      .toHaveTextContent('/integrations/device-configurator/d1?pid=3'));
  });
});
