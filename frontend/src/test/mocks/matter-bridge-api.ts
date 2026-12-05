import type { Mock } from 'vitest';
import { makeStatus } from '@/stores/matter-bridge/fixtures';

// The transport of the Matter Bridge page, all of it. pairingQrUrl stays real: a test of the picture checks the
// function the page uses.
const { pairingQrUrl } = await vi.importActual<{ pairingQrUrl: (_version: string) => string }>(
  '@/stores/matter-bridge/api',
);

export const getMatterBridgeStatus: Mock = vi.fn();
export const openMatterWindow: Mock = vi.fn();
export const closeMatterWindow: Mock = vi.fn();
export const changeMatterCode: Mock = vi.fn();
export const unpairFabric: Mock = vi.fn();
export const resetMatterBridge: Mock = vi.fn();
export const checkFabricLink: Mock = vi.fn();
export const setLocalFabricLabel: Mock = vi.fn();
export const setMatterBridgeSettings: Mock = vi.fn();
export const setMatterBridgeExport: Mock = vi.fn();
export const setMatterBridgeForm: Mock = vi.fn();

const REQUESTS = {
  openMatterWindow, closeMatterWindow, changeMatterCode, unpairFabric, resetMatterBridge,
  checkFabricLink, setLocalFabricLabel, setMatterBridgeSettings, setMatterBridgeExport, setMatterBridgeForm,
};

/** A bridge that is well and takes every request. */
export const resetMatterBridgeApi = () => {
  getMatterBridgeStatus.mockReset().mockResolvedValue(makeStatus());
  Object.values(REQUESTS).forEach((request) => request.mockReset().mockResolvedValue({ ok: true }));
};

/** Every request refuses once, as a bridge answering 409 does. */
export const refuseEveryRequest = () => {
  Object.values(REQUESTS).forEach((request) => request.mockRejectedValueOnce(new Error('409')));
};

/** The names of the requests made other than this one. */
export const callsBesides = (one: unknown) => Object.entries(REQUESTS)
  .filter(([, request]) => request !== one && request.mock.calls.length > 0)
  .map(([name]) => name);

export { pairingQrUrl };
