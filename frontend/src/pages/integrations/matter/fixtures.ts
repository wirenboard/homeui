import type { MatterPart, MatterParts, MatterFabric } from '@/stores/matter';

/**
 * A did as the configurator of the format 0.6 writes it, the hash of the serial number and
 * the time the same for all, and what the bridge cuts from it: the tail, the last group of
 * the UUID, here the number `n`, so a failing test still says which device it was; and the
 * short id of a part, "<tail>/<pid>". The bridge has the same two, `tailOf` and `shortIdOf`.
 */
export const tailOf = (n: number) => String(n).padStart(12, '0');
export const shortIdOf = (n: number, pid: number) => `${tailOf(n)}/${pid}`;
export const didOf = (n: number) => `c57426fe-261203144000-4d914145-f5d9-4ad9-b366-${tailOf(n)}`;
export const keyOf = (n: number, pid: number) => `${didOf(n)}/${pid}`;

/**
 * The devices of /status in the shape the bridge prints for the config format 0.6 (Р89, Р90 in
 * docs/design-config-and-pairing.md of wb-mqtt-matter-bridge): a row is a part, `card` is
 * its device. A device of two parts - the first with no name of its own, the second with
 * one - a part of a type the bridge holds back (Р88), a device of three parts none of which
 * has a name, as the first device of the sample of the configurator, and a device with no
 * name of two parts. Then a fabric that speaks of the parts with no name.
 */
const LIVING_ROOM = { id: '3f2b8c1e-6d4a-4b7e-9c2f-1a5e8d7b0c93', name: 'Гостиная' };

export const CLIMATE_TEMPERATURE: MatterPart = {
  key: keyOf(12, 1),
  did: didOf(12),
  pid: 1,
  tag: shortIdOf(12, 1),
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
    did: didOf(12), tag: tailOf(12),
    name: 'Климат в гостиной', unnamed: false, zone: LIVING_ROOM, parts: 2, first: true, last: false,
  },
};

export const CLIMATE_HUMIDITY: MatterPart = {
  ...CLIMATE_TEMPERATURE,
  key: keyOf(12, 2),
  pid: 2,
  tag: shortIdOf(12, 2),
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

/**
 * The climate device copied by hand in the file, after it: the time in the did is another,
 * the tail and so the tags the same, and the bridge gives no part of the copy (Р90). Not in
 * DEVICES - the tests of the copy draw it beside the device it copies.
 */
const COPY_DID = didOf(12).replace('261203144000', '261203150000');

export const CLIMATE_COPY: MatterPart = {
  ...CLIMATE_TEMPERATURE,
  key: `${COPY_DID}/1`,
  did: COPY_DID,
  exposed: false,
  reason_code: 'tag_repeated',
  reason: `the end of its did, ${tailOf(12)}, is that of did ${didOf(12)}: a copy made by hand?`,
  reason_status: 'error',
  channels: [],
  matter: null,
  followed_by: null,
  card: { ...CLIMATE_TEMPERATURE.card, did: COPY_DID },
};

export const CLIMATE_COPY_HUMIDITY: MatterPart = {
  ...CLIMATE_COPY,
  key: `${COPY_DID}/2`,
  pid: 2,
  tag: shortIdOf(12, 2),
  name: CLIMATE_HUMIDITY.name,
  unnamed: false,
  type: CLIMATE_HUMIDITY.type,
  roles: CLIMATE_HUMIDITY.roles,
  card: { ...CLIMATE_COPY.card, first: false, last: true },
};

export const HELD_SMOKE: MatterPart = {
  key: keyOf(14, 1),
  did: didOf(14),
  pid: 1,
  tag: shortIdOf(14, 1),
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
    did: didOf(14), tag: tailOf(14),
    name: 'Датчик дыма на кухне', unnamed: false, zone: null, parts: 1, first: true, last: true,
  },
};

const TRIPLE_CARD = {
  did: didOf(16), tag: tailOf(16),
  name: 'Тройная розетка', unnamed: false, zone: null, parts: 3, first: true, last: false,
};

/** The first part with no name of its own: called as its device, which stands beside it. */
export const TRIPLE_FIRST: MatterPart = {
  ...HELD_SMOKE,
  key: keyOf(16, 1),
  did: didOf(16),
  tag: shortIdOf(16, 1),
  name: 'Тройная розетка',
  type: 'outlet',
  roles: ['on_off'],
  exposed: true,
  reason_code: null,
  reason: null,
  reason_status: null,
  channels: [{
    role: 'on_off', control: 'wb-mr3_30/K1', status: 'ok', text: 'on',
  }],
  matter: { type: 'On/Off plug-in unit', power: 'wired', endpoint: 6 },
  followed_by: { answer: 'yes', of: 1, answers: [{ index: 1, answer: 'yes' }] },
  card: TRIPLE_CARD,
};

/** The parts after it with no name either: the bridge calls them after the device, with their number. */
export const TRIPLE_SECOND: MatterPart = {
  ...TRIPLE_FIRST,
  key: keyOf(16, 2),
  pid: 2,
  tag: shortIdOf(16, 2),
  name: 'Тройная розетка 2',
  unnamed: false,
  derived: true,
  channels: [{
    role: 'on_off', control: 'wb-mr3_30/K2', status: 'ok', text: 'off',
  }],
  matter: { type: 'On/Off plug-in unit', power: 'wired', endpoint: 7 },
  followed_by: { answer: 'no', of: 1, answers: [{ index: 1, answer: 'no' }] },
  card: { ...TRIPLE_CARD, first: false },
};

export const TRIPLE_THIRD: MatterPart = {
  ...TRIPLE_SECOND,
  key: keyOf(16, 3),
  pid: 3,
  tag: shortIdOf(16, 3),
  name: 'Тройная розетка 3',
  channels: [{
    role: 'on_off', control: 'wb-mr3_30/K3', status: 'ok', text: 'off',
  }],
  matter: { type: 'On/Off plug-in unit', power: 'wired', endpoint: 8 },
  followed_by: TRIPLE_FIRST.followed_by,
  card: { ...TRIPLE_CARD, first: false, last: true },
};

/** A device the configurator has no name for: the bridge calls it and its parts in English. */
export const NAMELESS_SOCKET: MatterPart = {
  ...HELD_SMOKE,
  key: keyOf(15, 1),
  did: didOf(15),
  tag: shortIdOf(15, 1),
  name: `Device ${tailOf(15)}`,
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
    did: didOf(15), tag: tailOf(15),
    name: `Device ${tailOf(15)}`, unnamed: true, zone: null, parts: 2, first: true, last: false,
  },
};

export const NAMELESS_SOCKET_SECOND: MatterPart = {
  ...NAMELESS_SOCKET,
  key: keyOf(15, 2),
  pid: 2,
  tag: shortIdOf(15, 2),
  name: `Device ${tailOf(15)} 2`,
  unnamed: false,
  derived: true,
  channels: [{
    role: 'on_off', control: 'wb-mr6c_21/K2', status: 'ok', text: 'off',
  }],
  matter: { type: 'On/Off plug-in unit', power: 'wired', endpoint: 9 },
  followed_by: TRIPLE_SECOND.followed_by,
  card: { ...NAMELESS_SOCKET.card, first: false, last: true },
};

export const DEVICES: MatterParts = {
  configured: 8,
  exposed: 7,
  skipped: 0,
  config_error: null,
  list: [
    CLIMATE_TEMPERATURE, CLIMATE_HUMIDITY, HELD_SMOKE, TRIPLE_FIRST, TRIPLE_SECOND, TRIPLE_THIRD,
    NAMELESS_SOCKET, NAMELESS_SOCKET_SECOND,
  ],
};

/**
 * Yandex, whose station follows four of the seven parts given to Matter, and of the three it
 * does not, two have no name of their own. Its last command went to one of them, and the one
 * before to a part that is no longer in the config: the bridge sends that by its key.
 */
export const YANDEX_FOLLOWING_SOME: MatterFabric = {
  index: 1,
  adminFabricLabel: '',
  vendor_id: 0x1217,
  vendor_name: 'Yandex',
  online: true,
  paired_at: 1_799_990_000_000,
  paired_via: { by: 'page' },
  link: { code: 'partly', says: 'follows some of the devices' },
  commands: {
    count: 2,
    last_at: 1_799_999_000_000,
    last_part: keyOf(15, 2),
    last_name: `Device ${tailOf(15)} 2`,
    recent: [
      {
        at: 1_799_999_000_000,
        part: keyOf(15, 2),
        name: `Device ${tailOf(15)} 2`,
        asked: [{ role: 'on_off', value: '1' }],
        action: 'on',
        from: { name: 'station.local', address: 'fd00::9' },
      },
      {
        at: 1_799_998_000_000,
        part: keyOf(99, 1),
        name: `#${shortIdOf(99, 1)}`,
        asked: [{ role: 'on_off', value: '0' }],
        action: 'off',
        from: { name: 'station.local', address: 'fd00::9' },
      },
    ],
  },
  devices: [{
    name: 'station.local',
    mac: null,
    address: 'fd00::9',
    online: true,
    subscriptions: 1,
    watching: {
      all: false,
      kind: 'some',
      of: 7,
      parts: [keyOf(12, 1), keyOf(16, 1), keyOf(16, 3), keyOf(15, 1)],
      missing: [keyOf(12, 2), keyOf(16, 2), keyOf(15, 2)],
      missing_names: ['Влажность у окна', 'Тройная розетка 2', `Device ${tailOf(15)} 2`],
    },
    role: 'works',
    role_name: 'controller',
  }],
};
