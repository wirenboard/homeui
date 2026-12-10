import type { Mock } from 'vitest';
import type * as MatterBridgeApi from '@/stores/matter-bridge/api';
import { makeStatus, refusedWith } from '@/stores/matter-bridge/fixtures';

// pairingQrUrl stays real: the picture test checks the function the page uses; so does refusalOf, which reads
// what the transport throws.
const { pairingQrUrl, refusalOf } = await vi.importActual<typeof MatterBridgeApi>('@/stores/matter-bridge/api');

export const getMatterBridgeStatus: Mock = vi.fn();
export const openMatterWindow: Mock = vi.fn();
export const closeMatterWindow: Mock = vi.fn();
export const changeMatterCode: Mock = vi.fn();
export const unpairFabric: Mock = vi.fn();
export const resetMatterBridge: Mock = vi.fn();
export const checkFabricLink: Mock = vi.fn();
export const setLocalFabricLabel: Mock = vi.fn();
export const setMatterBridgeSettings: Mock = vi.fn();

const REQUESTS = {
  openMatterWindow, closeMatterWindow, changeMatterCode, unpairFabric, resetMatterBridge,
  checkFabricLink, setLocalFabricLabel, setMatterBridgeSettings,
};

/** A bridge that is well and takes every request. */
export const resetMatterBridgeApi = () => {
  getMatterBridgeStatus.mockReset().mockResolvedValue(makeStatus());
  Object.values(REQUESTS).forEach((request) => request.mockReset().mockResolvedValue({ ok: true }));
};

/** Every request refuses once, as a bridge that has not started its Matter side yet does. */
export const refuseEveryRequest = () => {
  Object.values(REQUESTS).forEach((request) => request.mockRejectedValueOnce(refusedWith('not_started')));
};

/** The names of the requests made other than this one. */
export const callsBesides = (one: unknown) => Object.entries(REQUESTS)
  .filter(([, request]) => request !== one && request.mock.calls.length > 0)
  .map(([name]) => name);

export { pairingQrUrl, refusalOf };
