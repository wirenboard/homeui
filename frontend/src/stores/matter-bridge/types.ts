/** Whose way in a fabric came through, as the bridge wrote it down when it paired. */
export interface MatterPairedVia {
  by: 'page' | 'app';
  vendor_id?: number;
  vendor_name?: string | null;
}

export type MatterBridgeWatchingKind = 'all' | 'some' | 'none';
// "<did>/<pid>", as the configurator keys a part.
export type MatterBridgePartKey = string;

/** Which parts of the bridge the subscriptions of a controller name, by the key of a part. */
export interface MatterBridgeWatching {
  kind: MatterBridgeWatchingKind;
  of?: number;
  followed: MatterBridgePartKey[];
  missing: MatterBridgePartKey[];
  missing_names?: string[]; // "#<short_id>" for one the bridge does not know
}

export interface MatterCommand {
  at: number;
  part: MatterBridgePartKey;
  name?: string;
  asked: { role: string; value: string }[];
  // A plain switching in one word; null for anything else.
  action?: 'on' | 'off' | null;
  from: { name: string | null; address: string | null };
}

/** The commands of a fabric since the bridge started. */
export interface MatterCommands {
  count: number;
  last_at: number;
  last_part: MatterBridgePartKey;
  last_part_name?: string;
  // Newest first.
  recent: MatterCommand[];
}

/** The version is null for a controller that declared nothing: it is older than Matter 1.3. */
export interface MatterDeclared {
  version: string | null;
  data_model_revision: number | null;
  interaction_model_revision: number | null;
}

export interface MatterCertificate {
  valid_from: number;
  valid_until: number | null;
}

/**
 * What a controller does for its fabric, as the bridge worked it out. `paired_alone` is the
 * pairing controller of a fabric nobody works for, `silent` any other controller of such a fabric.
 */
export type MatterControllerRole = 'works' | 'works_paired' | 'paired' | 'paired_alone' | 'silent' | 'idle';

/** What the standard calls a controller of a fabric by its role. */
export type MatterRoleName = 'controller' | 'commissioner' | 'controller_commissioner';

export interface MatterFabricController {
  // Null until the controller said its name, or the bridge saw its MAC.
  name: string | null;
  mac: string | null;
  address: string | null;
  subscriptions: number;
  // Absent for one with no session.
  watching?: MatterBridgeWatching;
  heard_at?: number;
  matter?: MatterDeclared;
  role: MatterControllerRole;
  role_name: MatterRoleName;
}

export type MatterLabelSource = 'local' | 'admin' | 'vendor' | 'none';

/** What to call a fabric and where that came from; a label typed here carries what it replaced. */
export interface MatterLabel {
  source: MatterLabelSource;
  // Null for a fabric that offers nothing: the page then says its number.
  text: string | null;
  replaced?: MatterLabel;
}

export type MatterPairedKind = 'dated' | 'before' | 'unknown';

/**
 * Passed, something to do, nothing to say. The bridge says the same three of a channel of
 * a part, of the reason a part is not given, of a line of a fabric, and in its counts.
 */
export type MatterBridgeOutcome = 'ok' | 'error' | 'off';

// 'quiet' and 'away' are silent with and without the moment known; the rest is what a check found.
export type MatterBridgeLinkWord = 'online' | 'quiet' | 'away' | 'left' | 'removed' | 'forgot' | 'offline';

// 'nothing' - the bridge gives none; 'unknown' - the fabric holds no subscription now and cannot be asked.
export type MatterBridgeFollowsKind = 'all' | 'some' | 'none' | 'nothing' | 'unknown';

/** The row of a fabric in three lines, each with how it came out. */
export interface MatterBridgeFabricOverview {
  // `since` goes with 'quiet': the moment it went silent.
  link: { status: MatterBridgeOutcome; word: MatterBridgeLinkWord; since?: number };
  // Both counts are absent for 'nothing' and 'unknown'.
  parts: { status: MatterBridgeOutcome; kind: MatterBridgeFollowsKind; followed?: number; of?: number };
  commands: { status: MatterBridgeOutcome; last_at: number | null };
}

/** One role of a part in the config, and what became of it in Matter. */
export interface MatterBridgeChannel {
  // A role of the configurator, translated through its keys.
  role: string;
  // As a person names it: "wb-mdm3_11/K1".
  control: string | null;
  status: MatterBridgeOutcome;
  // As the bridge formatted it: "on", "50 %". Absent until the control says one.
  text?: string;
  colour?: string;
  code?: string;
}

export type MatterBridgeAnswer = 'yes' | 'no' | 'unknown';

/**
 * Which apps follow a part. The bridge sees only that: an app that follows a part shows
 * it, and one that follows others and not this one did not take it.
 */
export interface MatterBridgeFollowedBy {
  // The worst of the answers: one app that did not take a part is the news about it.
  answer: MatterBridgeAnswer;
  of: number;
  // By the index of the fabric. Unknown is an app with no subscription now: it cannot be asked.
  answers: { index: number; answer: MatterBridgeAnswer }[];
}

/** What an app is given for a part. */
export interface MatterEndpoint {
  // In the words of Matter: "Dimmable light".
  type: string;
  power: 'wired' | 'battery' | null;
  endpoint: number | null;
}

/** A check as the three things a person asks; a key is absent while nothing asked can tell. */
export interface MatterBridgeLinkSummary {
  in_network?: 'yes' | 'no';
  answers_bridge?: 'yes' | 'no';
  // 'dropped': the fabric refused a subscription the bridge still held.
  holds_subscriptions?: 'yes' | 'no' | 'dropped';
}

export interface MatterBridgeLink {
  checked_at?: number;
  // Sent together with checked_at: absent only while the link was never checked.
  summary?: MatterBridgeLinkSummary;
}

/** Words the bridge says itself, in both languages of the page. */
export type MatterBridgeWords = Record<'ru' | 'en', string>;

/** What the page knows how to do when an advice of the bridge offers it. */
export enum MatterBridgeAdviceActionKind {
  Reconnect = 'reconnect',
}

/**
 * What to do about a fabric: the bridge tells the words, the page only prints them.
 * `line` is the line of the row it is about, absent for one that stands only in the
 * details; an action of a `kind` this page does not know is printed without its button.
 */
export interface MatterBridgeAdvice {
  code: string;
  line?: 'link' | 'parts';
  text: MatterBridgeWords;
  action?: { kind: string; label: MatterBridgeWords; confirm: MatterBridgeWords };
}

export interface MatterFabric {
  index: number;
  // FabricDescriptorStruct.Label, written by the app that paired; often empty.
  adminFabricLabel: string;
  vendor_id: number;
  // Typed on this controller; it wins over adminFabricLabel, which a bridge has no way to write
  // (UpdateFabricLabel is fabric-scoped).
  localFabricLabel?: string;
  // Missing for an app paired before the bridge kept dates: then MatterBridgeStatus.fabrics_since is said.
  paired_at?: number;
  label?: MatterLabel;
  paired_kind?: MatterPairedKind;
  overview: MatterBridgeFabricOverview;
  advice: MatterBridgeAdvice[];
  vendor_name?: string | null;
  paired_via?: MatterPairedVia;
  heard_at?: number;
  commands?: MatterCommands;
  controllers?: MatterFabricController[];
  link?: MatterBridgeLink;
  certificate?: MatterCertificate;
}

export interface MatterPairing {
  // On the clock of the controller.
  closes_at: number;
  // Without the grouping dashes the apps print.
  manual_code: string;
  // Tag of the payload for the picture URL: the payload is a credential and must not end up in a query string.
  qr_version: string;
}

/** What POST /pair and POST /pair/close answer. Never the code itself. */
export interface MatterWindow {
  ok: boolean;
}

// A zone of the configurator: a room, a switchboard, a desk. The id stays when it is renamed.
export interface MatterBridgeZone {
  id: string;
  name: string;
}

// The device of the configurator a part belongs to; worked out by the bridge, which orders the parts.
export interface MatterBridgeConfigDevice {
  did: string; // "c57426fe-261203144000-<UUID v4>"
  tail: string; // the last group of the UUID of its did, 12 characters
  name: string; // "Device <tail>" made by the bridge for a device with no name: `derived`, said in page words
  derived: boolean;
  zone: MatterBridgeZone | null;
  first: boolean;
  last: boolean;
  exported: boolean; // "give to Matter" as the bridge holds it: its record or its default, not the config
}

// A row of the list: a part of a device of the configurator, one Matter device.
export interface MatterBridgePart {
  key: MatterBridgePartKey;
  short_id: string; // "<tail of its device>/<pid>", as the journal tells it
  name: string;
  // The first part of a device, named as that device - a name of its own equal to it or none
  // (`as_device`; the page says none). A later part with no name is "<device name> <pid>" by the
  // bridge (`derived`; the page says it).
  as_device: boolean;
  derived?: boolean;
  // Type of the configurator, e.g. switch or sensor.temperature, translated through its keys.
  type: string;
  device: MatterBridgeConfigDevice;
  // The code is what this page puts into words; the sentence is the bridge's, in English like its
  // journal, kept for support.
  exposed: boolean;
  reason_code: string | null;
  reason: string | null;
  reason_status?: MatterBridgeOutcome | null;
  // The first channel is the one the part is read by.
  channels: MatterBridgeChannel[];
  // Null for a part that is not exposed.
  matter?: MatterEndpoint | null;
  followed_by?: MatterBridgeFollowedBy | null;
}

export interface MatterBridgeParts {
  configured: number;
  exposed: number;
  skipped: number;
  // A missing file is not said here: it is the code of network_error.
  config_error: string | null;
  list: MatterBridgePart[];
}

/** Applied without a restart of the service. */
export interface MatterBridgeSettings {
  // Aqara and Alice show the model and not the name of a bridged device.
  name_in_model: boolean;
  // The one way so far, so named in settings_fixed.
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

/** Why the bridge is not doing its job: a code for the page, a sentence for support. */
export interface MatterBridgeProblem {
  code: string;
  reason: string;
}

/** What POST /exports takes: only the devices given change, by did. */
export interface MatterBridgeExportsChange {
  devices: Record<string, { enabled: boolean }>;
}

// Read off the node of the bridge, so it is what an app is told.
export interface MatterBridgeAbout {
  name: string;
  matter_version: string | null;
  // When the identifiers the apps know the bridge by were drawn; null if never written.
  identity_since: number | null;
}

export interface MatterBridgeStatus {
  version: string;
  // Null while there is no node to read.
  bridge?: MatterBridgeAbout | null;
  // The clock of the controller when it answered: a controller with no time server can be hours
  // away from the browser, and the times of the bridge are on its clock.
  now: number;
  // With a network error Matter has not started, and no button of this page will work.
  network_error: MatterBridgeProblem | null;
  device_metadata_error: MatterBridgeDeviceMetadataError | null;
  // While the broker is lost the states shown are from before the outage, and a command cannot reach a device.
  broker_error: MatterBridgeProblem | null;
  fabrics: MatterFabric[];
  // When this controller started keeping pairing dates: "paired before <date>" for an app with none.
  fabrics_since?: number | null;
  // Null whenever the pairing window is closed, which is how the bridge comes up.
  pairing: MatterPairing | null;
  parts: MatterBridgeParts;
  settings: MatterBridgeSettings;
  // The settings that are shown and cannot be changed yet, by name.
  settings_fixed: string[];
}
