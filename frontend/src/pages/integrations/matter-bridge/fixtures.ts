import type {
  MatterCommand, MatterBridgeConfigDevice, MatterFabric, MatterFabricController, MatterBridgeFabricOverview,
  MatterBridgeFollowedBy, MatterBridgeOutcome, MatterBridgePart, MatterBridgeParts,
} from '@/stores/matter-bridge';
import { MINUTE, NOW } from '@/stores/matter-bridge/fixtures';

// A did of the configurator, the same for all but its tail - the number `n`, so a failing test
// says which device it was - and the short id of a part, "<tail>/<pid>", as the bridge cuts them.
export const tailOf = (n: number) => String(n).padStart(12, '0');
export const shortIdOf = (n: number, pid: number) => `${tailOf(n)}/${pid}`;
export const didOf = (n: number) => `c57426fe-261203144000-4d914145-f5d9-4ad9-b366-${tailOf(n)}`;
export const keyOf = (n: number, pid: number) => `${didOf(n)}/${pid}`;

/** The vendor id of Yandex: the one the page has a word of its own for (vendor-4911). */
export const YANDEX = 0x132F;

/** The row of a fabric that is well: on the line, following every part, no command yet. */
export const makeOverview = (over: Partial<MatterBridgeFabricOverview> = {}): MatterBridgeFabricOverview => ({
  link: { status: 'ok', word: 'online' },
  parts: { status: 'ok', kind: 'all', followed: 2, of: 2 },
  commands: { status: 'off', last_at: null },
  ...over,
});

/** A fabric of a test vendor that is well, paired from this page an hour ago, with no controller seen. */
export const makeFabric = (index: number, text: string, over: Partial<MatterFabric> = {}): MatterFabric => ({
  index,
  adminFabricLabel: text,
  vendor_id: 0xFFF1,
  vendor_name: 'Test Vendor #1',
  label: { source: 'admin', text },
  paired_at: NOW - 60 * MINUTE,
  paired_kind: 'dated',
  paired_via: { by: 'page' },
  heard_at: NOW - 5000,
  overview: makeOverview(),
  advice: [],
  link: {},
  controllers: [],
  ...over,
});

/** A hub that works with the bridge, follows both parts it is given and declared Matter 1.4.1. */
export const makeController = (over: Partial<MatterFabricController> = {}): MatterFabricController => ({
  name: 'hub.local',
  mac: '58:3b:d9:04:71:c2',
  address: 'fd00::7',
  subscriptions: 1,
  watching: { kind: 'all', of: 2, followed: [keyOf(10, 1), keyOf(11, 1)], missing: [] },
  heard_at: NOW - 5000,
  matter: { version: '1.4.1', data_model_revision: 18, interaction_model_revision: 12 },
  role: 'works',
  role_name: 'controller',
  ...over,
});

/** A phone the fabric was paired from, which told nothing of itself and holds no session. */
export const makeBareController = (over: Partial<MatterFabricController> = {}): MatterFabricController => ({
  name: null,
  mac: null,
  address: '192.168.1.21',
  subscriptions: 0,
  role: 'paired',
  role_name: 'commissioner',
  ...over,
});

/** The hub switched a socket on a minute ago. */
export const makeCommand = (over: Partial<MatterCommand> = {}): MatterCommand => ({
  at: NOW - MINUTE,
  part: keyOf(11, 1),
  name: 'Hall socket',
  asked: [{ role: 'on_off', value: '1' }],
  action: 'on',
  from: { name: 'hub.local', address: 'fd00::7' },
  ...over,
});

/** Part `pid` of device `n`, given to Matter; the fields of `device` a test does not set stay as they are. */
export const makePart = (
  n: number,
  pid = 1,
  over: Omit<Partial<MatterBridgePart>, 'device'> & { device?: Partial<MatterBridgeConfigDevice> } = {},
): MatterBridgePart => ({
  key: keyOf(n, pid),
  short_id: shortIdOf(n, pid),
  name: `Part ${n}/${pid}`,
  as_device: false,
  type: 'outlet',
  exposed: true,
  reason_code: null,
  reason: null,
  reason_status: null,
  channels: [],
  matter: { type: 'On/Off plug-in unit', power: 'wired', endpoint: n },
  followed_by: null,
  ...over,
  device: {
    did: didOf(n),
    tail: tailOf(n),
    name: `Device ${n}`,
    derived: false,
    zone: null,
    first: pid === 1,
    last: true,
    exported: true,
    ...over.device,
  },
});

/** A part the bridge does not give to Matter, for the reason `code`. */
export const makeNotGivenPart = (
  n: number, code: string, status: MatterBridgeOutcome | null, over: Parameters<typeof makePart>[2] = {},
) => makePart(n, 1, {
  exposed: false, reason_code: code, reason_status: status, matter: null, ...over,
});

export const makeParts = (list: MatterBridgePart[], over: Partial<MatterBridgeParts> = {}): MatterBridgeParts => ({
  configured: list.length,
  exposed: list.filter((part) => part.exposed).length,
  skipped: 0,
  config_error: null,
  list,
  ...over,
});

// The climate device of the configurator sample: two parts, the first called as the device.
const LIVING_ROOM = { id: '3f2b8c1e-6d4a-4b7e-9c2f-1a5e8d7b0c93', name: 'Гостиная' };
const CLIMATE = { name: 'Климат в гостиной', zone: LIVING_ROOM };
const FOLLOWED: MatterBridgeFollowedBy = { answer: 'yes', of: 1, answers: [{ index: 1, answer: 'yes' }] };
const NOT_FOLLOWED: MatterBridgeFollowedBy = { answer: 'no', of: 1, answers: [{ index: 1, answer: 'no' }] };

export const CLIMATE_TEMPERATURE = makePart(12, 1, {
  name: 'Климат в гостиной',
  as_device: true,
  type: 'sensor.temperature',
  channels: [{
    role: 'temperature', control: 'wb-msw-v4_90/Temperature', status: 'ok', text: '22.5 °C',
  }],
  matter: { type: 'Temperature sensor', power: null, endpoint: 3 },
  followed_by: FOLLOWED,
  device: { ...CLIMATE, last: false },
});

export const CLIMATE_HUMIDITY = makePart(12, 2, {
  name: 'Влажность у окна',
  type: 'sensor.humidity',
  channels: [{
    role: 'humidity', control: 'wb-msw-v4_90/Humidity', status: 'ok', text: '41 %',
  }],
  matter: { type: 'Humidity sensor', power: null, endpoint: 4 },
  followed_by: NOT_FOLLOWED,
  device: CLIMATE,
});

// The same device copied by hand in the file: another time in the did, the same tail, so the
// bridge gives no part of the copy.
const COPY_DID = didOf(12).replace('261203144000', '261203150000');
const COPY = {
  exposed: false,
  reason_code: 'tail_repeated',
  reason: `the end of its did, ${tailOf(12)}, is that of did ${didOf(12)}: a copy made by hand?`,
  reason_status: 'error',
  matter: null,
} as const;

export const CLIMATE_COPY = makePart(12, 1, {
  ...COPY,
  key: `${COPY_DID}/1`,
  name: 'Климат в гостиной',
  as_device: true,
  type: 'sensor.temperature',
  device: { ...CLIMATE, did: COPY_DID, last: false },
});

export const CLIMATE_COPY_HUMIDITY = makePart(12, 2, {
  ...COPY,
  key: `${COPY_DID}/2`,
  name: 'Влажность у окна',
  type: 'sensor.humidity',
  device: { ...CLIMATE, did: COPY_DID },
});
