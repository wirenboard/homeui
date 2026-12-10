import type {
  MatterBridgeCommand, MatterBridgeConfigDevice, MatterBridgeExposedPart, MatterBridgeFabric,
  MatterBridgeFabricController, MatterBridgeFabricOverview, MatterBridgeNotGivenPart, MatterBridgeOutcome,
  MatterBridgePart, MatterBridgePartFields, MatterBridgePartKey, MatterBridgeParts, MatterBridgePassedChannel,
  MatterBridgeReading, MatterBridgeShortId, MatterBridgeWatching,
} from '@/stores/matter-bridge';
import { MINUTE, NOW } from '@/stores/matter-bridge/fixtures';

// Local time: a day and a minute shown read the same in any time zone.
export const localTime = (year: number, month: number, day: number, hours = 0, minutes = 0) => (
  new Date(year, month, day, hours, minutes).getTime()
);

// Dids differ only in the tail, `n`: a failing test says which device it was.
export const tailOf = (n: number) => String(n).padStart(12, '0');
export const shortIdOf = (n: number, pid: number): MatterBridgeShortId => `${tailOf(n)}/${pid}`;
export const didOf = (n: number) => `c57426fe-261203144000-4d914145-f5d9-4ad9-b366-${tailOf(n)}`;
export const keyOf = (n: number, pid: number): MatterBridgePartKey => `${didOf(n)}/${pid}`;

/** The vendor id of Yandex: the one the page has a word of its own for (vendor-4911). */
export const YANDEX = 0x132F;

export const makeOverview = (over: Partial<MatterBridgeFabricOverview> = {}): MatterBridgeFabricOverview => ({
  link: { status: 'ok', kind: 'online' },
  parts: null,
  commands: { status: 'off', last_at: null },
  ...over,
});

export const makeFabric = (
  index: number, text: string, over: Partial<MatterBridgeFabric> = {},
): MatterBridgeFabric => ({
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

export const watchingExplicit = (
  followed: MatterBridgePartKey[], missing: MatterBridgePartKey[] = [], missingNames?: string[],
): MatterBridgeWatching => ({
  way: 'explicit',
  of: followed.length + missing.length,
  followed,
  missing,
  ...(missingNames ? { missing_names: missingNames } : {}),
});

export const makeController = (over: Partial<MatterBridgeFabricController> = {}): MatterBridgeFabricController => ({
  name: 'hub.local',
  mac: '58:3b:d9:04:71:c2',
  address: 'fd00::7',
  subscriptions: 1,
  watching: { way: 'wildcard' },
  heard_at: NOW - 5000,
  matter: { version: '1.4.1', data_model_revision: 18, interaction_model_revision: 12 },
  role: 'works',
  role_name: 'controller',
  ...over,
});

export const makeBareController = (over: Partial<MatterBridgeFabricController> = {}): MatterBridgeFabricController => ({
  name: null,
  mac: null,
  address: '192.168.1.21',
  subscriptions: 0,
  role: 'paired',
  role_name: 'commissioner',
  ...over,
});

export const makeReading = (
  word: string | null, value: string | null = null, unit: string | null = null,
): MatterBridgeReading => ({ word, value, unit });

/** A channel that passes its value, with the text the bridge makes of the reading. */
export const makeChannel = (
  role: string, control: string, reading: MatterBridgeReading, over: Partial<MatterBridgePassedChannel> = {},
): MatterBridgePassedChannel => ({
  role,
  control,
  status: 'ok',
  reading,
  text: [reading.word, reading.value, reading.unit].filter((part) => part !== null).join(' '),
  ...over,
});

export const makeCommand = (over: Partial<MatterBridgeCommand> = {}): MatterBridgeCommand => ({
  at: NOW - MINUTE,
  part: keyOf(11, 1),
  name: 'Hall socket',
  asked: [{ role: 'on_off', value: '1', reading: makeReading('on') }],
  action: 'on',
  from: { name: 'hub.local', address: 'fd00::7' },
  ...over,
});

/** Fields of `device` a test does not set keep their defaults. */
const partFields = (
  n: number, pid: number, device: Partial<MatterBridgeConfigDevice> = {},
): MatterBridgePartFields => ({
  key: keyOf(n, pid),
  short_id: shortIdOf(n, pid),
  pid,
  name: `Part ${n}/${pid}`,
  as_device: false,
  type: 'outlet',
  channels: [],
  device: {
    did: didOf(n),
    tail: tailOf(n),
    name: `Device ${n}`,
    derived: false,
    zone: null,
    first: pid === 1,
    last: true,
    ...device,
  },
});

export const makePart = (
  n: number,
  pid = 1,
  { device, ...over }: Omit<Partial<MatterBridgePartFields & MatterBridgeExposedPart>, 'device'> & {
    device?: Partial<MatterBridgeConfigDevice>;
  } = {},
): MatterBridgePart => ({
  ...partFields(n, pid, device),
  exposed: true,
  reason_code: null,
  reason: null,
  reason_status: null,
  matter: {
    variant: 'switch',
    device_type: { id: 0x010a, name: 'OnOffPlugInUnit' },
    model: 'Switch',
    // Short enough for Matter: the name the bridge would write is the name itself.
    name: over.name ?? partFields(n, pid, device).name,
    name_cut: false,
    name_of: 'part',
    not_offered: [],
    parent_endpoint: null,
    power: 'wired',
    endpoint: n,
  },
  followed_by: null,
  ...over,
});

export const makeNotGivenPart = (
  n: number,
  code: string,
  status: MatterBridgeNotGivenPart['reason_status'],
  { device, ...over }: Omit<Partial<MatterBridgePartFields & MatterBridgeNotGivenPart>, 'device'> & {
    device?: Partial<MatterBridgeConfigDevice>;
  } = {},
): MatterBridgePart => ({
  ...partFields(n, 1, device),
  exposed: false,
  reason_code: code,
  reason: null,
  reason_status: status,
  matter: null,
  followed_by: null,
  ...over,
});

export const makeParts = (list: MatterBridgePart[], over: Partial<MatterBridgeParts> = {}): MatterBridgeParts => ({
  configured: list.length,
  exposed: list.filter((part) => part.exposed).length,
  not_given: 0,
  skipped: 0,
  config_error: null,
  list,
  ...over,
});
