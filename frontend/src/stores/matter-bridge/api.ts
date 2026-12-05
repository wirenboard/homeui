import { request } from '@/utils/request';
import type {
  MatterBridgeExportsChange, MatterBridgeFormChange, MatterBridgeSettings, MatterBridgeStatus,
} from './types';

export const getMatterBridgeStatus = async () => {
  const { data } = await request.get<MatterBridgeStatus>('/matter-bridge/status');
  return data;
};

/** The version keeps the browser from showing the QR code of a previous pairing out of its cache. */
export const pairingQrUrl = (version: string) => `/matter-bridge/pairing.svg?v=${encodeURIComponent(version)}`;

/** The code is not in this answer and must not be: /status alone decides whether a credential is shown. */
export const openMatterWindow = async () => {
  await request.post('/matter-bridge/pair');
};

export const closeMatterWindow = async () => {
  await request.post('/matter-bridge/pair/close');
};

// The bridge refuses with a 409 while a window is open.
export const changeMatterCode = async () => {
  await request.post('/matter-bridge/pair/new-code');
};

export const unpairFabric = async (index: number) => {
  await request.post('/matter-bridge/unpair', { index });
};

// The answer says that it began; what came of it is in /status a few seconds later.
export const resetMatterBridge = async () => {
  await request.post('/matter-bridge/reset');
};

/** Answers once the app has answered or not: up to a quarter of a minute. */
export const checkFabricLink = async (index: number) => {
  await request.post('/matter-bridge/fabric-check', { index });
};

/** Kept on this controller: UpdateFabricLabel may be sent only by the administrator of the fabric. */
export const setLocalFabricLabel = async (index: number, localFabricLabel: string) => {
  await request.post('/matter-bridge/local-fabric-label', { index, localFabricLabel });
};

export const setMatterBridgeSettings = async (settings: Partial<MatterBridgeSettings>) => {
  await request.post('/matter-bridge/settings', settings);
};

export const setMatterBridgeExport = async (did: string, enabled: boolean) => {
  await request.post('/matter-bridge/exports', { devices: { [did]: { enabled } } } satisfies MatterBridgeExportsChange);
};

// The answer comes once the choice is kept; the part is built in the new form a moment later.
export const setMatterBridgeForm = async (change: MatterBridgeFormChange) => {
  await request.post('/matter-bridge/forms', change);
};
