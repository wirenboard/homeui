// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import en from '@/i18n/locales/en.json';
import ru from '@/i18n/locales/ru.json';
import { authStore } from '@/stores/auth';
import { matterStore } from '@/stores/matter';
import { getMatterStatus } from '@/stores/matter/api';
import { render, screen, within } from '@/test/render';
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

const MISSING = 'no device config at /var/lib/wb-converter-ext/devices.json';
const UNREAD = 'cannot parse /var/lib/wb-converter-ext/devices.json: Unexpected end of JSON input';

const MISSING_ERROR = {
  code: 'config_missing',
  reason: 'the bridge stays off the network until the configurator saves the device config',
  detail: MISSING,
};
const UNREAD_ERROR = {
  code: 'config_unread',
  reason: 'the bridge stays off the network until the device config can be read',
  detail: UNREAD,
};
const NO_IPV6_ERROR = {
  code: 'no_ipv6',
  reason: 'no network card has an IPv6 address',
  detail: 'Matter runs over IPv6 link-local, and eth0 has none.',
};

const FABRIC = {
  index: 1, adminFabricLabel: 'Aqara', vendor_id: 4447, label: { source: 'admin', text: 'Aqara' },
};

/** What a bridge off the network says: why, and what is wrong with its device config. */
const status = (networkError: object, configError: string, fabrics: unknown[] = [FABRIC]) => ({
  version: '0.0.2',
  paired: fabrics.length > 0,
  fabrics,
  pairing: null,
  network_error: networkError,
  broker_error: null,
  devices: {
    configured: 0, exposed: 0, skipped: 0, config_error: configError, list: [],
  },
});

const problems = () => screen.queryAllByTestId('page-error');
const problemTexts = () => problems().map((element) => element.textContent);

/**
 * A bridge whose device config is not there (Р84 of wb-mqtt-matter-bridge) or cannot be
 * read (Р57) stays off the network: online with no devices it would tell every app that
 * they are gone. The page is the only place a person learns why the apps say "offline", so
 * it says it in its own words, and does not call an empty list "nothing configured".
 */
describe('MatterPage, a bridge that waits for its device config', () => {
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
    matterStore.stopWatching();
  });

  it('says a config that is not there once, in two lines: what happened and what to do', async () => {
    vi.mocked(getMatterStatus).mockResolvedValue(status(MISSING_ERROR, MISSING) as any);
    render(<MatterPage />);

    await screen.findByText('Aqara');
    const [error, ...more] = problems();
    // The error of the config itself is not said a second time under it.
    expect(more).toEqual([]);
    // The way to the configurator is in the words: problem-lines.test.tsx, on the real ones.
    expect(within(error).getByText('matter.labels.network-config_missing')).toBeInTheDocument();
    expect(within(error).getByText('matter.labels.network-config_missing-do')).toBeInTheDocument();
  });

  it('holds the button of a new fabric, and tells the card the list is not read', async () => {
    vi.mocked(getMatterStatus).mockResolvedValue(status(MISSING_ERROR, MISSING, []) as any);
    render(<MatterPage />);

    // What the card says of it is the test of the card: devices-card-unread.test.tsx.
    expect(await screen.findByText('matter.labels.devices-unread')).toBeTruthy();
    expect(screen.getByText('matter.labels.window-offline')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'matter.buttons.open-window' }).hasAttribute('disabled')).toBe(true);
  });

  it('still says the config is gone when another reason keeps the bridge off the network first', async () => {
    // No IPv6 comes before the config in what the bridge says: the yellow line is then the
    // only place that names the missing file.
    vi.mocked(getMatterStatus).mockResolvedValue(status(NO_IPV6_ERROR, MISSING) as any);
    render(<MatterPage />);

    await screen.findByText('Aqara');
    expect(problemTexts()).toEqual(['matter.labels.network-no_ipv6', 'matter.labels.config-error']);
  });

  it('keeps both lines while the config cannot be read: the second names what to fix', async () => {
    vi.mocked(getMatterStatus).mockResolvedValue(status(UNREAD_ERROR, UNREAD) as any);
    render(<MatterPage />);

    expect(await screen.findByText('matter.labels.devices-unread')).toBeTruthy();
    expect(problemTexts()).toEqual([
      'matter.labels.network-config_unreadmatter.labels.network-config_unread-do',
      'matter.labels.config-error',
    ]);
  });

  it('has the words in both languages, and they say what to do', () => {
    expect(ru.matter.labels['network-config_missing']).toMatch(/конфиг/);
    expect(ru.matter.labels['network-config_missing-do']).toMatch(/<link>конфигурат.*<\/link>.*сам/);
    expect(en.matter.labels['network-config_missing']).toMatch(/config/);
    expect(en.matter.labels['network-config_missing-do']).toMatch(/<link>configurator<\/link>.*by itself/);
    expect(ru.matter.labels['network-config_unread']).toMatch(/конфиг/);
    expect(ru.matter.labels['network-config_unread-do']).toMatch(/сам/);
    expect(en.matter.labels['network-config_unread']).toMatch(/config/);
    expect(en.matter.labels['network-config_unread-do']).toMatch(/by itself/);
    expect(ru.matter.labels['devices-unread']).toBeTruthy();
    expect(en.matter.labels['devices-unread']).toBeTruthy();
  });
});
