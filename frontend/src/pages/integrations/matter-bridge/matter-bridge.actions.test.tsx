// @vitest-environment happy-dom
import {
  type MatterBridgeAdvice, changeMatterCode, checkFabricLink, closeMatterWindow, getMatterBridgeStatus,
  matterBridgeStore, openMatterWindow, resetMatterBridge, setLocalFabricLabel,
  setMatterBridgeSettings, unpairFabric,
} from '@/stores/matter-bridge';
import {
  deferred, makePairing, makeStatus, refusedWith,
} from '@/stores/matter-bridge/fixtures';
import {
  act, fireEvent, screen, waitFor, within,
} from '@/test/render';
import {
  didOf, makeFabric, makeOverview, makePart, makeParts,
} from './fixtures';
import {
  askToChangeCode, cardOf, closeMatterBridgePage, dialogSays, renderMatterBridgePage,
  resetMatterBridgePage,
} from './page-helpers';
import { buttonState, useFloatingRoot } from './test-helpers';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));
vi.mock('@/stores/ui', () => import('@/test/mocks/matter-bridge-ui-store'));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/layouts/page', () => import('@/test/mocks/matter-bridge-page-layout'));
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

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
const ADVISED = makeStatus({
  fabrics: [makeFabric(3, 'Yandex', {
    advice: [RECONNECT], overview: makeOverview({ parts: { status: 'error', not_subscribed_count: 1, total: 2 } }),
  })],
});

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

const DIALOGS = {
  unpair: { ask: askToUnpair, status: PAIRED, refused: unpairFabric, waited: unpairFabric },
  reset: { ask: askToReset, status: PAIRED, refused: resetMatterBridge, waited: resetMatterBridge },
  'new-code': { ask: askToChangeCode, status: PAIRED, refused: changeMatterCode, waited: changeMatterCode },
  label: { ask: askToLabel, status: PAIRED, refused: setLocalFabricLabel, waited: setLocalFabricLabel },
  advice: { ask: askToReconnect, status: ADVISED, refused: unpairFabric, waited: openMatterWindow },
};
const confirmIn = (name: string) => fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }));

describe('MatterBridgePage', () => {
  describe('the unpairing of a fabric', () => {
    it('asks to unpair the chosen fabric, advises the app first and unpairs it only on confirm', async () => {
      await renderMatterBridgePage(makeStatus({ fabrics: [AQARA, YANDEX] }));
      await askToUnpair(1);

      expect(dialogSays()).toEqual({
        heading: 'matter-bridge.labels.unpair-heading(label=Yandex)',
        lines: ['matter-bridge.labels.unpair-advice(label=Yandex)'],
      });
      expect(unpairFabric).not.toHaveBeenCalled();

      confirmIn('matter-bridge.buttons.unpair');
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(unpairFabric).toHaveBeenCalledExactlyOnceWith(5);
    });

    it('says the pairing code changes when the fabric is the last one', async () => {
      await renderMatterBridgePage(PAIRED);
      await askToUnpair();

      expect(dialogSays().lines).toContain('matter-bridge.labels.unpair-last');
    });

    it('warns that the bridge is offline and still lets unpair', async () => {
      await renderMatterBridgePage(makeStatus({
        fabrics: [AQARA], network_error: {
          code: 'config_unread', reason: 'r', cards: null, advice: null,
        },
      }));
      await askToUnpair();

      expect(screen.getByText('matter-bridge.labels.unpair-offline')).toBeInTheDocument();
      expect(buttonState('matter-bridge.buttons.unpair')).toBe('enabled');
    });

    it('does not warn of being offline on the network and lets unpair', async () => {
      await renderMatterBridgePage(PAIRED);
      await askToUnpair();

      expect(screen.queryByText('matter-bridge.labels.unpair-offline')).not.toBeInTheDocument();
      expect(buttonState('matter-bridge.buttons.unpair')).toBe('enabled');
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
        dialog: 'unpair', confirm: 'matter-bridge.buttons.unpair', close: 'matter-bridge.buttons.cancel',
        refused: 'unpair',
      },
      {
        dialog: 'reset', confirm: 'matter-bridge.buttons.reset-confirm', close: 'matter-bridge.buttons.cancel',
        refused: 'reset',
      },
      {
        dialog: 'new-code', confirm: 'matter-bridge.buttons.new-code-confirm',
        close: 'matter-bridge.buttons.cancel', refused: 'new_code',
      },
      {
        dialog: 'label', confirm: 'common.buttons.save', close: 'matter-bridge.buttons.cancel', refused: 'label',
      },
      { dialog: 'advice', confirm: 'Reconnect', close: 'matter-bridge.buttons.cancel', refused: 'unpair' },
    ] as const)('shows the refusal in the $dialog dialog and not once the dialog is opened again', async ({
      dialog, confirm, close, refused,
    }) => {
      const said = `matter-bridge.labels.refused-${refused}: matter-bridge.labels.refusal-not_started`;
      vi.mocked(DIALOGS[dialog].refused).mockRejectedValue(refusedWith('not_started'));
      await renderMatterBridgePage(DIALOGS[dialog].status);
      await DIALOGS[dialog].ask();
      confirmIn(confirm);

      expect(await within(screen.getByRole('dialog')).findByText(said)).toBeInTheDocument();
      expect(screen.queryByText(/refused-pair/)).not.toBeInTheDocument();

      confirmIn(close);
      await DIALOGS[dialog].ask();
      expect(within(screen.getByRole('dialog')).queryByText(said)).not.toBeInTheDocument();
    });
  });

  describe('a refusal that is over', () => {
    it('shows no refusal about the network in the dialog when the bridge is back on the network', async () => {
      vi.mocked(resetMatterBridge).mockRejectedValue(refusedWith('no_network'));
      await renderMatterBridgePage(makeStatus({
        network_error: {
          code: 'no_network', reason: 'no network card has an IPv6 address yet', cards: [], advice: null,
        },
        service_status: 'waiting_for_network',
        fabrics: null,
      }));
      askToReset();
      confirmIn('matter-bridge.buttons.reset-confirm');
      expect(await within(screen.getByRole('dialog')).findByText(/refused-reset/)).toBeInTheDocument();

      vi.mocked(getMatterBridgeStatus).mockResolvedValue(PAIRED);
      await act(() => matterBridgeStore.fetch());

      expect(within(screen.getByRole('dialog')).queryByText(/refused-reset/)).not.toBeInTheDocument();
    });

    it('shows no earlier refusal when a dialog opens again after the page closed it', async () => {
      vi.mocked(resetMatterBridge).mockRejectedValue(refusedWith('rebuilding'));
      await renderMatterBridgePage(PAIRED);
      askToReset();
      confirmIn('matter-bridge.buttons.reset-confirm');
      expect(await within(screen.getByRole('dialog')).findByText(/refused-reset/)).toBeInTheDocument();

      vi.mocked(getMatterBridgeStatus).mockResolvedValue(makeStatus({
        network_error: {
          code: 'starting', reason: 'the bridge is starting', cards: null, advice: null,
        },
      }));
      await act(() => matterBridgeStore.fetch());
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      vi.mocked(getMatterBridgeStatus).mockResolvedValue(PAIRED);
      await act(() => matterBridgeStore.fetch());
      askToReset();

      expect(within(screen.getByRole('dialog')).queryByText(/refused-reset/)).not.toBeInTheDocument();
    });
  });

  describe('a dialog waiting for the bridge', () => {
    it.each([
      { dialog: 'unpair', confirm: 'matter-bridge.buttons.unpair' },
      { dialog: 'reset', confirm: 'matter-bridge.buttons.reset-confirm' },
      { dialog: 'new-code', confirm: 'matter-bridge.buttons.new-code-confirm' },
      { dialog: 'label', confirm: 'common.buttons.save' },
      { dialog: 'advice', confirm: 'Reconnect' },
    ] as const)('keeps the $dialog dialog open on Escape and on a press outside until the answer', async ({
      dialog, confirm,
    }) => {
      const answer = deferred<void>();
      vi.mocked(DIALOGS[dialog].waited).mockReturnValue(answer.promise);
      await renderMatterBridgePage(DIALOGS[dialog].status);
      await DIALOGS[dialog].ask();
      confirmIn(confirm);
      await waitFor(() => expect(DIALOGS[dialog].waited).toHaveBeenCalled());

      fireEvent.keyDown(document, { key: 'Escape' });
      fireEvent.pointerDown(document.querySelector('.dialog-overlay'));
      expect(screen.getByRole('dialog')).toBeInTheDocument();

      answer.resolve();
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

    it('shows the cost of a reset without a number of fabrics while the bridge has built no node', async () => {
      await renderMatterBridgePage(makeStatus({
        network_error: {
          code: 'no_network', reason: 'r', cards: [], advice: null,
        },
        fabrics: null,
      }));
      askToReset();

      expect(dialogSays().lines).toEqual(['matter-bridge.labels.reset-ids', 'matter-bridge.labels.reset-keeps']);
    });
  });

  describe('a button that sends a request at once', () => {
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
      vi.mocked(setMatterBridgeSettings).mockRejectedValue(refusedWith('failed', 500));
      await renderMatterBridgePage(PAIRED);
      fireEvent.click(nameInModel());

      expect(await within(cardOf('matter-bridge.labels.settings'))
        .findByText('matter-bridge.labels.refused-settings: matter-bridge.labels.refusal-failed')).toBeInTheDocument();
      expect(nameInModel()).toBeChecked();
    });
  });

  it('links the device name to its device in the configurator', async () => {
    await renderMatterBridgePage(makeStatus({ parts: HALL_SOCKET }));

    expect(screen.getByRole('link', { name: 'Hall socket' }))
      .toHaveAttribute('href', `/integrations/device-configurator/${encodeURIComponent(didOf(10))}`);
  });

  describe('an advice to reconnect a fabric', () => {
    it('shows the words of the bridge, then unpairs the fabric and opens a window on confirm', async () => {
      await renderMatterBridgePage(ADVISED);
      askToReconnect();

      expect(dialogSays()).toEqual({
        heading: 'Reconnect',
        lines: ['Yandex', 'Removes it'],
      });
      expect(unpairFabric).not.toHaveBeenCalled();

      confirmIn('Reconnect');
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(unpairFabric).toHaveBeenCalledExactlyOnceWith(3);
      expect(openMatterWindow).toHaveBeenCalledTimes(1);
    });

    it.each([
      { request: unpairFabric, failed: 'refused-unpair', inDialog: true },
      { request: openMatterWindow, failed: 'refused-pair', inDialog: false },
    ])('shows the refusal of $failed where it happened', async ({ request, failed, inDialog }) => {
      vi.mocked(request).mockRejectedValue(refusedWith('pairing_now'));
      await renderMatterBridgePage(ADVISED);
      askToReconnect();
      confirmIn('Reconnect');

      await waitFor(() => expect(screen.queryByRole('dialog') !== null).toBe(inDialog));
      expect(await within(inDialog ? screen.getByRole('dialog') : cardOf('matter-bridge.labels.fabrics'))
        .findByText(`matter-bridge.labels.${failed}: matter-bridge.labels.refusal-pairing_now`)).toBeInTheDocument();
    });
  });
});
