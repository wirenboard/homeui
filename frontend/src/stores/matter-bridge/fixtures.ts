import { STATUS_VERSION } from './status-version';
import type { MatterBridgePageWindow, MatterBridgeRefusalBody, MatterBridgeStatus } from './types';

export const NOW = 1_800_000_000_000;
export const MINUTE = 60_000;

export const makeStatus = (over: Partial<MatterBridgeStatus> = {}): MatterBridgeStatus => ({
  status_version: STATUS_VERSION,
  version: '0.0.5',
  bridge: { name: 'WB-8.5-A1B2C3D4', matter_version: '1.6.0', identity_since: NOW - 60 * MINUTE },
  now: NOW,
  network_error: null,
  service_status: 'working',
  connector_config_error: null,
  broker_error: null,
  fabrics: [],
  fabrics_since: null,
  pairing: null,
  parts: {
    configured: 0, exposed: 0, skipped: 0, config_error: null, list: [],
  },
  settings: {
    name_in_model: true, expose_new_devices: true, matter_device_structure: 'part_as_flat_device',
    detailed_journal: true,
  },
  settings_locked: {},
  matter_type_choices: {},
  matter_type_locked: null,
  ...over,
});

export const makePairing = (over: Partial<MatterBridgePageWindow> & { payload?: string } = {}) => {
  const sent: MatterBridgePageWindow & { payload: string } = {
    opened_by: 'page',
    closes_at: NOW + 15 * MINUTE,
    manual_code: '23331712339',
    payload: 'MT:Y.K9042C00KA0648G00',
    qr_version: 'abcdef12',
    ...over,
  };
  return sent;
};

export const deferred = <T = unknown>() => {
  let resolvePromise: (value: T) => void;
  let rejectPromise: (error: Error) => void;
  const promise = new Promise<T>((resolve, reject) => {
    resolvePromise = resolve;
    rejectPromise = reject;
  });
  return {
    promise,
    resolve: (value?: T) => resolvePromise(value),
    reject: (error = new Error('refused')) => rejectPromise(error),
  };
};

export const refusedWith = (code: string, status = 409, error = `refused with ${code}`) => {
  const data: MatterBridgeRefusalBody = { error, code };
  return Object.assign(new Error(String(status)), { response: { status, data } });
};
