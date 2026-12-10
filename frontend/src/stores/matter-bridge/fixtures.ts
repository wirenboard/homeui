import type { MatterBridgePairing, MatterBridgeStatus } from './types';

// Time is counted from NOW only: the bridge of makeStatus has its clock there. Nothing here imports
// the store: the mock of its transport takes makeStatus from this file.
export const NOW = 1_800_000_000_000;
export const MINUTE = 60_000;

/** A bridge that is well, with no fabric and the window closed: every field /status has. */
export const makeStatus = (over: Partial<MatterBridgeStatus> = {}): MatterBridgeStatus => ({
  version: '0.0.5',
  bridge: { name: 'WB-8.5-A1B2C3D4', matter_version: '1.6.0', identity_since: NOW - 60 * MINUTE },
  now: NOW,
  network_error: null,
  device_metadata_error: null,
  broker_error: null,
  fabrics: [],
  fabrics_since: null,
  pairing: null,
  parts: {
    configured: 0, exposed: 0, not_given: 0, skipped: 0, config_error: null, list: [],
  },
  settings: {
    name_in_model: true, export_new_devices: true, matter_device_structure: 'part_as_flat_device',
    detailed_journal: true,
  },
  settings_locked: {},
  ...over,
});

/** An open window, as the bridge sends it: with the payload, which the page must never know. */
export const makePairing = (over: Partial<MatterBridgePairing> & { payload?: string } = {}): MatterBridgePairing => {
  // Not typed here: the type of the page has no payload, and a literal of that type could not carry one.
  const sent = {
    opened_by: 'page' as const,
    closes_at: NOW + 15 * MINUTE,
    manual_code: '23331712339',
    payload: 'MT:Y.K9042C00KA0648G00',
    qr_version: 'abcdef12',
    ...over,
  };
  return sent;
};

/** A request held on its way: the test answers or refuses it when it wants to. */
export const held = <T = unknown>() => {
  let answer: (value: T) => void;
  let refuse: (error: Error) => void;
  const promise = new Promise<T>((resolve, reject) => {
    answer = resolve;
    refuse = reject;
  });
  return { promise, answer: (value?: T) => answer(value), refuse: (error = new Error('refused')) => refuse(error) };
};
