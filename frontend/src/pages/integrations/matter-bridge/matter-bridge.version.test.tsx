// @vitest-environment happy-dom
import {
  getMatterBridgeStatus, type MatterBridgeStatus, matterBridgeStore, STATUS_VERSION,
} from '@/stores/matter-bridge';
import { makePairing, makeStatus } from '@/stores/matter-bridge/fixtures';
import { act, screen } from '@/test/render';
import { makeFabric } from './fixtures';
import {
  closeMatterBridgePage, problems, renderMatterBridgePage, resetMatterBridgePage,
} from './page-helpers';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));
vi.mock('@/stores/ui', () => import('@/test/mocks/matter-bridge-ui-store'));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/layouts/page', () => import('@/test/mocks/matter-bridge-page-layout'));
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

beforeEach(resetMatterBridgePage);
afterEach(closeMatterBridgePage);

// A bridge of another version, with a field the page reads renamed: nothing of it may be read.
const foreign = (version?: unknown) => {
  const { fabrics: _fabrics, status_version: _version, ...rest } = makeStatus({
    fabrics: [makeFabric(1, 'Aqara')], pairing: makePairing(),
  });
  return {
    ...rest, apps: [makeFabric(1, 'Aqara')], ...(version === undefined ? {} : { status_version: version }),
  } as unknown as MatterBridgeStatus;
};

describe('MatterBridgePage', () => {
  describe('a bridge whose /status is of another version', () => {
    it.each([
      { case: 'older', version: STATUS_VERSION - 1, update: 'wb-mqtt-matter-bridge' },
      { case: 'without a version', version: undefined, update: 'wb-mqtt-matter-bridge' },
      { case: 'newer', version: STATUS_VERSION + 1, update: 'wb-mqtt-homeui' },
    ])('shows no card, no code, and which package to update when the bridge is $case', async ({ version, update }) => {
      await renderMatterBridgePage(foreign(version));

      expect(problems()).toEqual([
        { variant: 'danger', head: `matter-bridge.labels.version-mismatch(package=${update})` },
      ]);
      expect(screen.queryAllByRole('heading', { level: 4 })).toEqual([]);
      expect(document.body.innerHTML).not.toContain('2333');
    });

    it('shows the cards again once the bridge speaks the version of the page', async () => {
      await renderMatterBridgePage(foreign(STATUS_VERSION + 1));
      vi.mocked(getMatterBridgeStatus).mockResolvedValue(makeStatus());

      await act(() => matterBridgeStore.fetch());

      expect(problems()).toEqual([]);
      expect(screen.getByRole('heading', { level: 4, name: 'matter-bridge.labels.fabrics' })).toBeInTheDocument();
    });
  });
});
