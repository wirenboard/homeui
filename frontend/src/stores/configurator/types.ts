export type RoleId =
  | 'on_off'
  | 'brightness'
  | 'color_temperature'
  | 'color'
  | 'position'
  | 'temperature'
  | 'humidity'
  | 'co2'
  | 'illuminance'
  | 'leak'
  | 'contact'
  | 'motion'
  | 'occupancy'
  | 'smoke'
  | 'power'
  | 'energy'
  | 'press'
  | 'battery'
  | 'setting'
  | 'number';

export interface RoleDef {
  rw?: boolean;
  bool?: boolean;
  scale?: boolean;
  // the user sets the units; they are written to the service
  unit?: boolean;
}

export type TypeCategory = 'control' | 'sensors' | 'energy';

export interface DeviceTypeDef {
  id: string;
  category: TypeCategory;
  // [role, required]
  roles: [RoleId, boolean][];
  // not offered when adding a device
  hidden?: boolean;
}

export type ChannelClass =
  | 'bin_rw'
  | 'bin_r'
  | 'level'
  | 'temp'
  | 'hum'
  | 'co2'
  | 'lux'
  | 'power'
  | 'energy'
  | 'press'
  | 'battery'
  | 'setting'
  | 'number'
  | 'color'
  | 'none';

export interface ChannelClassDef {
  fits: RoleId[];
  types: string[];
  // check the channel when adding a device
  preset: boolean;
}

export interface ControlMeta {
  id?: string;
  type?: string;
  units?: string;
  readonly?: boolean;
  valueType?: string;
  isEnum?: boolean;
  enumKeys?: string[];
  min?: number;
  max?: number;
  step?: number;
}

export interface Classification {
  cls: ChannelClass;
  why?: string;
  units?: string;
}

export interface LiveControls {
  meta: (_deviceId: string, _controlId: string) => ControlMeta | null;
}

export interface Range {
  min: number;
  max: number;
  step: number;
}

export type TransformSpec =
  | { type: 'boolean' }
  | { type: 'rgb_hs' }
  | { type: 'scale'; from: { min: number; max: number }; to: { min: number; max: number } };

export interface ConfigBinding {
  state: string;
  command?: string;
  transform?: TransformSpec;
}

export interface ConfigProperty {
  role: string;
  unit?: string;
  range?: Range;
  binding: ConfigBinding;
}

export interface ConfigPart {
  // absent for a new part in the save body; the converter assigns it
  pid?: number;
  type: string;
  // only an own name, different from the device name
  name?: string;
  properties: ConfigProperty[];
}

export interface ConfigDevice {
  // absent for a new device in the save body; the converter assigns it
  did?: string;
  name?: string;
  zone?: string;
  // highest assigned pid; written by the converter
  last_pid?: number;
  parts: ConfigPart[];
}

// Zone: id is a UUID v4 referenced by device zone; the name may change, the id never does.
export interface Zone {
  id: string;
  name: string;
}

export type ZoneNameError = 'empty' | 'taken';

export interface Config {
  schema_version: string;
  zones: Zone[];
  devices: ConfigDevice[];
}

// Device row, a part of the config; bind maps role -> "device/control".
export interface DeviceRow {
  // part number in the device; absent until saved on the controller
  pid?: number;
  name: string;
  type: string;
  // units of a numeric sensor or setting
  unit?: string;
  bind: Partial<Record<RoleId, string>>;
}

// Row being added: the converter assigns pid on save.
export type NewDeviceRow = Omit<DeviceRow, 'pid'>;

// Config device; has no did until saved on the controller.
export interface Device {
  id: string;
  did?: string;
  name: string;
  // zone id or ''
  zoneId: string;
  lastPid?: number;
  rows: DeviceRow[];
}

// Recipe channel: role -> device control name; {n} is the channel number, {pair} the pair number.
export interface WbRecipeChannel {
  type: string;
  bind: Partial<Record<RoleId, string>>;
  // wb-mqtt-serial template condition over device params; without it the channel is always taken
  condition?: string;
  // control whose presence makes the channel unneeded
  unless?: string;
  // default type when the channel has a choice
  suggest?: string;
}

// wb-mqtt-serial config device: template type and the params that define its mode.
export interface SerialDevice {
  deviceType: string;
  params: Record<string, unknown>;
}

export interface WbRecipe {
  // device id without address -> template type, e.g. wb-msw-v4 -> WB-MSW v.4
  models: Record<string, string>;
  // number of identical channels; without it the set is taken once
  repeat?: number;
  // channel count for models with fewer than repeat; display only
  counts?: Record<string, number>;
  channels: WbRecipeChannel[];
  // control showing that a device part is in a mode the recipe skips
  skipped?: string;
  // channels are named after their controls, not by role
  controlNames?: boolean;
  // channels go grouped in recipe order, not by number
  byChannel?: boolean;
  // device with independent outputs: a separate device per channel or per channel number
  split?: 'row' | 'index';
}

// Recipe model for display: channel types and the set repeat count.
export interface RecipeModel {
  title: string;
  types: string[];
  count: number;
}

export type RecipeFit = (_controlId: string, _role: RoleId) => boolean;

// Recipe row; index is the channel number for repeated ones, else null.
export interface RecipeRow {
  row: NewDeviceRow;
  index: number | null;
  // channel name comes from the control
  byControl?: boolean;
  // type to suggest instead of the primary one
  suggest?: string;
}

export interface OrigBinding {
  binding: ConfigBinding;
  range?: Range;
  unit?: string;
}

export interface EditorModel {
  devices: Device[];
}

export interface ParsedConfig extends EditorModel {
  zones: Zone[];
  raw: unknown[];
  // keyed by origKey(did, pid)
  orig: Record<string, Partial<Record<RoleId, OrigBinding>>>;
}

export interface Draft {
  name: string;
  role: RoleId;
}

export interface BuiltConfig {
  config: Config;
  drafts: Draft[];
  // devices and rows in config devices/parts order, without unrecognized records
  written: { device: Device; rows: DeviceRow[] }[];
}

export type Selection = { id: string } | null;

export type BackendState = 'checking' | 'available' | 'unavailable' | 'incompatible';

// How the converter talks to the adapter; without it the adapter has no switch.
export interface AdapterApi {
  version?: number;
  transport?: string;
  path?: string;
}

// An adapter file from /converter-ext/adapters.
export interface Adapter {
  id: string;
  manifest_version?: number;
  title?: { ru?: string; en?: string };
  package?: string;
  service?: string;
  url?: string;
  api?: AdapterApi;
}

export interface BackendStatus {
  has_config?: boolean;
  parses?: boolean;
  path?: string;
  modified_at?: number;
  device_count?: number;
  schema_version?: string;
}

// ok - the adapter answered; any other state - its choice is unknown.
export type AdapterState = 'ok' | 'stopped' | 'unreachable' | 'timeout' | 'error' | 'unsupported' | 'no_api';

// Other fields of the record are not read by the page.
export interface ExportRecord {
  enabled?: boolean;
}

// Item of /converter-ext/exports and of exports in the save answer.
export interface AdapterExports {
  id: string;
  state: AdapterState;
  // what the adapter does with a device without a record; only with ok
  default?: boolean;
  // records by did; only with ok
  devices?: Record<string, ExportRecord>;
  error?: string;
  // not an answer field: set when the converter itself did not answer
  isConverterSilent?: boolean;
}

export type ExportsReading = 'loading' | 'read' | 'failed';

// Switch edits by adapter id, then by device id on the page.
export type ExportEdits = Record<string, Record<string, boolean>>;

// Switches of one adapter in the save body: devices by did, new ones by index in config.devices.
export interface ExportsChange {
  devices: Record<string, ExportRecord>;
  new: Record<string, ExportRecord>;
}

export interface SaveBody {
  config: Config;
  exports: Record<string, ExportsChange>;
}

// newOff - names of new devices the adapter did not switch off.
export interface RefusedExports {
  id: string;
  state: AdapterState;
  error?: string;
  newOff: string[];
}

export interface SavedConfig extends BuiltConfig {
  refused: RefusedExports[];
}
