// GET /status of wb-mqtt-matter-bridge; what each field means: pages/integrations/matter-bridge/README.md.
export interface MatterBridgePairedVia {
  by: 'page' | 'app';
  vendor_id?: number;
  vendor_name?: string | null;
}

/** "<did>/<pid>", as the configurator keys a part. */
export type MatterBridgePartKey = string;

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

export interface MatterBridgeCommand {
  at: number;
  part: MatterBridgePartKey;
  name?: string;
  asked: { role: string; value: string }[];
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

export type MatterBridgeLabelSource = 'local' | 'admin' | 'vendor' | 'none';

export interface MatterBridgeLabel {
  source: MatterBridgeLabelSource;
  text: string | null;
  replaced?: MatterBridgeLabel;
}

export type MatterBridgePairedKind = 'dated' | 'before' | 'unknown';

/** Passed, something to fix, nothing to say - the same three wherever the bridge judges. */
export type MatterBridgeOutcome = 'ok' | 'error' | 'off';

export type MatterBridgeLinkKind = 'online' | 'quiet' | 'away' | 'left' | 'removed' | 'forgot' | 'offline';

export interface MatterBridgeFabricOverview {
  link: { status: MatterBridgeOutcome; kind: MatterBridgeLinkKind; since?: number };
  parts: { status: 'error'; missing: number; of: number } | null;
  commands: { status: MatterBridgeOutcome; last_at: number | null };
}

export interface MatterBridgeChannel {
  /** A role key of the configurator. */
  role: string;
  /** As a person names it: "wb-mdm3_11/K1". */
  control: string | null;
  status: MatterBridgeOutcome;
  /** As the bridge formatted it: "on", "50 %". Absent until the control says one. */
  text?: string;
  colour?: string;
  code?: string;
}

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

export interface MatterBridgeLink {
  checked_at?: number;
  summary?: MatterBridgeLinkSummary;
}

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

export interface MatterBridgePairing {
  opened_by: 'page' | 'app';
  /** The app that opened it, by its fabric index; null when the bridge could not tell. */
  app?: { index: number } | null;
  /** On the clock of the controller; null for a window of an app, whose time the app set. */
  closes_at: number | null;
  /** Without the grouping dashes the apps print; absent when the window stands on a code of the app's own. */
  manual_code?: string;
  /** Tags the picture URL: the payload is a credential and must not end up in a query string. */
  qr_version?: string;
}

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
  /** A row is a part: its device is named once, at the first part, with no rule between its parts. */
  first: boolean;
  last: boolean;
}

/** A row of the list: a part of a device of the configurator, one Matter device. */
export interface MatterBridgePart {
  key: MatterBridgePartKey;
  short_id: string; // "<tail of its device>/<pid>", as the journal tells it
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
  exposed: boolean;
  reason_code: string | null;
  reason: string | null; // in English, for support; the page words reason_code
  reason_status?: MatterBridgeOutcome | null;
  /** The first channel is the one the part is read by. */
  channels: MatterBridgeChannel[];
  /** Null for a part that is not exposed. */
  matter?: MatterBridgeEndpoint | null;
  followed_by?: MatterBridgeFollowedBy | null;
}

export interface MatterBridgeParts {
  configured: number;
  exposed: number;
  /** Devices, not parts, not given to Matter - switched off or never switched on: they are not in the list. */
  not_given: number;
  skipped: number;
  /** A missing file is not said here: it is the code of network_error. */
  config_error: string | null;
  list: MatterBridgePart[];
}

export type MatterBridgeDeviceStructure = 'part_as_flat_device' | 'part_as_nested_device' | 'parts_as_composed_device';

/** Why the bridge would refuse a change of a setting this second. */
export type MatterBridgeSettingLock = 'fixed' | 'paired' | 'pairing' | 'remaking';

export interface MatterBridgeSettings {
  name_in_model: boolean;
  /** Where the configurator puts the switch of a device it creates: it gives nothing by itself. */
  export_new_devices: boolean;
  matter_device_structure: MatterBridgeDeviceStructure;
  detailed_journal: boolean;
}

/** The file of device metadata of the bridge, with the switches "give to Matter", cannot be read. */
export interface MatterBridgeDeviceMetadataError {
  code: string;
  path: string;
  reason: string;
  held: boolean; // the bridge keeps a last good choice; none at the start, and then it stays off the network
  bad_path: string | null; // the copy of the broken file, when the bridge made one
  bad_at: number | null;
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
  version: string;
  bridge?: MatterBridgeAbout | null;
  /** The controller's clock: every time from the bridge is on it. */
  now: number;
  /** Off the network: unpairing and the reset still work, but the apps do not hear them. */
  network_error: MatterBridgeProblem | null;
  device_metadata_error: MatterBridgeDeviceMetadataError | null;
  /** The states shown are from before the outage, and a command cannot reach a device. */
  broker_error: MatterBridgeProblem | null;
  fabrics: MatterBridgeFabric[];
  fabrics_since?: number | null;
  pairing: MatterBridgePairing | null;
  parts: MatterBridgeParts;
  settings: MatterBridgeSettings;
  settings_locked: Partial<Record<keyof MatterBridgeSettings, MatterBridgeSettingLock>>;
}
