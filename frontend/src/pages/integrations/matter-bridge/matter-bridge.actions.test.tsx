// @vitest-environment happy-dom
import { configuratorStore } from '@/stores/device-configurator';
import {
  type MatterBridgeAdvice, changeMatterCode, checkFabricLink, closeMatterWindow, getMatterBridgeStatus,
  matterBridgeStore, openMatterWindow, resetMatterBridge, setLocalFabricLabel, setMatterBridgeExport,
  setMatterBridgeSettings, unpairFabric,
} from '@/stores/matter-bridge';
import { held, makePairing, makeStatus } from '@/stores/matter-bridge/fixtures';
import {
  act, fireEvent, screen, waitFor, within,
} from '@/test/render';
import {
  didOf, makeFabric, makePart, makeParts,
} from './fixtures';
import {
  askToChangeCode, cardOf, closeMatterBridgePage, dialogSays, navigateTo, renderMatterBridgePage,
  resetMatterBridgePage,
} from './page-helpers';
import { buttonState, useFloatingRoot } from './test-helpers';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));
vi.mock('@/stores/ui', () => import('@/test/mocks/matter-bridge-ui-store'));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/layouts/page', () => import('@/test/mocks/matter-bridge-page-layout'));
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('react-router-dom', async (importOriginal) => ({
  ...await importOriginal<object>(), useNavigate: () => navigateTo,
}));

useFloatingRoot();
beforeEach(resetMatterBridgePage);
afterEach(closeMatterBridgePage);

const AQARA = makeFabric(1, 'Aqara');
const YANDEX = makeFabric(5, 'Yandex');
const PAIRED = makeStatus({ fabrics: [AQARA] });
const HALL_SOCKET = makeParts([makePart(10, 1, { device: { name: 'Hall socket' } })]);

const RECONNECT: MatterBridgeAdvice = {
  code: 'reconnect_for_new_devices', line: 'parts', text: { ru: 'Переподключите', en: 'Reconnect it' },
  action: {
    kind: 'reconnect',
    label: { ru: 'Переподключить', en: 'Reconnect' },
    confirm: { ru: 'Удалит', en: 'Removes it' },
  },
};
const ADVISED = makeStatus({ fabrics: [makeFabric(3, 'Yandex', { advice: [RECONNECT] })] });

const askToReset = () => fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.reset' }));
const chooseInMenu = async (item: string, place = 0) => {
  fireEvent.click(screen.getAllByRole('button', { name: /^matter-bridge\.buttons\.fabric-actions/ })[place]);
  fireEvent.click(await screen.findByRole('button', { name: item }));
};
const askToUnpair = (place = 0) => chooseInMenu('matter-bridge.buttons.unpair', place);
const askToLabel = () => chooseInMenu('matter-bridge.buttons.set-label');
const askToReconnect = () => {
  fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.advice' }));
  fireEvent.click(screen.getByRole('button', { name: 'Reconnect' }));
};

// The request a refusal of which the dialog says, and the one it waits for last.
const DIALOGS = {
  unpair: { ask: askToUnpair, status: PAIRED, refused: unpairFabric, waited: unpairFabric },
  reset: { ask: askToReset, status: PAIRED, refused: resetMatterBridge, waited: resetMatterBridge },
  'new-code': { ask: askToChangeCode, status: PAIRED, refused: changeMatterCode, waited: changeMatterCode },
  label: { ask: askToLabel, status: PAIRED, refused: setLocalFabricLabel, waited: setLocalFabricLabel },
  // A reconnect unpairs, then opens a window: the dialog is busy until the window opens too.
  advice: { ask: askToReconnect, status: ADVISED, refused: unpairFabric, waited: openMatterWindow },
};
const confirmIn = (name: string) => fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }));

describe('MatterBridgePage', () => {
  describe('the unpairing of a fabric', () => {
    it('shows where to unpair first and unpairs the chosen fabric only on confirm', async () => {
      await renderMatterBridgePage(makeStatus({ fabrics: [AQARA, YANDEX] }));
      await askToUnpair(1);

      expect(dialogSays()).toEqual({
        heading: 'matter-bridge.labels.unpair-heading',
        lines: [
          'matter-bridge.labels.unpair-where(label=Yandex)',
          'matter-bridge.labels.unpair-why',
          'matter-bridge.labels.unpair-code',
          'matter-bridge.labels.unpair-here-note',
        ],
      });
      expect(unpairFabric).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.unpair-here' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(unpairFabric).toHaveBeenCalledExactlyOnceWith(5);
    });

    it('warns that the bridge is offline and still lets unpair', async () => {
      await renderMatterBridgePage(makeStatus({ fabrics: [AQARA], network_error: { code: 'no_ipv6', reason: 'r' } }));
      await askToUnpair();

      expect(screen.getByText('matter-bridge.labels.unpair-offline')).toBeInTheDocument();
      expect(buttonState('matter-bridge.buttons.unpair-here')).toBe('enabled');
    });

    it('does not warn of being offline on the network and lets unpair', async () => {
      await renderMatterBridgePage(PAIRED);
      await askToUnpair();

      expect(screen.queryByText('matter-bridge.labels.unpair-offline')).not.toBeInTheDocument();
      expect(buttonState('matter-bridge.buttons.unpair-here')).toBe('enabled');
    });

    it('does not warn of being offline when the bridge only stopped answering', async () => {
      await renderMatterBridgePage(PAIRED);
      vi.mocked(getMatterBridgeStatus).mockRejectedValue(new Error('502'));
      await act(() => matterBridgeStore.fetch());
      await askToUnpair();

      expect(screen.queryByText('matter-bridge.labels.unpair-offline')).not.toBeInTheDocument();
    });
  });

  describe('a refused request of a dialog', () => {
    it.each([
      {
        dialog: 'unpair', confirm: 'matter-bridge.buttons.unpair-here', close: 'common.buttons.close',
        failed: 'unpair-failed',
      },
      {
        dialog: 'reset', confirm: 'matter-bridge.buttons.reset-confirm', close: 'matter-bridge.buttons.cancel',
        failed: 'reset-failed',
      },
      {
        dialog: 'new-code', confirm: 'matter-bridge.buttons.new-code-confirm',
        close: 'matter-bridge.buttons.new-code-cancel', failed: 'new-code-failed',
      },
      {
        dialog: 'label', confirm: 'common.buttons.save', close: 'matter-bridge.buttons.cancel',
        failed: 'fabric-label-failed',
      },
      { dialog: 'advice', confirm: 'Reconnect', close: 'matter-bridge.buttons.cancel', failed: 'unpair-failed' },
    ] as const)('shows the refusal in the $dialog dialog and not once the dialog is opened again', async ({
      dialog, confirm, close, failed,
    }) => {
      vi.mocked(DIALOGS[dialog].refused).mockRejectedValue(new Error('409'));
      await renderMatterBridgePage(DIALOGS[dialog].status);
      await DIALOGS[dialog].ask();
      confirmIn(confirm);

      expect(await within(screen.getByRole('dialog')).findByText(`matter-bridge.labels.${failed}`)).toBeInTheDocument();
      // A refusal of a dialog is not a refusal of the window.
      expect(screen.queryByText('matter-bridge.labels.window-failed')).not.toBeInTheDocument();

      confirmIn(close);
      await DIALOGS[dialog].ask();
      expect(within(screen.getByRole('dialog')).queryByText(`matter-bridge.labels.${failed}`)).not.toBeInTheDocument();
    });
  });

  describe('a dialog waiting for the bridge', () => {
    it.each([
      { dialog: 'unpair', confirm: 'matter-bridge.buttons.unpair-here' },
      { dialog: 'reset', confirm: 'matter-bridge.buttons.reset-confirm' },
      { dialog: 'new-code', confirm: 'matter-bridge.buttons.new-code-confirm' },
      { dialog: 'label', confirm: 'common.buttons.save' },
      { dialog: 'advice', confirm: 'Reconnect' },
    ] as const)('keeps the $dialog dialog open on Escape and on a press outside until the answer', async ({
      dialog, confirm,
    }) => {
      const answer = held<void>();
      vi.mocked(DIALOGS[dialog].waited).mockReturnValue(answer.promise);
      await renderMatterBridgePage(DIALOGS[dialog].status);
      await DIALOGS[dialog].ask();
      confirmIn(confirm);
      await waitFor(() => expect(DIALOGS[dialog].waited).toHaveBeenCalled());

      fireEvent.keyDown(document, { key: 'Escape' });
      fireEvent.pointerDown(document.querySelector('.dialog-overlay'));
      expect(screen.getByRole('dialog')).toBeInTheDocument();

      answer.answer();
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('closes a dialog that waits for nothing on a press outside', async () => {
      await renderMatterBridgePage(PAIRED);
      askToReset();

      fireEvent.pointerDown(document.querySelector('.dialog-overlay'));

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });
  });

  describe('the reset of the bridge', () => {
    it('shows the cost of a reset to the paired fabrics and resets only on confirm', async () => {
      await renderMatterBridgePage(PAIRED);
      askToReset();

      expect(dialogSays()).toEqual({
        heading: 'matter-bridge.labels.reset-heading',
        lines: [
          'matter-bridge.labels.reset-fabrics(count=1)', 'matter-bridge.labels.reset-apps',
          'matter-bridge.labels.reset-ids', 'matter-bridge.labels.reset-keeps',
        ],
      });
      expect(resetMatterBridge).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.reset-confirm' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(resetMatterBridge).toHaveBeenCalledTimes(1);
    });

    it('shows the cost of a reset to a bridge with no fabric', async () => {
      await renderMatterBridgePage(makeStatus({ fabrics: [] }));
      askToReset();

      expect(dialogSays().lines).toEqual([
        'matter-bridge.labels.reset-no-fabrics', 'matter-bridge.labels.reset-ids', 'matter-bridge.labels.reset-keeps',
      ]);
    });
  });

  describe('a button that sends a request at once', () => {
    // The details of Yandex are open in every row: the check of the link stands in them.
    it.each([
      { role: 'button', name: 'matter-bridge.buttons.open-window', pairing: null, request: openMatterWindow, args: [] },
      {
        role: 'button', name: 'matter-bridge.buttons.close-window', pairing: makePairing(), request: closeMatterWindow,
        args: [],
      },
      {
        role: 'checkbox', name: 'matter-bridge.labels.name-in-model', pairing: null, request: setMatterBridgeSettings,
        args: [{ name_in_model: false }],
      },
      { role: 'button', name: 'matter-bridge.buttons.check-link', pairing: null, request: checkFabricLink, args: [5] },
    ])('sends it once when $name is pressed', async ({
      role, name, pairing, request, args,
    }) => {
      await renderMatterBridgePage(makeStatus({ fabrics: [AQARA, YANDEX], pairing }));
      fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.fabric-details(label=Yandex)' }));
      fireEvent.click(screen.getByRole(role, { name }));

      await waitFor(() => expect(request).toHaveBeenCalledExactlyOnceWith(...args));
    });
  });

  describe('the switches', () => {
    const nameInModel = () => screen.getByRole('checkbox', { name: 'matter-bridge.labels.name-in-model' });

    it('shows a refused setting in the card of settings and keeps the switch on', async () => {
      vi.mocked(setMatterBridgeSettings).mockRejectedValue(new Error('500'));
      await renderMatterBridgePage(PAIRED);
      fireEvent.click(nameInModel());

      expect(await within(cardOf('matter-bridge.labels.settings')).findByText('matter-bridge.labels.settings-failed'))
        .toBeInTheDocument();
      expect(nameInModel()).toBeChecked();
    });

    it('disables the switch of a device until its answer, over a broken file too', async () => {
      const request = held<void>();
      vi.mocked(setMatterBridgeExport).mockReturnValue(request.promise);
      await renderMatterBridgePage(makeStatus({
        parts: HALL_SOCKET,
        device_metadata_error: {
          code: 'device_metadata_unread', path: '/x.json', reason: 'r', held: true, bad_path: null, bad_at: null,
        },
      }));
      const theSwitch = () => screen.getByRole('checkbox', {
        name: 'matter-bridge.labels.export-switch(name=Hall socket)',
      });
      fireEvent.click(theSwitch());

      expect(setMatterBridgeExport).toHaveBeenCalledExactlyOnceWith(didOf(10), false);
      expect(theSwitch()).toBeDisabled();
      request.answer();
      await waitFor(() => expect(theSwitch()).toBeEnabled());
    });
  });

  it('selects the device in the configurator and opens it from the device name', async () => {
    await renderMatterBridgePage(makeStatus({ parts: HALL_SOCKET }));
    fireEvent.click(screen.getByRole('button', { name: 'Hall socket' }));

    expect(configuratorStore.selection).toEqual({ id: `did:${didOf(10)}` });
    expect(navigateTo).toHaveBeenCalledExactlyOnceWith('/integrations/device-configurator');
  });

  describe('an advice to reconnect a fabric', () => {
    it('shows the words of the bridge, then unpairs the fabric and opens a window on confirm', async () => {
      await renderMatterBridgePage(ADVISED);
      askToReconnect();

      expect(dialogSays()).toEqual({
        heading: 'Reconnect',
        lines: ['matter-bridge.labels.advice-fabric(label=Yandex)', 'Removes it'],
      });
      expect(unpairFabric).not.toHaveBeenCalled();

      confirmIn('Reconnect');
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(unpairFabric).toHaveBeenCalledExactlyOnceWith(3);
      expect(openMatterWindow).toHaveBeenCalledTimes(1);
    });

    // The dialog closes once the fabric is gone: a window that failed to open is said at its button.
    it.each([
      { request: unpairFabric, failed: 'unpair-failed', inDialog: true },
      { request: openMatterWindow, failed: 'window-failed', inDialog: false },
    ])('shows the refusal of $failed where it happened', async ({ request, failed, inDialog }) => {
      vi.mocked(request).mockRejectedValue(new Error('409'));
      await renderMatterBridgePage(ADVISED);
      askToReconnect();
      confirmIn('Reconnect');

      await waitFor(() => expect(screen.queryByRole('dialog') !== null).toBe(inDialog));
      expect(await within(inDialog ? screen.getByRole('dialog') : cardOf('matter-bridge.labels.fabrics'))
        .findByText(`matter-bridge.labels.${failed}`)).toBeInTheDocument();
    });
  });
});
