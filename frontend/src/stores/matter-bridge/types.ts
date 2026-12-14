// GET /status of wb-mqtt-matter-bridge; what each field means: pages/integrations/matter-bridge/README.md.
export type MatterBridgePairedVia =
  | { by: 'page' }
  | { by: 'app'; vendor_id: number; vendor_name: string | null };

export type MatterBridgePartKey = `${string}/${number}`;

export type MatterBridgeShortId = `${string}/${number}`;

/** Why only 'explicit' knows the parts: the rule at watchingOf in src/matter/app-facts.js of the bridge. */
export type MatterBridgeSubscribeWay = 'explicit' | 'wildcard' | 'none';

export type MatterBridgeWatching =
  | { way: Exclude<MatterBridgeSubscribeWay, 'explicit'> }
  | {
    way: 'explicit';
    of: number;
    followed: MatterBridgePartKey[];
    missing: MatterBridgePartKey[];
    missing_names?: string[];
  };

/** A value in the units of Matter: a word to say, a number with its unit, or both. */
export interface MatterBridgeReading {
  /** A code: on, open_by, air_good, not_pressed... */
  word: string | null;
  /** As precise as it should be shown: '23.5', '#FF0000'. */
  value: string | null;
  /** A key of the shared units of homeui ('deg C', 'lx'), or '%', 'K', 'ppm'. */
  unit: string | null;
}

/** One write to a control; `value` is the raw payload, `reading` the same in the units of Matter. */
export interface MatterBridgeWrite {
  role: string;
  value: string;
  reading: MatterBridgeReading | null;
}

export interface MatterBridgeCommand {
  at: number;
  part: MatterBridgePartKey;
  name?: string;
  asked: MatterBridgeWrite[];
  /** A plain switching in one word; null for anything else. */
  action?: 'on' | 'off' | null;
  from: { name: string | null; address: string | null };
}

export interface MatterBridgeCommands {
  count: number;
  /** Newest first. */
  recent: MatterBridgeCommand[];
}

/** The version is null for a controller that declared nothing: it is older than Matter 1.3. */
export interface MatterBridgeControllerVersions {
  version: string | null;
  data_model_revision: number | null;
  interaction_model_revision: number | null;
}

export interface MatterBridgeCertificate {
  valid_from: number;
  valid_until: number | null;
}

/** `paired_alone`: the pairing controller of a fabric nobody works for; `silent`: any other one of it. */
export type MatterBridgeControllerRole = 'works' | 'works_paired' | 'paired' | 'paired_alone' | 'silent' | 'idle';

export type MatterBridgeRoleName = 'controller' | 'commissioner' | 'controller_commissioner';

export interface MatterBridgeFabricController {
  /** Null until the controller said its name, or the bridge saw its MAC. */
  name: string | null;
  mac: string | null;
  address: string | null;
  subscriptions: number;
  watching?: MatterBridgeWatching;
  heard_at?: number;
  matter?: MatterBridgeControllerVersions;
  role: MatterBridgeControllerRole;
  role_name: MatterBridgeRoleName;
}

export type MatterBridgeOwnLabel =
  | { source: 'admin' | 'vendor'; text: string }
  | { source: 'none'; text: null };

export type MatterBridgeLabel =
  | MatterBridgeOwnLabel
  | { source: 'local'; text: string; replaced: MatterBridgeOwnLabel };

export type MatterBridgePairedKind = 'dated' | 'before' | 'unknown';

/** Sent, something to fix, nothing to say - the same three wherever the bridge judges. */
export type MatterBridgeOutcome = 'ok' | 'error' | 'off';

export type MatterBridgeLinkLine =
  | { status: 'ok'; kind: 'online' }
  | { status: 'off'; kind: 'quiet'; since: number }
  | { status: 'off'; kind: 'away' }
  | { status: 'error'; kind: 'unanswered' | 'left' | 'removed' | 'busy' | 'forgot' | 'offline' | 'no_route' };

export type MatterBridgeCommandsLine = { status: 'ok'; last_at: number } | { status: 'off'; last_at: null };

export interface MatterBridgeFabricOverview {
  link: MatterBridgeLinkLine;
  parts: { status: 'error'; missing: number; of: number } | null;
  commands: MatterBridgeCommandsLine;
}

export interface MatterBridgeChannelFields {
  /** A role key of the configurator. */
  role: string;
  /** As a person names it: "wb-mdm3_11/K1". */
  control: string | null;
}

export interface MatterBridgePassedChannel extends MatterBridgeChannelFields {
  status: 'ok';
  reading: MatterBridgeReading;
  /** The reading in one English line: "open_by 30 %". */
  text: string;
  colour?: string;
}

export interface MatterBridgeStoppedChannel extends MatterBridgeChannelFields {
  status: Exclude<MatterBridgeOutcome, 'ok'>;
  /** A code of the reasons. */
  code: string;
}

export type MatterBridgeChannel = MatterBridgePassedChannel | MatterBridgeStoppedChannel;

export type MatterBridgeAnswer = 'yes' | 'no' | 'wildcard' | 'none';

export interface MatterBridgeFollowedBy {
  /** The apps that name endpoints and not this part, by the index of the fabric: all the row says. */
  missed_by: number[];
  answers: { index: number; answer: MatterBridgeAnswer }[];
}

export interface MatterBridgeDeviceType {
  /** The number of the specification: 0x0101. */
  id: number;
  /** As matter.js names it: "DimmableLight". */
  name: string;
}

// TODO: when the Matter form of a part can be chosen again, the bridge adds the forms a part can take
// (`forms`, each with `auto` and the roles it would not carry) and the form a person chose (`chosen`).
export interface MatterBridgeEndpoint {
  /** The variant of the bridge: two of them may share a device type (a switch and an outlet). */
  variant: string;
  device_type: MatterBridgeDeviceType;
  /** The model the apps show: the name of the bridged device holding the part, while `name_in_model` is on. */
  model: string | null;
  name: string | null; // NodeLabel the apps get, cut by the bridge to the limit of Matter: then name_cut
  name_cut: boolean;
  name_of: 'part' | 'device' | null; // of the part, or of its device exposed as one bridged device
  power: 'wired' | 'battery' | null;
  /** What Matter has a place for and the apps do not get of this part: the bridge cannot carry it out. */
  not_offered: MatterBridgeNotOffered[];
  endpoint: number | null;
  parent_endpoint: number | null;
}

export interface MatterBridgeLinkSummary {
  in_network?: 'yes' | 'no';
  answers_bridge?: 'yes' | 'no';
  holds_subscriptions?: 'yes' | 'no' | 'dropped';
}

export type MatterBridgeLink =
  | { checked_at: number; summary: MatterBridgeLinkSummary }
  | { checked_at?: undefined; summary?: undefined };

export type MatterBridgeWords = Record<'ru' | 'en', string>;

/** One thing the apps do not get, in the bridge's words: the setting, and what to say beside it. */
export interface MatterBridgeNotOffered {
  code: string;
  what: MatterBridgeWords;
  text: MatterBridgeWords;
}

export enum MatterBridgeAdviceActionKind {
  Reconnect = 'reconnect',
}

/** What to do about a fabric; `line` is the line of the row it is about, absent for one in the details only. */
export interface MatterBridgeAdvice {
  code: string;
  line?: 'link' | 'parts';
  text: MatterBridgeWords;
  action?: { kind: string; label: MatterBridgeWords; confirm: MatterBridgeWords };
}

export interface MatterBridgeFabric {
  index: number;
  /** FabricDescriptorStruct.Label, written by the app that paired; often empty. */
  adminFabricLabel: string;
  vendor_id: number;
  /** Typed on this controller; it wins over adminFabricLabel. */
  localFabricLabel?: string;
  paired_at?: number;
  label?: MatterBridgeLabel;
  paired_kind?: MatterBridgePairedKind;
  overview: MatterBridgeFabricOverview;
  advice: MatterBridgeAdvice[];
  vendor_name?: string | null;
  paired_via?: MatterBridgePairedVia;
  heard_at?: number;
  commands?: MatterBridgeCommands;
  controllers?: MatterBridgeFabricController[];
  link?: MatterBridgeLink;
  certificate?: MatterBridgeCertificate;
}

export interface MatterBridgePairingCode {
  /** Without the grouping dashes the apps print. */
  manual_code: string;
  /** Tags the picture URL: the payload is a credential and must not end up in a query string. */
  qr_version: string;
}

export interface MatterBridgePageWindow extends MatterBridgePairingCode {
  opened_by: 'page';
  /** On the clock of the controller. */
  closes_at: number;
}

export interface MatterBridgeAppWindow {
  opened_by: 'app';
  /** By its fabric index; null when the bridge could not tell. */
  app: { index: number } | null;
  closes_at: null;
}

export type MatterBridgePairing =
  | MatterBridgePageWindow
  | (MatterBridgeAppWindow & MatterBridgePairingCode)
  | (MatterBridgeAppWindow & { manual_code?: undefined; qr_version?: undefined });

/** The id stays when the zone is renamed. */
export interface MatterBridgeZone {
  id: string;
  name: string;
}

/** The device of the configurator a part belongs to, as the bridge orders the parts. */
export interface MatterBridgeConfigDevice {
  did: string; // "c57426fe-261203144000-<UUID v4>"
  tail: string; // the last group of the UUID of its did, 12 characters
  name: string; // "Device <tail>" by the bridge for a device with no name: `derived`
  derived: boolean;
  zone: MatterBridgeZone | null;
  /** The switch of the device: 'unset' - never switched on. The bridge sends every device, the page shows those on. */
  exposure: 'on' | 'off' | 'unset';
  /** A row is a part: its device is named once, at the first part, with no rule between its parts. */
  first: boolean;
  last: boolean;
}

export interface MatterBridgeExposedPart {
  exposed: true;
  reason_code: null;
  reason: null;
  reason_status: null;
  matter: MatterBridgeEndpoint;
  followed_by: MatterBridgeFollowedBy;
}

export interface MatterBridgeUnexposedPart {
  exposed: false;
  /** Null for a part whose endpoint is being built this second. */
  reason_code: string | null;
  reason: string | null; // in English, for support; the page words reason_code
  reason_status: Exclude<MatterBridgeOutcome, 'ok'> | null;
  matter: null;
  followed_by: null;
}

/** A row of the list: a part of a device of the configurator, one Matter device. */
export type MatterBridgePart = MatterBridgePartFields & (MatterBridgeExposedPart | MatterBridgeUnexposedPart);

export interface MatterBridgePartFields {
  key: MatterBridgePartKey;
  short_id: MatterBridgeShortId; // as the journal tells it
  /** Its number in its device, beside the did. */
  pid: number;
  name: string;
  /** The first part, named as its device (its own name equal to it, or none): the page says no name. */
  as_device: boolean;
  /** A later part with no name, called "<device name> <pid>" by the bridge: the page says it. */
  derived?: boolean;
  /** Type of the configurator, e.g. sensor.temperature: a key of its translations. */
  type: string;
  device: MatterBridgeConfigDevice;
  /** The first channel is the one the part is read by. */
  channels: MatterBridgeChannel[];
}

export interface MatterBridgeParts {
  configured: number;
  exposed: number;
  skipped: number;
  /** A missing file is not said here: it is the code of network_error. */
  config_error: string | null;
  list: MatterBridgePart[];
}

export type MatterBridgeDeviceStructure = 'part_as_flat_device' | 'part_as_nested_device' | 'parts_as_composed_device';

export type MatterBridgeSettingLockReason = 'paired' | 'pairing' | 'remaking';

export interface MatterBridgeSettings {
  name_in_model: boolean;
  /** Where the configurator puts the switch of a device it creates: it exposes nothing by itself. */
  expose_new_devices: boolean;
  matter_device_structure: MatterBridgeDeviceStructure;
  detailed_journal: boolean;
}

/** The file of device metadata of the bridge, with the exposure switches, cannot be read: it is off the network. */
export interface MatterBridgeDeviceMetadataError {
  code: string;
  path: string;
  reason: string;
  held: boolean; // the last good switches are remembered: one thrown writes the file anew
  bad_path: string | null; // the copy of the broken file, when the bridge made one
  bad_at: number | null;
}

export enum MatterBridgeNetworkErrorCode {
  ConfigMissing = 'config_missing',
  ConfigUnread = 'config_unread',
  DeviceMetadataUnread = 'device_metadata_unread', // since the start or while the bridge runs
  NoIpv6 = 'no_ipv6',
  NothingToExpose = 'nothing_to_expose', // no device is turned on for Matter: a choice, not a fault
  Starting = 'starting', // the node is being built after a start: nothing of the bridge is known yet
}

export type MatterBridgeSettingsErrorCode = 'settings_unread' | 'settings_unwritten';

/** The settings file cannot be read, since the start, or a change could not be written and holds until a restart. */
export interface MatterBridgeSettingsError {
  code: MatterBridgeSettingsErrorCode;
  path: string;
  reason: string;
}

/** The body of every answer of the bridge that is not 2xx: REFUSALS in src/refusals.js of the bridge. */
export interface MatterBridgeRefusalBody {
  /** In English: for the journal, and for a code this page has no words for. */
  error: string;
  code: string;
}

/** The requests whose refusal the store keeps, one each. */
export type MatterBridgeAction = 'unpair' | 'label' | 'check' | 'pair' | 'close' | 'new_code' | 'reset' | 'settings';

/** `failed` for a fault of the bridge or no answer at all. */
export interface MatterBridgeRefusal {
  code: string;
  error: string | null;
}

/** Why the bridge is not doing its job: a code for the page, a sentence in English for support. */
export interface MatterBridgeProblem {
  code: string;
  reason: string;
}

export interface MatterBridgeAbout {
  name: string;
  matter_version: string | null;
  identity_since: number | null;
}

export interface MatterBridgeStatus {
  status_version: number;
  version: string;
  bridge?: MatterBridgeAbout | null;
  /** The controller's clock: every time from the bridge is on it. */
  now: number;
  /** Off the network: unpairing and the reset still work, but the apps do not hear them. */
  network_error: MatterBridgeProblem | null;
  device_metadata_error: MatterBridgeDeviceMetadataError | null;
  settings_error: MatterBridgeSettingsError | null;
  /** The states shown are from before the outage, and a command cannot reach a device. */
  broker_error: MatterBridgeProblem | null;
  fabrics: MatterBridgeFabric[];
  fabrics_since?: number | null;
  pairing: MatterBridgePairing | null;
  parts: MatterBridgeParts;
  settings: MatterBridgeSettings;
  settings_locked: Partial<Record<keyof MatterBridgeSettings, MatterBridgeSettingLockReason>>;
}
