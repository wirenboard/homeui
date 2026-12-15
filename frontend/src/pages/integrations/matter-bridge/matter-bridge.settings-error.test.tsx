// @vitest-environment happy-dom
import { makeStatus } from '@/stores/matter-bridge/fixtures';
import { closeMatterBridgePage, problems, renderMatterBridgePage, resetMatterBridgePage } from './page-helpers';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));
vi.mock('@/stores/ui', () => import('@/test/mocks/matter-bridge-ui-store'));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/layouts/page', () => import('@/test/mocks/matter-bridge-page-layout'));
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

beforeEach(resetMatterBridgePage);
afterEach(closeMatterBridgePage);

const PATH = '/var/lib/wb-mqtt-matter-bridge/settings.json';

describe('MatterBridgePage', () => {
  describe('the settings file of the bridge', () => {
    it.each([
      { code: 'settings_unread', reason: 'it is not json: Unexpected end of JSON input' },
      { code: 'settings_unwritten', reason: 'EACCES: permission denied' },
    ] as const)('warns over the page of $code, the file, the reason and what follows under it', async ({
      code, reason,
    }) => {
      await renderMatterBridgePage(makeStatus({ settings_error: { code, path: PATH, reason } }));

      expect(problems()).toEqual([{
        variant: 'warn',
        head: `matter-bridge.labels.settings-error-${code}`,
        todo: `matter-bridge.labels.problem-file(path=${PATH}|reason=${reason})`
          + ` matter-bridge.labels.settings-error-${code}-do`,
      }]);
    });

    it('says nothing of the file while the bridge reads and writes it', async () => {
      await renderMatterBridgePage(makeStatus());

      expect(problems()).toEqual([]);
    });
  });
});
