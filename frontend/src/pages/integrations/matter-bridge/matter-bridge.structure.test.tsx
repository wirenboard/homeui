// @vitest-environment happy-dom
import type { MatterBridgeDeviceStructure } from '@/stores/matter-bridge';
import { makeStatus } from '@/stores/matter-bridge/fixtures';
import { screen, within } from '@/test/render';
import { cardOf, closeMatterBridgePage, renderMatterBridgePage, resetMatterBridgePage } from './page-helpers';
import { useFloatingRoot } from './test-helpers';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));
vi.mock('@/stores/ui', () => import('@/test/mocks/matter-bridge-ui-store'));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/layouts/page', () => import('@/test/mocks/matter-bridge-page-layout'));
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

useFloatingRoot();
beforeEach(resetMatterBridgePage);
afterEach(closeMatterBridgePage);

describe('MatterBridgePage', () => {
  describe('the structure of the devices in Matter', () => {
    // Until the structures are proven in the apps the bridge takes the structure from its settings.json alone.
    it.each<MatterBridgeDeviceStructure>(['part_as_flat_device', 'part_as_nested_device', 'parts_as_composed_device'])(
      'offers no choice of the structure while the bridge holds %s',
      async (structure) => {
        await renderMatterBridgePage(makeStatus({
          settings: {
            name_in_model: true, expose_new_devices: true, matter_device_structure: structure, detailed_journal: true,
          },
          settings_locked: {},
        }));

        const card = cardOf('matter-bridge.labels.settings');
        expect(within(card).queryByRole('combobox')).not.toBeInTheDocument();
        expect(within(card).queryByText(/device-structure/)).not.toBeInTheDocument();
        expect(screen.getAllByRole('checkbox')).not.toHaveLength(0);
      },
    );
  });
});
