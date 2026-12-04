// @vitest-environment happy-dom
import type * as ConfiguratorModule from '@/stores/integrations/device-configurator';
import { fireEvent, render, screen, waitFor } from '@/test/render';
import ConfiguratorPage from './configurator';

const { storeMock } = vi.hoisted(() => ({
  storeMock: {
    devices: [],
    adapters: [{ id: 'matter-bridge', title: { en: 'Matter Bridge' } }],
    isDirty: true,
    isSaving: false,
    isLoading: false,
    backendState: 'available',
    isOverview: true,
    isConfigLoadFailed: false,
    selected: undefined,
    nameConflicts: new Set(),
    nameless: new Set(),
    partLimits: { isOverTotal: false, overDevices: new Set() },
    load: vi.fn(async () => {}),
    save: vi.fn(),
    build: vi.fn(() => ({ config: { schema_version: '0.7', zones: [], devices: [] }, drafts: [], written: [] })),
    toJson: vi.fn(() => '{}\n'),
    revert: vi.fn(),
    clearAll: vi.fn(),
    showOverview: vi.fn(),
    select: vi.fn(),
  },
}));

vi.mock('@/stores/integrations/device-configurator', async (importOriginal) => ({
  ...(await importOriginal<typeof ConfiguratorModule>()),
  configuratorStore: storeMock,
}));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/utils/prevent-page-leave', () => ({ usePreventLeavePage: () => ({ setIsDirty: vi.fn() }) }));
vi.mock('@/layouts/page', () => ({
  PageLayout: ({ children, actions }: any) => (
    <div>
      {actions}
      {children}
    </div>
  ),
}));
vi.mock('./components/config-file-menu', () => ({
  ConfigFileMenu: ({ onExport }: any) => <button type="button" onClick={onExport}>export</button>,
}));
vi.mock('./components/device-list', () => ({ DeviceList: () => null }));
vi.mock('./components/overview', () => ({ Overview: () => null }));
vi.mock('./components/new-devices-alert', () => ({ NewDevicesAlert: () => null }));
vi.mock('./components/add-dialog', () => ({ AddDialog: () => null }));
vi.mock('./components/devices-dialog', () => ({ DevicesDialog: () => null }));

const saved = (refused: unknown[]) => ({
  config: { schema_version: '0.7', zones: [], devices: [{}, {}] }, drafts: [], written: [], refused,
});

const alertOf = (text: string) => screen.getByText(text, { exact: false }).closest('[role="alert"]');

beforeEach(() => {
  vi.clearAllMocks();
});

describe('ConfiguratorPage statuses', () => {
  it('reports a plain success when every adapter took its switches', async () => {
    storeMock.save.mockResolvedValue(saved([]));
    render(<ConfiguratorPage />);

    fireEvent.click(screen.getByRole('button', { name: 'configurator.buttons.save' }));

    await waitFor(() => expect(alertOf('configurator.labels.saved').classList).toContain('alertMessage-success'));
  });

  it('warns after saving when an adapter did not take a switch, naming the adapter', async () => {
    storeMock.save.mockResolvedValue(saved([{ id: 'matter-bridge', state: 'stopped', newOff: ['Lamp'] }]));
    render(<ConfiguratorPage />);

    fireEvent.click(screen.getByRole('button', { name: 'configurator.buttons.save' }));

    await waitFor(() => expect(alertOf('configurator.labels.saved').classList).toContain('alertMessage-warn'));
    expect(alertOf('configurator.labels.saved').textContent).toContain('Matter Bridge');
  });

  it('shows the reason of the converter as an error when it refuses the switches', async () => {
    storeMock.save.mockRejectedValue(new Error('unknown adapter alice'));
    render(<ConfiguratorPage />);

    fireEvent.click(screen.getByRole('button', { name: 'configurator.buttons.save' }));

    await waitFor(() => expect(alertOf('configurator.errors.save').classList).toContain('alertMessage-danger'));
  });

  it('tells after exporting the file that the switches are not in it', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:devices');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    render(<ConfiguratorPage />);

    fireEvent.click(screen.getByRole('button', { name: 'export' }));

    expect(click).toHaveBeenCalled();
    await waitFor(() => expect(alertOf('configurator.labels.exported-no-switches').classList)
      .toContain('alertMessage-info'));
    vi.restoreAllMocks();
  });
});
