// @vitest-environment happy-dom
import { setMatterBridgeSettings } from '@/stores/matter-bridge';
import type { MatterBridgeExportForm, MatterBridgeSettingLock, MatterBridgeStatus } from '@/stores/matter-bridge';
import { makePairing, makeStatus } from '@/stores/matter-bridge/fixtures';
import {
  fireEvent, screen, waitFor, within,
} from '@/test/render';
import { makeFabric } from './fixtures';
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

const withForm = (form: MatterBridgeExportForm, over: Partial<MatterBridgeStatus> = {}) => makeStatus({
  settings: {
    name_in_model: true, export_new_devices: true, export_form: form, detailed_journal: true,
  },
  ...over,
});
const settingsCard = () => cardOf('matter-bridge.labels.settings');
const theChoice = () => within(settingsCard()).getByRole('combobox', { name: 'matter-bridge.labels.export-form' });
const hintOfForm = () => within(settingsCard())
  .getByText('matter-bridge.labels.export-form-hint', { exact: false });

describe('MatterBridgePage', () => {
  describe('the form of the devices', () => {
    it('shows the form the bridge holds with its hint, and asks the bridge for another one picked', async () => {
      await renderMatterBridgePage(withForm('parts_flat'));

      expect(within(settingsCard()).getByText('matter-bridge.labels.export-form-parts_flat')).toBeInTheDocument();
      expect(hintOfForm()).toHaveTextContent(
        'matter-bridge.labels.export-form-parts_flat-hint matter-bridge.labels.export-form-hint',
      );

      fireEvent.mouseDown(settingsCard().querySelector('.dropdown__control'));
      fireEvent.click(await screen.findByText('matter-bridge.labels.export-form-parts_nested'));

      await waitFor(() => expect(setMatterBridgeSettings)
        .toHaveBeenCalledExactlyOnceWith({ export_form: 'parts_nested' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it.each<{ when: string; lock: MatterBridgeSettingLock; over: Partial<MatterBridgeStatus> }>([
      { when: 'apps are paired', lock: 'paired', over: { fabrics: [makeFabric(1, 'Yandex')] } },
      { when: 'the bridge waits to be paired', lock: 'pairing', over: { pairing: makePairing() } },
      { when: 'the bridge builds its devices anew', lock: 'remaking', over: {} },
    ])('locks the choice and says why while $when, as the bridge says', async ({ lock, over }) => {
      await renderMatterBridgePage(withForm('devices_compound', { ...over, settings_locked: { export_form: lock } }));

      expect(theChoice()).toBeDisabled();
      expect(hintOfForm()).toHaveTextContent(`matter-bridge.labels.setting-locked-${lock}`);
    });
  });
});
