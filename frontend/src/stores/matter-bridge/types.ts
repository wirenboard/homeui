// Types of the GET /status answer of wb-mqtt-matter-bridge. Field meanings: pages/integrations/matter-bridge/README.md.
export type MatterBridgePairedVia =
  | { by: 'page' }
  | { by: 'fabric'; vendor_id: number; vendor_name: string | null };

export type MatterBridgePartKey = `${string}/${number}`;

export type MatterBridgeShortId = `${string}/${number}`;

export type MatterBridgeSubscribeMode = 'explicit' | 'wildcard' | 'none';

export type MatterBridgeWatching =
  | { mode: Exclude<MatterBridgeSubscribeMode, 'explicit'> }
  | {
    mode: 'explicit';
    total: number;
    subscribed: MatterBridgePartKey[];
    not_subscribed: MatterBridgePartKey[];
    not_subscribed_names?: string[];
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
  last_heard_at?: number;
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
  parts: { status: 'error'; not_subscribed_count: number; total: number } | null;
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

export interface MatterBridgeSubscriptionPerFabric {
  not_subscribed_fabrics: number[];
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
  name_truncated: boolean;
  name_source: 'part' | 'device' | null;
  left_out: MatterBridgeLeftOut[];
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

export interface MatterBridgeLeftOut {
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
  last_heard_at?: number;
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

export interface MatterBridgeFabricWindow {
  opened_by: 'fabric';
  fabric: { index: number } | null;
  closes_at: null;
}

export type MatterBridgePairing =
  | MatterBridgePageWindow
  | (MatterBridgeFabricWindow & MatterBridgePairingCode)
  | (MatterBridgeFabricWindow & { manual_code?: undefined; qr_version?: undefined });

export interface MatterBridgeZone {
  id: string;
  name: string;
}

export interface MatterBridgeConfigDevice {
  did: string;
  did_tail: string;
  name: string;
  name_generated: boolean;
  zone: MatterBridgeZone | null;
  exposure: 'on' | 'off' | 'unset';
  is_first_part: boolean;
  is_last_part: boolean;
}

export interface MatterBridgeExposedPart {
  exposed: true;
  reason_code: null;
  reason: null;
  reason_status: null;
  matter: MatterBridgeEndpoint;
  subscription_per_fabric: MatterBridgeSubscriptionPerFabric;
}

export interface MatterBridgeUnexposedPart {
  exposed: false;
  reason_code: string | null;
  reason: string | null;
  reason_status: Exclude<MatterBridgeOutcome, 'ok'> | null;
  matter: null;
  subscription_per_fabric: null;
}

export type MatterBridgePart = MatterBridgePartFields & (MatterBridgeExposedPart | MatterBridgeUnexposedPart);

export interface MatterBridgePartFields {
  key: MatterBridgePartKey;
  short_id: MatterBridgeShortId;
  pid: number;
  name: string;
  name_is_device_name: boolean;
  name_generated?: boolean;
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

export type MatterBridgeSettingLockReason = 'paired' | 'pairing' | 'rebuilding';

export interface MatterBridgeSettings {
  name_in_model: boolean;
  expose_new_devices: boolean;
  matter_device_structure: MatterBridgeDeviceStructure;
  detailed_journal: boolean;
}

export interface MatterBridgeConnectorConfigError {
  code: string;
  path: string;
  reason: string;
  has_last_good: boolean;
  bad_path: string | null;
  bad_at: number | null;
}

export enum MatterBridgeNetworkErrorCode {
  ConfigMissing = 'config_missing',
  ConfigUnread = 'config_unread',
  ConnectorConfigUnread = 'connector_config_unread',
  Ipv6Disabled = 'ipv6_disabled',
  NoNetwork = 'no_network',
  NotConfigured = 'not_configured',
  NothingToExpose = 'nothing_to_expose',
  Starting = 'starting',
}

// The words of the MQTT status of the bridge that the page reads; the bridge says others too.
export enum MatterBridgeServiceStatus {
  WaitingForNetwork = 'waiting_for_network',
}

// The families of those words by their prefix: how bad it is, in the bridge's own word.
export enum MatterBridgeServiceStatusPrefix {
  WaitingFor = 'waiting_for_',
  Warning = 'warning_',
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

// The state of a network card as the bridge reads it from the kernel; a newer bridge may say another.
export enum MatterBridgeNetworkCardState {
  Off = 'off',
  NoLink = 'no_link',
  Ipv6Disabled = 'ipv6_disabled',
  NoAddress = 'no_address',
}

export interface MatterBridgeNetworkCard {
  name: string;
  state: MatterBridgeNetworkCardState | string;
}

// What the bridge advises to check by its cards while no card has IPv6; a newer bridge may advise another.
export enum MatterBridgeNetworkAdvice {
  CheckCable = 'check_cable',
  CheckNetworkSettings = 'check_network_settings',
}

export interface MatterBridgeNetworkError extends MatterBridgeProblem {
  // The cards the bridge looks at while it waits for the network and its advice by them, null for the other codes.
  cards: MatterBridgeNetworkCard[] | null;
  advice: MatterBridgeNetworkAdvice | string | null;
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
  network_error: MatterBridgeNetworkError | null;
  // The word of the MQTT status of the bridge at the same moment.
  service_status: MatterBridgeServiceStatus | string;
  connector_config_error: MatterBridgeConnectorConfigError | null;
  broker_error: MatterBridgeProblem | null;
  // null until the bridge has built its node: not known, not empty.
  fabrics: MatterBridgeFabric[] | null;
  fabrics_since?: number | null;
  pairing: MatterBridgePairing | null;
  parts: MatterBridgeParts;
  settings: MatterBridgeSettings;
  settings_locked: Partial<Record<keyof MatterBridgeSettings, MatterBridgeSettingLockReason>>;
  matter_type_choices: Record<string, MatterBridgeMatterTypeChoice[]>;
  matter_type_locked: MatterBridgeMatterTypeLock | null;
}
