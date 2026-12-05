export interface MatterBridgePairedVia {
  by: 'page' | 'app';
  vendor_id?: number;
  vendor_name?: string | null;
}

export type MatterBridgeWatchingKind = 'all' | 'some' | 'none';
/** "<did>/<pid>", as the configurator keys a part. */
export type MatterBridgePartKey = string;

export interface MatterBridgeWatching {
  kind: MatterBridgeWatchingKind;
  of?: number;
  followed: MatterBridgePartKey[];
  missing: MatterBridgePartKey[];
  missing_names?: string[]; // "#<short_id>" for one the bridge does not know
}

export interface MatterBridgeCommand {
  at: number;
  part: MatterBridgePartKey;
  name?: string;
  asked: { role: string; value: string }[];
  /** A plain switching in one word; null for anything else. */
  action?: 'on' | 'off' | null;
  from: { name: string | null; address: string | null };
}

/** The commands of a fabric since the bridge started. */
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
  /** Absent for one with no session. */
  watching?: MatterBridgeWatching;
  heard_at?: number;
  matter?: MatterBridgeControllerVersions;
  role: MatterBridgeControllerRole;
  role_name: MatterBridgeRoleName;
}

export type MatterBridgeLabelSource = 'local' | 'admin' | 'vendor' | 'none';

/** What to call a fabric and where that came from; a label typed here carries what it replaced. */
export interface MatterBridgeLabel {
  source: MatterBridgeLabelSource;
  /** Null for a fabric that offers nothing: the page then says its number. */
  text: string | null;
  replaced?: MatterBridgeLabel;
}

export type MatterBridgePairedKind = 'dated' | 'before' | 'unknown';

/** Passed, something to fix, nothing to say - the same three wherever the bridge judges. */
export type MatterBridgeOutcome = 'ok' | 'error' | 'off';

/** 'quiet' and 'away' are silent with and without the moment known; the rest is what a check found. */
export type MatterBridgeLinkWord = 'online' | 'quiet' | 'away' | 'left' | 'removed' | 'forgot' | 'offline';

/** 'nothing': the bridge gives none; 'unknown': the fabric holds no subscription now and cannot be asked. */
export type MatterBridgeFollowsKind = 'all' | 'some' | 'none' | 'nothing' | 'unknown';

export interface MatterBridgeFabricOverview {
  /** `since` goes with 'quiet': the moment it went silent. */
  link: { status: MatterBridgeOutcome; word: MatterBridgeLinkWord; since?: number };
  /** Both counts are absent for 'nothing' and 'unknown'. */
  parts: { status: MatterBridgeOutcome; kind: MatterBridgeFollowsKind; followed?: number; of?: number };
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

export type MatterBridgeAnswer = 'yes' | 'no' | 'unknown';

/** Which apps follow a part: one that follows others and not this one did not take it. */
export interface MatterBridgeFollowedBy {
  /** The worst of the answers: one app that did not take a part is the news about it. */
  answer: MatterBridgeAnswer;
  of: number;
  /** By the index of the fabric; 'unknown' is an app with no subscription now. */
  answers: { index: number; answer: MatterBridgeAnswer }[];
}

export interface MatterBridgeDeviceType {
  /** The number of the specification: 0x0101. */
  id: number;
  /** As matter.js names it: "DimmableLight". */
  name: string;
}

export interface MatterBridgeForm {
  /** The variant of the bridge: two of them may share a device type (a switch and an outlet). */
  variant: string;
  device_type: MatterBridgeDeviceType;
}

/** A form a part can take now; `auto` is the one the bridge takes itself, the others are poorer. */
export interface MatterBridgeFormOffer extends MatterBridgeForm {
  auto: boolean;
  /** The roles `auto` carries and this form would not. */
  uncarried: string[];
}

export type MatterBridgeChosenFormCode = 'form_unfit' | 'form_foreign';

/** A form a person chose; one that does not fit is kept and not taken, and `code` says why. */
export interface MatterBridgeChosenForm {
  variant: string;
  /** Absent only for an id that is no variant of the bridge at all. */
  device_type?: MatterBridgeDeviceType;
  fits: boolean;
  code?: MatterBridgeChosenFormCode;
}

/** Optional where a bridge older than the page says nothing of them. */
export interface MatterBridgeEndpoint {
  form?: MatterBridgeForm;
  /** What the apps show as the model: the name of the part while the setting "name in model" is on. */
  model: string | null;
  power: 'wired' | 'battery' | null;
  endpoint: number | null;
  /** One form is nothing to choose. */
  forms?: MatterBridgeFormOffer[];
  chosen?: MatterBridgeChosenForm | null;
}

/** A form asked for and not shown in time: a later poll that shows it takes the failure back. */
export interface MatterBridgeFormAsked {
  key: MatterBridgePartKey;
  variant: string | null;
}

/** A check as the three things a person asks; a key is absent while nothing asked can tell. */
export interface MatterBridgeLinkSummary {
  in_network?: 'yes' | 'no';
  answers_bridge?: 'yes' | 'no';
  /** 'dropped': the fabric refused a subscription the bridge still held. */
  holds_subscriptions?: 'yes' | 'no' | 'dropped';
}

export interface MatterBridgeLink {
  checked_at?: number;
  /** Sent together with checked_at: absent only while the link was never checked. */
  summary?: MatterBridgeLinkSummary;
}

export type MatterBridgeWords = Record<'ru' | 'en', string>;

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
  /** Absent for an app paired before the bridge kept dates. */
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
  /** On the clock of the controller. */
  closes_at: number;
  /** Without the grouping dashes the apps print. */
  manual_code: string;
  /** Tags the picture URL: the payload is a credential and must not end up in a query string. */
  qr_version: string;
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
  exported: boolean; // "give to Matter" as the bridge holds it: its record or its default, not the config
}

/** A row of the list: a part of a device of the configurator, one Matter device. */
export interface MatterBridgePart {
  key: MatterBridgePartKey;
  short_id: string; // "<tail of its device>/<pid>", as the journal tells it
  /** Its number in its device: what POST /forms names it by, beside the did. */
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
  /** The form chosen for the part as the bridge keeps it, of a part not given too: then it can be given back. */
  chosen_variant?: string | null;
  followed_by?: MatterBridgeFollowedBy | null;
}

export interface MatterBridgeParts {
  configured: number;
  exposed: number;
  skipped: number;
  /** A missing file is not said here: it is the code of network_error. */
  config_error: string | null;
  list: MatterBridgePart[];
}

export interface MatterBridgeSettings {
  name_in_model: boolean;
  /** The one way so far, so named in settings_fixed. */
  parts_apart: boolean;
  detailed_journal: boolean;
}

/** device-metadata.json of the bridge, with the switches "give to Matter", cannot be read. */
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

/** What POST /exports takes: only the devices given change, by did. */
export interface MatterBridgeExportsChange {
  devices: Record<string, { enabled: boolean }>;
}

/** What POST /forms takes: null gives the form back to the bridge. */
export interface MatterBridgeFormChange {
  did: string;
  pid: number;
  variant: string | null;
}

export interface MatterBridgeAbout {
  name: string;
  matter_version: string | null;
  /** When the identifiers the apps know the bridge by were drawn; null if never written. */
  identity_since: number | null;
}

export interface MatterBridgeStatus {
  version: string;
  /** Null while there is no node to read. */
  bridge?: MatterBridgeAbout | null;
  /** The clock of the controller, which every time of the bridge is on: it can be hours off the browser. */
  now: number;
  /** Off the network: adding a fabric, a check and a new code wait; unpairing and the reset still work, unheard by the apps. */
  network_error: MatterBridgeProblem | null;
  device_metadata_error: MatterBridgeDeviceMetadataError | null;
  /** The states shown are from before the outage, and a command cannot reach a device. */
  broker_error: MatterBridgeProblem | null;
  fabrics: MatterBridgeFabric[];
  /** When this controller started keeping pairing dates: "paired before <date>" for an app with none. */
  fabrics_since?: number | null;
  /** Null whenever the pairing window is closed, which is how the bridge comes up. */
  pairing: MatterBridgePairing | null;
  parts: MatterBridgeParts;
  settings: MatterBridgeSettings;
  /** The settings that are shown and cannot be changed yet, by name. */
  settings_fixed: string[];
}
