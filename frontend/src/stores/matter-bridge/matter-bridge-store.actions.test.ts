// @vitest-environment happy-dom
import { didOf } from '@/pages/integrations/matter-bridge/fixtures';
import {
  changeMatterCode, checkFabricLink, closeMatterWindow, getMatterBridgeStatus, openMatterWindow, resetMatterBridge,
  setLocalFabricLabel, setMatterBridgeExport, setMatterBridgeSettings, unpairFabric,
} from '@/stores/matter-bridge/api';
import { callsBesides, refuseEveryRequest, resetMatterBridgeApi } from '@/test/mocks/matter-bridge-api';
import {
  MINUTE, NOW, held, makePairing, makeStatus,
} from './fixtures';
import { makeStore } from './test-helpers';
import type { MatterBridgeStatus, MatterWindow } from './types';

// The store with only its transport mocked: what a request that changes the bridge sends, how long it is
// busy, and where and for how long a refusal is said.
vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));

beforeEach(resetMatterBridgeApi);

const DID = didOf(10);

describe('MatterBridgeStore, every request that changes the bridge', () => {
  // How the page asks the store, what goes to the bridge, and how "busy" reads on the store.
  it.each([
    ['unpair', (s) => s.unpair(3), unpairFabric, [3], (s) => s.unpairingIndex === 3],
    ['label', (s) => s.setLocalFabricLabel(3, 'Hall'), setLocalFabricLabel, [3, 'Hall'], (s) => s.labellingIndex === 3],
    ['check', (s) => s.checkLink(3), checkFabricLink, [3], (s) => s.checkingIndex === 3],
    ['open window', (s) => s.openWindow(), openMatterWindow, [], (s) => s.isChangingWindow],
    ['close window', (s) => s.closeWindow(), closeMatterWindow, [], (s) => s.isChangingWindow],
    ['new code', (s) => s.changeCode(), changeMatterCode, [], (s) => s.isRenewingCode],
    ['settings', (s) => s.setSettings({ name_in_model: false }), setMatterBridgeSettings, [{ name_in_model: false }],
      (s) => s.isSavingSettings],
    ['reset', (s) => s.resetBridge(), resetMatterBridge, [], (s) => s.isResetting],
    ['export', (s) => s.setExport(DID, false), setMatterBridgeExport, [DID, false], (s) => s.exportingDids.has(DID)],
  ])('%s sends its request alone, busy until the state is reread', async (
    _name, run, request, args, isBusy,
  ) => {
    const store = makeStore();
    const reread = held<MatterBridgeStatus>();
    vi.mocked(getMatterBridgeStatus).mockReturnValueOnce(reread.promise);

    const done = run(store);
    await vi.waitFor(() => expect(getMatterBridgeStatus).toHaveBeenCalled());
    expect(isBusy(store)).toBe(true);
    expect(request).toHaveBeenCalledWith(...args);
    expect(callsBesides(request)).toEqual([]);

    reread.answer(makeStatus());
    await done;
    expect(isBusy(store)).toBe(false);
  });

  // How the page asks the store, what the bridge refuses, and how "failed" and "busy" read on the store.
  const REFUSALS = [
    ['unpair', (s) => s.unpair(3), unpairFabric, (s) => s.hasUnpairFailed, (s) => s.unpairingIndex === 3],
    [
      'label', (s) => s.setLocalFabricLabel(3, 'Hall'), setLocalFabricLabel, (s) => s.hasLabelFailed,
      (s) => s.labellingIndex === 3,
    ],
    ['check', (s) => s.checkLink(3), checkFabricLink, (s) => s.failedCheckIndex === 3, (s) => s.checkingIndex === 3],
    ['open window', (s) => s.openWindow(), openMatterWindow, (s) => s.hasWindowFailed, (s) => s.isChangingWindow],
    ['close window', (s) => s.closeWindow(), closeMatterWindow, (s) => s.hasWindowFailed, (s) => s.isChangingWindow],
    ['new code', (s) => s.changeCode(), changeMatterCode, (s) => s.hasCodeFailed, (s) => s.isRenewingCode],
    [
      'settings', (s) => s.setSettings({ name_in_model: false }), setMatterBridgeSettings, (s) => s.hasSettingsFailed,
      (s) => s.isSavingSettings,
    ],
    ['reset', (s) => s.resetBridge(), resetMatterBridge, (s) => s.hasResetFailed, (s) => s.isResetting],
    [
      'export', (s) => s.setExport(DID, false), setMatterBridgeExport, (s) => s.failedExportDid === DID,
      (s) => s.exportingDids.has(DID),
    ],
  ] as const;

  it.each(REFUSALS)('%s says its refusal, frees itself, and the next try forgets it', async (
    _name, run, request, hasFailed, isBusy,
  ) => {
    const store = makeStore();
    vi.mocked(request).mockRejectedValueOnce(new Error('409'));

    expect(await run(store)).toBe(false);
    expect(hasFailed(store)).toBe(true);
    expect(isBusy(store)).toBe(false);
    // A refused request reads the state again too: /status is the truth, not the answer.
    expect(getMatterBridgeStatus).toHaveBeenCalledTimes(1);

    expect(await run(store)).toBe(true);
    expect(hasFailed(store)).toBe(false);
  });

  it.each(REFUSALS)('%s forgets its refusal when the page is visited again', async (_name, run, request, hasFailed) => {
    const store = makeStore();
    vi.mocked(request).mockRejectedValueOnce(new Error('409'));
    await run(store);
    expect(hasFailed(store)).toBe(true);

    store.stopWatching();
    store.startWatching();

    expect(hasFailed(store)).toBe(false);
  });
});

describe('MatterBridgeStore, the window and the code', () => {
  it.each([
    ['a code that did not change', (s) => s.changeCode(), changeMatterCode, { code: true, window: false }],
    ['a window that did not open', (s) => s.openWindow(), openMatterWindow, { code: false, window: true }],
  ])('says %s as itself, not as the other', async (_what, run, request, said) => {
    const store = makeStore();
    vi.mocked(request).mockRejectedValueOnce(new Error('409'));

    await run(store);

    expect({ code: store.hasCodeFailed, window: store.hasWindowFailed }).toEqual(said);
  });

  it('keeps the window free while the code is being changed', async () => {
    const store = makeStore();
    const call = held<MatterWindow>();
    vi.mocked(changeMatterCode).mockReturnValueOnce(call.promise);

    const done = store.changeCode();
    expect({ code: store.isRenewingCode, window: store.isChangingWindow }).toEqual({ code: true, window: false });

    call.answer({ ok: true });
    await done;
  });

  it.each([
    ['opening the window', (s) => s.openWindow(), openMatterWindow, true],
    ['closing the window', (s) => s.closeWindow(), closeMatterWindow, false],
    ['changing the code', (s) => s.changeCode(), changeMatterCode, false],
  ])('tells whether pairing is being prepared while %s', async (_while, run, request, isOpening) => {
    const store = makeStore();
    const call = held<MatterWindow>();
    vi.mocked(request).mockReturnValueOnce(call.promise);

    const done = run(store);
    expect(store.isOpeningWindow).toBe(isOpening);

    call.answer({ ok: true });
    await done;
    expect(store.isOpeningWindow).toBe(false);
  });

  it('takes the code from /status alone, never from the opening answer', async () => {
    const store = makeStore();
    // As if the answer of POST /pair carried a code: not typed, so it can.
    const answer = { ok: true, closes_at: NOW + 15 * MINUTE, manual_code: '11111111111' };
    vi.mocked(openMatterWindow).mockResolvedValueOnce(answer);

    await store.openWindow();

    expect(store.status.pairing).toBeNull();
  });

  it('starts a new visit with no window run out', async () => {
    const store = makeStore();
    // Open until NOW at one poll, gone at the next: the time ran out.
    vi.mocked(getMatterBridgeStatus)
      .mockResolvedValueOnce(makeStatus({ pairing: makePairing({ closes_at: NOW }) }))
      .mockResolvedValueOnce(makeStatus());
    await store.fetch();
    await store.fetch();
    expect(store.hasWindowExpired).toBe(true);

    store.stopWatching();
    store.startWatching();

    expect(store.hasWindowExpired).toBe(false);
  });

  it('frees and says a refusal that came after leaving and returning', async () => {
    const store = makeStore();
    const call = held<MatterWindow>();
    vi.mocked(openMatterWindow).mockReturnValueOnce(call.promise);
    const opening = store.openWindow();

    store.stopWatching();
    store.startWatching();
    call.refuse();
    await opening;

    expect({ busy: store.isChangingWindow, failed: store.hasWindowFailed }).toEqual({ busy: false, failed: true });
  });
});

describe('MatterBridgeStore, reconnecting a fabric as an advice of the bridge offers', () => {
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

  it('says a window refused after unpairing as a window failure', async () => {
    const store = makeStore();
    vi.mocked(openMatterWindow).mockRejectedValueOnce(new Error('409'));

    expect(await store.reconnect(3)).toBe(false);

    expect({ unpair: store.hasUnpairFailed, window: store.hasWindowFailed }).toEqual({ unpair: false, window: true });
  });
});

describe('MatterBridgeStore, the switches "give to Matter"', () => {
  const OTHER_DID = didOf(11);

  it('keeps two switches busy, each until its answer, naming the refused', async () => {
    const store = makeStore();
    const first = held<void>();
    const second = held<void>();
    vi.mocked(setMatterBridgeExport).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    const firstDone = store.setExport(DID, false);
    const secondDone = store.setExport(OTHER_DID, false);
    expect([...store.exportingDids]).toEqual([DID, OTHER_DID]);

    second.refuse();
    await secondDone;
    expect([...store.exportingDids]).toEqual([DID]);

    first.answer();
    await firstDone;
    expect({ busy: [...store.exportingDids], failed: store.failedExportDid }).toEqual({ busy: [], failed: OTHER_DID });
  });

  it('forgets a refused switch at the next try of any device', async () => {
    const store = makeStore();
    vi.mocked(setMatterBridgeExport).mockRejectedValueOnce(new Error('503'));
    await store.setExport(DID, false);
    expect(store.failedExportDid).toBe(DID);

    await store.setExport(OTHER_DID, true);

    expect(store.failedExportDid).toBeNull();
  });
});

describe('MatterBridgeStore, the dialogs', () => {
  it('forgets the failures of the four dialogs, not of the window', async () => {
    const store = makeStore();
    refuseEveryRequest();
    await store.unpair(3);
    await store.setLocalFabricLabel(3, 'Hall');
    await store.changeCode();
    await store.resetBridge();
    await store.openWindow();

    store.forgetDialogFailures();

    expect({
      unpair: store.hasUnpairFailed,
      label: store.hasLabelFailed,
      code: store.hasCodeFailed,
      reset: store.hasResetFailed,
    }).toEqual({
      unpair: false, label: false, code: false, reset: false,
    });
    expect(store.hasWindowFailed).toBe(true);
  });
});
