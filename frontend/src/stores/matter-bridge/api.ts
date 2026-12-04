import { request } from '@/utils/request';
import type {
  MatterBridgeExportsChange, MatterBridgeSettings, MatterBridgeStatus, MatterWindow,
} from './types';

export const getMatterBridgeStatus = async () => {
  const { data } = await request.get<MatterBridgeStatus>('/matter-bridge/status');
  return data;
};

/**
 * The QR code is drawn by the service. The version keeps the browser from showing the code
 * of a previous pairing out of its cache.
 */
export const pairingQrUrl = (version: string) => `/matter-bridge/pairing.svg?v=${encodeURIComponent(version)}`;

/**
 * The code does not change when a window opens, so an app that remembered it keeps working;
 * changeMatterCode replaces it. The code is not in the answers of the window and must not be:
 * it is served from /status alone, the one place that decides whether a credential may be shown.
 */
export const openMatterWindow = async () => {
  const { data } = await request.post<MatterWindow>('/matter-bridge/pair');
  return data;
};

export const closeMatterWindow = async () => {
  const { data } = await request.post<MatterWindow>('/matter-bridge/pair/close');
  return data;
};

/** The bridge refuses while a window is open, with a 409. */
export const changeMatterCode = async () => {
  const { data } = await request.post<MatterWindow>('/matter-bridge/pair/new-code');
  return data;
};

/** The bridge answers 409 when the app is already gone. */
export const unpairFabric = async (index: number) => {
  await request.post('/matter-bridge/unpair', { index });
};

/** The answer says that it began; what came of it is in /status a few seconds later. */
export const resetMatterBridge = async () => {
  await request.post('/matter-bridge/reset');
};

/** It answers once the app has answered or not, which can take a quarter of a minute. */
export const checkFabricLink = async (index: number) => {
  await request.post('/matter-bridge/fabric-check', { index });
};

/**
 * The label never reaches the app: UpdateFabricLabel may only be sent by the administrator of
 * the fabric, not by the device it paired with.
 */
export const setLocalFabricLabel = async (index: number, localFabricLabel: string) => {
  await request.post('/matter-bridge/local-fabric-label', { index, localFabricLabel });
};

export const setMatterBridgeSettings = async (settings: Partial<MatterBridgeSettings>) => {
  await request.post('/matter-bridge/settings', settings);
};

/** By the did of the device; the bridge keeps it in a file of its own, not in the device config. */
export const setMatterBridgeExport = async (did: string, enabled: boolean) => {
  await request.post('/matter-bridge/exports', { devices: { [did]: { enabled } } } satisfies MatterBridgeExportsChange);
};
