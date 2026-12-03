import type { MatterDevice, MatterDevices } from '@/stores/matter';

/**
 * The devices of /status in the shape the bridge prints for the config format 0.5 (Р89 in
 * docs/design-config-and-pairing.md of wb-mqtt-matter-bridge): a row is a part, `card` is
 * its device. A device of two parts - the first with no name of its own, the second with
 * one - a part of a type the bridge holds back (Р88), and a device with no name.
 */
const LIVING_ROOM = { id: '3f2b8c1e-6d4a-4b7e-9c2f-1a5e8d7b0c93', name: 'Гостиная' };

export const CLIMATE_TEMPERATURE: MatterDevice = {
  key: '12-1',
  did: 12,
  pid: 1,
  name: 'Климат в гостиной',
  unnamed: true,
  type: 'sensor.temperature',
  zone: LIVING_ROOM,
  roles: ['temperature'],
  exposed: true,
  reason_code: null,
  reason: null,
  reason_status: null,
  channels: [{
    role: 'temperature', control: 'wb-msw-v4_90/Temperature', status: 'ok', text: '22.5 °C',
  }],
  matter: { type: 'Temperature sensor', power: null, endpoint: 3 },
  followed_by: { answer: 'yes', of: 1, answers: [{ index: 1, answer: 'yes' }] },
  card: {
    did: 12, name: 'Климат в гостиной', unnamed: false, zone: LIVING_ROOM, parts: 2, first: true, last: false,
  },
};

export const CLIMATE_HUMIDITY: MatterDevice = {
  ...CLIMATE_TEMPERATURE,
  key: '12-2',
  pid: 2,
  name: 'Влажность у окна',
  unnamed: false,
  type: 'sensor.humidity',
  roles: ['humidity'],
  channels: [{
    role: 'humidity', control: 'wb-msw-v4_90/Humidity', status: 'ok', text: '41 %',
  }],
  matter: { type: 'Humidity sensor', power: null, endpoint: 4 },
  followed_by: { answer: 'no', of: 1, answers: [{ index: 1, answer: 'no' }] },
  card: { ...CLIMATE_TEMPERATURE.card, first: false, last: true },
};

export const HELD_SMOKE: MatterDevice = {
  key: '14-1',
  did: 14,
  pid: 1,
  name: 'Датчик дыма на кухне',
  unnamed: true,
  type: 'sensor.smoke',
  zone: null,
  roles: ['smoke'],
  exposed: false,
  reason_code: 'type_held',
  reason: 'this bridge version holds devices of type "sensor.smoke" back from Matter',
  reason_status: 'off',
  channels: [],
  matter: null,
  followed_by: null,
  card: {
    did: 14, name: 'Датчик дыма на кухне', unnamed: false, zone: null, parts: 1, first: true, last: true,
  },
};

/** A device the configurator has no name for: the bridge calls it and its part in English. */
export const NAMELESS_SOCKET: MatterDevice = {
  ...HELD_SMOKE,
  key: '15-1',
  did: 15,
  name: 'Device 15',
  type: 'outlet',
  roles: ['on_off'],
  exposed: true,
  reason_code: null,
  reason: null,
  reason_status: null,
  channels: [{
    role: 'on_off', control: 'wb-mr6c_21/K1', status: 'ok', text: 'on',
  }],
  matter: { type: 'On/Off plug-in unit', power: 'wired', endpoint: 5 },
  followed_by: { answer: 'yes', of: 1, answers: [{ index: 1, answer: 'yes' }] },
  card: {
    did: 15, name: 'Device 15', unnamed: true, zone: null, parts: 1, first: true, last: true,
  },
};

export const DEVICES: MatterDevices = {
  configured: 4,
  exposed: 3,
  skipped: 0,
  config_error: null,
  list: [CLIMATE_TEMPERATURE, CLIMATE_HUMIDITY, HELD_SMOKE, NAMELESS_SOCKET],
};
