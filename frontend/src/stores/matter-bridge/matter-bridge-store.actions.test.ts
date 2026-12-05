// @vitest-environment happy-dom
import type { Mock } from 'vitest';
import { didOf } from '@/pages/integrations/matter-bridge/fixtures';
import {
  changeMatterCode, checkFabricLink, closeMatterWindow, getMatterBridgeStatus, openMatterWindow, resetMatterBridge,
  setLocalFabricLabel, setMatterBridgeExport, setMatterBridgeSettings, unpairFabric,
} from '@/stores/matter-bridge/api';
import { callsBesides, refuseEveryRequest, resetMatterBridgeApi } from '@/test/mocks/matter-bridge-api';
import {
  MINUTE, NOW, held, makePairing, makeStatus,
} from './fixtures';
import type MatterBridgeStore from './matter-bridge-store';
import { makeStore, poll } from './test-helpers';
import type { MatterBridgeStatus } from './types';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));

beforeEach(resetMatterBridgeApi);

const DID = didOf(10);

const ACTIONS = [
  {
    action: 'unpair', args: [3], request: unpairFabric, busy: { unpairingIndex: 3 }, failed: { hasUnpairFailed: true },
  },
  {
    action: 'setLocalFabricLabel', args: [3, 'Hall'], request: setLocalFabricLabel, busy: { labellingIndex: 3 },
    failed: { hasLabelFailed: true },
  },
  {
    action: 'checkLink', args: [3], request: checkFabricLink, busy: { checkingIndex: 3 },
    failed: { failedCheckIndex: 3 },
  },
  {
    action: 'openWindow', args: [], request: openMatterWindow, busy: { isChangingWindow: true },
    failed: { hasWindowFailed: true },
  },
  {
    action: 'closeWindow', args: [], request: closeMatterWindow, busy: { isChangingWindow: true },
    failed: { hasWindowFailed: true },
  },
  {
    action: 'changeCode', args: [], request: changeMatterCode, busy: { isRenewingCode: true },
    failed: { hasCodeFailed: true },
  },
  {
    action: 'setSettings', args: [{ name_in_model: false }], request: setMatterBridgeSettings,
    busy: { isSavingSettings: true }, failed: { hasSettingsFailed: true },
  },
  {
    action: 'resetBridge', args: [], request: resetMatterBridge, busy: { isResetting: true },
    failed: { hasResetFailed: true },
  },
  {
    action: 'setExport', args: [DID, false], request: setMatterBridgeExport,
    busy: { exportingDids: [DID] }, failed: { failedExportDid: DID },
  },
];
const IDLE = {
  unpairingIndex: null, labellingIndex: null, checkingIndex: null, isChangingWindow: false, isRenewingCode: false,
  isSavingSettings: false, isResetting: false, exportingDids: [],
};
const CLEAN = {
  hasUnpairFailed: false, hasLabelFailed: false, hasCodeFailed: false, hasResetFailed: false,
  hasWindowFailed: false, hasSettingsFailed: false, failedCheckIndex: null, failedExportDid: null,
  hasWindowExpired: false,
};

// MobX keeps the busy switches in a set of its own, which toMatchObject does not take for a Set.
const flagsOf = (store: MatterBridgeStore) => ({ ...store, exportingDids: [...store.exportingDids] });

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

      expect(flagsOf(store)).toMatchObject(busy);
      expect(request).toHaveBeenCalledWith(...args);
      expect(callsBesides(request)).toEqual([]);
      reread.answer(makeStatus());
      await done;
      expect(flagsOf(store)).toMatchObject(IDLE);
    });

    it.each(ACTIONS)('$action sets its failure, frees itself and clears the failure at the next try', async ({
      action, args, request, failed,
    }) => {
      const store = makeStore();
      vi.mocked(request).mockRejectedValueOnce(new Error('409'));

      expect(await store[action](...args)).toBe(false);

      expect(flagsOf(store)).toMatchObject({ ...failed, ...IDLE });
      // A refused request reads the state again too: /status is the truth, not the answer.
      expect(getMatterBridgeStatus).toHaveBeenCalledTimes(1);
      expect(await store[action](...args)).toBe(true);
      expect(store).toMatchObject(CLEAN);
    });
  });

  describe('startWatching', () => {
    const REFUSED = {
      hasUnpairFailed: true, hasLabelFailed: true, hasCodeFailed: true, hasResetFailed: true,
      hasWindowFailed: true, hasSettingsFailed: true, failedCheckIndex: 3, failedExportDid: DID, hasWindowExpired: true,
    };

    it('forgets every refusal and window of the last visit when the page is opened again', async () => {
      const store = makeStore();
      await refuseEach(store);
      await poll(store, makeStatus({ pairing: makePairing({ closes_at: NOW }) }));
      await poll(store, makeStatus());
      expect(store).toMatchObject(REFUSED);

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
      { action: 'changeCode', request: changeMatterCode, failed: { code: true, window: false } },
      { action: 'openWindow', request: openMatterWindow, failed: { code: false, window: true } },
    ])('sets only its own failure when $action is refused', async ({ action, request, failed }) => {
      const store = makeStore();
      vi.mocked(request).mockRejectedValueOnce(new Error('409'));

      await store[action]();

      expect({ code: store.hasCodeFailed, window: store.hasWindowFailed }).toEqual(failed);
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
      call.refuse();
      await opening;

      expect({ busy: store.isChangingWindow, failed: store.hasWindowFailed }).toEqual({ busy: false, failed: true });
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
      vi.mocked(unpairFabric).mockRejectedValueOnce(new Error('409'));

      expect(await store.reconnect(3)).toBe(false);

      expect({ unpair: store.hasUnpairFailed, window: store.hasWindowFailed }).toEqual({ unpair: true, window: false });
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

  describe('setExport', () => {
    it('keeps each of two switches busy until its own answer and names the refused one', async () => {
      const store = makeStore();
      const other = didOf(11);
      const first = held<void>();
      const second = held<void>();
      vi.mocked(setMatterBridgeExport).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

      const firstDone = store.setExport(DID, false);
      const secondDone = store.setExport(other, false);
      expect([...store.exportingDids]).toEqual([DID, other]);
      second.refuse();
      await secondDone;
      expect([...store.exportingDids]).toEqual([DID]);
      first.answer();
      await firstDone;

      expect({ busy: [...store.exportingDids], failed: store.failedExportDid }).toEqual({ busy: [], failed: other });
    });
  });

  describe('forgetDialogFailures', () => {
    it('forgets the failures of the four dialogs and keeps the failure of the window', async () => {
      const store = makeStore();
      await refuseEach(store);

      store.forgetDialogFailures();

      expect(store).toMatchObject({
        hasUnpairFailed: false, hasLabelFailed: false, hasCodeFailed: false, hasResetFailed: false,
        hasWindowFailed: true,
      });
    });
  });
});
