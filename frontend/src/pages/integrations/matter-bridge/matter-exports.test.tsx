// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import en from '@/i18n/locales/en.json';
import ru from '@/i18n/locales/ru.json';
import { authStore } from '@/stores/auth';
import { matterStore } from '@/stores/matter';
import { getMatterStatus, setMatterExport } from '@/stores/matter/api';
import {
  fireEvent, render, screen, waitFor, within,
} from '@/test/render';
import { CLIMATE_TEMPERATURE, didOf } from './fixtures';
import MatterPage from './matter';

const { uiMock } = vi.hoisted(() => ({
  uiMock: { modules: ['matter-bridge'], menuItems: [{ id: 'integrations' }] },
}));

// What the page says of the copy of a broken file is its date and path: printed for that key alone.
vi.mock('react-i18next', () => {
  const t = (key: string, values?: Record<string, string>) => (key === 'matter.labels.device-metadata-bad-copy'
    ? `${key}(${values.at}; ${values.bad_path})`
    : key);
  const i18n = { language: 'en', changeLanguage: vi.fn(), t };
  return { useTranslation: () => ({ t, i18n }), initReactI18next: { type: '3rdParty', init: vi.fn() } };
});
vi.mock('@/stores/ui', () => ({ uiStore: uiMock }));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/layouts/page', () => import('@/test/mocks/page-layout'));
vi.mock('react-responsive', () => ({ useMediaQuery: () => false }));
vi.mock('@/stores/matter/api', async (importOriginal) => ({
  ...await importOriginal() as Record<string, unknown>,
  getMatterStatus: vi.fn(),
  setMatterExport: vi.fn(),
}));

const PATH = '/var/lib/wb-mqtt-matter-bridge/device-metadata.json';
const DEVICE_METADATA_ERROR = {
  code: 'device_metadata_unread',
  path: PATH,
  reason: `cannot parse ${PATH}: Unexpected end of JSON input`,
  held: true,
  bad_path: null,
  bad_at: null,
};
// The bridge keeps a copy of the broken file, and says when it wrote it: 3 December 2026, 14:05.
const BAD_PATH = `${PATH}.bad`;
const WITH_COPY = { ...DEVICE_METADATA_ERROR, bad_path: BAD_PATH, bad_at: new Date(2026, 11, 3, 14, 5).getTime() };
// At the start there is no last good choice: the bridge stays off the network.
const UNHELD = { ...DEVICE_METADATA_ERROR, held: false };
const OFF_THE_NETWORK = {
  code: 'device_metadata_unread',
  reason: 'the bridge stays off the network until its file of switches can be read or is removed',
};

const status = (
  networkError: object | null,
  deviceMetadataError: object | null,
  list: unknown[],
  configError: string | null = null,
) => ({
  version: '0.0.5',
  paired: false,
  fabrics: [],
  pairing: null,
  network_error: networkError,
  device_metadata_error: deviceMetadataError,
  broker_error: null,
  parts: {
    configured: list.length, exposed: list.length, skipped: 0, config_error: configError, list,
  },
});

const problems = () => screen.queryAllByTestId('page-error');

/**
 * The file of the switches "give to Matter" of the bridge (Р92). Broken on the way, the bridge
 * holds the last good switches and stays on the network: a warning, and the switch is the way
 * out. Broken at the start, it has none and stays off the network: said once, with no link -
 * the file is mended or removed by hand.
 */
describe('MatterPage, the switches "give to Matter"', () => {
  beforeEach(() => {
    vi.mocked(authStore.hasRights).mockReturnValue(true);
    vi.mocked(getMatterStatus).mockReset();
    vi.mocked(setMatterExport).mockReset();
    vi.mocked(setMatterExport).mockResolvedValue(undefined);
    runInAction(() => {
      matterStore.status = null;
      matterStore.isLoading = true;
      matterStore.isUnreachable = false;
    });
  });

  afterEach(() => {
    matterStore.stopWatching();
  });

  it('warns of a file broken on the way and leaves the switch of a device free, which writes it anew', async () => {
    vi.mocked(getMatterStatus).mockResolvedValue(status(null, DEVICE_METADATA_ERROR, [CLIMATE_TEMPERATURE]) as any);
    render(<MatterPage />);

    const toggle = await screen.findByRole('checkbox', { name: 'matter.labels.export-switch' });
    expect(problems().map((problem) => problem.textContent)).toEqual(['matter.labels.device-metadata-error']);
    expect(toggle).not.toBeDisabled();

    fireEvent.click(toggle);

    await waitFor(() => expect(setMatterExport).toHaveBeenCalledWith(didOf(12), false));
    await waitFor(() => expect(matterStore.exportingDids.size).toBe(0));
  });

  it('is busy while its request is out, and frees itself once the bridge has answered', async () => {
    let answer: () => void = () => {};
    vi.mocked(setMatterExport).mockReturnValue(new Promise<void>((resolve) => {
      answer = resolve;
    }));
    vi.mocked(getMatterStatus).mockResolvedValue(status(null, null, [CLIMATE_TEMPERATURE]) as any);
    render(<MatterPage />);

    const toggle = await screen.findByRole('checkbox', { name: 'matter.labels.export-switch' });
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle).toBeDisabled());

    answer();
    await waitFor(() => expect(toggle).not.toBeDisabled());
  });

  it('names the copy of the broken file with its date, when the bridge made one', async () => {
    vi.mocked(getMatterStatus).mockResolvedValue(status(null, WITH_COPY, [CLIMATE_TEMPERATURE]) as any);
    render(<MatterPage />);

    await screen.findByRole('checkbox', { name: 'matter.labels.export-switch' });
    const [warning, ...more] = problems().map((problem) => problem.textContent);
    expect(more).toEqual([]);
    expect(warning)
      .toMatch(/^matter\.labels\.device-metadata-error matter\.labels\.device-metadata-bad-copy\(.*2026.*14:05; /);
    expect(warning).toContain(BAD_PATH);
  });

  it('says only what cannot be read when the bridge holds no last good choice', async () => {
    vi.mocked(getMatterStatus).mockResolvedValue(status(null, { ...WITH_COPY, held: false }, []) as any);
    render(<MatterPage />);

    await screen.findByText('matter.labels.devices-empty');
    expect(problems().map((problem) => problem.textContent)).toEqual(['matter.labels.device-metadata-error-short']);
  });

  it('says a file unread at the start once, in two lines and without a link', async () => {
    const networkError = { ...OFF_THE_NETWORK, detail: UNHELD };
    vi.mocked(getMatterStatus).mockResolvedValue(status(networkError, UNHELD, []) as any);
    render(<MatterPage />);

    // Not "the configurator has no devices": the bridge has not gone over them yet.
    await screen.findByText('matter.labels.devices-unread');
    const [error, ...more] = problems();
    expect(more).toEqual([]);
    expect(within(error).getByText('matter.labels.network-device_metadata_unread')).toBeInTheDocument();
    expect(within(error).getByText('matter.labels.network-device_metadata_unread-do')).toBeInTheDocument();
    expect(within(error).queryByRole('link')).not.toBeInTheDocument();
    // No row, no switch: the bridge has not read the config with no switches known.
    expect(screen.queryByRole('checkbox', { name: 'matter.labels.export-switch' })).not.toBeInTheDocument();
  });

  it('names the copy of the broken file in the way out, with its date', async () => {
    const networkError = { ...OFF_THE_NETWORK, detail: { ...WITH_COPY, held: false } };
    vi.mocked(getMatterStatus).mockResolvedValue(status(networkError, { ...WITH_COPY, held: false }, []) as any);
    render(<MatterPage />);

    await screen.findByText('matter.labels.devices-unread');
    const [error, ...more] = problems();
    expect(more).toEqual([]);
    const todo = error.querySelector('.matter-problemTodo').textContent;
    expect(todo)
      .toMatch(/^matter\.labels\.network-device_metadata_unread-do matter\.labels\.device-metadata-bad-copy\(.*14:05;/);
    expect(todo).toContain(BAD_PATH);
  });

  // Off the network, the switches do not help: the line says the file and its error, and no more.
  it('says the broken file in a short line under a device config that keeps the bridge off the network', async () => {
    const configError = 'cannot parse /var/lib/wb-converter-ext/devices.json: Unexpected token';
    const networkError = {
      code: 'config_unread',
      reason: 'the bridge stays off the network until the device config can be read',
      detail: configError,
    };
    vi.mocked(getMatterStatus).mockResolvedValue(status(networkError, WITH_COPY, [], configError) as any);
    render(<MatterPage />);

    await screen.findByText('matter.labels.devices-unread');
    expect(problems().map((problem) => problem.textContent)).toEqual([
      'matter.labels.network-config_unreadmatter.labels.network-config_unread-do',
      'matter.labels.config-error',
      'matter.labels.device-metadata-error-short',
    ]);
  });

  // The copy is named only by what the bridge says of it: no sentence promises a file of its own.
  it.each([['ru', ru], ['en', en]] as const)('has the words in %s, and none promises a copy', (_lang, bundle) => {
    const labels = bundle.matter.labels as Record<string, string>;

    expect(labels['network-device_metadata_unread']).toContain('{{- path}}');
    expect(labels['network-device_metadata_unread-do']).not.toContain('<link>');
    expect(labels['device-metadata-error']).toContain('{{- reason}}');
    expect(labels['device-metadata-error-short']).toContain('{{- reason}}');
    expect(labels['device-metadata-bad-copy']).toContain('{{- at}}');
    expect(labels['device-metadata-bad-copy']).toContain('{{- bad_path}}');
    for (const key of ['network-device_metadata_unread-do', 'device-metadata-error', 'device-metadata-error-short']) {
      expect(labels[key], key).not.toContain('.bad');
    }
    expect(labels['export-switch']).toContain('{{- name}}');
  });
});
