// Types of the GET /status answer of wb-mqtt-matter-bridge. Field meanings: pages/integrations/matter-bridge/README.md.
export type MatterBridgePairedVia =
  | { by: 'page' }
  | { by: 'app'; vendor_id: number; vendor_name: string | null };

export type MatterBridgePartKey = `${string}/${number}`;

export type MatterBridgeShortId = `${string}/${number}`;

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

export interface MatterBridgeReading {
  word: string | null;
  value: string | null;
  unit: string | null;
}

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
  action?: 'on' | 'off' | null;
  from: { name: string | null; address: string | null };
}

export interface MatterBridgeCommands {
  count: number;
  recent: MatterBridgeCommand[];
}

export interface MatterBridgeControllerVersions {
  version: string | null;
  data_model_revision: number | null;
  interaction_model_revision: number | null;
}

export interface MatterBridgeCertificate {
  valid_from: number;
  valid_until: number | null;
}

export type MatterBridgeControllerRole = 'works' | 'works_paired' | 'paired' | 'paired_alone' | 'silent' | 'idle';

export type MatterBridgeRoleName = 'controller' | 'commissioner' | 'controller_commissioner';

export interface MatterBridgeFabricController {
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
  role: string;
  control: string | null;
}

export interface MatterBridgePassedChannel extends MatterBridgeChannelFields {
  status: 'ok';
  reading: MatterBridgeReading;
  text: string;
  colour?: string;
}

export interface MatterBridgeStoppedChannel extends MatterBridgeChannelFields {
  status: Exclude<MatterBridgeOutcome, 'ok'>;
  code: string;
}

export type MatterBridgeChannel = MatterBridgePassedChannel | MatterBridgeStoppedChannel;

export type MatterBridgeAnswer = 'yes' | 'no' | 'wildcard' | 'none';

export interface MatterBridgeFollowedBy {
  missed_by: number[];
  answers: { index: number; answer: MatterBridgeAnswer }[];
}

export interface MatterBridgeDeviceType {
  id: number;
  name: string;
}

export interface MatterBridgeEndpoint {
  variant: string;
  device_type: MatterBridgeDeviceType;
  device_types: MatterBridgeDeviceType[];
  model: string | null;
  name: string | null;
  name_cut: boolean;
  name_of: 'part' | 'device' | null;
  power: 'wired' | 'battery' | null;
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

export interface MatterBridgeNotOffered {
  code: string;
  what: MatterBridgeWords;
  text: MatterBridgeWords;
}

export enum MatterBridgeAdviceActionKind {
  Reconnect = 'reconnect',
}

export interface MatterBridgeAdvice {
  code: string;
  line?: 'link' | 'parts';
  text: MatterBridgeWords;
  action?: { kind: string; label: MatterBridgeWords; confirm: MatterBridgeWords };
}

export interface MatterBridgeFabric {
  index: number;
  adminFabricLabel: string;
  vendor_id: number;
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
  manual_code: string;
  qr_version: string;
}

export interface MatterBridgePageWindow extends MatterBridgePairingCode {
  opened_by: 'page';
  closes_at: number;
}

export interface MatterBridgeAppWindow {
  opened_by: 'app';
  app: { index: number } | null;
  closes_at: null;
}

export type MatterBridgePairing =
  | MatterBridgePageWindow
  | (MatterBridgeAppWindow & MatterBridgePairingCode)
  | (MatterBridgeAppWindow & { manual_code?: undefined; qr_version?: undefined });

export interface MatterBridgeZone {
  id: string;
  name: string;
}

export interface MatterBridgeConfigDevice {
  did: string;
  tail: string;
  name: string;
  derived: boolean;
  zone: MatterBridgeZone | null;
  exposure: 'on' | 'off' | 'unset';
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
  reason_code: string | null;
  reason: string | null;
  reason_status: Exclude<MatterBridgeOutcome, 'ok'> | null;
  matter: null;
  followed_by: null;
}

export type MatterBridgePart = MatterBridgePartFields & (MatterBridgeExposedPart | MatterBridgeUnexposedPart);

export interface MatterBridgePartFields {
  key: MatterBridgePartKey;
  short_id: MatterBridgeShortId;
  pid: number;
  name: string;
  as_device: boolean;
  derived?: boolean;
  configurator_type: string;
  matter_type: string | null;
  has_matter_type_choice: boolean;
  device: MatterBridgeConfigDevice;
  channels: MatterBridgeChannel[];
}

export interface MatterBridgeParts {
  configured: number;
  exposed: number;
  skipped: number;
  config_error: string | null;
  list: MatterBridgePart[];
}

export type MatterBridgeDeviceStructure = 'part_as_flat_device' | 'part_as_nested_device' | 'parts_as_composed_device';

export type MatterBridgeSettingLockReason = 'paired' | 'pairing' | 'remaking';

export interface MatterBridgeSettings {
  name_in_model: boolean;
  expose_new_devices: boolean;
  matter_device_structure: MatterBridgeDeviceStructure;
  detailed_journal: boolean;
}

export interface MatterBridgeDeviceMetadataError {
  code: string;
  path: string;
  reason: string;
  held: boolean;
  bad_path: string | null;
  bad_at: number | null;
}

export enum MatterBridgeNetworkErrorCode {
  ConfigMissing = 'config_missing',
  ConfigUnread = 'config_unread',
  DeviceMetadataUnread = 'device_metadata_unread',
  NoIpv6 = 'no_ipv6',
  NothingToExpose = 'nothing_to_expose',
  Starting = 'starting',
}

export type MatterBridgeSettingsErrorCode = 'settings_unread' | 'settings_unwritten';

export interface MatterBridgeSettingsError {
  code: MatterBridgeSettingsErrorCode;
  path: string;
  reason: string;
}

export interface MatterBridgeRefusalBody {
  error: string;
  code: string;
}

export type MatterBridgeAction = 'unpair' | 'label' | 'check' | 'pair' | 'close' | 'new_code' | 'reset' | 'settings';

export interface MatterBridgeMatterTypeChoice {
  id: string;
  default: boolean;
  device_types: MatterBridgeDeviceType[];
  label: MatterBridgeWords;
}

export type MatterBridgeMatterTypeLockCode = MatterBridgeSettingLockReason | 'not_started';

export interface MatterBridgeMatterTypeLock {
  code: MatterBridgeMatterTypeLockCode;
  fabrics: number[];
}

export interface MatterBridgeMatterTypeRefusal {
  key: MatterBridgePartKey;
  refusal: MatterBridgeRefusal;
}

export interface MatterBridgeRefusal {
  code: string;
  error: string | null;
}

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
  now: number;
  network_error: MatterBridgeProblem | null;
  device_metadata_error: MatterBridgeDeviceMetadataError | null;
  settings_error: MatterBridgeSettingsError | null;
  broker_error: MatterBridgeProblem | null;
  fabrics: MatterBridgeFabric[];
  fabrics_since?: number | null;
  pairing: MatterBridgePairing | null;
  parts: MatterBridgeParts;
  settings: MatterBridgeSettings;
  settings_locked: Partial<Record<keyof MatterBridgeSettings, MatterBridgeSettingLockReason>>;
  matter_type_choices: Record<string, MatterBridgeMatterTypeChoice[]>;
  matter_type_locked: MatterBridgeMatterTypeLock | null;
}
