import type {
  MatterBridgeCommand, MatterBridgeConfigDevice, MatterBridgeExposedPart, MatterBridgeFabric,
  MatterBridgeFabricController, MatterBridgeFabricOverview, MatterBridgeUnexposedPart,
  MatterBridgePart, MatterBridgePartFields, MatterBridgePartKey, MatterBridgeParts, MatterBridgePassedChannel,
  MatterBridgeReading, MatterBridgeShortId, MatterBridgeWatching,
} from '@/stores/matter-bridge';
import { MINUTE, NOW } from '@/stores/matter-bridge/fixtures';

export const localTime = (year: number, month: number, day: number, hours = 0, minutes = 0) => (
  new Date(year, month, day, hours, minutes).getTime()
);

export const tailOf = (n: number) => String(n).padStart(12, '0');
export const shortIdOf = (n: number, pid: number): MatterBridgeShortId => `${tailOf(n)}/${pid}`;
export const didOf = (n: number) => `c57426fe-261203144000-4d914145-f5d9-4ad9-b366-${tailOf(n)}`;
export const keyOf = (n: number, pid: number): MatterBridgePartKey => `${didOf(n)}/${pid}`;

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
  last_heard_at: NOW - 5000,
  overview: makeOverview(),
  advice: [],
  link: {},
  controllers: [],
  ...over,
});

export const watchingExplicit = (
  subscribed: MatterBridgePartKey[], notSubscribed: MatterBridgePartKey[] = [], notSubscribedNames?: string[],
): MatterBridgeWatching => ({
  mode: 'explicit',
  total: subscribed.length + notSubscribed.length,
  subscribed,
  not_subscribed: notSubscribed,
  ...(notSubscribedNames ? { not_subscribed_names: notSubscribedNames } : {}),
});

export const makeController = (over: Partial<MatterBridgeFabricController> = {}): MatterBridgeFabricController => ({
  name: 'hub.local',
  mac: '58:3b:d9:04:71:c2',
  address: 'fd00::7',
  subscriptions: 1,
  watching: { mode: 'wildcard' },
  last_heard_at: NOW - 5000,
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

const partFields = (
  n: number, pid: number, device: Partial<MatterBridgeConfigDevice> = {},
): MatterBridgePartFields => ({
  key: keyOf(n, pid),
  short_id: shortIdOf(n, pid),
  pid,
  name: `Part ${n}/${pid}`,
  name_is_device_name: false,
  configurator_type: 'socket',
  matter_type: 'OnOffPlugInUnit',
  has_matter_type_choice: false,
  channels: [],
  device: {
    did: didOf(n),
    did_tail: tailOf(n),
    name: `Device ${n}`,
    name_generated: false,
    zone: null,
    exposure: 'on',
    is_first_part: pid === 1,
    is_last_part: true,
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
    variant: 'OnOffPlugInUnit[OnOff]',
    device_type: { id: 0x010a, name: 'OnOffPlugInUnit' },
    device_types: [{ id: 0x010a, name: 'OnOffPlugInUnit' }],
    model: 'Switch',
    name: over.name ?? partFields(n, pid, device).name,
    name_truncated: false,
    name_source: 'part',
    left_out: [],
    parent_endpoint: null,
    endpoint: n,
  },
  subscription_per_fabric: null,
  ...over,
});

export const makeUnexposedPart = (
  n: number,
  code: string,
  status: MatterBridgeUnexposedPart['reason_status'],
  { device, ...over }: Omit<Partial<MatterBridgePartFields & MatterBridgeUnexposedPart>, 'device'> & {
    device?: Partial<MatterBridgeConfigDevice>;
  } = {},
): MatterBridgePart => ({
  ...partFields(n, 1, device),
  exposed: false,
  reason_code: code,
  reason: null,
  reason_status: status,
  matter: null,
  subscription_per_fabric: null,
  ...over,
});

export const makeParts = (list: MatterBridgePart[], over: Partial<MatterBridgeParts> = {}): MatterBridgeParts => ({
  configured: list.length,
  exposed: list.filter((part) => part.exposed).length,
  skipped: 0,
  config_error: null,
  list,
  ...over,
});
