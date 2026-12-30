// @vitest-environment happy-dom
import { NOW, makeStatus } from '@/stores/matter-bridge/fixtures';
import { render, screen } from '@/test/render';
import { PartName } from './components/devices/device-row';
import { PartDetails } from './components/devices/part-details';
import { FabricController } from './components/fabrics/fabric-controller';
import { FabricDetails } from './components/fabrics/fabric-details';
import { FabricStatus } from './components/fabrics/fabric-row';
import { SettingsCard } from './components/settings/settings-card';
import {
  makeCommand, makeController, makeFabric, makeOverview, makePart,
} from './fixtures';
import { closeMatterBridgePage, renderMatterBridgePage, resetMatterBridgePage } from './page-helpers';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));
vi.mock('@/stores/ui', () => import('@/test/mocks/matter-bridge-ui-store'));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/layouts/page', () => import('@/test/mocks/matter-bridge-page-layout'));
vi.mock('react-i18next', async () => {
  const { default: i18next } = await import('i18next');
  const { default: en } = await import('@/i18n/locales/en.json');
  const i18n = i18next.createInstance();
  await i18n.init({ lng: 'en', initAsync: false, resources: { en: { translation: en } } });
  return {
    useTranslation: () => ({ t: i18n.t, i18n }),
    Trans: ({ children }: { children?: unknown }) => children,
    initReactI18next: { type: '3rdParty', init: vi.fn() },
  };
});

const NEW = 'from_the_future';
const said = `unknown (${NEW})`;
const newer = <T,>(code: string) => code as T;

describe('the words of a code of a newer bridge', () => {
  it('says the state of the link of a fabric as unknown, with the code', () => {
    const fabric = makeFabric(1, 'Aqara', {
      overview: makeOverview({ link: { status: 'off', kind: newer(NEW) } as never }),
    });
    render(<FabricStatus fabric={fabric} now={NOW} />);

    expect(screen.getByText(said)).toBeInTheDocument();
  });

  it('says what a fabric answers of a part as unknown, with the code', () => {
    const part = makePart(1, 1, {
      subscription_per_fabric: { not_subscribed_fabrics: [], answers: [{ index: 1, answer: newer(NEW) }] },
    });
    render(<PartDetails part={part} fabrics={[makeFabric(1, 'Aqara')]} />);

    expect(screen.getAllByText(said)).toHaveLength(1);
  });

  it('says the answers of a check and a command as unknown, with the code', () => {
    const fabric = makeFabric(1, 'Aqara', {
      link: { checked_at: NOW, summary: { in_network: newer(NEW) } },
      commands: { count: 1, recent: [makeCommand({ action: newer(NEW) })] },
    });
    render(<FabricDetails fabric={fabric} now={NOW} isChecking={false} onCheck={vi.fn()} />);

    expect(screen.getAllByText(new RegExp(`\\(${NEW}\\)`, 'u')).map((line) => line.textContent))
      .toEqual([`"Hall socket" — ${said}`, said]);
  });

  it('says the role of a controller and its title as unknown, with the codes', () => {
    const controller = makeController({ role: newer(NEW), role_name: newer('new_name') });
    render(<FabricController controller={controller} now={NOW} />);

    expect(screen.getByRole('heading', { level: 5 }).textContent).toBe(`unknown (new_name) — ${said}`);
  });

  it('says a lock of a setting of a newer bridge as the plain "unavailable for now"', () => {
    const { settings } = makeStatus();
    render(<SettingsCard settings={settings} locked={{ name_in_model: newer(NEW) }} onChange={vi.fn()} />);

    expect(screen.getByText(/Unavailable for now\./u)).toBeInTheDocument();
  });

  it('says a type the configurator does not know yet by its key, as unknown', () => {
    render(<PartName part={makePart(1, 1, { configurator_type: 'sensor.from_the_future' })} />);

    expect(screen.getByText('unknown (sensor.from_the_future)')).toBeInTheDocument();
  });

  describe('a bridge that waits off the network for a reason newer than the page', () => {
    beforeEach(resetMatterBridgePage);
    afterEach(closeMatterBridgePage);

    it('shows no fabrics or devices before its node and says its reason', async () => {
      const waiting = {
        code: NEW, reason: 'waits for something new', cards: null, advice: null,
      };
      await renderMatterBridgePage(makeStatus({ network_error: waiting, fabrics: null }));

      expect(screen.getAllByRole('heading', { level: 4 }).map((heading) => heading.textContent))
        .toEqual(['Settings', 'About the bridge']);
      expect(screen.getByTestId('page-error')).toHaveTextContent('Reason: waits for something new.');
    });

    it('shows the devices card unread when its node is built', async () => {
      const waiting = {
        code: NEW, reason: 'waits for something new', cards: null, advice: null,
      };
      await renderMatterBridgePage(makeStatus({ network_error: waiting, fabrics: [] }));

      expect(screen.getByText('Could not read the list of devices. The reason is at the top of the page.'))
        .toBeInTheDocument();
    });
  });
});
