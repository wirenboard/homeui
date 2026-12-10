// @vitest-environment happy-dom
import type { MatterBridgeExportForm } from '@/stores/matter-bridge';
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
  describe('the form of the devices', () => {
    // Until the forms are proven in the apps the bridge takes the form from its settings.json alone.
    it.each<MatterBridgeExportForm>(['parts_flat', 'parts_nested', 'devices_compound'])(
      'offers no choice of the form while the bridge holds %s',
      async (form) => {
        await renderMatterBridgePage(makeStatus({
          settings: {
            name_in_model: true, export_new_devices: true, export_form: form, detailed_journal: true,
          },
          settings_locked: {},
        }));

        const card = cardOf('matter-bridge.labels.settings');
        expect(within(card).queryByRole('combobox')).not.toBeInTheDocument();
        expect(within(card).queryByText(/export-form/)).not.toBeInTheDocument();
        expect(screen.getAllByRole('checkbox')).not.toHaveLength(0);
      },
    );
  });
});
