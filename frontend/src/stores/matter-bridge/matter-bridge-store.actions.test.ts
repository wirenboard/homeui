// @vitest-environment happy-dom
import type { Mock } from 'vitest';
import {
  changeMatterCode, checkFabricLink, closeMatterWindow, getMatterBridgeStatus, openMatterWindow, resetMatterBridge,
  setLocalFabricLabel, setMatterBridgeSettings, unpairFabric,
} from '@/stores/matter-bridge/api';
import { callsBesides, refuseEveryRequest, resetMatterBridgeApi } from '@/test/mocks/matter-bridge-api';
import {
  MINUTE, NOW, held, makePairing, makeStatus, refusedWith,
} from './fixtures';
import type MatterBridgeStore from './matter-bridge-store';
import { makeStore, poll } from './test-helpers';
import type { MatterBridgeStatus } from './types';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));

beforeEach(resetMatterBridgeApi);

// `refused`: where the store keeps the refusal.
const ACTIONS = [
  { action: 'unpair', args: [3], request: unpairFabric, busy: { unpairingIndex: 3 }, refused: 'unpair' },
  {
    action: 'setLocalFabricLabel', args: [3, 'Hall'], request: setLocalFabricLabel, busy: { labellingIndex: 3 },
    refused: 'label',
  },
  { action: 'checkLink', args: [3], request: checkFabricLink, busy: { checking: [3] }, refused: 'check' },
  { action: 'openWindow', args: [], request: openMatterWindow, busy: { isChangingWindow: true }, refused: 'pair' },
  { action: 'closeWindow', args: [], request: closeMatterWindow, busy: { isChangingWindow: true }, refused: 'close' },
  { action: 'changeCode', args: [], request: changeMatterCode, busy: { isRenewingCode: true }, refused: 'new_code' },
  {
    action: 'setSettings', args: [{ name_in_model: false }], request: setMatterBridgeSettings,
    busy: { isSavingSettings: true }, refused: 'settings',
  },
  { action: 'resetBridge', args: [], request: resetMatterBridge, busy: { isResetting: true }, refused: 'reset' },
];
const IDLE = {
  unpairingIndex: null, labellingIndex: null, checking: [], isChangingWindow: false, isRenewingCode: false,
  isSavingSettings: false, isResetting: false,
};
const CLEAN = { refused: {}, hasWindowExpired: false };

const refuseEach = async (store: MatterBridgeStore) => {
  refuseEveryRequest();
  await Promise.all(ACTIONS.map(({ action, args }) => store[action](...args)));
};

describe('MatterBridgeStore', () => {
  describe('a request that changes the bridge', () => {
    it.each(ACTIONS)('$action sends its request alone and is busy until the state is read again', async ({
      action, args, request, busy,
    }) => {
      const store = makeStore();
      const reread = held<MatterBridgeStatus>();
      vi.mocked(getMatterBridgeStatus).mockReturnValueOnce(reread.promise);

      const done = store[action](...args);
      await vi.waitFor(() => expect(getMatterBridgeStatus).toHaveBeenCalled());

      expect(store).toMatchObject(busy);
      expect(request).toHaveBeenCalledWith(...args);
      expect(callsBesides(request)).toEqual([]);
      reread.answer(makeStatus());
      await done;
      expect(store).toMatchObject(IDLE);
    });

    it.each(ACTIONS)('$action keeps its refusal, frees itself and forgets the refusal at the next try', async ({
      action, args, request, refused,
    }) => {
      const store = makeStore();
      vi.mocked(request).mockRejectedValueOnce(refusedWith('not_started', 409, 'the Matter node has not started'));

      expect(await store[action](...args)).toBe(false);

      const refusal = { code: 'not_started', error: 'the Matter node has not started' };
      // A check is refused for its fabric alone.
      expect(store.refused).toEqual({ [refused]: refused === 'check' ? { 3: refusal } : refusal });
      expect(store).toMatchObject(IDLE);
      // A refused request reads the state again too: /status is the truth, not the answer.
      expect(getMatterBridgeStatus).toHaveBeenCalledTimes(1);
      expect(await store[action](...args)).toBe(true);
      expect(store).toMatchObject(CLEAN);
    });
  });

  describe('startWatching', () => {
    it('forgets every refusal and window of the last visit when the page is opened again', async () => {
      const store = makeStore();
      await refuseEach(store);
      await poll(store, makeStatus({ pairing: makePairing({ closes_at: NOW }) }));
      await poll(store, makeStatus());
      // Pairing and cancelling share one place, and the later of the two stands.
      expect(Object.keys(store.refused).sort())
        .toEqual(['check', 'close', 'label', 'new_code', 'reset', 'settings', 'unpair']);
      expect(store.hasWindowExpired).toBe(true);

      store.stopWatching();
      store.startWatching();
      expect(store).toMatchObject(CLEAN);
    });

    it('does not call a window run out for whoever returns an hour later', async () => {
      const store = makeStore();
      await poll(store, makeStatus({ pairing: makePairing() }));
      store.stopWatching();
      vi.mocked(getMatterBridgeStatus).mockResolvedValue(makeStatus({ now: NOW + 60 * MINUTE }));
      store.startWatching();
      await vi.waitFor(() => expect(store.status.now).toBe(NOW + 60 * MINUTE));

      expect(store.hasWindowExpired).toBe(false);
    });
  });

  describe('openWindow and changeCode', () => {
    it.each([
      { action: 'changeCode', request: changeMatterCode, refused: ['new_code'] },
      { action: 'openWindow', request: openMatterWindow, refused: ['pair'] },
    ])('keeps only its own refusal when $action is refused', async ({ action, request, refused }) => {
      const store = makeStore();
      vi.mocked(request).mockRejectedValueOnce(refusedWith('window_open'));

      await store[action]();

      expect(Object.keys(store.refused)).toEqual(refused);
    });

    it('forgets a refused cancelling once pairing is tried again, and a refused pairing once cancelled', async () => {
      const store = makeStore();
      vi.mocked(closeMatterWindow).mockRejectedValueOnce(refusedWith('window_busy'));
      await store.closeWindow();
      expect(Object.keys(store.refused)).toEqual(['close']);

      await store.openWindow();
      expect(store.refused).toEqual({});
    });

    it.each([
      {
        action: 'openWindow', request: openMatterWindow,
        busy: { isChangingWindow: true, isRenewingCode: false, isOpeningWindow: true },
      },
      {
        action: 'closeWindow', request: closeMatterWindow,
        busy: { isChangingWindow: true, isRenewingCode: false, isOpeningWindow: false },
      },
      {
        action: 'changeCode', request: changeMatterCode,
        busy: { isChangingWindow: false, isRenewingCode: true, isOpeningWindow: false },
      },
    ])('sets only its own busy flags while $action waits for its answer', async ({ action, request, busy }) => {
      const store = makeStore();
      const call = held<void>();
      vi.mocked(request).mockReturnValueOnce(call.promise);

      const done = store[action]();

      expect(store).toMatchObject(busy);
      call.answer();
      await done;
      expect(store).toMatchObject({ isChangingWindow: false, isRenewingCode: false, isOpeningWindow: false });
    });

    it('takes the code from /status alone, never from the answer of openWindow', async () => {
      const store = makeStore();
      // As if the answer of POST /pair carried a code: not typed, so it can.
      const answer = { ok: true, closes_at: NOW + 15 * MINUTE, manual_code: '11111111111' };
      (openMatterWindow as Mock).mockResolvedValueOnce(answer);

      await store.openWindow();

      expect(store.status.pairing).toBeNull();
    });

    it('frees the window and keeps its refusal when it comes after leaving and returning', async () => {
      const store = makeStore();
      const call = held<void>();
      vi.mocked(openMatterWindow).mockReturnValueOnce(call.promise);
      const opening = store.openWindow();

      store.stopWatching();
      store.startWatching();
      call.refuse(refusedWith('pairing_now'));
      await opening;

      expect({ busy: store.isChangingWindow, refused: store.refused.pair?.code })
        .toEqual({ busy: false, refused: 'pairing_now' });
    });
  });

  describe('reconnect', () => {
    it('unpairs the fabric first and opens the window only after it', async () => {
      const store = makeStore();

      expect(await store.reconnect(3)).toBe(true);

      expect(unpairFabric).toHaveBeenCalledWith(3);
      expect(vi.mocked(unpairFabric).mock.invocationCallOrder[0])
        .toBeLessThan(vi.mocked(openMatterWindow).mock.invocationCallOrder[0]);
    });

    it('stops at a refused unpairing and opens no window', async () => {
      const store = makeStore();
      vi.mocked(unpairFabric).mockRejectedValueOnce(refusedWith('failed', 500));

      expect(await store.reconnect(3)).toBe(false);

      expect(Object.keys(store.refused)).toEqual(['unpair']);
      expect(openMatterWindow).not.toHaveBeenCalled();
    });

    it('opens no window when the page was left while the fabric was being unpaired', async () => {
      const store = makeStore();
      const unpairing = held<void>();
      vi.mocked(unpairFabric).mockReturnValueOnce(unpairing.promise);
      store.startWatching();

      const reconnecting = store.reconnect(3);
      store.stopWatching();
      unpairing.answer();

      expect(await reconnecting).toBe(false);
      expect(openMatterWindow).not.toHaveBeenCalled();
    });
  });

  describe('setSettings', () => {
    it('shows every change at once and sends the next only after the bridge answered the one before', async () => {
      const store = makeStore();
      const first = held<void>();
      vi.mocked(setMatterBridgeSettings).mockReturnValueOnce(first.promise);

      const journal = store.setSettings({ detailed_journal: true });
      const name = store.setSettings({ name_in_model: false });
      await vi.waitFor(() => expect(setMatterBridgeSettings).toHaveBeenCalledTimes(1));

      expect(store.savingSettings).toEqual({ detailed_journal: true, name_in_model: false });
      expect(setMatterBridgeSettings).toHaveBeenCalledExactlyOnceWith({ detailed_journal: true });
      first.refuse();
      await journal;
      expect(store.savingSettings).toEqual({ name_in_model: false });

      await name;
      expect(setMatterBridgeSettings).toHaveBeenLastCalledWith({ name_in_model: false });
      expect(store).toMatchObject({
        savingSettings: {}, isSavingSettings: false, refused: { settings: { code: 'failed' } },
      });
    });
  });

  describe('forgetDialogFailures', () => {
    it('forgets the refusals of the four dialogs and keeps the others', async () => {
      const store = makeStore();
      await refuseEach(store);

      store.forgetDialogFailures();

      expect(Object.keys(store.refused).sort()).toEqual(['check', 'close', 'settings']);
    });
  });
});
