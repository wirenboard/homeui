import { request } from '@/utils/request';
import type {
  MatterBridgeRefusal, MatterBridgeRefusalBody, MatterBridgeSettings, MatterBridgeStatus,
} from './types';

export const getMatterBridgeStatus = async () => {
  const { data } = await request.get<MatterBridgeStatus>('/matter-bridge/status');
  return data;
};

/** Keep the pairing code out of the URL: it is a secret. The URL carries only the version of the picture. */
export const pairingQrUrl = (version: string) => `/matter-bridge/pairing.svg?v=${encodeURIComponent(version)}`;

export const openMatterWindow = async () => {
  await request.post('/matter-bridge/pair');
};

export const closeMatterWindow = async () => {
  await request.post('/matter-bridge/pair/close');
};

export const changeMatterCode = async () => {
  await request.post('/matter-bridge/pair/new-code');
};

export const unpairFabric = async (index: number) => {
  await request.post('/matter-bridge/unpair', { index });
};

export const resetMatterBridge = async () => {
  await request.post('/matter-bridge/reset');
};

export const checkFabricLink = async (index: number) => {
  await request.post('/matter-bridge/fabric-check', { index });
};

export const setLocalFabricLabel = async (index: number, localFabricLabel: string) => {
  await request.post('/matter-bridge/local-fabric-label', { index, localFabricLabel });
};

export const setMatterBridgeSettings = async (settings: Partial<MatterBridgeSettings>) => {
  await request.post('/matter-bridge/settings', settings);
};

export const setPartMatterType = async (did: string, pid: number, matterType: string) => {
  await request.post('/matter-bridge/matter-type', { did, pid, matter_type: matterType });
};

export const refusalOf = (error: unknown): MatterBridgeRefusal => {
  const body = (error as { response?: { data?: Partial<MatterBridgeRefusalBody> } } | null)?.response?.data;
  if (typeof body?.code !== 'string') {
    return { code: 'failed', error: null };
  }
  return { code: body.code, error: typeof body.error === 'string' ? body.error : null };
};
