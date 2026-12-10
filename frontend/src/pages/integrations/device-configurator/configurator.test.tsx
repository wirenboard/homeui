// @vitest-environment happy-dom
import type * as ConfiguratorModule from '@/stores/device-configurator';
import {
  BackendVersionError, ConfigFormatError, ConfigInvalidError, ConfigParseError, ConfigVersionError,
} from '@/stores/device-configurator';
import { authStoreMock } from '@/test/mocks/auth-store';
import { act, fireEvent, render, screen, waitFor } from '@/test/render';
import ConfiguratorPage from './configurator';

const { storeMock, checkMock } = vi.hoisted(() => ({
  checkMock: vi.fn(async () => {}),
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
    importConfig: vi.fn(),
    save: vi.fn(),
    build: vi.fn(() => ({ config: { schema_version: '0.7', zones: [], devices: [] }, drafts: [], written: [] })),
    toJson: vi.fn(() => '{}\n'),
    revert: vi.fn(),
    clearAll: vi.fn(),
    showOverview: vi.fn(),
    select: vi.fn(),
  },
}));

vi.mock('@/stores/device-configurator', async (importOriginal) => ({
  ...(await importOriginal<typeof ConfiguratorModule>()),
  configuratorStore: storeMock,
  checkConfig: checkMock,
}));
vi.mock('react-i18next', () => {
  const t = (key: string, options?: { error?: string }) => [key, options?.error].filter(Boolean).join(': ');
  return {
    useTranslation: () => ({ t, i18n: { language: 'en' } }),
    Trans: ({ children }: any) => children,
    initReactI18next: { type: '3rdParty', init: vi.fn() },
  };
});
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/utils/prevent-page-leave', () => ({ usePreventLeavePage: () => ({ setIsDirty: vi.fn() }) }));
vi.mock('@/layouts/page', () => ({
  PageLayout: ({ children, actions, errors }: any) => (
    <div>
      {errors?.map(({ text }: { text: string }) => <div key={text} role="alert">{text}</div>)}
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
  it('shows no alert after a save that every adapter took', async () => {
    storeMock.save.mockResolvedValue(saved([]));
    render(<ConfiguratorPage />);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'common.buttons.save' }));
    });

    expect(storeMock.save).toHaveBeenCalled();
    expect(document.querySelector('.configurator-alert')).toBeNull();
  });

  it('warns after saving when an adapter did not take a switch, naming the adapter', async () => {
    storeMock.save.mockResolvedValue(saved([{ id: 'matter-bridge', state: 'stopped', newOn: ['Lamp'] }]));
    render(<ConfiguratorPage />);

    fireEvent.click(screen.getByRole('button', { name: 'common.buttons.save' }));

    await waitFor(() => expect(screen.getByRole('alert').classList).toContain('alertMessage-warn'));
    expect(screen.getByRole('alert').textContent).toContain('Matter Bridge');
  });

  it('shows the reason of the backend as an error when it refuses the switches', async () => {
    storeMock.save.mockRejectedValue(new Error('unknown adapter alice'));
    render(<ConfiguratorPage />);

    fireEvent.click(screen.getByRole('button', { name: 'common.buttons.save' }));

    await waitFor(() => expect(alertOf('configurator.errors.save').classList).toContain('alertMessage-danger'));
  });

  it('tells to update the packages when the backend refuses the save for another config version', async () => {
    const { BackendVersionError } = await vi.importActual<typeof ConfiguratorModule>('@/stores/device-configurator');
    storeMock.save.mockRejectedValue(new BackendVersionError('0.8'));
    render(<ConfiguratorPage />);

    fireEvent.click(screen.getByRole('button', { name: 'common.buttons.save' }));

    await waitFor(() => expect(alertOf('configurator.errors.backend-version').classList)
      .toContain('alertMessage-danger'));
  });

  it('downloads the config file on export without an alert', () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:devices');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    render(<ConfiguratorPage />);

    fireEvent.click(screen.getByRole('button', { name: 'export' }));

    expect(click).toHaveBeenCalled();
    expect(document.querySelector('.configurator-alert')).toBeNull();
    vi.restoreAllMocks();
  });
});

describe('ConfiguratorPage load and import errors', () => {
  beforeEach(() => {
    authStoreMock.hasRights.mockReturnValue(true);
  });

  afterEach(() => {
    authStoreMock.hasRights.mockReturnValue(false);
  });

  it.each([
    ['the stored file does not parse', new ConfigParseError('/p.json'), 'parse'],
    ['the backend works with another config version', new BackendVersionError('0.8'), 'backend-version'],
    ['the stored file is of another version', new ConfigVersionError('0.1', '0.8', '/p.json'), 'version'],
    ['the stored file does not fit the schema', new ConfigInvalidError('/p.json', 'bad'), 'invalid'],
  ])('tells why the config was not loaded when %s', async (_title, error, key) => {
    storeMock.load.mockRejectedValueOnce(error);
    render(<ConfiguratorPage />);

    expect(await screen.findByText(`configurator.errors.${key}`, { exact: false })).toBeTruthy();
  });

  it.each([
    ['is not a config', () => storeMock.importConfig.mockImplementationOnce(() => {
      throw new ConfigFormatError();
    }), 'import-format'],
    ['is of another version', () => checkMock.mockRejectedValueOnce(new ConfigVersionError('0.1', '0.8')),
      'import-version'],
  ])('tells why an imported file was refused when it %s', async (_title, arrange, key) => {
    arrange();
    const { container } = render(<ConfiguratorPage />);

    fireEvent.change(container.querySelector('input[type="file"]'), {
      target: { files: [new File(['{}'], 'devices.json')] },
    });

    expect(await screen.findByText(`configurator.errors.import: configurator.errors.${key}`)).toBeTruthy();
  });
});
