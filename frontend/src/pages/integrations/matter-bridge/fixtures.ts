import type {
  MatterBridgeCommand, MatterBridgeConfigDevice, MatterBridgeFabric, MatterBridgeFabricController,
  MatterBridgeFabricOverview, MatterBridgeOutcome, MatterBridgePart, MatterBridgePartKey, MatterBridgeParts,
  MatterBridgeWatching,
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

/** The row of a fabric that is well: on the line, no part passed by, no command yet. */
export const makeOverview = (over: Partial<MatterBridgeFabricOverview> = {}): MatterBridgeFabricOverview => ({
  link: { status: 'ok', kind: 'online' },
  parts: null,
  commands: { status: 'off', last_at: null },
  ...over,
});

/** A fabric of a test vendor that is well, paired from this page an hour ago, with no controller seen. */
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

/** Subscriptions by endpoint to the parts `followed` and not to `missing`, the names of which the bridge gives. */
export const watchingExplicit = (
  followed: MatterBridgePartKey[], missing: MatterBridgePartKey[] = [], missingNames?: string[],
): MatterBridgeWatching => ({
  way: 'explicit',
  of: followed.length + missing.length,
  followed,
  missing,
  ...(missingNames ? { missing_names: missingNames } : {}),
});

/** A hub that works with the bridge, subscribed to all of it with no endpoint named, and declared Matter 1.4.1. */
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

/** A phone the fabric was paired from, which told nothing of itself and holds no session. */
export const makeBareController = (over: Partial<MatterBridgeFabricController> = {}): MatterBridgeFabricController => ({
  name: null,
  mac: null,
  address: '192.168.1.21',
  subscriptions: 0,
  role: 'paired',
  role_name: 'commissioner',
  ...over,
});

/** The hub switched a socket on a minute ago. */
export const makeCommand = (over: Partial<MatterBridgeCommand> = {}): MatterBridgeCommand => ({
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
  pid,
  name: `Part ${n}/${pid}`,
  as_device: false,
  type: 'outlet',
  exposed: true,
  reason_code: null,
  reason: null,
  reason_status: null,
  channels: [],
  matter: {
    variant: 'switch',
    device_type: { id: 0x010a, name: 'OnOffPlugInUnit' },
    model: 'Switch',
    not_offered: [],
    parent_endpoint: null,
    power: 'wired',
    endpoint: n,
  },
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
  not_given: 0,
  skipped: 0,
  config_error: null,
  list,
  ...over,
});
